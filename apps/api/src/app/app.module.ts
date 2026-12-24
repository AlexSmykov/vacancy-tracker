import { Module, ValidationPipe } from '@nestjs/common';
import { HealthModule } from '../modules/health/health.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../modules/auth/auth.module';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { ApplicationModule } from '../modules/application/application.module';
import { CompanyModule } from '../modules/company/company.module';
import { ApiTokenModule } from '../modules/api-token/api-token.module';
import { McpServerModule } from '../modules/mcp-server/mcp-server.module';
import { DashboardModule } from '../modules/dashboard/dashboard.module';
import { RedisModule } from '../redis/redis.module';
import { CacheModule } from '../cache/cache.module';
import { KafkaModule } from '../kafka/kafka.module';
import { OutboxModule } from '../outbox/outbox.module';
import { AccountModule } from '../modules/account/account.module';
import { AppExceptionFilter } from './app.exception-filter';

@Module({
  imports: [
    PrismaModule,
    RedisModule,
    CacheModule,
    KafkaModule,
    OutboxModule,
    HealthModule,
    AuthModule,
    AccountModule,
    ApplicationModule,
    CompanyModule,
    DashboardModule,
    ApiTokenModule,
    McpServerModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true }),
    },
    {
      provide: APP_FILTER,
      useClass: AppExceptionFilter,
    },
  ],
})
export class AppModule {}
