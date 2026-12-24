import { ObjectValues } from './common.type';
import { SERVICE_CODES } from '../enums';

export type HealthCheckResult = 'ok' | 'error';

export type ServiceCode = ObjectValues<typeof SERVICE_CODES>;

export type ServiceHealthStatusType = {
  name: ServiceCode;
  heartbeat: HealthCheckResult;
};

export type HealthStatusType = {
  status: HealthCheckResult;
  database: HealthCheckResult;
  outbox: HealthCheckResult;
  services: ServiceHealthStatusType[];
};
