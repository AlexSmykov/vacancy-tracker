import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as Sentry from '@sentry/node';
import {
  APP_EVENT_TOPIC,
  APP_EVENT_TYPE_CODES,
  AppEventMessage,
  ApplicationEventMessage,
  EDITOR_TYPE_CODES,
  SERVICE_CODES,
  toServiceHeartbeatKey,
  UserEventMessage,
} from '@vacancy-tracker/core';
import { KafkaService } from '../../kafka/kafka.service';
import { KafkaMessage, KafkaMessageHandler } from '../../kafka/kafka.type';
import { MailProviderError } from '../../mail/mail.error';
import { MailService } from '../../mail/mail.service';
import { RedisService } from '../../redis/redis.service';
import {
  NOTIFICATION_DEAD_LETTER_TOPIC,
  NOTIFICATION_GROUP_ID,
  NOTIFICATION_HEARTBEAT_INTERVAL_MS,
  NOTIFICATION_HEARTBEAT_TTL_SECONDS,
  NOTIFICATION_MAX_ATTEMPTS,
  NOTIFICATION_PROCESSED_TTL_SECONDS,
} from './notification.const';
import { NotificationService } from './notification.service';
import { toAccountMail, toNotificationMail } from './notification.utils';

const PROCESSED_KEY = 'notifications:processed:event-id';
const HEARTBEAT_KEY = toServiceHeartbeatKey(SERVICE_CODES.notifications);

const EVENT: ApplicationEventMessage = {
  id: 'event-id',
  type: APP_EVENT_TYPE_CODES.applicationCreated,
  payload: {
    userId: 'user-id',
    userEmail: 'user@example.com',
    emailNotifications: true,
    applicationId: 'application-id',
    position: 'Frontend developer',
    companyName: 'Acme',
    editor: { type: EDITOR_TYPE_CODES.apiToken, tokenName: 'Claude' },
  },
  createdAt: 0,
};

const PASSWORD_RESET: UserEventMessage = {
  id: 'reset-event-id',
  type: APP_EVENT_TYPE_CODES.userPasswordResetRequested,
  payload: { userId: 'user-id', userEmail: 'user@example.com', code: '042137' },
  createdAt: 0,
};

function toMessage(event: unknown): KafkaMessage {
  return { key: 'application-application-id', value: JSON.stringify(event) };
}

jest.mock('@sentry/node', () => ({ captureMessage: jest.fn() }));

