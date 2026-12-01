export const presentationLoginRoute = '/presentation/login';

export function isPresentationLoginPath(pathname: string, search = '') {
  return (
    /^\/presentation\/login\/*$/i.test(pathname) ||
    (/^\/login\/*$/i.test(pathname) &&
      new URLSearchParams(search).get('reason') === 'presentation')
  );
}

export function isDedicatedPresentationPath(pathname: string, search = '') {
  return (
    isPresentationLoginPath(pathname, search) ||
    /^\/presentation\/contests\/[^/]+\/*$/i.test(pathname)
  );
}
