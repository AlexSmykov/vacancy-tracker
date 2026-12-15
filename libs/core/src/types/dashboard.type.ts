import { ApplicationStatus } from './application.type';
import { ApplicationRejectCode } from './reject-reason.type';
import { Source } from './source.type';
import { Search } from './search.type';

export type DashboardRequestDto = Pick<Search, 'filters'> & {
  timeZone: string;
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

export type DashboardActivityDto = {
  date: number;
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
  activity: DashboardActivityDto[];
  waiting: DashboardWaitingDto[];
  waitingTotal: number;
};