describe('NotificationService', () => {
  let notificationService: NotificationService;
  let calls: string[];
  let warn: jest.SpyInstance;
  let log: jest.SpyInstance;

  const kafka = {
    consume: jest.fn(),
    send: jest.fn(),
    isHealthy: jest.fn(),
  };

  const mail = {
    send: jest.fn(),
  };

  const redis = {
    exists: jest.fn(),
    setWithTtl: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    calls = [];
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    redis.exists.mockResolvedValue(false);
    redis.setWithTtl.mockImplementation(async () => {
      calls.push('mark');
    });
    mail.send.mockImplementation(async () => {
      calls.push('send');
    });
    kafka.send.mockImplementation(async () => {
      calls.push('dead letter');
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        { provide: KafkaService, useValue: kafka },
        { provide: MailService, useValue: mail },
        { provide: RedisService, useValue: redis },
      ],
    }).compile();

    notificationService = module.get<NotificationService>(NotificationService);
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    notificationService.onModuleDestroy();
    jest.useRealTimers();
    warn.mockRestore();
    log.mockRestore();
  });

  describe('onModuleInit', () => {
    it('subscribes to the application events as the notifications group', () => {
      notificationService.onModuleInit();

      expect(kafka.consume).toHaveBeenCalledTimes(1);
      expect(kafka.consume).toHaveBeenCalledWith(
        APP_EVENT_TOPIC,
        NOTIFICATION_GROUP_ID,
        expect.any(Function),
      );
    });

    it('passes consumed messages to the handler', async () => {
      notificationService.onModuleInit();
      const handler: KafkaMessageHandler = kafka.consume.mock.calls[0][2];

      await handler(toMessage(EVENT), 1);

      expect(mail.send).toHaveBeenCalledTimes(1);
    });

    it('passes the attempt number to the handler', async () => {
      mail.send.mockRejectedValue(new Error('Mail provider is down'));
      notificationService.onModuleInit();
      const handler: KafkaMessageHandler = kafka.consume.mock.calls[0][2];

      await expect(handler(toMessage(EVENT), NOTIFICATION_MAX_ATTEMPTS)).resolves.toBeUndefined();
      expect(kafka.send).toHaveBeenCalledTimes(1);
    });
  });

  describe('heartbeat', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      redis.setWithTtl.mockResolvedValue(undefined);
    });

    it('reports every 30 seconds that the service is alive while Kafka is healthy', () => {
      kafka.isHealthy.mockReturnValue(true);
      notificationService.onModuleInit();

      expect(redis.setWithTtl).not.toHaveBeenCalled();

      jest.advanceTimersByTime(NOTIFICATION_HEARTBEAT_INTERVAL_MS);

      expect(redis.setWithTtl).toHaveBeenCalledTimes(1);
      expect(redis.setWithTtl).toHaveBeenCalledWith(
        HEARTBEAT_KEY,
        NOTIFICATION_HEARTBEAT_TTL_SECONDS,
      );

      jest.advanceTimersByTime(NOTIFICATION_HEARTBEAT_INTERVAL_MS);

      expect(redis.setWithTtl).toHaveBeenCalledTimes(2);
      expect(NOTIFICATION_HEARTBEAT_INTERVAL_MS).toBe(30000);
      expect(NOTIFICATION_HEARTBEAT_TTL_SECONDS).toBe(300);
      expect(HEARTBEAT_KEY).toBe('services:notifications:heartbeat');
    });

    it('stays silent while Kafka is not connected or a message is being retried', () => {
      kafka.isHealthy.mockReturnValue(false);
      notificationService.onModuleInit();

      jest.advanceTimersByTime(NOTIFICATION_HEARTBEAT_INTERVAL_MS * 3);

      expect(redis.setWithTtl).not.toHaveBeenCalled();
    });

    it('survives a storage failure', async () => {
      kafka.isHealthy.mockReturnValue(true);
      redis.setWithTtl.mockRejectedValue(new Error('Redis is down'));
      notificationService.onModuleInit();

      await jest.advanceTimersByTimeAsync(NOTIFICATION_HEARTBEAT_INTERVAL_MS * 2);

      expect(redis.setWithTtl).toHaveBeenCalledTimes(2);
    });

    it('stops when the module is destroyed', () => {
      kafka.isHealthy.mockReturnValue(true);
      notificationService.onModuleInit();
      notificationService.onModuleDestroy();

      jest.advanceTimersByTime(NOTIFICATION_HEARTBEAT_INTERVAL_MS * 3);

      expect(redis.setWithTtl).not.toHaveBeenCalled();
    });
  });

  describe('handle', () => {
    it('sends the mail about the event', async () => {
      await notificationService.handle(toMessage(EVENT));

      expect(mail.send).toHaveBeenCalledTimes(1);
      expect(mail.send).toHaveBeenCalledWith(toNotificationMail(EVENT));
    });

    it('remembers the event for a week after the mail is sent', async () => {
      await notificationService.handle(toMessage(EVENT));

      expect(redis.setWithTtl).toHaveBeenCalledTimes(1);
      expect(redis.setWithTtl).toHaveBeenCalledWith(
        PROCESSED_KEY,
        NOTIFICATION_PROCESSED_TTL_SECONDS,
      );
      expect(NOTIFICATION_PROCESSED_TTL_SECONDS).toBe(604800);
      expect(calls).toEqual(['send', 'mark']);
    });

    it('logs the sent mail by the event id, without the address', async () => {
      await notificationService.handle(toMessage(EVENT));

      expect(log).toHaveBeenCalledTimes(1);
      expect(log).toHaveBeenCalledWith('Mail about the event event-id is sent');
    });

    it('logs nothing when the mail is not sent', async () => {
      mail.send.mockRejectedValue(new Error('Mail provider is down'));

      await expect(notificationService.handle(toMessage(EVENT))).rejects.toThrow();
      expect(log).not.toHaveBeenCalled();
    });

    it('waits until the event is remembered', async () => {
      let finishMarking: () => void = () => undefined;
      redis.setWithTtl.mockImplementation(
        () =>
          new Promise<void>((resolve) => {
            finishMarking = resolve;
          }),
      );
      let isFinished = false;

      const handling = notificationService.handle(toMessage(EVENT)).then(() => {
        isFinished = true;
      });
      await new Promise((resolve) => setImmediate(resolve));

      expect(isFinished).toBe(false);

      finishMarking();
      await handling;

      expect(isFinished).toBe(true);
    });

    it('does not send the mail twice for the same event', async () => {
      redis.exists.mockResolvedValue(true);

      await notificationService.handle(toMessage(EVENT));

      expect(redis.exists).toHaveBeenCalledWith(PROCESSED_KEY);
      expect(mail.send).not.toHaveBeenCalled();
      expect(redis.setWithTtl).not.toHaveBeenCalled();
    });

    it('does not remember the event and fails when the mail is not sent', async () => {
      const error = new Error('Mail provider is down');
      mail.send.mockRejectedValue(error);

      await expect(notificationService.handle(toMessage(EVENT))).rejects.toBe(error);
      expect(redis.setWithTtl).not.toHaveBeenCalled();
      expect(kafka.send).not.toHaveBeenCalled();
    });

    describe('when the provider refuses this mail', () => {
      const refusal = new MailProviderError(422, 'Invalid `to` field');

      beforeEach(() => {
        mail.send.mockRejectedValue(refusal);
      });

      it.each([400, 409, 422])('does not fail on the status %i', async (status) => {
        mail.send.mockRejectedValue(new MailProviderError(status, 'refused'));

        await expect(notificationService.handle(toMessage(EVENT))).resolves.toBeUndefined();
      });

      it('moves the original message with the reason to the dead letter topic', async () => {
        const message = toMessage(EVENT);

        await notificationService.handle(message);

        expect(kafka.send).toHaveBeenCalledTimes(1);
        const [topic, [deadLetter]] = kafka.send.mock.calls[0];

        expect(topic).toBe(NOTIFICATION_DEAD_LETTER_TOPIC);
        expect(topic).toBe('application-events.notifications.dead-letter');
        expect(deadLetter.key).toBe(message.key);
        expect(JSON.parse(deadLetter.value)).toMatchObject({
          reason: 'Mail provider answered 422: Invalid `to` field',
          message: message.value,
        });
      });

      it('remembers the event only after the message is in the dead letter topic', async () => {
        await notificationService.handle(toMessage(EVENT));

        expect(redis.setWithTtl).toHaveBeenCalledWith(
          PROCESSED_KEY,
          NOTIFICATION_PROCESSED_TTL_SECONDS,
        );
        expect(calls).toEqual(['dead letter', 'mark']);
      });

      it('reports the dead letter with the event id and the status, without the answer of the provider', async () => {
        await notificationService.handle(toMessage(EVENT));

        expect(Sentry.captureMessage).toHaveBeenCalledTimes(1);
        expect(Sentry.captureMessage).toHaveBeenCalledWith(warn.mock.calls[0][0], {
          level: 'warning',
          fingerprint: [NOTIFICATION_DEAD_LETTER_TOPIC, 'event-id'],
        });
        expect(warn.mock.calls[0][0]).not.toContain('Invalid');
        expect(warn.mock.calls[0][0]).not.toContain(EVENT.payload.userEmail);
      });

      it('warns with the event id and the status, without the answer of the provider', async () => {
        await notificationService.handle(toMessage(EVENT));

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0][0]).toContain('event-id');
        expect(warn.mock.calls[0][0]).toContain('422');
        expect(warn.mock.calls[0][0]).not.toContain('Invalid');
        expect(log).not.toHaveBeenCalled();
      });

      it('fails and does not remember the event when the dead letter topic is unavailable', async () => {
        const error = new Error('Kafka is down');
        kafka.send.mockRejectedValue(error);

        await expect(notificationService.handle(toMessage(EVENT))).rejects.toBe(error);
        expect(redis.setWithTtl).not.toHaveBeenCalled();
        expect(Sentry.captureMessage).not.toHaveBeenCalled();
      });
    });

    it.each([401, 403, 429, 500, 503])(
      'fails and keeps the message in the line when the provider answers %i',
      async (status) => {
        const error = new MailProviderError(status, 'failed');
        mail.send.mockRejectedValue(error);

        await expect(notificationService.handle(toMessage(EVENT))).rejects.toBe(error);
        expect(kafka.send).not.toHaveBeenCalled();
        expect(redis.setWithTtl).not.toHaveBeenCalled();
        expect(Sentry.captureMessage).not.toHaveBeenCalled();
      },
    );

    describe('when the mail keeps failing', () => {
      const failure = new MailProviderError(503, 'Service is overloaded');

      beforeEach(() => {
        mail.send.mockRejectedValue(failure);
      });

      it.each([1, 5, 9])('keeps the message in the line on the attempt %i', async (attempt) => {
        await expect(notificationService.handle(toMessage(EVENT), attempt)).rejects.toBe(failure);
        expect(kafka.send).not.toHaveBeenCalled();
        expect(redis.setWithTtl).not.toHaveBeenCalled();
      });

      it('gives up on the attempt 10 and moves the message to the dead letter topic', async () => {
        const message = toMessage(EVENT);

        await expect(
          notificationService.handle(message, NOTIFICATION_MAX_ATTEMPTS),
        ).resolves.toBeUndefined();

        expect(NOTIFICATION_MAX_ATTEMPTS).toBe(10);
        expect(kafka.send).toHaveBeenCalledTimes(1);
        const [topic, [deadLetter]] = kafka.send.mock.calls[0];

        expect(topic).toBe(NOTIFICATION_DEAD_LETTER_TOPIC);
        expect(deadLetter.key).toBe(message.key);
        expect(JSON.parse(deadLetter.value)).toMatchObject({
          reason: 'Mail provider answered 503: Service is overloaded',
          message: message.value,
        });
      });

      it('remembers the event after giving up', async () => {
        await notificationService.handle(toMessage(EVENT), NOTIFICATION_MAX_ATTEMPTS);

        expect(calls).toEqual(['dead letter', 'mark']);
      });

      it('gives up on a failure that is not an answer of the provider too', async () => {
        mail.send.mockRejectedValue(new Error('The operation was aborted due to timeout'));

        await notificationService.handle(toMessage(EVENT), NOTIFICATION_MAX_ATTEMPTS);

        expect(calls).toEqual(['dead letter', 'mark']);
      });

      it('warns with the event id and the attempts, without the answer of the provider', async () => {
        await notificationService.handle(toMessage(EVENT), NOTIFICATION_MAX_ATTEMPTS);

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0][0]).toContain('event-id');
        expect(warn.mock.calls[0][0]).toContain('10 attempts');
        expect(warn.mock.calls[0][0]).not.toContain('overloaded');
        expect(log).not.toHaveBeenCalled();
      });

      it('reports the dead letter with the same text as a separate issue of the event', async () => {
        await notificationService.handle(toMessage(EVENT), NOTIFICATION_MAX_ATTEMPTS);

        expect(Sentry.captureMessage).toHaveBeenCalledTimes(1);
        expect(Sentry.captureMessage).toHaveBeenCalledWith(warn.mock.calls[0][0], {
          level: 'warning',
          fingerprint: [NOTIFICATION_DEAD_LETTER_TOPIC, 'event-id'],
        });
      });

      it('keeps the message in the line when the dead letter topic is unavailable', async () => {
        const error = new Error('Kafka is down');
        kafka.send.mockRejectedValue(error);

        await expect(
          notificationService.handle(toMessage(EVENT), NOTIFICATION_MAX_ATTEMPTS),
        ).rejects.toBe(error);
        expect(redis.setWithTtl).not.toHaveBeenCalled();
      });
    });

    it('does not use the dead letter topic when the mail is sent', async () => {
      await notificationService.handle(toMessage(EVENT));

      expect(kafka.send).not.toHaveBeenCalled();
    });

    it('fails without sending the mail when the storage is unavailable', async () => {
      const error = new Error('Redis is down');
      redis.exists.mockRejectedValue(error);

      await expect(notificationService.handle(toMessage(EVENT))).rejects.toBe(error);
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('ignores actions of the user without asking the storage', async () => {
      const event: AppEventMessage = {
        ...EVENT,
        payload: { ...EVENT.payload, editor: { type: EDITOR_TYPE_CODES.user, tokenName: null } },
      };

      await notificationService.handle(toMessage(event));

      expect(redis.exists).not.toHaveBeenCalled();
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('does not send the mail when the user turned notifications off', async () => {
      const event: AppEventMessage = {
        ...EVENT,
        payload: { ...EVENT.payload, emailNotifications: false },
      };

      await notificationService.handle(toMessage(event));

      expect(mail.send).not.toHaveBeenCalled();
      expect(redis.setWithTtl).not.toHaveBeenCalled();
    });

    it('sends the password reset mail and remembers the event', async () => {
      await notificationService.handle(toMessage(PASSWORD_RESET));

      expect(mail.send).toHaveBeenCalledWith(toAccountMail(PASSWORD_RESET));
      expect(redis.setWithTtl).toHaveBeenCalledWith(
        'notifications:processed:reset-event-id',
        NOTIFICATION_PROCESSED_TTL_SECONDS,
      );
    });

    it('does not send the same code twice', async () => {
      redis.exists.mockResolvedValue(true);

      await notificationService.handle(toMessage(PASSWORD_RESET));

      expect(mail.send).not.toHaveBeenCalled();
    });

    it('never logs the code', async () => {
      mail.send.mockRejectedValueOnce(new MailProviderError(422, 'Invalid `to` field'));

      await notificationService.handle(toMessage(PASSWORD_RESET));
      await notificationService.handle(toMessage({ ...PASSWORD_RESET, id: 'next-event-id' }));

      const logged = JSON.stringify([...log.mock.calls, ...warn.mock.calls]);

      expect(log).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(logged).not.toContain('042137');
    });

    it.each([
      ['broken JSON', { key: 'key', value: '{broken' }],
      ['an unknown event type', toMessage({ ...EVENT, type: 'application.deleted' })],
      ['an event without a payload', toMessage({ id: EVENT.id, type: EVENT.type })],
    ])('skips %s with a warning instead of failing', async (_, message) => {
      await expect(notificationService.handle(message)).resolves.toBeUndefined();

      expect(warn).toHaveBeenCalledTimes(1);
      expect(redis.exists).not.toHaveBeenCalled();
      expect(mail.send).not.toHaveBeenCalled();
    });
  });
});
