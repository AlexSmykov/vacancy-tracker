import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { KafkaJS } from '@confluentinc/kafka-javascript';
import { APP_EVENT_TOPIC, APP_EVENT_TOPIC_PARTITION_COUNT } from '@vacancy-tracker/core';
import { KAFKA_MESSAGE_TIMEOUT_MS, KAFKA_RECONNECT_DELAY_MS } from './kafka.const';
import { KafkaMessage } from './kafka.type';

@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaService.name);

  private readonly kafka = new KafkaJS.Kafka({
    kafkaJS: {
      brokers: (process.env.KAFKA_BROKERS ?? '').split(','),
      logLevel: KafkaJS.logLevel.NOTHING,
    },
  });

  private producer: KafkaJS.Producer | null = null;
  private timer: NodeJS.Timeout | null = null;
  private isConnected = false;
  private isStopped = false;
  private isOffline = false;

  onModuleInit() {
    void this.connect();
  }

  async onModuleDestroy() {
    this.isStopped = true;

    if (this.timer) {
      clearTimeout(this.timer);
    }

    await this.producer?.disconnect();
  }

  async send(topic: string, messages: KafkaMessage[]): Promise<void> {
    if (!this.producer || !this.isConnected) {
      throw new Error('Kafka producer is not connected');
    }

    await this.producer.send({ topic, messages });
  }

  private async connect(): Promise<void> {
    if (this.isStopped) {
      return;
    }

    const producer = this.kafka.producer({
      kafkaJS: { acks: -1, idempotent: true },
      'message.timeout.ms': KAFKA_MESSAGE_TIMEOUT_MS,
    });
    this.producer = producer;

    try {
      await producer.connect();
      await this.createTopic();

      this.isConnected = true;
      this.isOffline = false;
      this.logger.log('Kafka is connected');
    } catch (error) {
      if (!this.isOffline && !this.isStopped) {
        this.isOffline = true;
        this.logger.warn(`Kafka is unavailable, retrying: ${error}`);
      }

      await producer.disconnect().catch(() => undefined);

      if (!this.isStopped) {
        this.timer = setTimeout(() => void this.connect(), KAFKA_RECONNECT_DELAY_MS);
      }
    }
  }

  private async createTopic(): Promise<void> {
    const admin = this.kafka.admin();

    await admin.connect();

    try {
      await admin.createTopics({
        topics: [
          {
            topic: APP_EVENT_TOPIC,
            numPartitions: APP_EVENT_TOPIC_PARTITION_COUNT,
            replicationFactor: 1,
          },
        ],
      });
    } finally {
      await admin.disconnect();
    }
  }
}
