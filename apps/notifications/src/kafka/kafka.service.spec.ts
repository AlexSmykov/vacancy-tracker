import { Logger } from '@nestjs/common';
import { KafkaService } from './kafka.service';
import { KafkaMessageHandler } from './kafka.type';

const mockConsumer = {
  connect: jest.fn(),
  subscribe: jest.fn(),
  run: jest.fn(),
  disconnect: jest.fn(),
};

const mockAdmin = {
  connect: jest.fn(),
  createTopics: jest.fn(),
  disconnect: jest.fn(),
};

jest.mock('@confluentinc/kafka-javascript', () => ({
  KafkaJS: {
    logLevel: { NOTHING: 0 },
    Kafka: class {
      consumer() {
        return mockConsumer;
      }

      admin() {
        return mockAdmin;
      }
    },
  },
}));

type EachMessage = (payload: {
  partition: number;
  message: { key: Buffer; value: Buffer; offset: string };
}) => Promise<void>;

function toPayload(partition: number, offset: string) {
  return {
    partition,
    message: { key: Buffer.from('key'), value: Buffer.from('value'), offset },
  };
}

describe('KafkaService', () => {
  let kafkaService: KafkaService;
  let handler: jest.MockedFunction<KafkaMessageHandler>;
  let warn: jest.SpyInstance;
  let log: jest.SpyInstance;

  async function connect(): Promise<EachMessage> {
    kafkaService.consume('topic', 'group', handler);
    await jest.advanceTimersByTimeAsync(0);

    return mockConsumer.run.mock.calls[0][0].eachMessage;
  }

  async function fail(eachMessage: EachMessage, partition: number, offset: string): Promise<void> {
    const handling = eachMessage(toPayload(partition, offset)).catch(() => undefined);

    await jest.advanceTimersByTimeAsync(60000);
    await handling;
  }

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);

    mockConsumer.disconnect.mockResolvedValue(undefined);
    handler = jest.fn();
    kafkaService = new KafkaService();
  });

  afterEach(async () => {
    await kafkaService.onModuleDestroy();
    jest.useRealTimers();
    warn.mockRestore();
    log.mockRestore();
  });

  describe('attempt', () => {
    it('is 1 on the first delivery of a message', async () => {
      const eachMessage = await connect();

      await eachMessage(toPayload(0, '5'));

      expect(handler).toHaveBeenCalledWith({ key: 'key', value: 'value' }, 1);
    });

    it('grows while the same message fails', async () => {
      handler.mockRejectedValue(new Error('failed'));
      const eachMessage = await connect();

      await fail(eachMessage, 0, '5');
      await fail(eachMessage, 0, '5');
      await fail(eachMessage, 0, '5');

      expect(handler.mock.calls.map(([, attempt]) => attempt)).toEqual([1, 2, 3]);
    });

    it('starts from 1 for the next message of the partition', async () => {
      handler.mockRejectedValueOnce(new Error('failed')).mockRejectedValueOnce(new Error('failed'));
      const eachMessage = await connect();

      await fail(eachMessage, 0, '5');
      await fail(eachMessage, 0, '5');
      await eachMessage(toPayload(0, '5'));
      await eachMessage(toPayload(0, '6'));

      expect(handler.mock.calls.map(([, attempt]) => attempt)).toEqual([1, 2, 3, 1]);
    });

    it('is counted for each partition on its own', async () => {
      handler.mockRejectedValue(new Error('failed'));
      const eachMessage = await connect();

      await fail(eachMessage, 0, '5');
      await fail(eachMessage, 1, '5');
      await fail(eachMessage, 0, '5');

      expect(handler.mock.calls.map(([, attempt]) => attempt)).toEqual([1, 1, 2]);
    });

    it('fails again after the pause so that Kafka delivers the message once more', async () => {
      const error = new Error('failed');
      handler.mockRejectedValue(error);
      const eachMessage = await connect();
      let isFinished = false;

      const handling = eachMessage(toPayload(0, '5')).catch((thrown) => {
        isFinished = true;

        return thrown;
      });
      await jest.advanceTimersByTimeAsync(2999);

      expect(isFinished).toBe(false);

      await jest.advanceTimersByTimeAsync(1);

      await expect(handling).resolves.toBe(error);
    });
  });

  describe('isHealthy', () => {
    it('is false until the consumer is connected', () => {
      expect(kafkaService.isHealthy()).toBe(false);
    });

    it('is true when the consumer is connected and nothing is being retried', async () => {
      await connect();

      expect(kafkaService.isHealthy()).toBe(true);
    });

    it('is false when Kafka is unavailable', async () => {
      mockConsumer.connect.mockRejectedValue(new Error('Kafka is down'));

      kafkaService.consume('topic', 'group', handler);
      await jest.advanceTimersByTimeAsync(0);

      expect(kafkaService.isHealthy()).toBe(false);
    });

    it('is false while a message is being retried and true again after it is handled', async () => {
      handler.mockRejectedValueOnce(new Error('failed'));
      const eachMessage = await connect();

      await fail(eachMessage, 0, '5');

      expect(kafkaService.isHealthy()).toBe(false);

      await eachMessage(toPayload(0, '5'));

      expect(kafkaService.isHealthy()).toBe(true);
    });
  });

  describe('log', () => {
    it('warns once while the same message keeps failing and reports the recovery', async () => {
      handler
        .mockRejectedValueOnce(new Error('failed'))
        .mockRejectedValueOnce(new Error('failed'))
        .mockResolvedValue(undefined);
      const eachMessage = await connect();
      log.mockClear();

      await fail(eachMessage, 0, '5');
      await fail(eachMessage, 0, '5');

      expect(warn).toHaveBeenCalledTimes(1);
      expect(log).not.toHaveBeenCalled();

      await eachMessage(toPayload(0, '5'));

      expect(log).toHaveBeenCalledTimes(1);
      expect(log).toHaveBeenCalledWith('Kafka message handling is restored');
    });
  });
});
