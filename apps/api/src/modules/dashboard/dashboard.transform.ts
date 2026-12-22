import {
  APPLICATION_STATUS_CODES,
  ApplicationRejectCode,
  DASHBOARD_WAITING_DAYS,
  DASHBOARD_WAITING_LIMIT,
  DashboardActivityDto,
  DashboardDto,
  DashboardFunnelDto,
  DashboardRejectReasonDto,
  DashboardSourceDto,
  DashboardStatusDto,
  DashboardWaitingDto,
  DAY_MS,
  Source,
} from '@vacancy-tracker/core';
import { DASHBOARD_MAX_DAYS, DASHBOARD_STAGE_RANKS } from './dashboard.const';
import {
  DashboardApplication,
  DashboardFilter,
  DashboardRow,
  DashboardStage,
} from './dashboard.type';

export function toDashboardDto(
  applications: DashboardApplication[],
  filter: DashboardFilter,
  now: number,
): DashboardDto {
  const { from, to, sourceCodes } = filter;

  const isInPeriod = ({ application }: DashboardRow) => {
    const createdAt = application.createdAt.getTime();

    return (from === null || createdAt >= from) && (to === null || createdAt <= to);
  };

  const isFromSource = ({ application }: DashboardRow) =>
    sourceCodes.length === 0 || sourceCodes.includes(application.source.code as Source);

  const allRows = applications.map(toDashboardRow);
  const periodRows = allRows.filter(isInPeriod);
  const sourceRows = allRows.filter(isFromSource);
  const rows = periodRows.filter(isFromSource);
  const waiting = toWaiting(sourceRows, now);

  return {
    total: rows.length,
    statuses: toStatuses(rows),
    funnel: toFunnel(rows),
    sources: toSources(periodRows, sourceCodes),
    rejectReasons: toRejectReasons(rows),
    activity: toActivity(sourceRows, filter, now),
    waiting: waiting.slice(0, DASHBOARD_WAITING_LIMIT),
    waitingTotal: waiting.length,
  };
}

export function createDayGetter(timeZone: string): (time: number) => number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });

  return (time) => {
    const parts = formatter.formatToParts(time);
    const getPart = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value);

    return Date.UTC(getPart('year'), getPart('month') - 1, getPart('day'));
  };
}

function toDashboardRow(application: DashboardApplication): DashboardRow {
  return {
    application,
    reachedAt: {
      applied: getReachedAt(application, APPLICATION_STATUS_CODES.applied),
      interview: getReachedAt(application, APPLICATION_STATUS_CODES.interview),
      offer: getReachedAt(application, APPLICATION_STATUS_CODES.offer),
    },
  };
}

function getReachedAt(application: DashboardApplication, stage: DashboardStage): number | null {
  const record = application.statusHistories.find(
    (history) => DASHBOARD_STAGE_RANKS[history.toStatus] >= DASHBOARD_STAGE_RANKS[stage],
  );

  return record ? record.createdAt.getTime() : null;
}

function countReached(rows: DashboardRow[], stage: DashboardStage): number {
  return rows.filter(({ reachedAt }) => reachedAt[stage] !== null).length;
}

function toStatuses(rows: DashboardRow[]): DashboardStatusDto[] {
  return Object.values(APPLICATION_STATUS_CODES).map((status) => ({
    status,
    count: rows.filter(({ application }) => application.status === status).length,
  }));
}

function toFunnel(rows: DashboardRow[]): DashboardFunnelDto {
  return {
    applied: countReached(rows, APPLICATION_STATUS_CODES.applied),
    interview: countReached(rows, APPLICATION_STATUS_CODES.interview),
    offer: countReached(rows, APPLICATION_STATUS_CODES.offer),
  };
}

function toSources(rows: DashboardRow[], chosenCodes: Source[]): DashboardSourceDto[] {
  const codes = [
    ...new Set([
      ...rows.map(({ application }) => application.source.code as Source),
      ...chosenCodes,
    ]),
  ];

  return codes
    .map((sourceCode) => {
      const sourceRows = rows.filter(({ application }) => application.source.code === sourceCode);

      return {
        sourceCode,
        total: sourceRows.length,
        applied: countReached(sourceRows, APPLICATION_STATUS_CODES.applied),
        interview: countReached(sourceRows, APPLICATION_STATUS_CODES.interview),
      };
    })
    .sort((a, b) => b.total - a.total || a.sourceCode.localeCompare(b.sourceCode));
}

function toRejectReasons(rows: DashboardRow[]): DashboardRejectReasonDto[] {
  const codes = rows
    .map(({ application }) => application.rejectReason?.code as ApplicationRejectCode | undefined)
    .filter((code): code is ApplicationRejectCode => !!code);

  return [...new Set(codes)]
    .map((rejectReasonCode) => ({
      rejectReasonCode,
      count: codes.filter((code) => code === rejectReasonCode).length,
    }))
    .sort((a, b) => b.count - a.count || a.rejectReasonCode.localeCompare(b.rejectReasonCode));
}

function toActivity(
  rows: DashboardRow[],
  { from, to, timeZone }: DashboardFilter,
  now: number,
): DashboardActivityDto[] {
  const end = Math.min(to ?? now, now);
  const isInPeriod = (time: number | null): time is number =>
    time !== null && (from === null || time >= from) && time <= end;

  const found = rows.map(({ application }) => application.createdAt.getTime()).filter(isInPeriod);
  const applied = rows.map(({ reachedAt }) => reachedAt.applied).filter(isInPeriod);
  const start = from ?? Math.min(end, ...found, ...applied);

  const getDay = createDayGetter(timeZone);
  const firstDay = getDay(Math.max(start, end - (DASHBOARD_MAX_DAYS - 1) * DAY_MS));
  const length = Math.max(0, (getDay(end) - firstDay) / DAY_MS + 1);
  const foundCounts = countValues(found.map(getDay));
  const appliedCounts = countValues(applied.map(getDay));

  return Array.from({ length }, (_, index) => {
    const date = firstDay + index * DAY_MS;

    return {
      date,
      found: foundCounts.get(date) ?? 0,
      applied: appliedCounts.get(date) ?? 0,
    };
  });
}

function countValues(values: number[]): Map<number, number> {
  const counts = new Map<number, number>();

  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }

  return counts;
}

function toWaiting(rows: DashboardRow[], now: number): DashboardWaitingDto[] {
  const border = now - DASHBOARD_WAITING_DAYS * DAY_MS;

  return rows
    .filter(({ application }) => application.status === APPLICATION_STATUS_CODES.applied)
    .map(({ application }) => {
      const lastChange = application.statusHistories[application.statusHistories.length - 1];

      return {
        id: application.id,
        position: application.position,
        companyName: application.company.name,
        appliedAt: (lastChange?.createdAt ?? application.createdAt).getTime(),
      };
    })
    .filter((item) => item.appliedAt <= border)
    .sort((a, b) => a.appliedAt - b.appliedAt);
}
