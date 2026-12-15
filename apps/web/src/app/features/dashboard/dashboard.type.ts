export type DashboardPeriod = {
  start: Date | null;
  end: Date | null;
};

export type DashboardPeriodPreset = {
  days: number | null;
};

export type DashboardMetric = {
  label: string;
  value: number;
  hint: string;
};

export type DashboardBar = {
  code: string;
  label: string;
  value: number;
  color: string;
};
