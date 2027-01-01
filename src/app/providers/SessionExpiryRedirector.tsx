import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSessionStore } from '@/domains/identityAccess/sessionStore';
import { isDedicatedPresentationPath } from '@/domains/presentationAccess/paths';
import {
  SESSION_EXPIRED_EVENT,
  type SessionExpiredEventDetail,
} from '@/domains/identityAccess/sessionStorage';
import {
  readLoginRedirectTarget,
  safeLoginRedirectTarget,
} from '@/shared/lib/loginRedirect';

function loginRedirectPath(currentPath: string) {
  let target = safeLoginRedirectTarget(currentPath);
  // Editor logout can invalidate a token still cached on the ZOJ origin.
  // Re-authentication must keep the destination already carried by /login.
  if (!target && /^\/login\/?(?:[?#]|$)/i.test(currentPath)) {
    try {
      const login = new URL(currentPath, 'https://zoj.invalid');
      target = readLoginRedirectTarget(login.searchParams);
    } catch {
      // An invalid destination must never turn into a redirect loop.
    }
  }
  const search = new URLSearchParams({ reason: 'session' });
  if (target) search.set('moveTo', target);
  return `/login?${search.toString()}`;
}

export default function SessionExpiryRedirector() {
  const location = useLocation();
  const navigate = useNavigate();
  const presentationOnly = isDedicatedPresentationPath(
    location.pathname,
    location.search,
  );
  const [expiredPath, setExpiredPath] = useState<string | null>(null);

  useEffect(() => {
    if (presentationOnly) return;
    function onSessionExpired(event: Event) {
      if (document.querySelector('.zoj-account-suspension[open]')) return;
      const detail = (event as CustomEvent<SessionExpiredEventDetail>).detail;
      const currentPath =
        detail?.currentPath ??
        `${location.pathname}${location.search}${location.hash}`;

      setExpiredPath((previous) => previous ?? currentPath);
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    const unsubscribe = useSessionStore.subscribe((current, previous) => {
      const token = current.generalSession?.accessToken;
      if (token && token !== previous.generalSession?.accessToken)
        setExpiredPath(null);
    });
    const onSuspended = () => setExpiredPath(null);
    window.addEventListener('zoj:account-suspended', onSuspended);
    return () => {
      unsubscribe();
      window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
      window.removeEventListener('zoj:account-suspended', onSuspended);
    };
  }, [location.hash, location.pathname, location.search, presentationOnly]);

  useEffect(() => {
    if (presentationOnly || expiredPath === null) return;
    function leave(to: string) {
      navigate(to, { replace: true });
      setExpiredPath(null);
    }
    window.dispatchEvent(
      new window.CustomEvent('zoj:session-lost', {
        detail: {
          onHome: () => leave('/'),
          onLogin: () => leave(loginRedirectPath(expiredPath)),
        },
      }),
    );
    return () => {
      window.dispatchEvent(new window.Event('zoj:session-restored'));
    };
  }, [expiredPath, navigate, presentationOnly]);

  return null;
}
