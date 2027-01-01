import InterfaceIcon from '@/components/common/InterfaceIcon';
import HeaderPanel, { HeaderIcon } from '@/components/layout/HeaderPanel';
import ModalDialog, { ModalButton } from '@/shared/ui/ModalDialog';
import { createElement, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import HeaderNotifications from '@/components/layout/HeaderNotifications';
import { headerText } from '@/data/uiText';
import { contestAccessPhase } from '@/domains/contestAdministration/logic';
import type { Contest } from '@/domains/contestAdministration/types';
import { logoutGeneral } from '@/domains/identityAccess/api';
import type { GeneralSession } from '@/domains/identityAccess/types';
import { useSessionStore } from '@/domains/identityAccess/sessionStore';
import { useRefreshGeneralSession } from '@/domains/identityAccess/useRefreshGeneralSession';
import { formatContestMoment } from '@/shared/lib/dateTime';
import PasskeyDialog from '@/components/auth/PasskeyDialog';
import AccountPasswordDialog from '@/components/auth/AccountPasswordDialog';
import {
  centralSsoUrl,
  contestSsoReturnTarget,
  readLoginRedirectTarget,
} from '@/shared/lib/loginRedirect';

type HeaderAuthControlsProps = {
  loginTo: string;
};

type ContestSectionKey = 'running' | 'upcoming' | 'ended';

const accountContestSections: {
  key: ContestSectionKey;
  title: string;
}[] = [
  { key: 'running', title: '진행 중' },
  { key: 'upcoming', title: '참가 예정' },
  { key: 'ended', title: '종료된 대회' },
];

function sectionKeyForContest(contest: Contest): ContestSectionKey {
  const phase = contestAccessPhase(contest);
  if (phase === 'running') return 'running';
  if (phase === 'ended') return 'ended';
  return 'upcoming';
}

function contestSortDate(contest: Contest) {
  const sectionKey = sectionKeyForContest(contest);
  const value = sectionKey === 'ended' ? contest.end_at : contest.start_at;
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function sortContestsByRecentDate<T extends { contest: Contest }>(items: T[]) {
  return [...items].sort(
    (a, b) => contestSortDate(b.contest) - contestSortDate(a.contest),
  );
}

export default function HeaderAuthControls({
  loginTo,
}: HeaderAuthControlsProps) {
  const { pathname, search, hash } = useLocation();
  useRefreshGeneralSession();
  const generalSession = useSessionStore((state) => state.generalSession);

  if (!generalSession) {
    const params = new URL(loginTo, window.location.origin).searchParams;
    const loginUrl = centralSsoUrl(
      'login',
      contestSsoReturnTarget(
        readLoginRedirectTarget(params),
        params.get('contestId'),
      ),
    );
    return createElement('zoj-header-account', {
      'data-zoj-login-url':
        params.get('reason') === 'presentation' ? undefined : loginUrl,
      state: 'signed-out',
      href: loginTo,
    });
  }

  const ssoAccountUrl = centralSsoUrl(
    'account',
    contestSsoReturnTarget(pathname + search + hash),
  );

  return (
    <>
      {ssoAccountUrl &&
        createElement('zoj-admin-shortcut', {
          hidden: true,
          'account-email': generalSession.account.email,
          'session-url': new URL('/api/header-session', ssoAccountUrl).href,
        })}
      {ssoAccountUrl ? (
        createElement('zoj-inbox', {
          'account-email': generalSession.account.email,
        })
      ) : (
        <HeaderNotifications />
      )}
      {ssoAccountUrl ? (
        <SharedAccountControl
          generalSession={generalSession}
          accountUrl={ssoAccountUrl}
        />
      ) : (
        <LegacyAccountControl generalSession={generalSession} />
      )}
    </>
  );
}

type SharedLogoutEvent = CustomEvent<{
  waitUntil: (request: Promise<void>) => void;
}>;

function SharedAccountControl({
  generalSession,
  accountUrl,
}: {
  generalSession: GeneralSession;
  accountUrl: string;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function signOut() {
    const session = useSessionStore.getState().generalSession;
    if (!session) return;

    await logoutGeneral(session.accessToken, session.refreshToken);
    await queryClient.cancelQueries();
    const current = useSessionStore.getState();
    if (
      current.generalSession &&
      current.generalSession.account.email !== session.account.email
    )
      return;

    queryClient.clear();
    current.clearSessions();
    navigate('/', { replace: true });
    window.dispatchEvent(new window.Event('zoj:logout-complete'));
  }

  function onLogout(event: SharedLogoutEvent) {
    if (typeof event.detail?.waitUntil !== 'function') return;
    event.preventDefault();
    event.detail.waitUntil(signOut());
  }

  return createElement('zoj-header-account', {
    state: 'signed-in',
    href: accountUrl,
    'profile-url': new URL('/api/header-session', accountUrl).href,
    handle: generalSession.account.handle || undefined,
    email: generalSession.account.email,
    'onzoj-account-logout': onLogout,
  });
}

function LegacyAccountControl({
  generalSession,
}: {
  generalSession: GeneralSession;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const clearSessions = useSessionStore((state) => state.clearSessions);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [isAccountPanelOpen, setIsAccountPanelOpen] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [isPasskeyOpen, setIsPasskeyOpen] = useState(false);
  const accountEmail = generalSession.account.email;
  const participantContestSections = accountContestSections.map((section) => ({
    ...section,
    contests: sortContestsByRecentDate(
      generalSession.participantContests.filter(
        (item) => sectionKeyForContest(item.contest) === section.key,
      ),
    ),
  }));

  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    let revoked = false;
    try {
      if (generalSession.accessToken) {
        await logoutGeneral(
          generalSession.accessToken,
          generalSession.refreshToken,
        );
        revoked = true;
      }
    } catch {
      // The legacy logout still clears the local session if the server is down.
    }
    setIsAccountPanelOpen(false);
    setIsLogoutConfirmOpen(false);
    await queryClient.cancelQueries();
    queryClient.clear();
    navigate('/', { replace: true });
    clearSessions();
    if (revoked) window.dispatchEvent(new window.Event('zoj:logout-complete'));
  }

  return (
    <>
      <button
        aria-label="내 정보"
        aria-expanded={isAccountPanelOpen}
        aria-haspopup="dialog"
        className="header-action zoj-header__action"
        onClick={() => setIsAccountPanelOpen(true)}
        type="button"
      >
        <HeaderIcon name="user" />
        <span className="header-action-label zoj-header__action-label">
          내 정보
        </span>
      </button>
      {isAccountPanelOpen ? (
        <HeaderPanel
          id="account-panel-title"
          title="내 정보"
          className="header-account-panel"
          description="계정과 로그인 설정을 관리하세요."
          onClose={() => setIsAccountPanelOpen(false)}
          footer={
            <ModalButton
              className="header-account-logout"
              disabled={isLoggingOut}
              onClick={() => {
                setIsLogoutConfirmOpen(true);
              }}
              type="button"
            >
              <HeaderIcon name="logout" />
              <span>
                {isLoggingOut ? headerText.loggingOut : headerText.logout}
              </span>
            </ModalButton>
          }
        >
          <div className="header-profile">
            <span className="header-profile-avatar">
              <HeaderIcon name="user" />
            </span>
            <div>
              <small>로그인한 계정</small>
              <p>{accountEmail}</p>
              {generalSession.account.handle && (
                <small>@{generalSession.account.handle}</small>
              )}
            </div>
          </div>
          <section
            className="header-account-security"
            aria-labelledby="account-security-heading"
          >
            <h3 id="account-security-heading">로그인 및 보안</h3>
            <div className="header-account-security-list">
              <button
                type="button"
                className="header-security-card"
                onClick={() => {
                  setIsAccountPanelOpen(false);
                  setIsPasswordOpen(true);
                }}
              >
                <span className="header-security-icon" aria-hidden="true">
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect x="5" y="10" width="14" height="11" rx="3" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
                  </svg>
                </span>
                <span>
                  <strong>비밀번호 관리</strong>
                  <small>비밀번호 등록 및 변경</small>
                </span>
                <span className="header-security-arrow" aria-hidden="true">
                  <InterfaceIcon name="arrowRight" />
                </span>
              </button>
              <button
                type="button"
                className="header-security-card"
                onClick={() => {
                  setIsAccountPanelOpen(false);
                  setIsPasskeyOpen(true);
                }}
              >
                <span className="header-security-icon" aria-hidden="true">
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="8" cy="9" r="5" />
                    <path d="m11.5 12.5 8 8H22v-3h-3v-3h-3" />
                  </svg>
                </span>
                <span>
                  <strong>패스키 관리</strong>
                  <small>기기로 간편하게 로그인 · 추가 및 삭제</small>
                </span>
                <span className="header-security-arrow" aria-hidden="true">
                  <InterfaceIcon name="arrowRight" />
                </span>
              </button>
            </div>
          </section>
          <section className="header-panel-section header-account-contests">
            <div className="header-section-heading">
              <h3>참가 대회</h3>
              <span>{generalSession.participantContests.length}개</span>
            </div>
            {participantContestSections.map((section) =>
              section.contests.length ? (
                <section className="header-panel-section" key={section.key}>
                  <div
                    className="header-section-heading header-account-phase"
                    data-phase={section.key}
                  >
                    <h4>{section.title}</h4>
                  </div>
                  {section.contests.map((item) => (
                    <Link
                      className="header-contest-card"
                      key={item.contest.contest_id}
                      onClick={() => setIsAccountPanelOpen(false)}
                      to={`/contests/${item.contest.contest_id}`}
                    >
                      <div className="header-account-contest-title">
                        <strong>{item.contest.title}</strong>
                        <InterfaceIcon name="arrowUpRight" />
                      </div>
                      <span>
                        {item.division.name} · {item.team.team_name}
                      </span>
                      <small>
                        {formatContestMoment(item.contest.start_at)} ~{' '}
                        {formatContestMoment(item.contest.end_at)}
                      </small>
                    </Link>
                  ))}
                </section>
              ) : null,
            )}
            {!generalSession.participantContests.length ? (
              <div className="header-empty">
                <span>
                  <HeaderIcon name="contest" />
                </span>
                <strong>참가 중인 대회가 없습니다.</strong>
                <p>대회에 참가자로 등록되면 여기에 표시됩니다.</p>
              </div>
            ) : null}
          </section>
        </HeaderPanel>
      ) : null}
      {isPasskeyOpen && (
        <PasskeyDialog
          key={generalSession.account.email}
          token={generalSession.accessToken}
          email={accountEmail}
          onClose={() => setIsPasskeyOpen(false)}
        />
      )}
      {isPasswordOpen && (
        <AccountPasswordDialog
          mode="set"
          email={accountEmail}
          token={generalSession.accessToken}
          onClose={() => setIsPasswordOpen(false)}
          onDone={() => {
            setIsPasswordOpen(false);
            queryClient.clear();
            clearSessions();
            navigate('/login?password=changed', { replace: true });
          }}
        />
      )}
      {isLogoutConfirmOpen ? (
        <ModalDialog
          titleId="logout-confirm-title"
          title={headerText.logoutConfirmTitle}
          icon={<HeaderIcon name="logout" />}
          onClose={
            isLoggingOut ? undefined : () => setIsLogoutConfirmOpen(false)
          }
          footer={
            <>
              <ModalButton
                disabled={isLoggingOut}
                onClick={() => setIsLogoutConfirmOpen(false)}
              >
                {headerText.logoutCancel}
              </ModalButton>
              <ModalButton
                tone="primary"
                disabled={isLoggingOut}
                onClick={() => void handleLogout()}
              >
                {isLoggingOut
                  ? headerText.loggingOut
                  : headerText.logoutConfirm}
              </ModalButton>
            </>
          }
        >
          <p className="zoj-modal-copy">
            {headerText.logoutConfirmDescription}
          </p>
        </ModalDialog>
      ) : null}
    </>
  );
}
