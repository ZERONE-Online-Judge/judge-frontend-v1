export const PORTAL_ORIGIN = 'https://zoj.kr';

const portalPaths: Record<string, string> = {
  '/about': '/about/',
  '/editor': '/services/editor/',
  '/judge-status': '/judge-status/',
  '/support': '/support/',
  '/support/guide': '/support/guide/',
  '/support/rules': '/support/rules/',
  '/support/help': '/support/help/',
  '/support/privacy': '/support/privacy/',
  '/support/contact': '/support/contact/',
  '/notices': '/notices/',
};

export const legacyPortalRoutes = [
  ...Object.keys(portalPaths),
  '/notices/:noticeId',
];

export function legacyPortalUrl(pathname: string, search = '', hash = '') {
  const path = pathname.replace(/\/+$/, '');
  const key = path.toLowerCase();
  const params = new URLSearchParams(search);
  const noticeId =
    /^\/notices\/([A-Za-z0-9_-]+)$/i.exec(path)?.[1] ??
    (key === '/notices' ? params.get('noticeId') : null);
  const supportTab = key === '/support' ? params.get('tab') : null;
  const destination =
    noticeId && /^[A-Za-z0-9_-]+$/.test(noticeId)
      ? `/notices/${noticeId}/`
      : (supportTab && portalPaths[`/support/${supportTab}`]) ||
        portalPaths[key];
  return typeof destination === 'string'
    ? `${PORTAL_ORIGIN}${destination}${search}${hash}`
    : null;
}
