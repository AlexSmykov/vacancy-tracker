import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { APP_EVENT_TOPIC, APP_EVENT_TYPE_CODES } from '@vacancy-tracker/core';
import { OutboxEvent } from '../generated/prisma/client';
import { KafkaService } from '../kafka/kafka.service';
import { PrismaService } from '../prisma/prisma.service';
import { OUTBOX_BATCH_SIZE, OUTBOX_POLL_INTERVAL_MS, OUTBOX_TIMEOUT_MS } from './outbox.const';
import { OutboxService } from './outbox.service';
import { toKafkaMessage } from './outbox.utils';

function createEvent(id: string, applicationId: string): OutboxEvent {
  return {
    id,
    type: APP_EVENT_TYPE_CODES.applicationCreated,
    payload: { applicationId },
    createdAt: new Date('2026-12-18T10:00:00.000Z'),
    sentAt: null,
  };
}

const EVENTS = [createEvent('event-1', 'application-1'), createEvent('event-2', 'application-2')];

describe('OutboxService', () => {
  let outboxService: OutboxService;
  let calls: string[];

  const kafka = {
    send: jest.fn(),
  };

  const tx = {
    $queryRaw: jest.fn(),
    outboxEvent: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  const prisma = {
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    calls = [];

    prisma.$transaction.mockImplementation(async (callback: (client: typeof tx) => unknown) =>
      callback(tx),
    );
    tx.$queryRaw.mockResolvedValue([{ locked: true }]);
    tx.outboxEvent.findMany.mockResolvedValue(EVENTS);
    tx.outboxEvent.updateMany.mockImplementation(async () => {
      calls.push('mark');
    });
    kafka.send.mockImplementation(async () => {
      calls.push('send');
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OutboxService,
        { provide: KafkaService, useValue: kafka },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    outboxService = module.get<OutboxService>(OutboxService);
  });

  describe('publish', () => {
    it('runs in a transaction with an extended timeout', async () => {
      await outboxService.publish();

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        timeout: OUTBOX_TIMEOUT_MS,
      });
    });

    it('does nothing when another instance holds the lock', async () => {
      tx.$queryRaw.mockResolvedValue([{ locked: false }]);

      await outboxService.publish();

      expect(tx.outboxEvent.findMany).not.toHaveBeenCalled();
      expect(kafka.send).not.toHaveBeenCalled();
      expect(tx.outboxEvent.updateMany).not.toHaveBeenCalled();
    });

    it('reads one batch of unsent events, the oldest first', async () => {
      await outboxService.publish();

      expect(tx.outboxEvent.findMany).toHaveBeenCalledWith({
        where: { sentAt: null },
        orderBy: { createdAt: 'asc' },
        take: OUTBOX_BATCH_SIZE,
      });
    });

    it('sends nothing when there are no unsent events', async () => {
      tx.outboxEvent.findMany.mockResolvedValue([]);

      await outboxService.publish();

      expect(kafka.send).not.toHaveBeenCalled();
      expect(tx.outboxEvent.updateMany).not.toHaveBeenCalled();
    });

    it('sends the events to the topic in the order they were read', async () => {
      await outboxService.publish();

      expect(kafka.send).toHaveBeenCalledTimes(1);
      expect(kafka.send).toHaveBeenCalledWith(APP_EVENT_TOPIC, EVENTS.map(toKafkaMessage));
    });

    it('marks exactly the sent events', async () => {
      await outboxService.publish();

      expect(tx.outboxEvent.updateMany).toHaveBeenCalledTimes(1);
      expect(tx.outboxEvent.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['event-1', 'event-2'] } },
        data: { sentAt: expect.any(Date) },
      });
    });

    it('marks the events only after they are sent', async () => {
      await outboxService.publish();

      expect(calls).toEqual(['send', 'mark']);
    });

    it('does not mark the events when sending fails', async () => {
      const error = new Error('Kafka is down');
      kafka.send.mockRejectedValue(error);

      await expect(outboxService.publish()).rejects.toBe(error);
      expect(tx.outboxEvent.updateMany).not.toHaveBeenCalled();
    });

    it('waits for sending before the transaction ends', async () => {
      let finishSending: () => void = () => undefined;
      kafka.send.mockImplementation(
        () =>
          new Promise<void>((resolve) => {
            finishSending = resolve;
          }),
      );
      let isFinished = false;

      const publishing = outboxService.publish().then(() => {
        isFinished = true;
      });
      await new Promise((resolve) => setImmediate(resolve));

      expect(isFinished).toBe(false);

      finishSending();
      await publishing;

      expect(isFinished).toBe(true);
    });
  });

  describe('schedule', () => {
    let warn: jest.SpyInstance;
    let log: jest.SpyInstance;

    beforeEach(() => {
      jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
      warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    });

    afterEach(async () => {
      await outboxService.onModuleDestroy();
      warn.mockRestore();
      log.mockRestore();
      jest.useRealTimers();
    });

    function holdPass(): () => void {
      let finishPass: () => void = () => undefined;
      prisma.$transaction.mockImplementation(
        () =>
          new Promise<void>((resolve) => {
            finishPass = resolve;
          }),
      );

      return () => finishPass();
    }

    it('starts the first pass after the poll interval', async () => {
      outboxService.onModuleInit();

      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS - 1);
      expect(prisma.$transaction).not.toHaveBeenCalled();

      await jest.advanceTimersByTimeAsync(1);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('repeats the pass every poll interval', async () => {
      outboxService.onModuleInit();

      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS * 3);

      expect(prisma.$transaction).toHaveBeenCalledTimes(3);
    });

    it('does not start the next pass while the previous one is running', async () => {
      const finishPass = holdPass();
      outboxService.onModuleInit();

      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS * 5);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);

      finishPass();
      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS);
      expect(prisma.$transaction).toHaveBeenCalledTimes(2);

      finishPass();
    });

    it('keeps running after a failed pass', async () => {
      prisma.$transaction.mockRejectedValue(new Error('Kafka is down'));
      outboxService.onModuleInit();

      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS * 3);

      expect(prisma.$transaction).toHaveBeenCalledTimes(3);
    });

    it('logs a failure once, however many passes fail', async () => {
      prisma.$transaction.mockRejectedValue(new Error('Kafka is down'));
      outboxService.onModuleInit();

      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS * 3);

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('Kafka is down'));
    });

    it('logs the recovery once and reports the next failure again', async () => {
      prisma.$transaction.mockRejectedValueOnce(new Error('Kafka is down'));
      outboxService.onModuleInit();

      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS * 3);
      expect(log).toHaveBeenCalledTimes(1);

      prisma.$transaction.mockRejectedValueOnce(new Error('Kafka is down again'));
      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS);

      expect(warn).toHaveBeenCalledTimes(2);
      expect(log).toHaveBeenCalledTimes(1);
    });

    it('does not log anything while passes succeed', async () => {
      outboxService.onModuleInit();

      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS * 3);

      expect(warn).not.toHaveBeenCalled();
      expect(log).not.toHaveBeenCalled();
    });

    it('stops before the first pass when the module is destroyed', async () => {
      outboxService.onModuleInit();

      await outboxService.onModuleDestroy();
      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS * 3);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('does not start a new pass when the module is destroyed during a pass', async () => {
      const finishPass = holdPass();
      outboxService.onModuleInit();
      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS);

      const destroying = outboxService.onModuleDestroy();
      finishPass();
      await destroying;
      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS * 3);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('waits for the running pass before the module is destroyed', async () => {
      const finishPass = holdPass();
      outboxService.onModuleInit();
      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS);
      let isDestroyed = false;

      const destroying = outboxService.onModuleDestroy().then(() => {
        isDestroyed = true;
      });
      await jest.advanceTimersByTimeAsync(OUTBOX_POLL_INTERVAL_MS * 3);
      expect(isDestroyed).toBe(false);

      finishPass();
      await destroying;
      expect(isDestroyed).toBe(true);
    });
  });
});
