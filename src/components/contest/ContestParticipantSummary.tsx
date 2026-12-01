import type { ContestScoringMode } from '@/domains/contestAdministration/types';
import { formatScore } from '@/domains/submissionScoreboard/scoring';
import { sortProblemsByCode } from '@/domains/problemManagement/problemCodeOrder';
import { contestTimerState } from '@/domains/contestAdministration/contestTimer';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useContestParticipantSession } from '@/domains/contestRuntime/useContestParticipantSession';
import {
  contestQueryKeys,
  generalSessionQueryIdentity,
  participantSessionQueryIdentity,
} from '@/domains/contestRuntime/queryKeys';
import {
  canViewContestResource,
  contestResourceAccess,
} from '@/domains/contestAdministration/logic';
import type { Contest } from '@/domains/contestAdministration/types';
import type { Problem } from '@/domains/problemManagement/types';
import { getDivisionProblems } from '@/domains/problemManagement/api';
import { getDivisionScoreboard } from '@/domains/submissionScoreboard/api';
import { useClockTick } from '@/shared/hooks/useAutoRefresh';
import useDocumentVisibility from '@/shared/hooks/useDocumentVisibility';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { problemViewRestrictedMessage } from '@/domains/teamParticipation/restrictions';
import { isParticipantProblemViewRestrictedError } from '@/shared/api/errors';
import './ContestParticipantSummary.css';

export default function ContestParticipantSummary({
  contest,
}: {
  contest: Contest;
}) {
  const contestId = contest.contest_id;
  const {
    activeParticipantSession,
    participantContest,
    generalSession,
    ensureParticipantSession,
    divisionId,
    isPreview,
    problemRestriction,
  } = useContestParticipantSession(contestId);
  const now = useClockTick();
  const visible = useDocumentVisibility();
  const phase = contestTimerState(contest, now).phase;
  const started = isPreview || phase === 'running' || phase === 'ended';
  const hasAccess = Boolean(participantContest || activeParticipantSession);
  const scoreboardAllowed =
    !isPreview &&
    started &&
    hasAccess &&
    canViewContestResource(
      contest,
      hasAccess,
      contestResourceAccess(contest, 'scoreboard'),
    );
  const problemsAllowed =
    problemRestriction !== 'view_and_submit' &&
    started &&
    hasAccess &&
    (isPreview ||
      canViewContestResource(
        contest,
        hasAccess,
        contestResourceAccess(contest, 'problem'),
      ));
  const generalIdentity = generalSessionQueryIdentity(generalSession);
  const participantIdentity = participantSessionQueryIdentity(
    activeParticipantSession,
    participantContest,
  );
  const participantContestId =
    activeParticipantSession?.contestId ??
    participantContest?.contest.contest_id;
  const board = useQuery({
    queryKey: contestQueryKeys.scoreboard(
      contestId,
      generalIdentity,
      participantContestId,
      divisionId,
      participantIdentity,
    ),
    enabled: scoreboardAllowed && Boolean(divisionId),
    queryFn: async () => {
      const session = await ensureParticipantSession();
      if (!session) throw new Error('참가자 세션이 필요합니다.');
      // This endpoint always applies the public freeze/release policy on the server.
      return getDivisionScoreboard(
        contestId,
        session.division.division_id,
        session.accessToken,
      );
    },
    refetchInterval: visible ? 5_000 : false,
    refetchIntervalInBackground: false,
  });
  const problems = useQuery({
    queryKey: contestQueryKeys.problems(
      contestId,
      generalIdentity,
      phase === 'ended' ? undefined : participantContestId,
      divisionId,
      participantIdentity,
    ),
    enabled: problemsAllowed && Boolean(divisionId),
    queryFn: async () => {
      const session = await ensureParticipantSession();
      if (!session) throw new Error('참가자 세션이 필요합니다.');
      return getDivisionProblems(
        contestId,
        session.division.division_id,
        session.accessToken,
      );
    },
    refetchInterval: visible ? 5_000 : false,
    refetchIntervalInBackground: false,
  });
  const teamId = participantContest?.team.participant_team_id;
  const teamName =
    activeParticipantSession?.team.team_name ??
    participantContest?.team.team_name;
  const row = board.data?.rows.find((item) =>
    teamId ? item.team_id === teamId : item.team_name === teamName,
  );
  const rank =
    scoreboardAllowed && !board.isError && row && row.is_revealed !== false
      ? row.rank
      : null;
  const list = problemsAllowed && !problems.isError ? problems.data : undefined;
  const ordered = list ? sortProblemsByCode(list) : undefined;
  const emptyMessage =
    problemRestriction === 'view_and_submit' ||
    (phase !== 'ended' &&
      isParticipantProblemViewRestrictedError(problems.error))
      ? problemViewRestrictedMessage
      : !started
        ? '대회 시작 후 표시됩니다.'
        : !problemsAllowed
          ? '문제 공개 후 표시됩니다.'
          : problems.isError
            ? '풀이 현황을 불러오지 못했습니다.'
            : '풀이 현황을 불러오는 중입니다.';
  const rankNote = isPreview
    ? '참가자 미리보기에는 등수가 없습니다.'
    : !started
      ? '대회 시작 후 집계됩니다.'
      : !scoreboardAllowed
        ? '순위 공개 후 표시됩니다.'
        : board.isError
          ? '순위를 불러오지 못했습니다.'
          : row?.is_revealed === false
            ? '결과 공개 대기'
            : board.data?.frozen
              ? '프리즈 순위 기준'
              : board.data
                ? '공개 스코어보드 기준'
                : '순위를 불러오는 중입니다.';
  return (
    <ParticipantSummaryCards
      contestId={contestId}
      scoringMode={contest.scoring_mode}
      publicScore={rank !== null ? row?.total_score : undefined}
      rank={rank}
      rankNote={rankNote}
      problems={ordered}
      emptyMessage={emptyMessage}
    />
  );
}

