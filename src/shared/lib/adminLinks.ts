export const ADMIN_ORIGIN = 'https://admin.zoj.kr';

export function legacyAdminUrl(pathname: string, search = '', hash = '') {
  const path = pathname.replace(/\/+$/, '');
  const target = new URL(ADMIN_ORIGIN);
  const params = new URLSearchParams(search);
  const view = params.get('view');

  if (path === '/admin/judge') {
    if (view === 'submissions') target.pathname = '/admin/judge/submissions';
    else if (view === 'editor-jobs') target.pathname = '/editor/jobs';
    else target.pathname = '/judge';
    params.delete('view');
  } else if (path === '/admin/audit-logs') {
    if (view === 'access') target.pathname = '/admin/access-logs';
    else if (view === 'email') target.pathname = '/admin/mail-logs';
    else target.pathname = path;
    params.delete('view');
  } else if (path.startsWith('/admin/')) {
    target.pathname = path;
  }
  target.search = params.toString();
  target.hash = hash;
  return target.href;
}
