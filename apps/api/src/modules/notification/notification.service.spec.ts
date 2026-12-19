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
import { PrismaService } from '../../prisma/prisma.service';
import { NOTIFICATION_GROUP_ID } from './notification.const';
import { NotificationService } from './notification.service';
import { toNotificationMail } from './notification.utils';

const USER = { id: 'user-id', email: 'user@example.com', emailNotifications: true };

const EVENT: AppEventMessage = {
  id: 'event-id',
  type: APP_EVENT_TYPES.applicationCreated,
  payload: {
    userId: USER.id,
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

  const prisma = {
    user: {
      findUnique: jest.fn(),
    },
    processedEvent: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    calls = [];
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    prisma.user.findUnique.mockResolvedValue(USER);
    prisma.processedEvent.findUnique.mockResolvedValue(null);
    prisma.processedEvent.create.mockImplementation(async () => {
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
        { provide: PrismaService, useValue: prisma },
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
    it('sends the mail about the event to the user', async () => {
      await notificationService.handle(toMessage(EVENT));

      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: USER.id } });
      expect(mail.send).toHaveBeenCalledTimes(1);
      expect(mail.send).toHaveBeenCalledWith(toNotificationMail(EVENT, USER.email));
    });

    it('marks the event as processed after the mail is sent', async () => {
      await notificationService.handle(toMessage(EVENT));

      expect(prisma.processedEvent.create).toHaveBeenCalledWith({ data: { eventId: EVENT.id } });
      expect(calls).toEqual(['send', 'mark']);
    });

    it('waits until the event is marked as processed', async () => {
      let finishMarking: () => void = () => undefined;
      prisma.processedEvent.create.mockImplementation(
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
      prisma.processedEvent.findUnique.mockResolvedValue({ eventId: EVENT.id });

      await notificationService.handle(toMessage(EVENT));

      expect(prisma.processedEvent.findUnique).toHaveBeenCalledWith({
        where: { eventId: EVENT.id },
      });
      expect(mail.send).not.toHaveBeenCalled();
      expect(prisma.processedEvent.create).not.toHaveBeenCalled();
    });

    it('does not mark the event and fails when the mail is not sent', async () => {
      const error = new Error('Mail provider is down');
      mail.send.mockRejectedValue(error);

      await expect(notificationService.handle(toMessage(EVENT))).rejects.toBe(error);
      expect(prisma.processedEvent.create).not.toHaveBeenCalled();
    });

    it('ignores actions of the user without asking the database', async () => {
      const event: AppEventMessage = {
        ...EVENT,
        payload: { ...EVENT.payload, editor: { type: EDITOR_TYPES.user, tokenName: null } },
      };

      await notificationService.handle(toMessage(event));

      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(mail.send).not.toHaveBeenCalled();
    });

    it('does not send the mail when the user turned notifications off', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...USER, emailNotifications: false });

      await notificationService.handle(toMessage(EVENT));

      expect(mail.send).not.toHaveBeenCalled();
      expect(prisma.processedEvent.create).not.toHaveBeenCalled();
    });

    it('does not send the mail when the user no longer exists', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await notificationService.handle(toMessage(EVENT));

      expect(mail.send).not.toHaveBeenCalled();
    });

    it.each([
      ['broken JSON', { key: 'key', value: '{broken' }],
      ['an unknown event type', toMessage({ ...EVENT, type: 'application.deleted' })],
      ['an event without a payload', toMessage({ id: EVENT.id, type: EVENT.type })],
    ])('skips %s with a warning instead of failing', async (_, message) => {
      await expect(notificationService.handle(message)).resolves.toBeUndefined();

      expect(warn).toHaveBeenCalledTimes(1);
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(mail.send).not.toHaveBeenCalled();
    });
  });
});
