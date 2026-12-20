import { ObjectValues } from '@vacancy-tracker/core';

export const APP_ROOT = '/';

export const APP_ROUTE_PATHS = {
  auth: 'auth',
  dashboard: 'dashboard',
  application: 'application',
  board: 'board',
  apiToken: 'token',
  profile: 'profile',
} as const;

export function getAppRouteLink(route?: ObjectValues<typeof APP_ROUTE_PATHS>): string[] {
  return route ? [APP_ROOT, route] : [APP_ROOT];
}
