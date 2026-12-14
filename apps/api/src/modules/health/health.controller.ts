import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { API_TAGS } from '../../core/swagger/swagger.const';
import { HealthStatusType } from '@vacancy-tracker/core';
import { PrismaService } from '../../prisma/prisma.service';
import { Public } from '../auth/auth.decorator';
import { HealthStatusResponseDto } from './health.dto';

@ApiTags(API_TAGS.health)
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @ApiOperation({ summary: 'Check that the API reaches the database' })
  @ApiOkResponse({ type: HealthStatusResponseDto })
  @ApiServiceUnavailableResponse({
    type: HealthStatusResponseDto,
    description: 'The database does not respond',
  })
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
