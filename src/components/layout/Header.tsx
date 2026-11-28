import { useMatch } from 'react-router-dom';
import HeaderAuthControls from '@/components/layout/HeaderAuthControls';
import HeaderShell, {
  type HeaderNavItem,
} from '@/components/layout/HeaderShell';
import { useSessionStore } from '@/domains/identityAccess/sessionStore';
import { navigationRoutes } from '@/routes/routeConfig';
import { contestLoginPath } from '@/shared/lib/loginRedirect';

export default function Header() {
  const contestNestedMatch = useMatch('/contests/:contestId/*');
  const contestExactMatch = useMatch('/contests/:contestId');
  const contestMatch = contestNestedMatch ?? contestExactMatch;
  const contestId = contestMatch?.params.contestId;
  const isContestParticipant = useSessionStore(
    ({ generalSession, participantSession }) =>
      Boolean(
        contestId &&
        ((participantSession?.contestId === contestId &&
          !participantSession.isPreview) ||
          generalSession?.participantContests.some(
            ({ contest }) => contest.contest_id === contestId,
          )),
      ),
  );
  const navItems: HeaderNavItem[] = navigationRoutes.map(
    ({ name, path, navigationBadge }) => ({
      end: path === '/contests',
      key: path,
      label: name,
      badge: navigationBadge,
      to: path,
    }),
  );

  navItems.push({
    key: 'editor-shortcut',
    label: '에디터 바로가기',
    to: 'https://editor.zoj.kr',
    external: true,
  });

  if (contestId) {
    navItems.push({
      activeClassName: 'text-zoj-blue',
      key: `contest-${contestId}`,
      label: isContestParticipant ? '내정보' : '대회 개요',
      to: `/contests/${encodeURIComponent(contestId)}${isContestParticipant ? '/me' : ''}`,
      end: isContestParticipant,
    });
  }

  return (
    <HeaderShell
      actions={
        <HeaderAuthControls
          loginTo={contestId ? contestLoginPath(contestId) : '/login'}
        />
      }
      ariaLabel="Main navigation"
      navItems={navItems}
    />
  );
}
