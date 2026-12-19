import { Module } from '@nestjs/common';
import { KafkaModule } from '../kafka/kafka.module';
import { MailModule } from '../mail/mail.module';
import { NotificationModule } from '../modules/notification/notification.module';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [KafkaModule, RedisModule, MailModule, NotificationModule],
})
export class AppModule {}
