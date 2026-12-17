import { Injectable } from '@nestjs/common';
import { DashboardDto, DashboardRequestDto } from '@vacancy-tracker/core';
import { PrismaService } from '../../prisma/prisma.service';
import { DASHBOARD_SELECT } from './dashboard.const';
import { toDashboardDto } from './dashboard.transform';
import { toDashboardFilter } from './dashboard.utils';
import { CacheService } from '../../cache/cache.service';
import { CACHE_VALUES_KEYS } from '../../cache/cache.const';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
  ) {}

  async search(userId: string, request: DashboardRequestDto): Promise<DashboardDto> {
    return this.cacheService.remember(CACHE_VALUES_KEYS.dashboard, userId, request, async () => {
      const filter = toDashboardFilter(request);
      const applications = await this.prisma.application.findMany({
        where: { userId },
        select: DASHBOARD_SELECT,
      });

      return toDashboardDto(applications, filter, Date.now());
    });
  }
}
