import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  APP_EVENT_TOPIC,
  APP_EVENT_TYPES,
  AppEventMessage,
  EDITOR_TYPES,
} from '@vacancy-tracker/core';
import { KafkaService } from '../../kafka/kafka.service';
import { KafkaMessage, KafkaMessageHandler } from '../../kafka/kafka.type';
import { MailService } from '../../mail/mail.service';
import { RedisService } from '../../redis/redis.service';
import { NOTIFICATION_GROUP_ID, NOTIFICATION_PROCESSED_TTL_SECONDS } from './notification.const';
import { NotificationService } from './notification.service';
import { toNotificationMail } from './notification.utils';

const PROCESSED_KEY = 'notifications:processed:event-id';

const EVENT: AppEventMessage = {
  id: 'event-id',
  type: APP_EVENT_TYPES.applicationCreated,
  payload: {
    userId: 'user-id',
    userEmail: 'user@example.com',
    emailNotifications: true,
    applicationId: 'application-id',
    position: 'Frontend developer',
    companyName: 'Acme',
    editor: { type: EDITOR_TYPES.apiToken, tokenName: 'Claude' },
  },
  createdAt: 0,
};

function toMessage(event: unknown): KafkaMessage {
  return { key: 'application-application-id', value: JSON.stringify(event) };
}

describe('NotificationService', () => {
  let notificationService: NotificationService;
  let calls: string[];
  let warn: jest.SpyInstance;

  const kafka = {
    consume: jest.fn(),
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

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        { provide: KafkaService, useValue: kafka },
        { provide: MailService, useValue: mail },
        { provide: RedisService, useValue: redis },
      ],
    }).compile();

    notificationService = module.get<NotificationService>(NotificationService);
  });

  afterEach(() => {
    warn.mockRestore();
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

      await handler(toMessage(EVENT));

      expect(mail.send).toHaveBeenCalledTimes(1);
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
        payload: { ...EVENT.payload, editor: { type: EDITOR_TYPES.user, tokenName: null } },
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
