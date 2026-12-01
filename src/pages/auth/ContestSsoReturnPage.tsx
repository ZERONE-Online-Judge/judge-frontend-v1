import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { postLoginRedirectPath } from '@/domains/identityAccess/postLoginRedirect';
import { mapGeneralSession } from '@/domains/identityAccess/sessionStorage';
import { useSessionStore } from '@/domains/identityAccess/sessionStore';
import type { GeneralSessionApi } from '@/domains/identityAccess/types';
import { apiRequest } from '@/shared/api/client';
import { isSessionAuthError } from '@/shared/api/errors';
import { centralSsoEnabled } from '@/shared/lib/loginRedirect';
import PageNotice from '@/shared/ui/PageNotice';

export default function ContestSsoReturnPage() {
  const [params] = useSearchParams();
  return centralSsoEnabled() ? (
    <ContestSsoReturn params={params} />
  ) : (
    <Navigate replace to={{ pathname: '/login', search: params.toString() }} />
  );
}

function ContestSsoReturn({ params }: { params: URLSearchParams }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let pending = false;
    let retryOnReturn = false;
    let done = false;

    async function connect() {
      if (!active || done || document.hidden) return;
      if (pending) {
        // A request sent before the tab returned may predate the new login.
        retryOnReturn = true;
        return;
      }
      pending = true;
      retryOnReturn = false;
      setFailed(false);
      const before = useSessionStore.getState().generalSession;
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
        if (!active) return;
        const session = mapGeneralSession(data);
        const canApply = () => {
          const current = useSessionStore.getState().generalSession;
          return (
            active &&
            (current?.accessToken === before?.accessToken ||
              current?.accessToken === session.accessToken)
          );
        };
        if (!canApply()) {
          done = true;
          navigate('/', { replace: true });
          return;
        }
        if (before && before.account.email !== session.account.email) {
          await client.cancelQueries();
          if (!canApply()) {
            if (active) {
              done = true;
              navigate('/', { replace: true });
            }
            return;
          }
          client.clear();
          useSessionStore.getState().clearSessions();
        }
        useSessionStore.getState().setGeneralSession(session);
        done = true;
        navigate(postLoginRedirectPath(session, params), { replace: true });
      } catch (error) {
        if (!active) return;
        if (isSessionAuthError(error)) {
          if (!document.hidden && !retryOnReturn) {
            done = true;
            navigate(`/login?${params}`, { replace: true });
          }
          return;
        }
        setFailed(true);
      } finally {
        pending = false;
        if (retryOnReturn && !done) void connect();
      }
    }

    void connect();
    window.addEventListener('focus', connect);
    window.addEventListener('pageshow', connect);
    document.addEventListener('visibilitychange', connect);
    return () => {
      active = false;
      window.removeEventListener('focus', connect);
      window.removeEventListener('pageshow', connect);
      document.removeEventListener('visibilitychange', connect);
    };
  }, [attempt, client, navigate, params]);

  return (
    <section className="mx-auto w-full max-w-lg px-6 py-16 text-center">
      <PageNotice
        message={
          failed
            ? '로그인 연결을 확인하지 못했습니다.'
            : '계정을 연결하고 있습니다.'
        }
        status={failed ? 'error' : 'loading'}
      />
      {failed && (
        <button
          className="mt-3 text-indigo-700 underline"
          type="button"
          onClick={() => {
            setFailed(false);
            setAttempt((value) => value + 1);
          }}
        >
          다시 시도
        </button>
      )}
    </section>
  );
}
