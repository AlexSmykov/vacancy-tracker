import { ApplicationStatus } from '@vacancy-tracker/core';
import { DashboardPeriod, DashboardPeriodPreset } from './dashboard.type';

export const DASHBOARD_ALL_TIME: DashboardPeriod = { start: null, end: null };

export const DASHBOARD_PERIOD_PRESETS: DashboardPeriodPreset[] = [
  { days: null },
  { days: 365 },
  { days: 90 },
  { days: 30 },
  { days: 7 },
];

export const DASHBOARD_MAX_DAILY_DAYS = 10;
export const DASHBOARD_COMPACT_ACTIVITY = 10;
export const DASHBOARD_DENSE_ACTIVITY = 16;
export const DASHBOARD_ACTIVITY_LABELS = 6;

export const DASHBOARD_STATUS_COLORS: Record<ApplicationStatus, string> = {
  found: 'var(--color-status-found)',
  applied: 'var(--color-status-applied)',
  interview: 'var(--color-status-interview)',
  offer: 'var(--color-status-offer)',
  rejected: 'var(--color-status-rejected)',
};
