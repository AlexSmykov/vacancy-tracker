import { ApplicationStatus } from './application.type';
import { ApplicationRejectCode } from './reject-reason.type';
import { Source } from './source.type';
import { ObjectValues } from './common.type';
import { DASHBOARD_PERIODS } from '../enums';

export type DashboardPeriod = ObjectValues<typeof DASHBOARD_PERIODS>;

export type DashboardRequestDto = {
  period: DashboardPeriod;
  sourceCodes: Source[];
};

export type DashboardStatusDto = {
  status: ApplicationStatus;
  count: number;
};

export type DashboardFunnelDto = {
  applied: number;
  interview: number;
  offer: number;
};

export type DashboardSourceDto = {
  sourceCode: Source;
  total: number;
  applied: number;
  interview: number;
};

export type DashboardRejectReasonDto = {
  rejectReasonCode: ApplicationRejectCode;
  count: number;
};

export type DashboardWeekDto = {
  weekStart: number;
  found: number;
  applied: number;
};

export type DashboardWaitingDto = {
  id: string;
  position: string;
  companyName: string;
  appliedAt: number;
};

export type DashboardDto = {
  total: number;
  statuses: DashboardStatusDto[];
  funnel: DashboardFunnelDto;
  sources: DashboardSourceDto[];
  rejectReasons: DashboardRejectReasonDto[];
  weeks: DashboardWeekDto[];
  waiting: DashboardWaitingDto[];
  waitingTotal: number;
};
