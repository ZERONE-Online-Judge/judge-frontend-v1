import type {
  ParticipantSession,
  TeamMember,
  TeamMemberRole,
} from '@/domains/teamParticipation/types';
import './ContestTeamRoster.css';

export default function ContestTeamRoster({
  id,
  teamName,
  divisionName,
  members,
  currentEmail,
  currentName,
  currentRole,
}: {
  id?: string;
  teamName: string;
  divisionName: string;
  members?: TeamMember[];
  currentEmail: string;
  currentName: string;
  currentRole?: TeamMemberRole;
}) {
  const email = currentEmail.trim().toLowerCase();
  const isCurrent = (member: ParticipantSession['member']) =>
    member.email.trim().toLowerCase() === email;
  const roster: ParticipantSession['member'][] = [...(members ?? [])];
  if (!roster.some(isCurrent)) {
    roster.push({ name: currentName, email: currentEmail, role: currentRole });
  }
  roster.sort(
    (left, right) =>
      Number(right.role === 'leader') - Number(left.role === 'leader'),
  );

  return (
    <article
      id={id}
      className="zoj-card contest-team-roster"
      aria-label="내 팀과 팀원"
    >
      <header className="contest-team-roster-heading">
        <span className="contest-team-roster-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path
              d="M14 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM4 20v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6M20 20v-2a6 6 0 0 0-3-5.2"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.7"
            />
          </svg>
        </span>
        <div>
          <h2 className="zoj-contest-card-title">{teamName}</h2>
          <p className="contest-team-roster-meta">
            <span>{divisionName}</span>
            {members?.length ? (
              <span className="contest-team-roster-count">
                {roster.length}명
              </span>
            ) : null}
          </p>
        </div>
      </header>
      <ul className="contest-team-roster-members">
        {roster.map((member) => {
          const isMe = isCurrent(member);
          const role = member.role ?? (isMe ? currentRole : undefined);
          return (
            <li key={member.team_member_id ?? member.email} data-me={isMe}>
              <span className="contest-team-roster-avatar" aria-hidden="true">
                {Array.from(member.name.trim())[0]}
              </span>
              <div className="contest-team-roster-person">
                <div className="contest-team-roster-name">
                  <strong>{member.name}</strong>
                  {role ? (
                    <span className="contest-team-roster-role">
                      {role === 'leader' ? '팀장' : '팀원'}
                    </span>
                  ) : null}
                  {isMe ? (
                    <span className="contest-team-roster-me">나</span>
                  ) : null}
                </div>
                {isMe ? (
                  <p className="contest-team-roster-email">{currentEmail}</p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