export function ParticipantSummaryCards({
  contestId,
  scoringMode = 'icpc',
  publicScore,
  rank,
  rankNote,
  problems,
  emptyMessage,
}: {
  contestId: string;
  scoringMode?: ContestScoringMode;
  publicScore?: number;
  rank: number | null;
  rankNote: string;
  problems?: Problem[];
  emptyMessage: string;
}) {
  return (
    <section
      className="contest-participant-summary"
      aria-label="내 팀의 대회 현황"
    >
      <div className="zoj-card contest-participant-rank">
        <h2 className="zoj-contest-card-title">현재 등수</h2>
        <strong>
          {rank !== null ? (
            <>
              {rank}
              <small>위</small>
            </>
          ) : (
            '—'
          )}
        </strong>
        {scoringMode === 'ioi' ? (
          <p className="mb-2 text-sm font-semibold text-slate-700">
            공개 총점 {formatScore(publicScore)}점
          </p>
        ) : null}
        <span>
          {rankNote}
          {scoringMode === 'ioi' ? ' · 문제별 점수는 내 팀의 최신 성적' : ''}
        </span>
      </div>
      <ProblemProgress
        scoringMode={scoringMode}
        problems={problems}
        contestId={contestId}
        emptyMessage={emptyMessage}
      />
    </section>
  );
}
const problemProgressStates = {
  solved: { label: '해결', icon: 'check' },
  attempted: { label: '미해결', icon: 'minus' },
  unattempted: { label: '미시도', icon: 'circle' },
} as const;

function problemProgressState(problem: Problem, showsScores: boolean) {
  if (
    problem.solve_status === 'accepted' ||
    (showsScores && problem.score === (problem.max_score ?? 100))
  ) {
    return 'solved';
  }
  if (
    problem.has_attempted ||
    problem.solve_status === 'wrong' ||
    problem.solve_status === 'partial' ||
    (showsScores && (problem.score ?? 0) > 0)
  ) {
    return 'attempted';
  }
  return 'unattempted';
}

function ProblemProgress({
  problems,
  contestId,
  emptyMessage,
  scoringMode,
}: {
  problems?: Problem[];
  contestId: string;
  emptyMessage: string;
  scoringMode: ContestScoringMode;
}) {
  const showsScores = scoringMode === 'ioi';
  return (
    <div className="zoj-card contest-participant-problems">
      <div className="contest-participant-problems-heading">
        <h2 className="zoj-contest-card-title">문제 현황</h2>
        {problems?.length ? (
          <ul
            className="contest-participant-problem-legend"
            aria-label="문제 상태 범례"
          >
            {Object.entries(problemProgressStates).map(
              ([id, { label, icon }]) => (
                <li key={id} data-status={id}>
                  <InterfaceIcon name={icon} />
                  {label}
                </li>
              ),
            )}
          </ul>
        ) : null}
      </div>
      {problems?.length ? (
        <ul className="contest-participant-problem-list">
          {problems.map((problem) => {
            const state = problemProgressState(problem, showsScores);
            const status = problemProgressStates[state];
            const score = showsScores
              ? `${formatScore(problem.score)}점`
              : null;
            const description = [
              `${problem.problem_code}. ${problem.title}`,
              status.label,
              score,
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <li key={problem.problem_id}>
                <Link
                  to={`/contests/${contestId}/problems/${problem.problem_id}`}
                  data-status={state}
                  title={description}
                  aria-label={description}
                >
                  <InterfaceIcon name={status.icon} />
                  {problem.problem_code}
                  {score ? (
                    <span className="contest-participant-problem-score">
                      {score}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>{problems ? '표시할 문제가 없습니다.' : emptyMessage}</p>
      )}
    </div>
  );
}
