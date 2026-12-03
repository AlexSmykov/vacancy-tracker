import { Controller, Get } from '@nestjs/common';
import { HealthStatus } from './health.type';

@Controller('health')
export class HealthController {
  @Get()
  getStatus(): HealthStatus {
    return { status: 'ok' };
  }
}
