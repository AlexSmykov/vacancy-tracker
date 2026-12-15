import { APP_ROUTE_PATHS } from './app.link';
import { appRoutes } from './app.routes';
import { MAIN_LAYOUT_NAV_ITEMS } from './components/main-layout/main-layout.consts';

describe('appRoutes', () => {
  const sections = appRoutes.find(({ path }) => path === '')?.children ?? [];

  it('has a separate main route for every section of the menu', () => {
    const paths = sections.filter(({ redirectTo }) => !redirectTo).map(({ path }) => path);

    expect(paths).toEqual(MAIN_LAYOUT_NAV_ITEMS.map(({ root }) => root[1]));
  });

  it('opens the board by default', () => {
    expect(sections.find(({ path }) => path === '')?.redirectTo).toBe(APP_ROUTE_PATHS.board);
  });
});
