import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { KafkaJS } from '@confluentinc/kafka-javascript';
import { APP_EVENT_TOPIC } from '@vacancy-tracker/core';
import { KAFKA_MESSAGE_TIMEOUT_MS, KAFKA_TOPIC_PARTITION_COUNT } from './kafka.const';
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

  private readonly producer = this.kafka.producer({
    kafkaJS: { acks: -1, idempotent: true },
    'message.timeout.ms': KAFKA_MESSAGE_TIMEOUT_MS,
  });

  onModuleInit() {
    this.connect().catch((error) => {
      this.logger.warn(`Kafka is unavailable: ${error.message}`);
    });
  }

  async onModuleDestroy() {
    await this.producer.disconnect();
  }

  async send(topic: string, messages: KafkaMessage[]): Promise<void> {
    await this.producer.send({ topic, messages });
  }

  private async connect(): Promise<void> {
    await this.producer.connect();
    await this.createTopic();

    this.logger.log('Kafka is connected');
  }

  private async createTopic(): Promise<void> {
    const admin = this.kafka.admin();

    await admin.connect();

    try {
      await admin.createTopics({
        topics: [
          {
            topic: APP_EVENT_TOPIC,
            numPartitions: KAFKA_TOPIC_PARTITION_COUNT,
            replicationFactor: 1,
          },
        ],
      });
    } finally {
      await admin.disconnect();
    }
  }
}
