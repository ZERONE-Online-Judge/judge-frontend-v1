import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { apiRequest, isPasskeyCeremonyActive } from '@/shared/api/client';
import { isSessionAuthError } from '@/shared/api/errors';
import { mapGeneralSession, SESSION_EXPIRED_EVENT } from './sessionStorage';
import { useSessionStore } from './sessionStore';
import type { GeneralSessionApi } from './types';

// Restore on arrival, focus, and changes in the account setup modal.
export function useSharedLogin(enabled = true) {
  const client = useQueryClient();
  const setSession = useSessionStore((s) => s.setGeneralSession);
  useEffect(() => {
    if (!enabled) return;
    let active = true,
      pending = false,
      enrollmentRefresh = false;
    async function restore() {
      if (!active || pending || document.hidden || isPasskeyCeremonyActive())
        return;
      const before = useSessionStore.getState().generalSession;
      pending = true;
      enrollmentRefresh = false;
      try {
        const data = await apiRequest<GeneralSessionApi>(
          '/auth/general/sso',
          before?.refreshToken ? undefined : before?.accessToken,
          {
            method: 'POST',
            body: JSON.stringify(
              before?.refreshToken
                ? { refresh_token: before.refreshToken }
                : {},
            ),
          },
        );
        const current = useSessionStore.getState().generalSession;
        const session = mapGeneralSession(data);
        // A concurrent API retry may already have saved this shared response.
        // Still finish account-switch cache cleanup in that case.
        const alreadyApplied =
          current?.accessToken === session.accessToken &&
          current.account.email === session.account.email;
        if (
          !active ||
          enrollmentRefresh ||
          (current?.accessToken !== before?.accessToken && !alreadyApplied)
        )
          return;
        if (before && before.account.email !== session.account.email) {
          await client.cancelQueries();
          if (
            !active ||
            enrollmentRefresh ||
            useSessionStore.getState().generalSession?.accessToken !==
              current?.accessToken
          )
            return;
          client.clear();
          useSessionStore.getState().clearSessions();
        }
        setSession(session);
      } catch (error) {
        if (
          active &&
          !enrollmentRefresh &&
          isSessionAuthError(error) &&
          useSessionStore.getState().generalSession?.accessToken ===
            before?.accessToken &&
          before
        ) {
          await client.cancelQueries();
          if (
            !active ||
            enrollmentRefresh ||
            useSessionStore.getState().generalSession?.accessToken !==
              before.accessToken
          )
            return;
          client.clear();
          useSessionStore.getState().clearSessions();
          window.dispatchEvent(
            new window.CustomEvent(SESSION_EXPIRED_EVENT, {
              detail: { requestPath: '/auth/general/sso' },
            }),
          );
        }
      } finally {
        pending = false;
        if (enrollmentRefresh) void restore();
      }
    }
    function refreshAfterEnrollmentChange() {
      enrollmentRefresh = true;
      void restore();
    }
    void restore();
    window.addEventListener('focus', restore);
    window.addEventListener(
      'zoj:handle-enrolled',
      refreshAfterEnrollmentChange,
    );
    window.addEventListener(
      'zoj:handle-session-ended',
      refreshAfterEnrollmentChange,
    );
    document.addEventListener('visibilitychange', restore);
    return () => {
      active = false;
      window.removeEventListener('focus', restore);
      window.removeEventListener(
        'zoj:handle-enrolled',
        refreshAfterEnrollmentChange,
      );
      window.removeEventListener(
        'zoj:handle-session-ended',
        refreshAfterEnrollmentChange,
      );
      document.removeEventListener('visibilitychange', restore);
    };
  }, [client, enabled, setSession]);
}
