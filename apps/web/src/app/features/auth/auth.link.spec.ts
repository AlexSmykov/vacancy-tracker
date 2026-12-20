import { APP_ROUTE_PATHS, getAppRouteLink } from '../../app.link';
import { AUTH_ROUTE_PATHS, getAuthRouteLink } from './auth.link';

describe('route links', () => {
  it('builds the home link without a route', () => {
    expect(getAppRouteLink()).toEqual(['/']);
  });

  it('builds app links from the root', () => {
    expect(getAppRouteLink(APP_ROUTE_PATHS.application)).toEqual(['/', 'application']);
  });

  it('builds auth links from the root', () => {
    expect(getAuthRouteLink(AUTH_ROUTE_PATHS.login)).toEqual(['/', 'auth', 'login']);
    expect(getAuthRouteLink(AUTH_ROUTE_PATHS.register)).toEqual(['/', 'auth', 'register']);
    expect(getAuthRouteLink(AUTH_ROUTE_PATHS.forgotPassword)).toEqual([
      '/',
      'auth',
      'forgot-password',
    ]);
    expect(getAuthRouteLink(AUTH_ROUTE_PATHS.resetPassword)).toEqual([
      '/',
      'auth',
      'reset-password',
    ]);
  });
});
