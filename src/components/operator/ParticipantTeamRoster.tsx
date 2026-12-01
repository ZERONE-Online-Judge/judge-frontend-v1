import type {
  ParticipantTeam,
  TeamMember,
} from '@/domains/teamParticipation/types';
import { participantProblemRestrictionLabels } from '@/domains/teamParticipation/restrictions';
import { formatDateTime } from '@/shared/lib/dateTime';
import ParticipantMemberCard from './ParticipantMemberCard';

const statusLabels: Record<string, string> = {
  active: '활성',
  disabled: '비활성',
  disqualified: '실격',
};

export default function ParticipantTeamRoster({
  team,
  divisionName,
  pending,
  canManage,
  showTeamName = true,
  onEdit,
  onDelete,
  onTeamAccess,
  onMemberAccess,
  onTeamProblemRestriction,
  onMemberProblemRestriction,
  onWithdrawal,
}: {
  team: ParticipantTeam;
  divisionName: string;
  pending: boolean;
  canManage: boolean;
  showTeamName?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  onTeamAccess?: () => void;
  onMemberAccess?: (member: TeamMember) => void;
  onTeamProblemRestriction?: () => void;
  onMemberProblemRestriction?: (member: TeamMember) => void;
  onWithdrawal?: () => void;
}) {
  const members = [...team.members].sort(
    (a, b) => Number(b.role === 'leader') - Number(a.role === 'leader'),
  );
  const restriction = team.problem_restriction ?? 'none';
  const hasMemberAccess = canManage && Boolean(onMemberAccess);
  const hasMemberProblemRestriction =
    canManage && Boolean(onMemberProblemRestriction);
  return (
    <section
      className="participant-team-roster"
      aria-label={showTeamName ? team.team_name : '팀 구성 정보'}
      data-manage-access={
        hasMemberAccess || hasMemberProblemRestriction || undefined
      }
      data-multiple-member-actions={
        (hasMemberAccess && hasMemberProblemRestriction) || undefined
      }
    >
      <div className="participant-roster-heading">
        <div className="participant-roster-team">
          <div className="participant-roster-team-title">
            {showTeamName ? <h3>{team.team_name}</h3> : null}
            <span
              className={`participant-team-status is-${team.withdrawn ? 'withdrawn' : team.status}`}
            >
              {team.withdrawn
                ? '기권'
                : (statusLabels[team.status] ?? team.status)}
            </span>
            {team.access_blocked ? (
              <span className="participant-access-badge is-blocked">
                팀 전체 차단
              </span>
            ) : null}
            {restriction !== 'none' ? (
              <span className="participant-access-badge is-problem-restricted">
                팀 {participantProblemRestrictionLabels[restriction]}
              </span>
            ) : null}
          </div>
          <p className="participant-roster-meta">
            <span>{divisionName}</span>
            <span>구성원 {members.length}명</span>
            <span className="participant-roster-registered">
              등록 {formatDateTime(team.created_at)}
            </span>
          </p>
          {team.withdrawn ? (
            <p className="participant-withdrawal-summary">
              스코어보드 제외 · 대회 접근 차단
              {team.withdrawal_reason ? (
                <span>기권 사유: {team.withdrawal_reason}</span>
              ) : null}
            </p>
          ) : null}
          {team.access_blocked && team.access_block_reason ? (
            <p className="participant-access-reason">
              차단 사유: {team.access_block_reason}
            </p>
          ) : null}
        </div>
        {canManage ? (
          <div className="participant-roster-actions">
            {onWithdrawal ? (
              <button
                type="button"
                className={team.withdrawn ? 'is-restore' : 'is-destructive'}
                disabled={pending}
                onClick={onWithdrawal}
              >
                {team.withdrawn ? '기권 취소' : '팀 기권'}
              </button>
            ) : null}
            {onTeamProblemRestriction ? (
              <button
                type="button"
                disabled={pending}
                onClick={onTeamProblemRestriction}
              >
                팀 문제 제한
              </button>
            ) : null}
            {onTeamAccess ? (
              <button
                type="button"
                className={
                  team.access_blocked ? 'is-restore' : 'is-destructive'
                }
                disabled={pending}
                onClick={onTeamAccess}
              >
                {team.access_blocked ? '팀 차단 해제' : '팀 전체 차단'}
              </button>
            ) : null}
            {onEdit ? (
              <button type="button" disabled={pending} onClick={onEdit}>
                팀/팀원 편집
              </button>
            ) : null}
            {onDelete ? (
              <button
                type="button"
                disabled={pending}
                className="is-destructive"
                onClick={onDelete}
              >
                삭제
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="participant-roster-columns" aria-hidden="true">
        <span>이름 · 역할</span>
        <span>이메일</span>
        <span>세션 · 마지막 사용</span>
        <span />
      </div>
      <ul className="participant-roster-members" aria-label="팀 구성원">
        {members.map((member) => (
          <ParticipantMemberCard
            key={member.team_member_id ?? member.email}
            member={member}
            pending={pending}
            teamBlocked={Boolean(team.access_blocked)}
            teamWithdrawn={Boolean(team.withdrawn)}
            teamProblemRestriction={restriction}
            canManageAccess={hasMemberAccess}
            onAccess={onMemberAccess ? () => onMemberAccess(member) : undefined}
            onProblemRestriction={
              hasMemberProblemRestriction
                ? () => onMemberProblemRestriction?.(member)
                : undefined
            }
          />
        ))}
      </ul>
    </section>
  );
}
