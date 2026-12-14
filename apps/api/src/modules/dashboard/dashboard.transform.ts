import {
  APPLICATION_STATUSES,
  ApplicationRejectCode,
  DASHBOARD_PERIOD_DAYS,
  DASHBOARD_WAITING_DAYS,
  DASHBOARD_WAITING_LIMIT,
  DASHBOARD_WEEK_COUNT,
  DashboardDto,
  DashboardFunnelDto,
  DashboardRejectReasonDto,
  DashboardRequestDto,
  DashboardSourceDto,
  DashboardStatusDto,
  DashboardWaitingDto,
  DashboardWeekDto,
  DAY_MS,
  Source,
  WEEK_MS,
} from '@vacancy-tracker/core';
import { DASHBOARD_STAGE_RANKS } from './dashboard.const';
import { DashboardApplication, DashboardRow, DashboardStage } from './dashboard.type';

export function toDashboardDto(
  applications: DashboardApplication[],
  request: DashboardRequestDto,
  now: number,
): DashboardDto {
  const periodDays = DASHBOARD_PERIOD_DAYS[request.period];
  const periodStart = periodDays === null ? null : now - periodDays * DAY_MS;

  const isInPeriod = ({ application }: DashboardRow) =>
    periodStart === null || application.createdAt.getTime() >= periodStart;

  const isFromSource = ({ application }: DashboardRow) =>
    request.sourceCodes.length === 0 ||
    request.sourceCodes.includes(application.source.code as Source);

  const allRows = applications.map(toDashboardRow);
  const periodRows = allRows.filter(isInPeriod);
  const sourceRows = allRows.filter(isFromSource);
  const rows = periodRows.filter(isFromSource);
  const waiting = toWaiting(sourceRows, now);

  return {
    total: rows.length,
    statuses: toStatuses(rows),
    funnel: toFunnel(rows),
    sources: toSources(periodRows, request.sourceCodes),
    rejectReasons: toRejectReasons(rows),
    weeks: toWeeks(sourceRows, now),
    waiting: waiting.slice(0, DASHBOARD_WAITING_LIMIT),
    waitingTotal: waiting.length,
  };
}

export function getWeekStart(time: number): number {
  const date = new Date(time);
  const daysFromMonday = (date.getUTCDay() + 6) % 7;

  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - daysFromMonday);
}

function toDashboardRow(application: DashboardApplication): DashboardRow {
  return {
    application,
    reachedAt: {
      applied: getReachedAt(application, APPLICATION_STATUSES.applied),
      interview: getReachedAt(application, APPLICATION_STATUSES.interview),
      offer: getReachedAt(application, APPLICATION_STATUSES.offer),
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
  return Object.values(APPLICATION_STATUSES).map((status) => ({
    status,
    count: rows.filter(({ application }) => application.status === status).length,
  }));
}

function toFunnel(rows: DashboardRow[]): DashboardFunnelDto {
  return {
    applied: countReached(rows, APPLICATION_STATUSES.applied),
    interview: countReached(rows, APPLICATION_STATUSES.interview),
    offer: countReached(rows, APPLICATION_STATUSES.offer),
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
        applied: countReached(sourceRows, APPLICATION_STATUSES.applied),
        interview: countReached(sourceRows, APPLICATION_STATUSES.interview),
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

function toWeeks(rows: DashboardRow[], now: number): DashboardWeekDto[] {
  const currentWeekStart = getWeekStart(now);

  return Array.from({ length: DASHBOARD_WEEK_COUNT }, (_, index) => {
    const weekStart = currentWeekStart - (DASHBOARD_WEEK_COUNT - 1 - index) * WEEK_MS;
    const isInWeek = (time: number | null) =>
      time !== null && time >= weekStart && time < weekStart + WEEK_MS;

    return {
      weekStart,
      found: rows.filter(({ application }) => isInWeek(application.createdAt.getTime())).length,
      applied: rows.filter(({ reachedAt }) => isInWeek(reachedAt.applied)).length,
    };
  });
}

function toWaiting(rows: DashboardRow[], now: number): DashboardWaitingDto[] {
  const border = now - DASHBOARD_WAITING_DAYS * DAY_MS;

  return rows
    .filter(({ application }) => application.status === APPLICATION_STATUSES.applied)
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
