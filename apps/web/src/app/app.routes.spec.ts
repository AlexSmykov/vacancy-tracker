import { APP_ROUTE_PATHS } from './app.link';
import { appRoutes } from './app.routes';
import { MAIN_LAYOUT_NAV_ITEMS } from './components/main-layout/main-layout.consts';
import { authGuard, guestGuard } from './features/auth/auth.guards';

describe('appRoutes', () => {
  const rootRoutes = appRoutes.filter(({ path }) => path === '');
  const sections = rootRoutes[0]?.children ?? [];

  it('has a separate main route for every section of the menu and for the profile', () => {
    const paths = sections.filter(({ redirectTo }) => !redirectTo).map(({ path }) => path);

    expect(paths).toEqual([
      ...MAIN_LAYOUT_NAV_ITEMS.map(({ root }) => root[1]),
      APP_ROUTE_PATHS.profile,
      '**',
    ]);
  });

  it('keeps the not found page last, so it catches only unknown addresses', () => {
    expect(sections.at(-1)?.path).toBe('**');
    expect(sections.at(-1)?.redirectTo).toBeUndefined();
    expect(appRoutes.some(({ path }) => path === '**')).toBe(false);
  });

  it('opens the board by default', () => {
    expect(sections.find(({ path }) => path === '')?.redirectTo).toBe(APP_ROUTE_PATHS.board);
  });

  it('opens the auth pages only for guests', () => {
    const auth = appRoutes.find(({ path }) => path === APP_ROUTE_PATHS.auth);

    expect(auth?.canActivate).toEqual([guestGuard]);
  });

  it('opens every page outside the auth section only with a session', () => {
    expect(rootRoutes).toHaveLength(1);
    expect(rootRoutes[0].canActivate).toEqual([authGuard]);
  });
});
