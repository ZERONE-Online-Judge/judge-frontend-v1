import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import ParticipantPreviewShell from '@/components/contest/ParticipantPreviewShell';
import {
  activateParticipantPreview,
  isParticipantPreviewMode,
} from '@/domains/identityAccess/participantPreview';
import { useSessionStore } from '@/domains/identityAccess/sessionStore';
import type { ReactNode } from 'react';
import ContestEmergencyNotice from '@/components/contest/ContestEmergencyNotice';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import ContestAccessDeniedModal from '@/components/contest/ContestAccessDeniedModal';
import ParticipantAccessBlockedNotice from '@/components/contest/ParticipantAccessBlockedNotice';
import {
  getOperatorContestDashboard,
  getPublicContest,
} from '@/domains/contestAdministration/api';
import {
  canViewContestResource,
  contestAccessPhase,
  contestResourceAccess,
  isContestEnded,
  isScheduleTbd,
} from '@/domains/contestAdministration/logic';
import type { PublicContestDetail } from '@/domains/contestAdministration/types';
import { hasContestAccess } from '@/domains/identityAccess/permissions';
import { contestQueryKeys } from '@/domains/contestRuntime/queryKeys';
import { useContestParticipantSession } from '@/domains/contestRuntime/useContestParticipantSession';
import { ParticipantProblemRestrictionContext } from '@/domains/teamParticipation/restrictions';
import PageNotice from '@/shared/ui/PageNotice';
import { contestLoginPath } from '@/shared/lib/loginRedirect';
import {
  isApiClientError,
  isParticipantAccessBlockedError,
} from '@/shared/api/errors';
import {
  PARTICIPANT_ACCESS_BLOCKED_EVENT,
  type ParticipantAccessBlockedEventDetail,
} from '@/shared/api/participantAccess';

type ContestPageShellProps = {
  children: (detail: PublicContestDetail) => ReactNode;
};

export default function ContestPageShell({ children }: ContestPageShellProps) {
  const { contestId } = useParams();
  const { search } = useLocation();
  const session = useSessionStore((state) => state.generalSession);
  const preview = Boolean(
    contestId && isParticipantPreviewMode(session, contestId, search),
  );
  useEffect(() => {
    if (preview && session && contestId)
      activateParticipantPreview(session, contestId);
  }, [preview, session, contestId]);
  if (contestId && session && preview) {
    return (
      <ParticipantPreviewShell
        contestId={contestId}
        session={session}
        key={`${contestId}:${session.account.email}`}
      >
        {children}
      </ParticipantPreviewShell>
    );
  }
  return <StandardContestPageShell>{children}</StandardContestPageShell>;
}

