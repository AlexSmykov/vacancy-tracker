import { Module } from '@nestjs/common';
import { KafkaModule } from '../kafka/kafka.module';
import { MailModule } from '../mail/mail.module';
import { NotificationModule } from '../modules/notification/notification.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule, KafkaModule, MailModule, NotificationModule],
})
export class WorkerModule {}
