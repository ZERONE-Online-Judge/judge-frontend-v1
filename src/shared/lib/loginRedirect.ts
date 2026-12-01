declare const __ZOJ_SSO_ORIGIN__: string | undefined;

export const contestSsoReturnPath = '/sso/return';

export function safeLoginRedirectTarget(value: string | null) {
  if (!value) return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  if (
    value.includes('\\') ||
    [...value].some(
      (char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127,
    )
  )
    return null;
  try {
    const target = new URL(value, 'https://zoj.invalid');
    if (target.origin !== 'https://zoj.invalid') return null;
    const pathname = decodeURIComponent(target.pathname);
    if (
      pathname.startsWith('//') ||
      pathname.includes('\\') ||
      pathname.toLowerCase().startsWith('/login')
    )
      return null;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return null;
  }
}

export function contestLoginPath(contestId: string, nextPath?: string) {
  const search = new URLSearchParams({
    contestId,
  });
  const safeNext = safeLoginRedirectTarget(
    nextPath ?? `/contests/${encodeURIComponent(contestId)}`,
  );
  if (safeNext) search.set('moveTo', safeNext);

  return `/login?${search.toString()}`;
}

export function readLoginRedirectTarget(searchParams: URLSearchParams) {
  function destination(value: string | null) {
    const target = safeLoginRedirectTarget(value);
    if (!target) return null;
    const pathname = decodeURIComponent(target.split(/[?#]/, 1)[0]);
    return pathname.toLowerCase().replace(/\/+$/, '') === contestSsoReturnPath
      ? null
      : target;
  }
  return (
    destination(searchParams.get('moveTo')) ??
    destination(searchParams.get('next'))
  );
}

export function centralSsoOrigin() {
  return typeof __ZOJ_SSO_ORIGIN__ !== 'undefined'
    ? __ZOJ_SSO_ORIGIN__ || null
    : null;
}

export function centralSsoEnabled() {
  return Boolean(centralSsoOrigin());
}

export function centralSsoUrl(
  page: 'login' | 'account',
  value: string | null,
  client: 'contest' | 'editor' = 'contest',
) {
  const origin = centralSsoOrigin();
  if (!origin) return null;
  const target = new URL(`/${page}`, origin);
  target.search = new URLSearchParams({
    client,
    next: safeLoginRedirectTarget(value) ?? '/',
  }).toString();
  return target.href;
}

export function contestSsoReturnTarget(
  value: string | null,
  contestId: string | null = null,
) {
  const params = new URLSearchParams();
  const next = safeLoginRedirectTarget(value);
  if (next) params.set('moveTo', next);
  if (contestId) params.set('contestId', contestId);
  return params.size
    ? `${contestSsoReturnPath}?${params}`
    : contestSsoReturnPath;
}
