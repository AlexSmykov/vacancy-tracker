import { ApplicationStatus } from '@vacancy-tracker/core';
import { Prisma } from '../../generated/prisma/client';

export const DASHBOARD_SELECT = {
  id: true,
  position: true,
  status: true,
  createdAt: true,
  company: { select: { name: true } },
  source: { select: { code: true } },
  rejectReason: { select: { code: true } },
  statusHistories: {
    select: { toStatus: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.ApplicationSelect;

export const DASHBOARD_DEFAULT_TIME_ZONE = 'UTC';
export const DASHBOARD_MAX_DAYS = 365 * 5;

export const DASHBOARD_STAGE_RANKS: Record<ApplicationStatus, number> = {
  found: 0,
  rejected: 0,
  applied: 1,
  interview: 2,
  offer: 3,
};
