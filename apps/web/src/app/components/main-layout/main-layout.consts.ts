import { APP_ROUTE_PATHS, getAppRouteLink } from '../../app.link';
import {
  APPLICATION_ROUTE_PATHS,
  getApplicationRouteLink,
} from '../../features/application/application.link';
import { MainLayoutNavItem } from './main-layout.type';

export const MAIN_LAYOUT_COMPACT_QUERY = '(max-width: 900px)';

export const MAIN_LAYOUT_NAV_ITEMS: MainLayoutNavItem[] = [
  {
    label: 'Dashboard',
    icon: 'dashboard',
    link: getAppRouteLink(APP_ROUTE_PATHS.dashboard),
    root: getAppRouteLink(APP_ROUTE_PATHS.dashboard),
  },
  {
    label: 'Applications',
    icon: 'list_alt',
    link: getApplicationRouteLink(APPLICATION_ROUTE_PATHS.list),
    root: getAppRouteLink(APP_ROUTE_PATHS.application),
  },
  {
    label: 'Board',
    icon: 'view_kanban',
    link: getApplicationRouteLink(APPLICATION_ROUTE_PATHS.board),
    root: getApplicationRouteLink(APPLICATION_ROUTE_PATHS.board),
  },
  {
    label: 'API tokens',
    icon: 'key',
    link: getAppRouteLink(APP_ROUTE_PATHS.apiToken),
    root: getAppRouteLink(APP_ROUTE_PATHS.apiToken),
  },
];
