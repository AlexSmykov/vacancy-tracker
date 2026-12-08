import { Module, ValidationPipe } from '@nestjs/common';
import { HealthModule } from '../modules/health/health.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../modules/auth/auth.module';
import { APP_PIPE } from '@nestjs/core';
import { ApplicationModule } from '../modules/application/application.module';
import { CompanyModule } from '../modules/company/company.module';

@Module({
  imports: [PrismaModule, HealthModule, AuthModule, ApplicationModule, CompanyModule],
  controllers: [],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true }),
    },
  ],
})
export class AppModule {}
