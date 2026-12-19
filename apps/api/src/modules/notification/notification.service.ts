import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { APP_EVENT_TOPIC, EDITOR_TYPES } from '@vacancy-tracker/core';
import { KafkaService } from '../../kafka/kafka.service';
import { KafkaMessage } from '../../kafka/kafka.type';
import { NOTIFICATION_GROUP_ID } from './notification.const';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../../mail/mail.service';
import { parseAppEventMessage, toNotificationMail } from './notification.utils';

@Injectable()
export class NotificationService implements OnModuleInit {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly kafka: KafkaService,
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  onModuleInit() {
    this.kafka.consume(APP_EVENT_TOPIC, NOTIFICATION_GROUP_ID, (message) => this.handle(message));
  }

  async handle(message: KafkaMessage): Promise<void> {
    const parsedMessage = parseAppEventMessage(message.value);

    if (!parsedMessage) {
      this.logger.warn(`Kafka message is skipped, unknown format: ${message.value}`);

      return;
    }

    if (parsedMessage.payload.editor.type !== EDITOR_TYPES.apiToken) {
      return;
    }

    const user = await this.prisma.user.findUnique({ where: { id: parsedMessage.payload.userId } });

    if (
      !user?.emailNotifications ||
      (await this.prisma.processedEvent.findUnique({ where: { eventId: parsedMessage.id } }))
    ) {
      return;
    }

    await this.mailService.send(toNotificationMail(parsedMessage, user.email));

    await this.prisma.processedEvent.create({
      data: {
        eventId: parsedMessage.id,
      },
    });
  }
}
