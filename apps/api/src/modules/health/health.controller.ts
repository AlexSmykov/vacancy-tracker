import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '../../core/swagger/swagger.const';
import {
  HealthStatusType,
  SERVICE_CODES,
  ServiceCode,
  ServiceHealthStatusType,
  toServiceHeartbeatKey,
} from '@vacancy-tracker/core';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { Public } from '../auth/auth.decorator';
import { HEALTH_OUTBOX_MAX_AGE_MS } from './health.const';
import { HealthStatusResponseDto } from './health.dto';
import { toHealthCheckResult } from './health.utils';

@ApiTags(API_TAGS.health)
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @ApiOperation({ summary: 'Check the database, the outbox and the background services' })
  @ApiOkResponse({ type: HealthStatusResponseDto })
  @ApiServiceUnavailableResponse({
    type: HealthStatusResponseDto,
    description: 'At least one part is not ok',
  })
  @Public()
  @Get()
  async getStatus(): Promise<HealthStatusType> {
    const [isDatabaseOk, isOutboxOk, services] = await Promise.all([
      this.isDatabaseOk(),
      this.isOutboxOk(),
      Promise.all(Object.values(SERVICE_CODES).map((service) => this.getServiceStatus(service))),
    ]);

    const isOk =
      isDatabaseOk && isOutboxOk && services.every((service) => service.heartbeat === 'ok');

    const body: HealthStatusType = {
      status: toHealthCheckResult(isOk),
      database: toHealthCheckResult(isDatabaseOk),
      outbox: toHealthCheckResult(isOutboxOk),
      services,
    };

    if (!isOk) {
      throw new ServiceUnavailableException(body);
    }

    return body;
  }

  private async isDatabaseOk(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;

      return true;
    } catch {
      return false;
    }
  }

  private async isOutboxOk(): Promise<boolean> {
    try {
      const stuckEvent = await this.prisma.outboxEvent.findFirst({
        where: {
          sentAt: null,
          createdAt: { lt: new Date(Date.now() - HEALTH_OUTBOX_MAX_AGE_MS) },
        },
        select: { id: true },
      });

      return !stuckEvent;
    } catch {
      return false;
    }
  }

  private async getServiceStatus(service: ServiceCode): Promise<ServiceHealthStatusType> {
    const heartbeat = await this.redis.get(toServiceHeartbeatKey(service));

    return { name: service, heartbeat: toHealthCheckResult(!!heartbeat) };
  }
}
