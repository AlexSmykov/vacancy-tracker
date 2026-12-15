import { Injectable } from '@nestjs/common';
import { DashboardDto, DashboardRequestDto } from '@vacancy-tracker/core';
import { PrismaService } from '../../prisma/prisma.service';
import { DASHBOARD_SELECT } from './dashboard.const';
import { toDashboardDto } from './dashboard.transform';
import { toDashboardFilter } from './dashboard.utils';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async search(userId: string, request: DashboardRequestDto): Promise<DashboardDto> {
    const filter = toDashboardFilter(request);
    const applications = await this.prisma.application.findMany({
      where: { userId },
      select: DASHBOARD_SELECT,
    });

    return toDashboardDto(applications, filter, Date.now());
  }
}
