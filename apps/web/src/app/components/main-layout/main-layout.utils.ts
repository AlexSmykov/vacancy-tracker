import { APP_ROOT } from '../../app.link';
import { MainLayoutNavItem } from './main-layout.type';

function toPath(link: string[]): string {
  return APP_ROOT + link.filter((segment) => segment !== APP_ROOT).join('/');
}

export function getActiveNavItem(
  url: string,
  items: MainLayoutNavItem[],
): MainLayoutNavItem | null {
  const path = url.split(/[?#]/)[0];

  const matches = items.filter((item) => {
    const root = toPath(item.root);

    return path === root || path.startsWith(`${root}/`);
  });

  return matches.reduce<MainLayoutNavItem | null>(
    (best, item) => (best && best.root.length >= item.root.length ? best : item),
    null,
  );
}
