import type {
  GeneralSession,
  StaffSession,
} from '@/domains/identityAccess/types';
import type { ContestRole } from '@/domains/identityAccess/contestRoles';

export type ContestPermissionCode =
  | 'contest.view'
  | 'contest.settings.view'
  | 'contest.participant.preview'
  | 'contest.settings.manage'
  | 'contest.staff.view'
  | 'contest.staff.manage'
  | 'contest.audit.view'
  | 'contest.access_log.view'
  | 'contest.mail.logs.view'
  | 'contest.problem.review'
  | 'contest.problem.test'
  | 'contest.problem.manage'
  | 'contest.participant.manage'
  | 'contest.notice.manage'
  | 'contest.board.question.manage'
  | 'contest.scoreboard.manage'
  | 'contest.update_overview'
  | 'contest.update_organization'
  | 'contest.update_rule'
  | 'contest.update_schedule'
  | 'contest.participant.view'
  | 'contest.participant.create'
  | 'contest.participant.update'
  | 'contest.participant.remove'
  | 'contest.participant.bulk_create'
  | 'contest.problem.view'
  | 'contest.problem.create'
  | 'contest.problem.update'
  | 'contest.problem.delete'
  | 'contest.problem.reorder'
  | 'contest.problem.resource.view'
  | 'contest.problem.resource.manage'
  | 'contest.testcase.view'
  | 'contest.testcase.manage'
  | 'contest.generator.view'
  | 'contest.generator.manage'
  | 'contest.submission.view'
  | 'contest.submission.source.view'
  | 'contest.scoreboard.view'
  | 'contest.scoreboard.freeze'
  | 'contest.scoreboard.unfreeze'
  | 'contest.scoreboard.setting'
  | 'contest.scoreboard.score_adjust'
  | 'contest.notice.view'
  | 'contest.notice.create'
  | 'contest.notice.update'
  | 'contest.notice.delete'
  | 'contest.notice.emergency_publish'
  | 'contest.board.question.view'
  | 'contest.board.answer.create';

type PermissionSession = GeneralSession | StaffSession | null | undefined;

export const operatorHomePermissions = [
  'contest.participant.preview',
  'contest.settings.manage',
  'contest.staff.manage',
  'contest.participant.view',
  'contest.notice.view',
  'contest.board.question.view',
  'contest.problem.manage',
  'contest.submission.view',
  'contest.scoreboard.view',
  'contest.audit.view',
] as const satisfies readonly ContestPermissionCode[];

function isStaffSession(session: PermissionSession): session is StaffSession {
  return Boolean(session && 'staff' in session);
}

// Keep these explicit and aligned with the backend service-grant contract.
// A global editor is not a contest master, and logs remain separate grants.
export const serviceContestReadPermissions = [
  'contest.view',
  'contest.settings.view',
  'contest.problem.view',
  'contest.problem.resource.view',
  'contest.testcase.view',
  'contest.generator.view',
  'contest.participant.view',
  'contest.notice.view',
  'contest.board.question.view',
  'contest.staff.view',
  'contest.submission.view',
  'contest.submission.source.view',
  'contest.scoreboard.view',
] as const satisfies readonly ContestPermissionCode[];

export const serviceContestOperationPermissions = [
  'contest.settings.manage',
  'contest.update_organization',
  'contest.update_overview',
  'contest.update_rule',
  'contest.update_schedule',
  'contest.participant.manage',
  'contest.participant.create',
  'contest.participant.update',
  'contest.participant.remove',
  'contest.participant.bulk_create',
  'contest.participant.preview',
  'contest.board.question.manage',
  'contest.board.answer.create',
  'contest.notice.manage',
  'contest.notice.create',
  'contest.notice.update',
  'contest.notice.delete',
  'contest.notice.emergency_publish',
  'contest.staff.manage',
  'contest.scoreboard.manage',
  'contest.scoreboard.freeze',
  'contest.scoreboard.unfreeze',
  'contest.scoreboard.setting',
  'contest.problem.manage',
  'contest.problem.review',
  'contest.problem.test',
  'contest.problem.create',
  'contest.problem.update',
  'contest.problem.delete',
  'contest.problem.reorder',
  'contest.problem.resource.manage',
  'contest.testcase.manage',
  'contest.generator.manage',
] as const satisfies readonly ContestPermissionCode[];

export function servicePermissionsFor(session: PermissionSession) {
  const staff = isStaffSession(session)
    ? session.staff
    : session?.operatorSession?.staff;
  return [...new Set(staff?.service_permissions ?? [])].sort();
}

