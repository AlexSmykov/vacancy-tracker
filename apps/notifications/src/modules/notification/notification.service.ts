import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { APP_EVENT_TOPIC, EDITOR_TYPES } from '@vacancy-tracker/core';
import { KafkaService } from '../../kafka/kafka.service';
import { KafkaMessage } from '../../kafka/kafka.type';
import { MailService } from '../../mail/mail.service';
import { isMailRejected } from '../../mail/mail.utils';
import { RedisService } from '../../redis/redis.service';
import {
  NOTIFICATION_DEAD_LETTER_TOPIC,
  NOTIFICATION_GROUP_ID,
  NOTIFICATION_PROCESSED_TTL_SECONDS,
} from './notification.const';
import {
  parseAppEventMessage,
  toDeadLetterMessage,
  toNotificationMail,
  toProcessedKey,
} from './notification.utils';

@Injectable()
export class NotificationService implements OnModuleInit {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly kafka: KafkaService,
    private readonly redis: RedisService,
    private readonly mailService: MailService,
  ) {}

  onModuleInit() {
    this.kafka.consume(APP_EVENT_TOPIC, NOTIFICATION_GROUP_ID, (message) => this.handle(message));
  }

  async handle(message: KafkaMessage): Promise<void> {
    const event = parseAppEventMessage(message.value);

    if (!event) {
      this.logger.warn(`Kafka message is skipped, unknown format: ${message.value}`);

      return;
    }

    if (event.payload.editor.type !== EDITOR_TYPES.apiToken || !event.payload.emailNotifications) {
      return;
    }

    const processedKey = toProcessedKey(event.id);

    if (await this.redis.exists(processedKey)) {
      return;
    }

    try {
      await this.mailService.send(toNotificationMail(event));

      this.logger.log(`Mail about the event ${event.id} is sent`);
    } catch (error) {
      if (!isMailRejected(error)) {
        throw error;
      }

      await this.kafka.send(NOTIFICATION_DEAD_LETTER_TOPIC, [toDeadLetterMessage(message, error)]);

      this.logger.warn(
        `Mail about the event ${event.id} is rejected with status ${error.status}, the message is moved to the dead letter topic`,
      );
    }

    await this.redis.setWithTtl(processedKey, NOTIFICATION_PROCESSED_TTL_SECONDS);
  }
}
