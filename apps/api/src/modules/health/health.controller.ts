import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthStatusType } from '@vacancy-tracker/shared-types';
import { PrismaService } from '../../prisma/prisma.service';
import { Public } from '../auth/auth.decorator';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async getStatus(): Promise<HealthStatusType> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;

      return { status: 'ok' };
    } catch {
      const body: HealthStatusType = { status: 'error' };

      throw new ServiceUnavailableException(body);
    }
  }
}
