import { ObjectValues } from '@vacancy-tracker/core';
import { APP_ROUTE_PATHS, getAppRouteLink } from '../../app.link';

export const AUTH_ROUTE_PATHS = {
  login: 'login',
  register: 'register',
  forgotPassword: 'forgot-password',
  resetPassword: 'reset-password',
} as const;

export function getAuthRouteLink(route: ObjectValues<typeof AUTH_ROUTE_PATHS>): string[] {
  return [...getAppRouteLink(APP_ROUTE_PATHS.auth), route];
}
