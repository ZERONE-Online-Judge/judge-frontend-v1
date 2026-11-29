import { hasParticipantPreviewAccess } from '@/domains/identityAccess/participantPreview';
import { isServiceMaster } from '@/domains/identityAccess/permissions';
import type { GeneralSession } from '@/domains/identityAccess/types';
import { readLoginRedirectTarget } from '@/shared/lib/loginRedirect';

function contestIdFromParticipantPath(path: string | null) {
  const match = path?.match(/^\/contests\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function postLoginRedirectPath(
  session: GeneralSession,
  searchParams: URLSearchParams,
) {
  const contestId = searchParams.get('contestId');
  const moveTo = readLoginRedirectTarget(searchParams);
  const fallback = contestId
    ? `/contests/${encodeURIComponent(contestId)}`
    : '/';
  const target = moveTo ?? fallback;
  const targetContestId = contestIdFromParticipantPath(target) ?? contestId;
  const previewRequested =
    new URL(target, window.location.origin).searchParams.get('preview') === '1';
  const isParticipantContest = session.participantContests.some(
    (item) => item.contest.contest_id === targetContestId,
  );
  const isOperatorContest = session.operatorContests.some(
    (item) => item.contest.contest_id === targetContestId,
  );

  if (
    targetContestId &&
    !(
      previewRequested && hasParticipantPreviewAccess(session, targetContestId)
    ) &&
    !isParticipantContest &&
    (isOperatorContest || isServiceMaster(session))
  ) {
    return `/operator/contests/${encodeURIComponent(targetContestId)}`;
  }

  return target;
}
