import { DashboardPeriod } from '../types';

export const DASHBOARD_WEEK_COUNT = 8;
export const DASHBOARD_WAITING_DAYS = 14;
export const DASHBOARD_WAITING_LIMIT = 5;

export const DASHBOARD_PERIOD_DAYS: Record<DashboardPeriod, number | null> = {
  all: null,
  days90: 90,
  days30: 30,
};
