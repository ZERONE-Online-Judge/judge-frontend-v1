import { lazy, type ElementType } from 'react';
import ContestIndex from '@/routes/ContestIndex';
import { routeText } from '@/data/uiText';
import { legacyPortalRoutes } from '@/shared/lib/portalLinks';

const AdminRedirectPage = lazy(
  () => import('@/pages/public/AdminRedirectPage'),
);
const ContestBoardPage = lazy(() => import('@/pages/contest/ContestBoardPage'));
const ContestOverviewPage = lazy(
  () => import('@/pages/contest/ContestOverviewPage'),
);
const ContestProblemDetailPage = lazy(
  () => import('@/pages/contest/ContestProblemDetailPage'),
);
const ContestProblemsPage = lazy(
  () => import('@/pages/contest/ContestProblemsPage'),
);
const ContestScoreboardPage = lazy(
  () => import('@/pages/contest/ContestScoreboardPage'),
);
const ContestSubmissionsPage = lazy(
  () => import('@/pages/contest/ContestSubmissionsPage'),
);
const ContestSharePage = lazy(() => import('@/pages/public/ContestSharePage'));
const ContestsPage = lazy(() => import('@/pages/public/ContestsPage'));
const JudgeStatusPage = lazy(() => import('@/pages/public/JudgeStatusPage'));
const SupportGuidePage = lazy(() => import('@/pages/public/SupportGuidePage'));
const PortalRedirectPage = lazy(
  () => import('@/pages/public/PortalRedirectPage'),
);
const PresentationPage = lazy(
  () => import('@/pages/presentation/PresentationPage'),
);
const PresentationLoginPage = lazy(
  () => import('@/pages/presentation/PresentationLoginPage'),
);
const EditorReturnPage = lazy(() => import('@/pages/auth/EditorReturnPage'));
const EditorAccountPage = lazy(() => import('@/pages/auth/EditorAccountPage'));
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const ContestSsoReturnPage = lazy(
  () => import('@/pages/auth/ContestSsoReturnPage'),
);
const NotFoundPage = lazy(() => import('@/pages/public/NotFoundPage'));
const OperatorBoardPage = lazy(
  () => import('@/pages/operator/OperatorBoardPage'),
);
const OperatorAuditLogsPage = lazy(
  () => import('@/pages/operator/OperatorAuditLogsPage'),
);
const OperatorHomePage = lazy(
  () => import('@/pages/operator/OperatorHomePage'),
);
const OperatorNoticesPage = lazy(
  () => import('@/pages/operator/OperatorNoticesPage'),
);
const OperatorParticipantsPage = lazy(
  () => import('@/pages/operator/OperatorParticipantsPage'),
);
const OperatorProblemsPage = lazy(
  () => import('@/pages/operator/OperatorProblemsPage'),
);
const OperatorCertificationPage = lazy(
  () => import('@/pages/operator/OperatorCertificationPage'),
);
const OperatorProblemReviewPage = lazy(
  () => import('@/pages/operator/OperatorProblemReviewPage'),
);
const OperatorScoreboardPage = lazy(
  () => import('@/pages/operator/OperatorScoreboardPage'),
);
const OperatorScoreboardPresentationPage = lazy(
  () => import('@/pages/operator/OperatorScoreboardPresentationPage'),
);
const OperatorSettingsPage = lazy(
  () => import('@/pages/operator/OperatorSettingsPage'),
);
const OperatorGuidePage = lazy(
  () => import('@/pages/operator/OperatorGuidePage'),
);
const OperatorOperatorsPage = lazy(
  () => import('@/pages/operator/OperatorOperatorsPage'),
);
const OperatorSubmissionsPage = lazy(
  () => import('@/pages/operator/OperatorSubmissionsPage'),
);

export type AppRoute = {
  access?: 'public' | 'operator';
  name: string;
  path: string;
  Component: ElementType;
  showInNavigation?: boolean;
  navigationBadge?: string;
};

