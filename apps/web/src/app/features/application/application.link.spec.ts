import {
  APPLICATION_ROUTE_PATHS,
  getApplicationDetailsRouteLink,
  getApplicationFormRouteLink,
  getApplicationRouteLink,
} from './application.link';

describe('application route links', () => {
  it('builds the list, the board and the new application links from the root', () => {
    expect(getApplicationRouteLink(APPLICATION_ROUTE_PATHS.list)).toEqual([
      '/',
      'application',
      'list',
    ]);
    expect(getApplicationRouteLink(APPLICATION_ROUTE_PATHS.board)).toEqual([
      '/',
      'application',
      'board',
    ]);
    expect(getApplicationRouteLink(APPLICATION_ROUTE_PATHS.new)).toEqual([
      '/',
      'application',
      'new',
    ]);
  });

  it('builds the link to one application by its id', () => {
    expect(getApplicationDetailsRouteLink('42')).toEqual(['/', 'application', '42']);
  });

  it('builds the link to the form of one application under its page', () => {
    expect(getApplicationFormRouteLink('42')).toEqual(['/', 'application', '42', 'edit']);
  });
});
