import { ObjectValues } from '@vacancy-tracker/core';
import { APP_ROUTE_PATHS, getAppRouteLink } from '../../app.link';

export const APPLICATION_ROUTE_PATHS = {
  list: 'list',
  board: 'board',
  new: 'new',
} as const;

export const APPLICATION_ROUTE_ID = 'applicationId';
export const APPLICATION_EDIT_PATH = 'edit';

export function getApplicationRouteLink(
  route: ObjectValues<typeof APPLICATION_ROUTE_PATHS>,
): string[] {
  return [...getAppRouteLink(APP_ROUTE_PATHS.application), route];
}

export function getApplicationDetailsRouteLink(id: string): string[] {
  return [...getAppRouteLink(APP_ROUTE_PATHS.application), id];
}

export function getApplicationFormRouteLink(id: string): string[] {
  return [...getApplicationDetailsRouteLink(id), APPLICATION_EDIT_PATH];
}
