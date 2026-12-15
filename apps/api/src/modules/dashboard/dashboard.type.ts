import { DashboardFunnelDto, Source } from '@vacancy-tracker/core';
import { Prisma } from '../../generated/prisma/client';
import { DASHBOARD_SELECT } from './dashboard.const';

export type DashboardApplication = Prisma.ApplicationGetPayload<{
  select: typeof DASHBOARD_SELECT;
}>;

export type DashboardFilter = {
  from: number | null;
  to: number | null;
  sourceCodes: Source[];
  timeZone: string;
};

export type DashboardStage = keyof DashboardFunnelDto;

export type DashboardRow = {
  application: DashboardApplication;
  reachedAt: Record<DashboardStage, number | null>;
};
