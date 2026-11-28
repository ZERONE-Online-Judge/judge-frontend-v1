import { useQuery } from '@tanstack/react-query';
import { useLocation, useMatch } from 'react-router-dom';
import ContestHeaderStatus from '@/components/layout/ContestHeaderStatus';
import HeaderAuthControls from '@/components/layout/HeaderAuthControls';
import HeaderShell, {
  type HeaderNavItem,
} from '@/components/layout/HeaderShell';
import { navigationRoutes } from '@/routes/routeConfig';
import type { PublicContestDetail } from '@/domains/contestAdministration/types';
import { contestQueryKeys } from '@/domains/contestRuntime/queryKeys';
import {
  isParticipantPreviewMode,
  participantPreviewPath,
} from '@/domains/identityAccess/participantPreview';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { useSessionStore } from '@/domains/identityAccess/sessionStore';
import { contestLoginPath } from '@/shared/lib/loginRedirect';

const navItems: HeaderNavItem[] = [
  ...navigationRoutes.map(({ name, path, navigationBadge }) => ({
    end: path === '/contests',
    key: path,
    label: name,
    badge: navigationBadge,
    to: path,
  })),
  {
    key: 'editor-shortcut',
    label: '에디터 바로가기',
    to: 'https://editor.zoj.kr',
    external: true,
  },
];

export default function Header() {
  const contestId = useMatch('/contests/:contestId/*')?.params.contestId;
  const { search } = useLocation();
  const generalSession = useSessionStore((state) =>
    contestId ? state.generalSession : null,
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
  const identity = tokenQueryIdentity(
    (preview ? undefined : participantToken) ?? generalSession?.accessToken,
  );
  const contestQuery = useQuery({
    queryKey: preview
      ? contestQueryKeys.participantPreview(contestId, identity)
      : [...contestQueryKeys.publicContest(contestId), identity],
    // Read the page's access-scoped data without issuing another request.
    enabled: false,
    select: (detail: PublicContestDetail) => detail.contest,
  });
  const contest = contestQuery.isError ? undefined : contestQuery.data;
  const contestHome = contestId
    ? {
        to: preview
          ? participantPreviewPath(contestId)
          : `/contests/${encodeURIComponent(contestId)}`,
        title: contest?.title,
        status: contest ? <ContestHeaderStatus contest={contest} /> : undefined,
      }
    : undefined;

  return (
    <HeaderShell
      actions={
        <HeaderAuthControls
          loginTo={contestId ? contestLoginPath(contestId) : '/login'}
        />
      }
      ariaLabel="Main navigation"
      contestHome={contestHome}
      navItems={navItems}
    />
  );
}
