import { apiRequest } from '@/shared/api/client';
import type { ParticipantProblemRestriction } from './restrictions';
import type { ParticipantTeam, TeamMember } from './types';

function teamRestrictionPath(contestId: string, teamId: string) {
  return `/operator/contests/${encodeURIComponent(contestId)}/participants/${encodeURIComponent(teamId)}`;
}

export function updateParticipantTeamProblemRestriction(
  contestId: string,
  teamId: string,
  token: string,
  restriction: ParticipantProblemRestriction,
) {
  return apiRequest<ParticipantTeam>(
    `${teamRestrictionPath(contestId, teamId)}/problem-restriction`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({ problem_restriction: restriction }),
    },
  );
}

export function updateParticipantMemberProblemRestriction(
  contestId: string,
  teamId: string,
  memberId: string,
  token: string,
  restriction: ParticipantProblemRestriction,
) {
  return apiRequest<TeamMember>(
    `${teamRestrictionPath(contestId, teamId)}/members/${encodeURIComponent(memberId)}/problem-restriction`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({ problem_restriction: restriction }),
    },
  );
}
