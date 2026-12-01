import InterfaceIcon from '@/components/common/InterfaceIcon';
import type { TeamMember } from '@/domains/teamParticipation/types';
import {
  effectiveParticipantProblemRestriction,
  participantProblemRestrictionLabels,
  type ParticipantProblemRestriction,
} from '@/domains/teamParticipation/restrictions';
import { formatDateTime } from '@/shared/lib/dateTime';
import SessionEnvironment from '@/shared/ui/SessionEnvironment';
import SessionActivityTime from '@/shared/ui/SessionActivityTime';
import SessionPlatformIcon from './SessionPlatformIcon';
import './ParticipantRoster.css';

export default function ParticipantMemberCard({
  member,
  pending,
  teamBlocked = false,
  teamWithdrawn = false,
  teamProblemRestriction = 'none',
  canManageAccess = false,
  onAccess,
  onProblemRestriction,
}: {
  member: TeamMember;
  pending: boolean;
  teamBlocked?: boolean;
  teamWithdrawn?: boolean;
  teamProblemRestriction?: ParticipantProblemRestriction;
  canManageAccess?: boolean;
  onAccess?: () => void;
  onProblemRestriction?: () => void;
}) {
  const active = (member.active_sessions ?? 0) > 0;
  const sessions = active
    ? [...(member.sessions ?? [])].sort((a, b) =>
        b.issued_at.localeCompare(a.issued_at),
      )
    : [];
  const lastUsed = member.last_session_seen_at || member.last_login_at;
  const personalRestriction = member.problem_restriction ?? 'none';
  const restriction = effectiveParticipantProblemRestriction(
    teamProblemRestriction,
    personalRestriction,
  );
  const restrictionSource =
    restriction === personalRestriction &&
    restriction === teamProblemRestriction
      ? '개인·팀'
      : restriction === personalRestriction
        ? '개인'
        : '팀';
  const canChangeAccess = canManageAccess && Boolean(onAccess);
  const sessionKey = sessions.length
    ? sessions
        .map((session) => `${session.scope}/${session.issued_at}`)
        .join('|')
    : member.last_login_at || 'legacy';
  const fields = (
    <>
      <div className="participant-member-name">
        <span className="participant-member-full-name">{member.name}</span>
        <span
          className={[
            'participant-member-role',
            member.role === 'leader' ? 'is-leader' : '',
          ].join(' ')}
        >
          {member.role === 'leader' ? '팀장' : '팀원'}
        </span>
        {teamWithdrawn ? (
          <span
            className="participant-access-badge is-withdrawn"
            title="소속 팀의 기권으로 이 대회 접근이 차단되었습니다."
          >
            기권팀
          </span>
        ) : null}
        {member.access_blocked || teamBlocked ? (
          <span
            className="participant-access-badge is-blocked"
            title={member.access_block_reason || undefined}
          >
            {member.access_blocked
              ? teamBlocked
                ? '개인·팀 차단'
                : '개인 차단'
              : '팀 차단 적용'}
          </span>
        ) : null}
        {restriction !== 'none' ? (
          <span className="participant-access-badge is-problem-restricted">
            {restrictionSource}{' '}
            {participantProblemRestrictionLabels[restriction]}
          </span>
        ) : null}
      </div>
      <span className="participant-member-email">{member.email}</span>
      <div className="participant-member-session">
        <span
          className={[
            'participant-member-status',
            active ? 'is-active' : '',
          ].join(' ')}
        >
          {active ? (
            <>
              <span className="participant-session-dot" aria-hidden="true" />
              활성 세션
              <SessionPlatformIcon environment={sessions[0]?.environment} />
            </>
          ) : (
            '세션 없음'
          )}
        </span>
        <span className="participant-member-last-used">
          <span className="sr-only">마지막 사용 </span>
          <SessionActivityTime value={lastUsed} emptyText="기록 없음" />
        </span>
      </div>
    </>
  );

  return (
    <li className="participant-member">
      <div className="participant-member-body">
        {active ? (
          <details className="participant-member-disclosure" key={sessionKey}>
            <summary
              className="participant-member-row"
              title={`${member.name} 세션 상세`}
            >
              {fields}
              <span className="participant-member-chevron" aria-hidden="true">
                <InterfaceIcon name="chevronDown" size={18} />
              </span>
            </summary>
            <div className="participant-member-detail">
              <div className="participant-member-environments">
                {sessions.length ? (
                  sessions.map((session, index) => (
                    <div
                      className="participant-member-environment"
                      key={`${session.scope}/${session.issued_at}/${index}`}
                    >
                      <SessionEnvironment environment={session.environment} />
                      <span className="participant-member-login-time">
                        로그인 {formatDateTime(session.issued_at)}
                      </span>
                    </div>
                  ))
                ) : (
                  <span>환경 정보 없음</span>
                )}
              </div>
            </div>
          </details>
        ) : (
          <div className="participant-member-row">
            {fields}
            <span aria-hidden="true" />
          </div>
        )}
      </div>
      {member.team_member_id && (canChangeAccess || onProblemRestriction) ? (
        <div className="participant-member-access-actions">
          {onProblemRestriction ? (
            <button
              type="button"
              className="is-problem-restriction-action"
              disabled={pending}
              onClick={onProblemRestriction}
              aria-label={`${member.name} 개인 문제 제한`}
            >
              문제 제한
            </button>
          ) : null}
          {canChangeAccess ? (
            <button
              type="button"
              className={member.access_blocked ? 'is-restore' : ''}
              disabled={pending}
              onClick={onAccess}
              aria-label={`${member.name} 개인 ${member.access_blocked ? '차단 해제' : '접근 차단'}`}
            >
              {member.access_blocked ? '개인 차단 해제' : '개인 차단'}
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
