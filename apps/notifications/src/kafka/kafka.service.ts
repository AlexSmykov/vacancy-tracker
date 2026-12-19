import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { KafkaJS } from '@confluentinc/kafka-javascript';
import { APP_EVENT_TOPIC_PARTITION_COUNT } from '@vacancy-tracker/core';
import { KAFKA_HANDLER_RETRY_DELAY_MS, KAFKA_RECONNECT_DELAY_MS } from './kafka.const';
import { KafkaMessageHandler } from './kafka.type';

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
  private isStopped = false;
  private isOffline = false;
  private isHandlerFailing = false;

  async onModuleDestroy() {
    this.isStopped = true;
    this.timers.forEach((timer) => clearTimeout(timer));

    await Promise.all([...this.consumers].map((consumer) => consumer.disconnect()));
  }

  consume(topic: string, groupId: string, handler: KafkaMessageHandler): void {
    void this.connect(topic, groupId, handler);
  }

  private async connect(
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
      await this.createTopic(topic);
      await consumer.connect();
      await consumer.subscribe({ topic });
      await consumer.run({
        eachMessage: ({ message }) => this.handleMessage(handler, message),
      });

      this.isOffline = false;
      this.logger.log(`Kafka consumer "${groupId}" is connected`);
    } catch (error) {
      if (!this.isOffline && !this.isStopped) {
        this.isOffline = true;
        this.logger.warn(`Kafka is unavailable, retrying: ${error}`);
      }

      this.consumers.delete(consumer);
      await consumer.disconnect().catch(() => undefined);

      this.retryLater(() => this.connect(topic, groupId, handler));
    }
  }

  private async handleMessage(
    handler: KafkaMessageHandler,
    message: KafkaJS.KafkaMessage,
  ): Promise<void> {
    try {
      await handler({
        key: message.key?.toString() ?? '',
        value: message.value?.toString() ?? '',
      });

      this.isHandlerFailing = false;
    } catch (error) {
      if (!this.isHandlerFailing) {
        this.isHandlerFailing = true;
        this.logger.warn(`Kafka message handling failed, retrying: ${error}`);
      }

      await new Promise((resolve) => setTimeout(resolve, KAFKA_HANDLER_RETRY_DELAY_MS));

      throw error;
    }
  }

  private async createTopic(topic: string): Promise<void> {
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
    } finally {
      await admin.disconnect();
    }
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
