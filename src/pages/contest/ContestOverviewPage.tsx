import ContestTeamRoster from '@/components/contest/ContestTeamRoster';
import { getParticipantSessionMe } from '@/domains/teamParticipation/api';
import ContestParticipantSummary from '@/components/contest/ContestParticipantSummary';
import ContestPublicOverview from '@/components/contest/ContestPublicOverview';
import ContestProgressStatus from '@/components/contest/ContestProgressStatus';
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageHeading } from '@/components/common/PageLayout';
import ContestPageFrame from '@/components/contest/ContestPageFrame';
import ContestPageNavigation from '@/components/contest/ContestPageNavigation';
import ContestPageShell from '@/components/contest/ContestPageShell';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import NoticeItem from '@/components/ui/NoticeItem';
import { Link, Navigate, useLocation, useMatch } from 'react-router-dom';
import {
  canViewContestResource,
  contestAccessPhase,
  contestResourceAccess,
  contestResourceAccessMessage,
} from '@/domains/contestAdministration/logic';
import type {
  Contest,
  Division,
  PublicContestDetail,
} from '@/domains/contestAdministration/types';
import {
  contestQueryKeys,
  generalSessionQueryIdentity,
  participantSessionQueryIdentity,
} from '@/domains/contestRuntime/queryKeys';
import { useContestParticipantSession } from '@/domains/contestRuntime/useContestParticipantSession';
import { hasContestAccess } from '@/domains/identityAccess/permissions';
import { getContestNotices } from '@/domains/serviceCommunication/api';
import type { ContestNotice } from '@/domains/serviceCommunication/types';
import { formatDateTime } from '@/shared/lib/dateTime';
import PageNotice from '@/shared/ui/PageNotice';

function sortNotices(notices: ContestNotice[]) {
  return [...notices].sort(
    (a, b) =>
      Number(b.emergency) - Number(a.emergency) ||
      Number(b.pinned) - Number(a.pinned) ||
      new Date(b.published_at).getTime() - new Date(a.published_at).getTime(),
  );
}

function noticeBadgeLabel(notice: ContestNotice) {
  const base = notice.pinned ? '고정' : '공지';
  return notice.emergency ? `${base} · 긴급` : base;
}

function NoticePreview({
  boardPath,
  notices,
  isError,
  isLoading,
  unavailableMessage,
}: {
  boardPath: string;
  notices: ContestNotice[];
  isError: boolean;
  isLoading: boolean;
  unavailableMessage?: string;
}) {
  return (
    <section
      className="zoj-overview-notices zoj-card mt-6"
      aria-labelledby="participant-contest-notices"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="zoj-contest-card-title" id="participant-contest-notices">
          공지사항
        </h2>
        {!unavailableMessage ? (
          <Link
            className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700"
            to={`${boardPath}?tab=notices`}
            aria-label="공지사항 전체 보기"
          >
            전체 보기 <InterfaceIcon name="arrowRight" size={14} />
          </Link>
        ) : null}
      </header>
      {notices.length > 0 && !unavailableMessage ? (
        <ul className="divide-y divide-slate-200 border-y border-slate-200">
          {notices.slice(0, 5).map((notice) => (
            <NoticeItem
              key={notice.contest_notice_id}
              date={formatDateTime(notice.published_at)}
              href={`${boardPath}?noticeId=${encodeURIComponent(notice.contest_notice_id)}`}
              label={noticeBadgeLabel(notice)}
              title={notice.title}
              tone={
                notice.emergency
                  ? 'emergency'
                  : notice.pinned
                    ? 'pinned'
                    : 'default'
              }
            />
          ))}
        </ul>
      ) : (
        <div className="border-y border-slate-200">
          {unavailableMessage ? (
            <PageNotice message={unavailableMessage} status="idle" />
          ) : isLoading ? (
            <PageNotice
              message="공지사항을 불러오는 중입니다."
              status="loading"
            />
          ) : isError ? (
            <PageNotice
              message="공지사항을 불러오지 못했습니다."
              status="error"
            />
          ) : (
            <p className="zoj-contest-empty">표시할 공지사항이 없습니다.</p>
          )}
        </div>
      )}
    </section>
  );
}

