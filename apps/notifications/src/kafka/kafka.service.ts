import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { KafkaJS } from '@confluentinc/kafka-javascript';
import { APP_EVENT_TOPIC_PARTITION_COUNT } from '@vacancy-tracker/core';
import { KAFKA_MESSAGE_TIMEOUT_MS, KAFKA_RECONNECT_DELAY_MS } from './kafka.const';
import { KafkaMessage, KafkaMessageFailure, KafkaMessageHandler } from './kafka.type';
import { toRetryDelay } from './kafka.utils';

@Injectable()
export class KafkaService implements OnModuleDestroy {
  private readonly logger = new Logger(KafkaService.name);

  private readonly kafka = new KafkaJS.Kafka({
    kafkaJS: {
      brokers: (process.env.KAFKA_BROKERS ?? '').split(','),
      logLevel: KafkaJS.logLevel.NOTHING,
    },
  });

  private readonly consumers = new Set<KafkaJS.Consumer>();
  private readonly timers = new Set<NodeJS.Timeout>();
  private readonly wakeUps = new Set<() => void>();
  private readonly topics = new Set<string>();
  private readonly failures = new Map<number, KafkaMessageFailure>();
  private producer: Promise<KafkaJS.Producer> | null = null;
  private isStopped = false;
  private isOffline = false;
  private isConnected = false;

  async onModuleDestroy() {
    this.isStopped = true;
    this.timers.forEach((timer) => clearTimeout(timer));
    this.wakeUps.forEach((wakeUp) => wakeUp());

    await Promise.all([...this.consumers].map((consumer) => consumer.disconnect()));
    await this.producer?.then((producer) => producer.disconnect()).catch(() => undefined);
  }

  consume(topic: string, groupId: string, handler: KafkaMessageHandler): void {
    void this.connectConsumer(topic, groupId, handler);
  }

  isHealthy(): boolean {
    return this.isConnected && !this.failures.size;
  }

  async send(topic: string, messages: KafkaMessage[]): Promise<void> {
    const producer = await this.getProducer();

    await this.ensureTopic(topic);
    await producer.send({ topic, messages });
  }

  private async connectConsumer(
    topic: string,
    groupId: string,
    handler: KafkaMessageHandler,
  ): Promise<void> {
    if (this.isStopped) {
      return;
    }

    const consumer = this.kafka.consumer({ kafkaJS: { groupId, fromBeginning: true } });
    this.consumers.add(consumer);

    try {
      await this.ensureTopic(topic);
      await consumer.connect();
      await consumer.subscribe({ topic });
      await consumer.run({
        eachMessage: ({ partition, message }) => this.handleMessage(handler, partition, message),
      });

      this.isConnected = true;
      this.isOffline = false;
      this.logger.log(`Kafka consumer "${groupId}" is connected`);
    } catch (error) {
      if (!this.isOffline && !this.isStopped) {
        this.isOffline = true;
        this.logger.warn(`Kafka is unavailable, retrying: ${error}`);
      }

      this.consumers.delete(consumer);
      await consumer.disconnect().catch(() => undefined);

      this.retryLater(() => this.connectConsumer(topic, groupId, handler));
    }
  }

  private async handleMessage(
    handler: KafkaMessageHandler,
    partition: number,
    message: KafkaJS.KafkaMessage,
  ): Promise<void> {
    const failure = this.failures.get(partition);
    const attempt = failure?.offset === message.offset ? failure.count + 1 : 1;

    try {
      await handler(
        {
          key: message.key?.toString() ?? '',
          value: message.value?.toString() ?? '',
        },
        attempt,
      );

      if (this.failures.delete(partition) && !this.failures.size) {
        this.logger.log('Kafka message handling is restored');
      }
    } catch (error) {
      if (!this.failures.size) {
        this.logger.warn(`Kafka message handling failed, retrying: ${error}`);
      }

      this.failures.set(partition, { offset: message.offset, count: attempt });

      await this.sleep(toRetryDelay(attempt));

      throw error;
    }
  }

  private getProducer(): Promise<KafkaJS.Producer> {
    this.producer ??= this.connectProducer().catch((error) => {
      this.producer = null;

      throw error;
    });

    return this.producer;
  }

  private async connectProducer(): Promise<KafkaJS.Producer> {
    const producer = this.kafka.producer({
      kafkaJS: { acks: -1, idempotent: true },
      'message.timeout.ms': KAFKA_MESSAGE_TIMEOUT_MS,
    });

    try {
      await producer.connect();

      return producer;
    } catch (error) {
      await producer.disconnect().catch(() => undefined);

      throw error;
    }
  }

  private async ensureTopic(topic: string): Promise<void> {
    if (this.topics.has(topic)) {
      return;
    }

    const admin = this.kafka.admin();

    await admin.connect();

    try {
      await admin.createTopics({
        topics: [
          {
            topic,
            numPartitions: APP_EVENT_TOPIC_PARTITION_COUNT,
            replicationFactor: 1,
          },
        ],
      });

      this.topics.add(topic);
    } finally {
      await admin.disconnect();
    }
  }

  private sleep(delayMs: number): Promise<void> {
    if (this.isStopped) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const wakeUp = () => {
        clearTimeout(timer);
        this.wakeUps.delete(wakeUp);
        resolve();
      };
      const timer = setTimeout(wakeUp, delayMs);

      this.wakeUps.add(wakeUp);
    });
  }

  private retryLater(connect: () => Promise<void>): void {
    if (this.isStopped) {
      return;
    }

    const timer = setTimeout(() => {
      this.timers.delete(timer);
      void connect();
    }, KAFKA_RECONNECT_DELAY_MS);

    this.timers.add(timer);
  }
}
