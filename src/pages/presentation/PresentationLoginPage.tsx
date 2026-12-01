import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loginPresentation } from '@/domains/presentationAccess/api';
import {
  normalizePresentationAccount,
  parsePresentationLoginLink,
  parsePresentationLoginTarget,
  presentationLoginPath,
  targetPresentationPath,
  type PresentationLoginLink,
  type PresentationLoginTarget,
} from '@/domains/presentationAccess/loginLink';
import {
  usePresentationSession,
  type PresentationSession,
} from '@/domains/presentationAccess/session';
import { isApiClientError } from '@/shared/api/errors';
import { ModalButton } from '@/shared/ui/ModalDialog';
import PageNotice from '@/shared/ui/PageNotice';

type LoginFailure = { message: string; retryAt: number };

function loginFailure(
  error: unknown,
  invalidAccountMessage: string,
): LoginFailure {
  if (isApiClientError(error) && error.status === 429) {
    const seconds = Number(error.details?.retry_after_seconds);
    return {
      message: '연결 요청이 많습니다. 잠시 후 다시 연결해 주세요.',
      retryAt:
        Date.now() +
        (Number.isFinite(seconds) ? Math.min(3600, Math.max(1, seconds)) : 60) *
          1000,
    };
  }
  if (
    isApiClientError(error) &&
    (error.status === 401 ||
      error.status === 403 ||
      error.code === 'invalid_presentation_account')
  )
    return {
      message: invalidAccountMessage,
      retryAt: 0,
    };
  // Never echo a raw server/network error that might contain the login alias.
  return {
    message: '연결하지 못했습니다. 네트워크를 확인하고 다시 연결해 주세요.',
    retryAt: 0,
  };
}

function isCurrentSession(
  session: PresentationSession | undefined,
  contestId?: string,
) {
  return (
    typeof session?.contest_id === 'string' &&
    Boolean(session.contest_id) &&
    (!contestId || session.contest_id === contestId) &&
    typeof session.access_token === 'string' &&
    Boolean(session.access_token.trim()) &&
    typeof session.expires_at === 'string' &&
    Date.parse(session.expires_at) > Date.now()
  );
}

function useRetrySeconds(retryAt: number) {
  const [now, setNow] = useState(Date.now);
  useLayoutEffect(() => {
    if (!retryAt) return;
    const updateNow = () => setNow(Date.now());
    const initialUpdate = window.setTimeout(updateNow, 0);
    const timer = window.setInterval(updateNow, 1000);
    return () => {
      window.clearTimeout(initialUpdate);
      window.clearInterval(timer);
    };
  }, [retryAt]);
  return Math.max(0, Math.ceil((retryAt - now) / 1000));
}

function PresentationLoginCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="grid min-h-dvh place-items-center bg-slate-950 px-5 py-12 text-slate-900">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl sm:p-8">
        <p className="mb-3 text-sm font-semibold text-violet-600">ZOJ</p>
        <h1 className="mb-3 text-2xl font-bold">{title}</h1>
        {children}
      </div>
    </section>
  );
}

export default function PresentationLoginPage() {
  const location = useLocation();
  const target = parsePresentationLoginTarget(location.search);
  return location.hash ? (
    <AutomaticPresentationLogin target={target} />
  ) : (
    <ManualPresentationLogin key={location.key} target={target} />
  );
}

function ManualPresentationLogin({
  target,
}: {
  target: PresentationLoginTarget | null;
}) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [failure, setFailure] = useState<LoginFailure | null>(null);
  const [pending, setPending] = useState(false);
  const activeRequest = useRef<Promise<PresentationSession> | null>(null);
  const waitSeconds = useRetrySeconds(failure?.retryAt ?? 0);
  useLayoutEffect(
    () => () => {
      activeRequest.current = null;
    },
    [],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (activeRequest.current || waitSeconds > 0) return;
    const account = normalizePresentationAccount(email);
    if (!account) {
      setFailure({
        message:
          '발급받은 프레젠테이션 계정 주소(@score.zoj.kr)를 입력해 주세요.',
        retryAt: 0,
      });
      return;
    }
    setFailure(null);
    setPending(true);
    const request = loginPresentation(account);
    activeRequest.current = request;
    try {
      const session = await request;
      if (activeRequest.current !== request) return;
      if (!isCurrentSession(session))
        throw new Error('Invalid presentation session');
      if (target && session.contest_id !== target.contestId) {
        setFailure({
          message: '이 대회에서 발급한 프레젠테이션 계정으로 로그인해 주세요.',
          retryAt: 0,
        });
        return;
      }
      usePresentationSession.getState().setSession(session);
      navigate(
        targetPresentationPath(
          target ?? { contestId: session.contest_id, divisionIds: [] },
        ),
        { replace: true },
      );
    } catch (error) {
      if (activeRequest.current === request) {
        setFailure(
          loginFailure(
            error,
            '계정 주소와 유효기간을 확인해 주세요. 사용이 중지되었다면 대회 운영자에게 문의해 주세요.',
          ),
        );
      }
    } finally {
      if (activeRequest.current === request) {
        activeRequest.current = null;
        setPending(false);
      }
    }
  }

  return (
    <PresentationLoginCard title="프레젠테이션 로그인">
      <p className="mb-6 text-sm leading-6 text-slate-500">
        대회 운영자가 발급한 계정 주소로 발표 화면을 엽니다.
      </p>
      <form
        className="grid gap-4"
        onSubmit={(event) => void submit(event)}
        noValidate
      >
        <label className="grid gap-2 text-sm font-medium text-slate-700">
          프레젠테이션 계정 주소
          <input
            className="h-11 min-w-0 rounded-lg border border-slate-300 px-3 text-base focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            type="text"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={128}
            disabled={pending}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="계정@score.zoj.kr"
          />
        </label>
        <PageNotice message={failure?.message} status="error" />
        <ModalButton
          tone="primary"
          type="submit"
          disabled={pending || waitSeconds > 0}
        >
          {pending
            ? '연결 중…'
            : waitSeconds > 0
              ? `${waitSeconds}초 후 다시 연결`
              : '발표 화면 열기'}
        </ModalButton>
      </form>
    </PresentationLoginCard>
  );
}

