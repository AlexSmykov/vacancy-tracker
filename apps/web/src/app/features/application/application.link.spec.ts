import {
  APPLICATION_ROUTE_PATHS,
  getApplicationFormRouteLink,
  getApplicationRouteLink,
} from './application.link';

describe('application route links', () => {
  it('builds the list and the new application links from the root', () => {
    expect(getApplicationRouteLink(APPLICATION_ROUTE_PATHS.list)).toEqual([
      '/',
      'application',
      'list',
    ]);
    expect(getApplicationRouteLink(APPLICATION_ROUTE_PATHS.new)).toEqual([
      '/',
      'application',
      'new',
    ]);
  });

  it('builds the link to one application by its id', () => {
    expect(getApplicationFormRouteLink('42')).toEqual(['/', 'application', '42']);
  });
});
