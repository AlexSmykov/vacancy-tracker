import { APP_PATH, getAppRouteLink } from '../../app.link';
import { ObjectValues } from '../../core/types/core.types';

export const AUTH_PATH = {
  login: 'login',
  register: 'register',
} as const;

export function getAuthRouteLink(path?: ObjectValues<typeof AUTH_PATH>): string {
  return getAppRouteLink(APP_PATH.auth, path);
}
