import { skipToken, useQuery } from '@tanstack/react-query';
import { useLocation, useMatch } from 'react-router-dom';
import ContestHeaderStatus from '@/components/layout/ContestHeaderStatus';
import HeaderAuthControls from '@/components/layout/HeaderAuthControls';
import HeaderShell, {
  type HeaderNavItem,
} from '@/components/layout/HeaderShell';
import { navigationRoutes } from '@/routes/routeConfig';
import {
  getOperatorContestDashboard,
  getPublicContest,
} from '@/domains/contestAdministration/api';
import type { Contest } from '@/domains/contestAdministration/types';
import { contestQueryKeys } from '@/domains/contestRuntime/queryKeys';
import {
  isParticipantPreviewMode,
  participantPreviewPath,
} from '@/domains/identityAccess/participantPreview';
import { hasContestAccess } from '@/domains/identityAccess/permissions';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { useSessionStore } from '@/domains/identityAccess/sessionStore';
import { getParticipantPreview } from '@/domains/teamParticipation/api';
import { contestLoginPath } from '@/shared/lib/loginRedirect';

const navItems: HeaderNavItem[] = navigationRoutes.map(
  ({ name, path, navigationBadge }) => ({
    end: path === '/contests' || path === '/support',
    key: path,
    label: name,
    badge: navigationBadge,
    to: path,
  }),
);

export default function Header() {
  const contestId = useMatch('/contests/:contestId/*')?.params.contestId;
  const operatorContestId = useMatch('/operator/contests/:contestId/*')?.params
    .contestId;
  const { pathname, search, hash } = useLocation();
  const generalSession = useSessionStore((state) =>
    contestId || operatorContestId ? state.generalSession : null,
  );
  const participantToken = useSessionStore(({ participantSession }) =>
    contestId &&
    participantSession?.contestId === contestId &&
    !participantSession.isPreview
      ? participantSession.accessToken
      : undefined,
  );
  const preview =
    contestId && isParticipantPreviewMode(generalSession, contestId, search);
  const generalToken = generalSession?.accessToken;
  const publicToken = (preview ? undefined : participantToken) ?? generalToken;
  const operatorToken =
    operatorContestId && hasContestAccess(generalSession, operatorContestId)
      ? (generalSession?.operatorSession?.accessToken ?? generalToken)
      : undefined;
  const identity = tokenQueryIdentity(publicToken);
  const contestQuery = useQuery<{ contest: Contest }, Error, Contest>({
    queryKey: operatorContestId
      ? contestQueryKeys.operatorTabDashboard(
          operatorContestId,
          tokenQueryIdentity(operatorToken),
        )
      : preview
        ? contestQueryKeys.participantPreview(contestId, identity)
        : [...contestQueryKeys.publicContest(contestId), identity],
    queryFn:
      operatorContestId && operatorToken
        ? () => getOperatorContestDashboard(operatorContestId, operatorToken)
        : contestId
          ? preview && generalToken
            ? () => getParticipantPreview(contestId, generalToken)
            : () => getPublicContest(contestId, publicToken)
          : skipToken,
    // Read the page's access-scoped data without issuing another request.
    enabled: false,
    select: ({ contest }) => contest,
  });
  const contest =
    contestQuery.isError || (operatorContestId && !operatorToken)
      ? undefined
      : contestQuery.data;
  const operatorHome = operatorContestId
    ? `/operator/contests/${encodeURIComponent(operatorContestId)}`
    : undefined;
  const contestHomePath = contestId
    ? preview
      ? participantPreviewPath(contestId)
      : `/contests/${encodeURIComponent(contestId)}`
    : operatorHome;
  const contestHome = contestHomePath
    ? {
        to: contestHomePath,
        title: contest?.title,
        status: contest ? <ContestHeaderStatus contest={contest} /> : undefined,
      }
    : undefined;

  return (
    <HeaderShell
      actions={
        <HeaderAuthControls
          loginTo={
            contestId
              ? contestLoginPath(contestId)
              : operatorHome
                ? `/login?moveTo=${encodeURIComponent(pathname + search + hash)}`
                : '/login'
          }
        />
      }
      ariaLabel="대회 탐색"
      contestHome={contestHome}
      currentContestId={contestId ?? operatorContestId}
      navItems={navItems}
    />
  );
}