function localContestScopesFor(session: PermissionSession, contestId: string) {
  if (!session) return [];
  const staff = isStaffSession(session)
    ? session.staff
    : session.operatorSession?.staff;
  // operator_contests may contain effective global grants. Only the staff
  // account's scopes identify an actual local assignment when it is present.
  return staff
    ? (staff.contest_scopes[contestId] ?? [])
    : ((session as GeneralSession).operatorContests.find(
        (item) => item.contest.contest_id === contestId,
      )?.scopes ?? []);
}

export function serviceContestPermissionsFor(session: PermissionSession) {
  const grants = servicePermissionsFor(session);
  const canView =
    grants.includes('contest.admin.view') || grants.includes('contest.update');
  const permissions: ContestPermissionCode[] = canView
    ? [...serviceContestReadPermissions]
    : [];
  if (grants.includes('contest.update'))
    permissions.push(...serviceContestOperationPermissions);
  if (canView) {
    if (grants.includes('audit_log.view'))
      permissions.push('contest.audit.view');
    if (grants.includes('access_log.view'))
      permissions.push('contest.access_log.view');
    if (grants.includes('mail.logs.view'))
      permissions.push('contest.mail.logs.view');
  }
  return permissions;
}

function scopeMatches(scope: string, permission: string) {
  if (
    scope === '*' ||
    scope === 'master' ||
    scope === 'contest.*' ||
    scope === permission
  ) {
    return true;
  }

  if (scope.endsWith('.*')) {
    return permission.startsWith(scope.slice(0, -1));
  }

  return permission.startsWith(`${scope}.`);
}

export function contestScopesFor(
  session: PermissionSession,
  contestId: string,
) {
  if (!session) return [];

  const scopes = isStaffSession(session)
    ? (session.staff.contest_scopes[contestId] ?? [])
    : [
        ...(session.operatorContests.find(
          (item) => item.contest.contest_id === contestId,
        )?.scopes ?? []),
        ...(session.operatorSession?.staff.contest_scopes[contestId] ?? []),
      ];

  return Array.from(
    new Set([
      ...scopes.filter(Boolean),
      ...serviceContestPermissionsFor(session),
    ]),
  );
}

export function isServiceMaster(session: PermissionSession) {
  if (isStaffSession(session)) return session.staff.is_service_master;

  return Boolean(session?.operatorSession?.staff.is_service_master);
}

export function isContestMaster(session: PermissionSession, contestId: string) {
  return (
    isServiceMaster(session) ||
    contestScopesFor(session, contestId).some((scope) =>
      ['*', 'master', 'contest.*'].includes(scope),
    )
  );
}

export function canDelegateContestRole(
  session: PermissionSession,
  contestId: string,
  role: ContestRole,
) {
  if (isContestMaster(session, contestId)) return true;
  if (role === 'master' || role === 'owner') return false;
  if (role === 'audit_viewer')
    return (
      hasContestPermission(session, contestId, 'contest.audit.view') &&
      hasContestPermission(session, contestId, 'contest.access_log.view') &&
      hasContestPermission(session, contestId, 'contest.mail.logs.view')
    );
  if (role === 'participants_manager')
    return hasContestPermission(session, contestId, 'contest.access_log.view');
  return true;
}

export function hasContestAccess(
  session: PermissionSession,
  contestId: string,
) {
  return (
    isServiceMaster(session) || contestScopesFor(session, contestId).length > 0
  );
}

export function hasContestPermission(
  session: PermissionSession,
  contestId: string,
  permission?: ContestPermissionCode | readonly ContestPermissionCode[],
  contestStatus?: string,
): boolean {
  if (!permission) return hasContestAccess(session, contestId);
  if (Array.isArray(permission)) {
    return permission.some((entry) =>
      hasContestPermission(session, contestId, entry, contestStatus),
    );
  }
  if (isServiceMaster(session)) return true;

  if (
    permission === 'contest.mail.logs.view' &&
    localContestScopesFor(session, contestId).some((scope) =>
      scopeMatches(scope, 'contest.audit.view'),
    )
  )
    return true;

  if (hasContestAccess(session, contestId)) {
    if (
      permission === 'contest.notice.view' ||
      permission === 'contest.board.question.view'
    )
      return true;
    if (permission === 'contest.problem.view' && contestStatus === 'running')
      return true;
  }

  return contestScopesFor(session, contestId).some(
    (scope) =>
      scopeMatches(scope, permission as ContestPermissionCode) ||
      (permission === 'contest.problem.view' &&
        scopeMatches(scope, 'contest.problem.review')),
  );
}

export function canViewOperatorScoreboard(
  session: PermissionSession,
  contestId: string,
  contestStatus?: string,
) {
  return (
    hasContestPermission(session, contestId, 'contest.scoreboard.view') ||
    (hasContestAccess(session, contestId) &&
      ['running', 'ended', 'finalized', 'archived'].includes(
        contestStatus ?? '',
      ))
  );
}
