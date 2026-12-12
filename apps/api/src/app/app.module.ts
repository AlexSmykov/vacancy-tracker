import { Module, ValidationPipe } from '@nestjs/common';
import { HealthModule } from '../modules/health/health.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../modules/auth/auth.module';
import { APP_PIPE } from '@nestjs/core';
import { ApplicationModule } from '../modules/application/application.module';
import { CompanyModule } from '../modules/company/company.module';
import { ApiTokenModule } from '../modules/api-token/api-token.module';

@Module({
  imports: [
    PrismaModule,
    HealthModule,
    AuthModule,
    ApplicationModule,
    CompanyModule,
    ApiTokenModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true }),
    },
  ],
})
export class AppModule {}
