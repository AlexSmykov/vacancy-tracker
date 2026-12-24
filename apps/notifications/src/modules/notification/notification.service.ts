import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { APP_EVENT_TOPIC, SERVICE_CODES, toServiceHeartbeatKey } from '@vacancy-tracker/core';
import { KafkaService } from '../../kafka/kafka.service';
import { KafkaMessage } from '../../kafka/kafka.type';
import { MailService } from '../../mail/mail.service';
import { isMailRejected } from '../../mail/mail.utils';
import { RedisService } from '../../redis/redis.service';
import {
  NOTIFICATION_DEAD_LETTER_TOPIC,
  NOTIFICATION_GROUP_ID,
  NOTIFICATION_HEARTBEAT_INTERVAL_MS,
  NOTIFICATION_HEARTBEAT_TTL_SECONDS,
  NOTIFICATION_MAX_ATTEMPTS,
  NOTIFICATION_PROCESSED_TTL_SECONDS,
} from './notification.const';
import {
  parseAppEventMessage,
  toDeadLetterMessage,
  toMail,
  toProcessedKey,
} from './notification.utils';

@Injectable()
export class NotificationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationService.name);

  private heartbeatTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly kafka: KafkaService,
    private readonly redis: RedisService,
    private readonly mailService: MailService,
  ) {}

  onModuleInit() {
    this.kafka.consume(APP_EVENT_TOPIC, NOTIFICATION_GROUP_ID, (message, attempt) =>
      this.handle(message, attempt),
    );

    this.heartbeatTimer = setInterval(() => void this.beat(), NOTIFICATION_HEARTBEAT_INTERVAL_MS);
  }

  onModuleDestroy() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
    }
  }

  async handle(message: KafkaMessage, attempt = 1): Promise<void> {
    const event = parseAppEventMessage(message.value);

    if (!event) {
      this.logger.warn(`Kafka message is skipped, unknown format: ${message.value}`);

      return;
    }

    const mail = toMail(event);

    if (!mail) {
      return;
    }

    const processedKey = toProcessedKey(event.id);

    if (await this.redis.exists(processedKey)) {
      return;
    }

    try {
      await this.mailService.send(mail);

      this.logger.log(`Mail about the event ${event.id} is sent`);
    } catch (error) {
      const isRejected = isMailRejected(error);

      if (!isRejected && attempt < NOTIFICATION_MAX_ATTEMPTS) {
        throw error;
      }

      await this.kafka.send(NOTIFICATION_DEAD_LETTER_TOPIC, [toDeadLetterMessage(message, error)]);

      const reason = isRejected
        ? `is rejected with status ${error.status}`
        : `is not sent after ${attempt} attempts`;
      const report = `Mail about the event ${event.id} ${reason}, the message is moved to the dead letter topic`;

      this.logger.warn(report);
      Sentry.captureMessage(report, {
        level: 'warning',
        fingerprint: [NOTIFICATION_DEAD_LETTER_TOPIC, event.id],
      });
    }

    await this.redis.setWithTtl(processedKey, NOTIFICATION_PROCESSED_TTL_SECONDS);
  }

  private async beat(): Promise<void> {
    if (!this.kafka.isHealthy()) {
      return;
    }

    await this.redis
      .setWithTtl(
        toServiceHeartbeatKey(SERVICE_CODES.notifications),
        NOTIFICATION_HEARTBEAT_TTL_SECONDS,
      )
      .catch(() => undefined);
  }
}
