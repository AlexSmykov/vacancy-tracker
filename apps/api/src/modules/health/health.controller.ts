import { Controller, Get } from '@nestjs/common';
import { HealthStatus } from '@vacancy-tracker/shared-types';

@Controller('health')
export class HealthController {
  @Get()
  getStatus(): HealthStatus {
    return { status: 'ok' };
  }
}
