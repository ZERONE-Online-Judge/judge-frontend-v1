import type { JudgeLanguage } from '@/domains/submissionScoreboard/types';
import type { ParticipantProblemRestriction } from '@/domains/teamParticipation/restrictions';

export type ContestStatus =
  | 'draft'
  | 'schedule_tbd'
  | 'scheduled'
  | 'open'
  | 'running'
  | 'ended'
  | 'finalized'
  | 'archived';

export type ContestScoringMode = 'icpc' | 'ioi';

export type ContestFormatType =
  | 'wa_ac'
  | 'wa/ac'
  | 'acm'
  | 'icpc'
  | 'score'
  | 'scored'
  | 'score_based'
  | 'points'
  | 'ioi'
  | string;

export type ContestVisibility = 'public' | 'private';
export type ContestResourceAccess = 'private' | 'participants' | 'public';
export type BoardCommentScope = 'all' | 'operators';
export type ScoreboardFreezeMode = 'auto' | 'live' | 'frozen';
export type ScoreboardReleaseMode =
  | 'manual'
  | 'manual_all'
  | 'immediate'
  | 'resolver';

export type ContestOverviewFormat = 'text' | 'markdown' | 'html';

export type Contest = {
  zoj_certified?: boolean;
  contest_id: string;
  title: string;
  organization_name: string;
  organizer_name?: string;
  sponsor_name?: string;
  overview: string;
  overview_format?: ContestOverviewFormat;
  status: ContestStatus | string;
  visibility?: ContestVisibility;
  visibility_after_end?: ContestVisibility;
  contest_type?: ContestFormatType | null;
  start_at: string;
  end_at: string;
  freeze_at: string;
  format?: ContestFormatType | null;
  format_type?: ContestFormatType | null;
  problem_access_after_end?: ContestResourceAccess;
  allowed_languages?: JudgeLanguage[] | null;
  sample_tests_enabled?: boolean;
  lsp_enabled?: boolean;
  basic_io_template_enabled?: boolean;
  fast_io_template_enabled?: boolean;
  scoring_mode?: ContestScoringMode;
  scoring_mode_locked?: boolean;
  scoring_type?: ContestFormatType | null;
  scoreboard_public_during_contest?: boolean;
  hide_participation_counts_before_start?: boolean;
  show_staff_credits_before_end?: boolean;
  show_staff_credits_after_end?: boolean;
  scoreboard_access_after_end?: ContestResourceAccess;
  submission_access_after_end?: ContestResourceAccess;
  board_access_after_end?: ContestResourceAccess;
  board_write_after_end?: boolean;
  board_question_visibility_policy?: 'choice' | ContestVisibility;
  board_question_default_visibility?: ContestVisibility;
  board_comment_scope_policy?: 'choice' | BoardCommentScope;
  board_comment_default_scope?: BoardCommentScope;
  notice_access_after_end?: ContestResourceAccess;
  editorial_access_after_end?: ContestResourceAccess;
  scoreboard_freeze_mode?: ScoreboardFreezeMode;
  scoreboard_release_mode?: ScoreboardReleaseMode;
  presentation_freeze_alert_minutes?: number[];
  presentation_end_alert_minutes?: number[];
  scoreboard_release_locked?: boolean;
  mock_judging_enabled?: boolean;
  freeze_submission_count_visible?: boolean;
  participant_progress_visible?: boolean;
  mock_judging_progress_visible?: boolean;
  emergency_notice: string | null;
  emergency_notice_template?: string | null;
};

export type Division = {
  division_id: string;
  code: string;
  name: string;
  description: string;
  display_order?: number;
};

export type PublicHomeReadModel = {
  hero?: unknown;
  active_contest_count?: number;
  emergency_notice?: string | null;
};

export type ContestStaffCreditMember = {
  name: string;
  username?: string | null;
};

export type ContestStaffCredits = {
  leadership: (ContestStaffCreditMember & { role: 'owner' | 'master' })[];
  operators: (ContestStaffCreditMember | string)[];
  authors: (ContestStaffCreditMember | string)[];
  reviewers: (ContestStaffCreditMember | string)[];
};

type ContestParticipationCounts = {
  participant_count: number;
  team_count: number;
};

export type PublicContestDetail = Partial<ContestParticipationCounts> & {
  contest: Contest;
  divisions: Division[];
  staff_credits?: ContestStaffCredits | null;
  problem_restriction?: ParticipantProblemRestriction;
};

export type ContestWorkspace = {
  contest: Contest;
  division: Division;
  divisions?: Division[];
  problems: unknown[];
  emergency_notice?: string | null;
};

export type PublicVisibility = {
  problems: boolean;
  scoreboard: boolean;
  submissions: boolean;
};

export type OperatorDashboard = {
  contest: Contest;
  divisions: Division[];
  participation_counts?: ContestParticipationCounts;
  participant_count: number;
  submission_count: number;
  pending_jobs: number;
  participant_count_by_division: Record<string, number>;
};

export type ContestSettingsPatch = Partial<
  Pick<
    Contest,
    | 'scoring_mode'
    | 'title'
    | 'organization_name'
    | 'organizer_name'
    | 'sponsor_name'
    | 'overview'
    | 'status'
    | 'visibility'
    | 'visibility_after_end'
    | 'start_at'
    | 'end_at'
    | 'freeze_at'
    | 'problem_access_after_end'
    | 'allowed_languages'
    | 'sample_tests_enabled'
    | 'lsp_enabled'
    | 'basic_io_template_enabled'
    | 'fast_io_template_enabled'
    | 'scoreboard_public_during_contest'
    | 'hide_participation_counts_before_start'
    | 'show_staff_credits_before_end'
    | 'show_staff_credits_after_end'
    | 'scoreboard_access_after_end'
    | 'submission_access_after_end'
    | 'board_access_after_end'
    | 'board_write_after_end'
    | 'board_question_visibility_policy'
    | 'board_question_default_visibility'
    | 'board_comment_scope_policy'
    | 'board_comment_default_scope'
    | 'notice_access_after_end'
    | 'editorial_access_after_end'
    | 'scoreboard_freeze_mode'
    | 'scoreboard_release_mode'
    | 'presentation_freeze_alert_minutes'
    | 'presentation_end_alert_minutes'
    | 'mock_judging_enabled'
    | 'freeze_submission_count_visible'
    | 'participant_progress_visible'
    | 'mock_judging_progress_visible'
    | 'emergency_notice'
  >
>;
