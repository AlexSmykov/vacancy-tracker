import { Injectable } from '@nestjs/common';
import { DashboardDto, DashboardRequestDto } from '@vacancy-tracker/core';
import { PrismaService } from '../../prisma/prisma.service';
import { DASHBOARD_SELECT } from './dashboard.const';
import { toDashboardDto } from './dashboard.transform';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string, request: DashboardRequestDto): Promise<DashboardDto> {
    const applications = await this.prisma.application.findMany({
      where: { userId },
      select: DASHBOARD_SELECT,
    });

    return toDashboardDto(applications, request, Date.now());
  }
}