function StandardContestPageShell({ children }: ContestPageShellProps) {
  const { contestId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const resolvedContestId = contestId ?? '';
  const contestPath = `/contests/${encodeURIComponent(resolvedContestId)}`;
  const path = location.pathname.replace(/\/$/, '');
  const isContestLandingPage =
    path === contestPath ||
    path === `${contestPath}/intro` ||
    path === `${contestPath}/me`;
  const [checkedParticipantAccessKey, setCheckedParticipantAccessKey] =
    useState('');
  const [endBoundaryTick, setEndBoundaryTick] = useState(0);
  const [reportedBlock, setReportedBlock] = useState<
    (ParticipantAccessBlockedEventDetail & { at: number }) | null
  >(null);
  const {
    activeParticipantSession,
    ensureParticipantSession,
    generalSession,
    participantContest,
    token,
  } = useContestParticipantSession(resolvedContestId);
  const contestQuery = useQuery({
    enabled: Boolean(contestId),
    queryKey: [
      ...contestQueryKeys.publicContest(contestId),
      tokenQueryIdentity(token),
    ],
    queryFn: () => getPublicContest(contestId!, token),
    retry: (attempt, error) =>
      !(isApiClientError(error) && [401, 403, 404].includes(error.status)) &&
      attempt < 2,
    refetchInterval: 15_000,
  });
  const operatorToken =
    generalSession?.operatorSession?.accessToken ?? generalSession?.accessToken;
  const loadOperatorIntroduction = Boolean(
    path === `${contestPath}/intro` &&
    operatorToken &&
    hasContestAccess(generalSession, resolvedContestId) &&
    isApiClientError(contestQuery.error) &&
    contestQuery.error.status === 404,
  );
  // Only an explicit overview link can use authenticated operator data when
  // the contest is unavailable through the public API.
  const operatorIntroduction = useQuery<PublicContestDetail>({
    enabled: loadOperatorIntroduction,
    queryKey: [
      'operator-introduction',
      resolvedContestId,
      tokenQueryIdentity(operatorToken),
    ],
    queryFn: async () => {
      const { contest, divisions, participation_counts } =
        await getOperatorContestDashboard(resolvedContestId, operatorToken!);
      return { contest, divisions, ...participation_counts };
    },
    retry: false,
  });
  const operatorIntroductionPending =
    loadOperatorIntroduction && operatorIntroduction.isPending;

  useEffect(() => {
    function report(event: Event) {
      const detail = (event as CustomEvent<ParticipantAccessBlockedEventDetail>)
        .detail;
      if (detail?.contestId === resolvedContestId)
        setReportedBlock({ ...detail, at: Date.now() });
    }
    window.addEventListener(PARTICIPANT_ACCESS_BLOCKED_EVENT, report);
    return () =>
      window.removeEventListener(PARTICIPANT_ACCESS_BLOCKED_EVENT, report);
  }, [resolvedContestId]);

  const participantBlockedError = isParticipantAccessBlockedError(
    contestQuery.error,
  )
    ? contestQuery.error
    : reportedBlock?.contestId === resolvedContestId &&
        contestQuery.dataUpdatedAt <= reportedBlock.at
      ? reportedBlock.error
      : null;

  const detail =
    loadOperatorIntroduction && !operatorIntroduction.isError
      ? operatorIntroduction.data
      : contestQuery.isError
        ? undefined
        : contestQuery.data;
  const contest = detail?.contest;
  const ended = Boolean(contest && isContestEnded(contest));
  const endTime =
    contest && !ended && !isScheduleTbd(contest)
      ? Date.parse(contest.end_at)
      : NaN;
  useEffect(() => {
    if (!Number.isFinite(endTime)) return;
    // An unchanged polling response can keep the same React Query data at end time.
    const delay = Math.min(Math.max(0, endTime - Date.now()), 2_147_483_647);
    const timer = window.setTimeout(
      () => setEndBoundaryTick((tick) => tick + 1),
      delay,
    );
    return () => window.clearTimeout(timer);
  }, [endBoundaryTick, endTime]);
  const hasSessionAccess = Boolean(
    participantContest || activeParticipantSession,
  );
  const hasPublicAfterEndResource = contest
    ? (
        ['problem', 'scoreboard', 'submission', 'board', 'notice'] as const
      ).some((resource) =>
        canViewContestResource(
          contest,
          hasSessionAccess,
          contestResourceAccess(contest, resource),
        ),
      )
    : false;
  const isPublicLiveScoreboard = Boolean(
    contest &&
    path === `${contestPath}/scoreboard` &&
    contestAccessPhase(contest) === 'running' &&
    canViewContestResource(
      contest,
      false,
      contestResourceAccess(contest, 'scoreboard'),
    ),
  );
  const shouldRequireParticipantAccess =
    !isContestLandingPage && !isPublicLiveScoreboard && !ended;
  const hasContestParticipantAccess =
    isContestLandingPage ||
    !generalSession ||
    Boolean(activeParticipantSession) ||
    Boolean(participantContest) ||
    isPublicLiveScoreboard ||
    (!shouldRequireParticipantAccess && hasPublicAfterEndResource);
  const shouldCheckParticipantAccess = Boolean(
    contestId &&
    generalSession &&
    (isContestLandingPage || shouldRequireParticipantAccess),
  );
  const participantAccessCheckKey = [
    contestId ?? 'no-contest',
    generalSession?.account.email ?? 'public',
    isContestLandingPage
      ? 'overview'
      : shouldRequireParticipantAccess
        ? 'required'
        : 'optional',
  ].join(':');
  const hasCheckedParticipantAccess =
    !shouldCheckParticipantAccess ||
    Boolean(participantContest || activeParticipantSession) ||
    checkedParticipantAccessKey === participantAccessCheckKey;
  const isCheckingParticipantAccess =
    shouldCheckParticipantAccess && !hasCheckedParticipantAccess;

  useEffect(() => {
    if (
      !contestId ||
      !generalSession ||
      !(isContestLandingPage || shouldRequireParticipantAccess)
    )
      return;
    if (participantContest || activeParticipantSession) return;
    if (checkedParticipantAccessKey === participantAccessCheckKey) return;

    let cancelled = false;
    const currentCheckKey = participantAccessCheckKey;

    async function checkParticipantAccess() {
      await ensureParticipantSession().catch(() => null);
      if (!cancelled) setCheckedParticipantAccessKey(currentCheckKey);
    }

    void checkParticipantAccess();

    return () => {
      cancelled = true;
    };
  }, [
    activeParticipantSession,
    checkedParticipantAccessKey,
    contestId,
    ensureParticipantSession,
    generalSession,
    isContestLandingPage,
    participantAccessCheckKey,
    participantContest,
    shouldRequireParticipantAccess,
  ]);

  if (!contestId) {
    return (
      <section className="zoj-contest-shell mx-auto grid w-full max-w-[112rem] min-w-0 gap-5 px-4 py-6 font-sans sm:gap-6 sm:px-6 sm:py-8 lg:px-8">
        <PageNotice message="대회 정보를 찾을 수 없습니다." status="error" />
      </section>
    );
  }

  if (participantBlockedError) {
    return (
      <section className="zoj-contest-shell mx-auto grid w-full max-w-[112rem] min-w-0 gap-5 px-4 py-6 font-sans sm:gap-6 sm:px-6 sm:py-8 lg:px-8">
        <ParticipantAccessBlockedNotice
          error={participantBlockedError}
          checking={contestQuery.isFetching}
          onRetry={() => void contestQuery.refetch()}
        />
      </section>
    );
  }

  const accessError =
    isApiClientError(contestQuery.error) &&
    [401, 403, 404].includes(contestQuery.error.status);
  const section = location.pathname.split('/')[3];
  const resourceAccess = contest
    ? section === 'board'
      ? [
          contestResourceAccess(contest, 'notice'),
          contestResourceAccess(contest, 'board'),
        ]
      : section === 'problems'
        ? [contestResourceAccess(contest, 'problem')]
        : section === 'scoreboard'
          ? [contestResourceAccess(contest, 'scoreboard')]
          : section === 'submissions'
            ? [contestResourceAccess(contest, 'submission')]
            : []
    : [];
  const needsParticipantLogin =
    !isContestLandingPage &&
    contest &&
    (shouldRequireParticipantAccess ||
      (!resourceAccess.includes('public') &&
        resourceAccess.includes('participants')));
  if (
    !generalSession &&
    !activeParticipantSession &&
    (accessError || needsParticipantLogin)
  ) {
    return (
      <Navigate
        replace
        to={contestLoginPath(
          contestId,
          `${location.pathname}${location.search}${location.hash}`,
        )}
      />
    );
  }

  return (
    <section className="zoj-contest-shell mx-auto grid w-full max-w-[112rem] min-w-0 gap-5 px-4 py-6 font-sans sm:gap-6 sm:px-6 sm:py-8 lg:px-8">
      {(contestQuery.isLoading || operatorIntroductionPending) && (
        <PageNotice message="대회 정보를 불러오는 중입니다." status="loading" />
      )}
      {contestQuery.isError && !operatorIntroductionPending && !detail && (
        <div className="grid gap-3">
          <PageNotice
            message={
              accessError
                ? '대회를 찾을 수 없거나 현재 계정에 접근 권한이 없습니다. 참가자로 등록된 이메일인지 확인해 주세요.'
                : '대회 정보를 불러오지 못했습니다.'
            }
            status="error"
          />
          {accessError ? (
            <Link
              className="text-sm text-indigo-600 underline underline-offset-4"
              to="/contests"
            >
              대회 목록으로
            </Link>
          ) : null}
        </div>
      )}
      {detail && contest && isCheckingParticipantAccess ? (
        <PageNotice message="참가 권한을 확인하는 중입니다." status="loading" />
      ) : null}

      {detail &&
      contest &&
      !hasContestParticipantAccess &&
      !isCheckingParticipantAccess ? (
        <ContestAccessDeniedModal
          loginTo={
            contestId
              ? contestLoginPath(
                  contestId,
                  `${location.pathname}${location.search}${location.hash}`,
                )
              : undefined
          }
          onClose={() => navigate('/contests', { replace: true })}
        />
      ) : null}

      {detail &&
      contest &&
      hasContestParticipantAccess &&
      !isCheckingParticipantAccess ? (
        <>
          <ContestEmergencyNotice
            contestId={contestId}
            notice={contest.emergency_notice ?? ''}
            template={contest.emergency_notice_template}
            contest={contest}
          />

          <ParticipantProblemRestrictionContext.Provider
            value={ended ? 'none' : detail.problem_restriction}
          >
            {children(detail)}
          </ParticipantProblemRestrictionContext.Provider>
        </>
      ) : null}
    </section>
  );
}
