import { AUTH_ROUTE_PATHS } from './auth.link';
import authRoutes from './auth.routes';

describe('authRoutes', () => {
  const pages = authRoutes[0].children ?? [];

  it('has a page for every auth link', () => {
    const paths = pages.filter(({ redirectTo }) => !redirectTo).map(({ path }) => path);

    expect(paths).toEqual(Object.values(AUTH_ROUTE_PATHS));
  });

  it('opens the login page by default', () => {
    expect(pages.find(({ path }) => path === '')?.redirectTo).toBe(AUTH_ROUTE_PATHS.login);
  });
});
