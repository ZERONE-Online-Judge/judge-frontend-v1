import { useQuery } from '@tanstack/react-query';
import type { ContestScoringMode } from '@/domains/contestAdministration/types';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { formatScore } from '@/domains/submissionScoreboard/scoring';
import type { ScoreboardRow } from '@/domains/submissionScoreboard/types';
import { getParticipantTeam } from '@/domains/teamParticipation/api';
import ModalDialog from '@/shared/ui/ModalDialog';
import PageNotice from '@/shared/ui/PageNotice';
import ParticipantTeamRoster from './ParticipantTeamRoster';

export default function ScoreboardTeamDialog({
  canReadRoster,
  contestId,
  divisionName,
  onClose,
  row,
  scoringMode,
  teamId,
  token,
}: {
  canReadRoster: boolean;
  contestId: string;
  divisionName?: string | null;
  onClose: () => void;
  row: ScoreboardRow;
  scoringMode?: ContestScoringMode;
  teamId: string;
  token: string;
}) {
  const roster = useQuery({
    enabled: canReadRoster,
    queryKey: [
      'operator',
      'participants',
      contestId,
      tokenQueryIdentity(token),
      teamId,
    ],
    queryFn: () => getParticipantTeam(contestId, teamId, token),
  });
  const team = roster.data;
  const points = scoringMode === 'ioi';
  const stats = [
    {
      label: row.rank_is_final === false ? '프리즈 순위' : '순위',
      value: `${row.rank.toLocaleString('ko-KR')}위`,
    },
    points
      ? {
          label: '총점',
          value:
            row.total_score == null ? '—' : `${formatScore(row.total_score)}점`,
        }
      : {
          label: '해결 문제',
          value: `${row.solved.toLocaleString('ko-KR')}개`,
        },
    {
      label: '제출 횟수',
      value:
        row.submission_count == null
          ? '—'
          : `${row.submission_count.toLocaleString('ko-KR')}회`,
    },
  ];

  return (
    <ModalDialog
      description={canReadRoster ? undefined : divisionName}
      eyebrow="팀 정보"
      onClose={onClose}
      size={canReadRoster ? 'lg' : 'sm'}
      title={row.team_name}
    >
      <div className="space-y-4">
        <dl className="grid grid-cols-3 divide-x divide-slate-200 rounded-lg bg-slate-50 py-3 text-center">
          {stats.map(({ label, value }) => (
            <div className="min-w-0 px-2" key={label}>
              <dt className="text-xs font-medium text-slate-600">{label}</dt>
              <dd className="mt-1 text-base font-semibold break-words text-slate-950 tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        {!canReadRoster ? (
          <p className="text-sm leading-6 text-slate-600">
            팀원 정보는 참가팀 조회 권한이 있는 운영자 기준 화면에서 볼 수
            있습니다.
          </p>
        ) : roster.isError ? (
          <PageNotice
            message="팀원 정보를 불러오지 못했습니다."
            status="error"
          />
        ) : team ? (
          <ParticipantTeamRoster
            canManage={false}
            divisionName={team.division?.name ?? divisionName ?? '—'}
            pending={false}
            showTeamName={false}
            team={team}
          />
        ) : (
          <PageNotice
            message="팀원 정보를 불러오는 중입니다."
            status="loading"
          />
        )}
      </div>
    </ModalDialog>
  );
}
