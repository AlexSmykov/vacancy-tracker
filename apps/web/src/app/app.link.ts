export const APP_PATH = {
  auth: 'auth',
} as const;

export function getAppRouteLink(...segments: (string | null | undefined)[]): string {
  let link = '';

  for (const segment of segments) {
    if (segment === null || segment === undefined) {
      break;
    }

    link += `/${segment}`;
  }

  return link || '/';
}
