import { MainLayoutNavItem } from './main-layout.type';
import { getActiveNavItem } from './main-layout.utils';

const applications: MainLayoutNavItem = {
  label: 'Applications',
  icon: 'list_alt',
  link: ['/', 'application', 'list'],
  root: ['/', 'application'],
};

const board: MainLayoutNavItem = {
  label: 'Board',
  icon: 'view_kanban',
  link: ['/', 'board'],
  root: ['/', 'board'],
};

describe('getActiveNavItem', () => {
  const items = [applications, board];

  it('chooses the item whose page is open', () => {
    expect(getActiveNavItem('/application/list', items)).toBe(applications);
    expect(getActiveNavItem('/board', items)).toBe(board);
  });

  it('keeps the section active on its inner pages', () => {
    expect(getActiveNavItem('/application/application-1', items)).toBe(applications);
    expect(getActiveNavItem('/application/application-1/edit', items)).toBe(applications);
  });

  it('ignores the query and the fragment', () => {
    expect(getActiveNavItem('/board?view=compact#top', items)).toBe(board);
  });

  it('does not match a page that only starts with the same letters', () => {
    expect(getActiveNavItem('/boarding', items)).toBeNull();
    expect(getActiveNavItem('/applications', items)).toBeNull();
  });

  it('chooses nothing outside the sections', () => {
    expect(getActiveNavItem('/', items)).toBeNull();
  });
});
