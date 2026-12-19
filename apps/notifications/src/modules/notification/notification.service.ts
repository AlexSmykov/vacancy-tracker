import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { APP_EVENT_TOPIC, EDITOR_TYPES } from '@vacancy-tracker/core';
import { KafkaService } from '../../kafka/kafka.service';
import { KafkaMessage } from '../../kafka/kafka.type';
import { MailService } from '../../mail/mail.service';
import { RedisService } from '../../redis/redis.service';
import { NOTIFICATION_GROUP_ID, NOTIFICATION_PROCESSED_TTL_SECONDS } from './notification.const';
import { parseAppEventMessage, toNotificationMail, toProcessedKey } from './notification.utils';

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

    await this.mailService.send(toNotificationMail(event));

    await this.redis.setWithTtl(processedKey, NOTIFICATION_PROCESSED_TTL_SECONDS);
  }
}