export const appRoutes: readonly AppRoute[] = [
  {
    name: '대회 공유 링크',
    path: '/share/:code',
    Component: ContestSharePage,
    showInNavigation: false,
  },
  {
    name: routeText.contests,
    path: '/',
    Component: ContestIndex,
    showInNavigation: false,
  },
  {
    name: '에디터로 돌아가기',
    path: '/editor/return',
    Component: EditorReturnPage,
    showInNavigation: false,
  },
  {
    name: '에디터 계정 보안',
    path: '/editor/account',
    Component: EditorAccountPage,
    showInNavigation: false,
  },
  {
    name: routeText.contests,
    path: '/contests',
    Component: ContestsPage,
  },
  {
    name: routeText.contestDetail,
    path: '/contests/:contestId',
    Component: ContestOverviewPage,
    showInNavigation: false,
  },
  {
    name: routeText.contestIntroduction,
    path: '/contests/:contestId/intro',
    Component: ContestOverviewPage,
    showInNavigation: false,
  },
  {
    name: routeText.contestMyInfo,
    path: '/contests/:contestId/me',
    Component: ContestOverviewPage,
    showInNavigation: false,
  },
  {
    name: routeText.contestProblems,
    path: '/contests/:contestId/problems',
    Component: ContestProblemsPage,
    showInNavigation: false,
  },
  {
    name: routeText.contestProblem,
    path: '/contests/:contestId/problems/:problemId',
    Component: ContestProblemDetailPage,
    showInNavigation: false,
  },
  {
    name: routeText.contestProblemDetail,
    path: '/contests/:contestId/problems/:problemId/:problemView',
    Component: ContestProblemDetailPage,
    showInNavigation: false,
  },
  {
    name: routeText.contestSubmissions,
    path: '/contests/:contestId/submissions',
    Component: ContestSubmissionsPage,
    showInNavigation: false,
  },
  {
    name: routeText.contestScoreboard,
    path: '/contests/:contestId/scoreboard',
    Component: ContestScoreboardPage,
    showInNavigation: false,
  },
  {
    name: routeText.contestBoard,
    path: '/contests/:contestId/board',
    Component: ContestBoardPage,
    showInNavigation: false,
  },
  {
    name: routeText.judgeStatus,
    path: '/judge-status',
    Component: JudgeStatusPage,
  },
  ...[
    { name: '대회 참가 방법', path: '/support' },
    { name: '대회 참가 방법', path: '/support/guide', showInNavigation: false },
    { name: '대회 규칙', path: '/support/rules' },
    { name: '대회 도움말', path: '/support/help' },
    {
      name: 'ZOJ 인증 대회란?',
      path: '/support/certification',
      showInNavigation: false,
    },
    { name: '대회 개최 문의', path: '/support/host', showInNavigation: false },
    { name: '대회 문의', path: '/support/contact' },
  ].map((route) => ({ ...route, Component: SupportGuidePage })),
  ...legacyPortalRoutes.map((path) => ({
    name: 'ZOJ 메인',
    path,
    Component: PortalRedirectPage,
    showInNavigation: false,
  })),
  {
    name: routeText.login,
    path: '/login',
    Component: LoginPage,
    showInNavigation: false,
  },
  {
    name: routeText.login,
    path: '/sso/return',
    Component: ContestSsoReturnPage,
    showInNavigation: false,
  },
  {
    name: routeText.admin,
    path: '/admin/*',
    Component: AdminRedirectPage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operator,
    path: '/operator',
    Component: OperatorHomePage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operatorContest,
    path: '/operator/contests/:contestId',
    Component: OperatorHomePage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operatorSettings,
    path: '/operator/contests/:contestId/settings',
    Component: OperatorSettingsPage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: '운영 가이드',
    path: '/operator/contests/:contestId/guide',
    Component: OperatorGuidePage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operatorOperators,
    path: '/operator/contests/:contestId/operators',
    Component: OperatorOperatorsPage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operatorNotices,
    path: '/operator/contests/:contestId/notices',
    Component: OperatorNoticesPage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operatorBoard,
    path: '/operator/contests/:contestId/board',
    Component: OperatorBoardPage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operatorParticipants,
    path: '/operator/contests/:contestId/participants',
    Component: OperatorParticipantsPage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operatorProblems,
    path: '/operator/contests/:contestId/problems',
    Component: OperatorProblemsPage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: 'ZOJ 인증 체크리스트',
    path: '/operator/contests/:contestId/certification',
    Component: OperatorCertificationPage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operatorProblemReview,
    path: '/operator/contests/:contestId/problem-review',
    Component: OperatorProblemReviewPage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operatorSubmissions,
    path: '/operator/contests/:contestId/submissions',
    Component: OperatorSubmissionsPage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operatorScoreboard,
    path: '/operator/contests/:contestId/scoreboard',
    Component: OperatorScoreboardPage,
    showInNavigation: false,
  },
  {
    access: 'public',
    name: '대회 프레젠테이션',
    path: '/presentation/contests/:contestId',
    Component: PresentationPage,
    showInNavigation: false,
  },
  {
    access: 'public',
    name: '프레젠테이션 자동 로그인',
    path: '/presentation/login',
    Component: PresentationLoginPage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operatorScoreboard,
    path: '/operator/contests/:contestId/scoreboard/presentation',
    Component: OperatorScoreboardPresentationPage,
    showInNavigation: false,
  },
  {
    access: 'operator',
    name: routeText.operatorAuditLogs,
    path: '/operator/contests/:contestId/audit-logs',
    Component: OperatorAuditLogsPage,
    showInNavigation: false,
  },
  {
    name: routeText.notFound,
    path: '*',
    Component: NotFoundPage,
    showInNavigation: false,
  },
];

export const navigationRoutes = appRoutes.filter(
  (route) => route.showInNavigation !== false,
);