function ContestOverviewContent({
  contest,
  divisions,
}: {
  contest: Contest;
  divisions: Division[];
}) {
  const {
    activeParticipantSession,
    isPreview,
    ensureParticipantSession,
    generalSession,
    participantContest,
    token,
  } = useContestParticipantSession(contest.contest_id);
  const roster = useQuery({
    queryKey: [
      'participant-roster',
      contest.contest_id,
      participantSessionQueryIdentity(
        activeParticipantSession,
        participantContest,
      ),
    ],
    enabled: Boolean(
      activeParticipantSession &&
      !activeParticipantSession.team.members &&
      !participantContest?.team.members,
    ),
    queryFn: async () => {
      const session = await ensureParticipantSession();
      if (!session) throw new Error('참가자 세션이 필요합니다.');
      return getParticipantSessionMe(contest.contest_id, session.accessToken);
    },
  });
  const noticeAccess = contestResourceAccess(contest, 'notice');
  const hasParticipantAccess = Boolean(
    participantContest || activeParticipantSession,
  );
  const canViewNotices =
    isPreview ||
    contestAccessPhase(contest) !== 'ended' ||
    canViewContestResource(contest, hasParticipantAccess, noticeAccess);
  const noticesQuery = useQuery({
    enabled: canViewNotices,
    queryKey: contestQueryKeys.notices(
      contest.contest_id,
      generalSessionQueryIdentity(generalSession),
      participantContest?.contest.contest_id,
      participantSessionQueryIdentity(
        activeParticipantSession,
        participantContest,
      ),
    ),
    queryFn: async () => {
      const session =
        participantContest ||
        activeParticipantSession ||
        noticeAccess === 'participants'
          ? await ensureParticipantSession()
          : null;
      return getContestNotices(
        contest.contest_id,
        session?.accessToken ?? token,
      );
    },
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
  });
  const notices = useMemo(
    () => sortNotices(noticesQuery.data ?? []),
    [noticesQuery.data],
  );
  const teamName =
    participantContest?.team.team_name ??
    activeParticipantSession?.team.team_name ??
    '팀 정보 없음';
  const memberName =
    participantContest?.member.name ??
    activeParticipantSession?.member.name ??
    generalSession?.account.handle ??
    '로그인 필요';
  const memberEmail =
    participantContest?.member.email ??
    activeParticipantSession?.member.email ??
    generalSession?.account.email ??
    '참가자 이메일';
  const divisionName =
    participantContest?.division.name ??
    activeParticipantSession?.division.name ??
    divisions[0]?.name ??
    'division';

  return (
    <ContestPageFrame>
      <PageHeading
        className="gap-4"
        eyebrow={contest.title}
        title="내 정보"
        variant="contest"
      />

      <ContestPageNavigation contest={contest} contestId={contest.contest_id} />

      <div className="mt-6">
        <ContestProgressStatus contest={contest} />
      </div>

      <ContestTeamRoster
        id="participant-team"
        teamName={teamName}
        divisionName={divisionName}
        members={
          roster.data?.team.members ??
          participantContest?.team.members ??
          activeParticipantSession?.team.members
        }
        currentEmail={memberEmail}
        currentName={memberName}
        currentRole={
          participantContest?.member.role ??
          activeParticipantSession?.member.role
        }
      />

      <ContestParticipantSummary contest={contest} />

      <NoticePreview
        boardPath={`/contests/${contest.contest_id}/board`}
        notices={notices}
        isError={noticesQuery.isError}
        isLoading={noticesQuery.isPending}
        unavailableMessage={
          canViewNotices
            ? undefined
            : contestResourceAccessMessage(
                contest,
                'notice',
                hasParticipantAccess,
              )
        }
      />
    </ContestPageFrame>
  );
}

function ContestOverview({ detail }: { detail: PublicContestDetail }) {
  const { contest, divisions } = detail;
  const { search, hash } = useLocation();
  const isIntroduction = Boolean(useMatch('/contests/:contestId/intro'));
  const isMyInfo = Boolean(useMatch('/contests/:contestId/me'));
  const isDefaultEntry = !isIntroduction && !isMyInfo;
  const {
    participantContest,
    activeParticipantSession,
    generalSession,
    isPreview,
  } = useContestParticipantSession(contest.contest_id);
  const hasParticipantAccess = Boolean(
    participantContest || activeParticipantSession,
  );
  const contestPath = `/contests/${encodeURIComponent(contest.contest_id)}`;
  const isOperator = hasContestAccess(generalSession, contest.contest_id);

  if (isDefaultEntry && hasParticipantAccess) {
    const section = contestAccessPhase(contest) === 'running' ? 'me' : 'intro';
    return (
      <Navigate
        replace
        to={{ pathname: `${contestPath}/${section}`, search, hash }}
      />
    );
  }
  if (
    !isDefaultEntry &&
    !hasParticipantAccess &&
    !(isIntroduction && isOperator)
  ) {
    return <Navigate replace to={{ pathname: contestPath, search, hash }} />;
  }
  if (isMyInfo) {
    return <ContestOverviewContent contest={contest} divisions={divisions} />;
  }
  return (
    <ContestPublicOverview
      detail={detail}
      showOperatorLink={isOperator && !isPreview}
    />
  );
}

export default function ContestOverviewPage() {
  return (
    <ContestPageShell>
      {(detail) => <ContestOverview detail={detail} />}
    </ContestPageShell>
  );
}
