import { getAppRouteLink } from '../../app.link';
import { AUTH_PATH, getAuthRouteLink } from './auth.link';

describe('route links', () => {
  it('builds the home link without segments', () => {
    expect(getAppRouteLink()).toBe('/');
  });

  it('joins segments and stops at the first missing one', () => {
    expect(getAppRouteLink('applications', '42')).toBe('/applications/42');
    expect(getAppRouteLink('applications', undefined, 'history')).toBe('/applications');
  });

  it('builds auth links from the root', () => {
    expect(getAuthRouteLink()).toBe('/auth');
    expect(getAuthRouteLink(AUTH_PATH.login)).toBe('/auth/login');
    expect(getAuthRouteLink(AUTH_PATH.register)).toBe('/auth/register');
  });
});
