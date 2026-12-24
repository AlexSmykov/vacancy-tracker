import { HealthCheckResult } from '@vacancy-tracker/core';

export function toHealthCheckResult(isOk: boolean): HealthCheckResult {
  return isOk ? 'ok' : 'error';
}
