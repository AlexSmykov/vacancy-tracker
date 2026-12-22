import {
  DASHBOARD_FILTER_FIELD_CODES,
  DashboardActivityDto,
  DAY_MS,
  FILTER_TYPE_CODES,
  SearchFilter,
  Source,
} from '@vacancy-tracker/core';
import { DASHBOARD_ALL_TIME } from './dashboard.consts';
import { DashboardPeriod } from './dashboard.type';

export function calculateAsPercent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

export function toShareText(percent: number | null, whole: string): string {
  return percent === null ? `No ${whole} yet` : `${percent}% of ${whole}`;
}

export function calculateBarSize(value: number, values: number[]): number {
  const max = Math.max(0, ...values);

  return max > 0 ? (value / max) * 100 : 0;
}

export function getWeekStart(date: number): number {
  const daysFromMonday = (new Date(date).getUTCDay() + 6) % 7;

  return date - daysFromMonday * DAY_MS;
}

export function mergeIntoWeeks(days: DashboardActivityDto[]): DashboardActivityDto[] {
  const weeks = new Map<number, DashboardActivityDto>();

  for (const { date, found, applied } of days) {
    const weekStart = getWeekStart(date);
    const week = weeks.get(weekStart);

    weeks.set(weekStart, {
      date: weekStart,
      found: (week?.found ?? 0) + found,
      applied: (week?.applied ?? 0) + applied,
    });
  }

  return [...weeks.values()];
}

export function toPresetPeriod(days: number | null, today: Date): DashboardPeriod {
  if (days === null) {
    return DASHBOARD_ALL_TIME;
  }

  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();

  return { start: new Date(year, month, day - days + 1), end: new Date(year, month, day) };
}

export function isSamePeriod(first: DashboardPeriod, second: DashboardPeriod): boolean {
  return (
    first.start?.getTime() === second.start?.getTime() &&
    first.end?.getTime() === second.end?.getTime()
  );
}

export function getTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function toDashboardFilters(
  { start, end }: DashboardPeriod,
  sourceCodes: Source[],
): SearchFilter[] {
  const filters: SearchFilter[] = [];

  if (start && end) {
    filters.push({
      field: DASHBOARD_FILTER_FIELD_CODES.createdAt,
      type: FILTER_TYPE_CODES.Range,
      from: start.toISOString(),
      to: toEndOfDay(end).toISOString(),
    });
  }

  if (sourceCodes.length > 0) {
    filters.push({
      field: DASHBOARD_FILTER_FIELD_CODES.source,
      type: FILTER_TYPE_CODES.In,
      values: sourceCodes,
    });
  }

  return filters;
}

function toEndOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}