function AutomaticPresentationLogin({
  target,
}: {
  target: PresentationLoginTarget | null;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const link = useMemo(
    () => parsePresentationLoginLink(location.search, location.hash),
    [location.search, location.hash],
  );
  const [attempt, setAttempt] = useState(0);
  const [failure, setFailure] = useState<{
    link: PresentationLoginLink;
    attempt: number;
    value: LoginFailure;
  } | null>(null);
  const request = useRef<{
    link: PresentationLoginLink;
    attempt: number;
    promise: Promise<PresentationSession>;
  } | null>(null);

  useLayoutEffect(() => {
    // Remove even malformed credentials before starting any authentication.
    // Keep the parsed link only in component memory, never router/storage state.
    if (
      window.location.pathname === location.pathname &&
      window.location.search === location.search &&
      window.location.hash === location.hash &&
      location.hash
    )
      window.history.replaceState(
        window.history.state,
        '',
        `${location.pathname}${location.search}`,
      );
    if (!link) return;
    let active = true;
    if (request.current?.link !== link || request.current.attempt !== attempt) {
      // Clear only this tab's old display token. Other operator/participant
      // tabs retain their normal login when a presentation link is opened.
      usePresentationSession.getState().setSession(null);
      request.current = {
        link,
        attempt,
        promise: Promise.resolve().then(() => loginPresentation(link.email)),
      };
    }
    void request.current.promise
      .then((session) => {
        if (!active) return;
        if (!isCurrentSession(session, link.contestId))
          throw new Error('Invalid presentation session');
        usePresentationSession.getState().setSession(session);
        navigate(targetPresentationPath(link), { replace: true });
      })
      .catch((error: unknown) => {
        if (active)
          setFailure({
            link,
            attempt,
            value: loginFailure(
              error,
              '링크가 만료되었거나 사용 중지되었습니다. 운영자에게 새 링크를 받아 주세요.',
            ),
          });
      });
    return () => {
      active = false;
    };
  }, [
    link,
    attempt,
    location.pathname,
    location.search,
    location.hash,
    navigate,
  ]);

  const currentFailure =
    failure?.link === link && failure.attempt === attempt
      ? failure.value
      : null;
  const waitSeconds = useRetrySeconds(currentFailure?.retryAt ?? 0);

  return (
    <PresentationLoginCard title="프레젠테이션 연결">
      <p className="mb-6 text-sm leading-6 text-slate-500">
        전용 계정으로 로그인하고 발표 화면을 엽니다.
      </p>
      <PageNotice
        status={!link || currentFailure ? 'error' : 'loading'}
        message={
          !link
            ? '자동 로그인 링크가 올바르지 않습니다. 운영자에게 링크를 다시 받아 주세요.'
            : (currentFailure?.message ?? '프레젠테이션을 연결하고 있습니다.')
        }
      />
      {(!link || currentFailure) && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {link && (
            <ModalButton
              tone="primary"
              disabled={waitSeconds > 0}
              onClick={() => setAttempt((value) => value + 1)}
            >
              {waitSeconds > 0 ? `${waitSeconds}초 후 다시 연결` : '다시 연결'}
            </ModalButton>
          )}
          <Link
            className="px-2 py-2 text-sm font-medium text-slate-600 underline underline-offset-4"
            to={presentationLoginPath(target)}
            onClick={() => usePresentationSession.getState().setSession(null)}
          >
            계정 주소로 로그인
          </Link>
        </div>
      )}
    </PresentationLoginCard>
  );
}
