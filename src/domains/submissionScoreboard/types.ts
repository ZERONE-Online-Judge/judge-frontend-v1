import type {
  ContestScoringMode,
  Division,
  ScoreboardReleaseMode,
} from '@/domains/contestAdministration/types';

export type JudgeLanguage =
  import('../../shared/judgeCatalog.ts').ActiveLanguage;

export type SubmissionKindFilter =
  | 'all'
  | 'participant'
  | 'operator_test'
  | 'participant_preview'
  | 'mock_judging';

export type SubtaskResult = {
  subtask_id: string;
  name: string;
  score: number | null;
  max_score: number;
  status: string;
  failed_testcase_order?: number | null;
};

export type SubmissionTimeline = {
  requested_at: number;
  preparing_at: number | null;
  judging_at: number | null;
  finished_at: number | null;
  status: string;
  rejudged: boolean;
  current: number | null;
  total: number | null;
  points: { at: number; current: number }[];
};

export type Submission = {
  language_catalog?: string | null;
  language_catalog_digest?: string | null;
  runtime_profile_id?: string | null;
  legacy_language?: boolean;
  rejudge_allowed?: boolean;
  rejudge_unavailable_reason?: string | null;

  /** Candidate grading stays separate from the published result until applied. */
  rejudging_progress?: RejudgingProgress | null;
  rejudged?: boolean;
  scoring_mode?: ContestScoringMode;
  score?: number | null;
  max_score?: number | null;
  subtask_results?: SubtaskResult[];
  submission_id: string;
  problem_id: string;
  problem_code?: string;
  problem_title?: string;
  division_id?: string;
  language: JudgeLanguage | string;
  status: string;
  submitted_at: string;
  memory_kb?: number | null;
  memory_usage_kb?: number | null;
  max_memory_kb?: number | null;
  time_ms?: number | null;
  execution_time_ms?: number | null;
  runtime_ms?: number | null;
  code_length_bytes?: number | null;
  source_code_length?: number | null;
  source_code?: string;
  compile_message?: string | null;
  judge_message?: string | null;
  runtime_reason?: string | null;
  failed_testcase_order?: number | null;
  progress_current?: number | null;
  progress_total?: number | null;
  progress_phase?: 'tle_confirmation' | null;
  progress_percent?: number | null;
  queue_position?: number | null;
  participant_team_id?: string;
  team_member_id?: string;
  submission_kind?:
    | 'participant'
    | 'operator_test'
    | 'participant_preview'
    | 'mock_judging'
    | string;
  submitted_by_name?: string | null;
  submitted_by_title?: string | null;
  submitted_by_email?: string | null;
  team_name?: string | null;
  member_name?: string | null;
  member_email?: string | null;
  problem?: {
    problem_id: string;
    problem_code: string;
    title: string;
  } | null;
  team?: {
    team_name: string;
  } | null;
  member?: {
    name: string;
    email?: string;
  } | null;
};

export type RejudgingProgress = {
  rejudging_id: string;
  batch_status?: 'pending' | 'ready' | 'blocked';
  status: string;
  progress_current?: number | null;
  progress_total?: number | null;
  progress_percent?: number | null;
  progress_phase?: 'tle_confirmation' | null;
};

export type SubmissionProgressState = Pick<
  Submission,
  | 'status'
  | 'progress_current'
  | 'progress_total'
  | 'progress_phase'
  | 'progress_percent'
  | 'queue_position'
> &
  Pick<
    Partial<Submission>,
    | 'submission_id'
    | 'submitted_at'
    | 'runtime_reason'
    | 'scoring_mode'
    | 'score'
    | 'max_score'
    | 'subtask_results'
  >;

export type SubmissionCreateRequest = {
  language: JudgeLanguage;
  source_code: string;
};

export type ScoreboardProblemScore = {
  score?: number;
  max_score?: number;
  subtask_scores?: SubtaskResult[];
  score_achieved_at?: string | null;
  pending_attempts?: number;
  problem_id?: string;
  problem_code: string;
  attempts: number;
  wrong_attempts: number;
  solved: boolean;
  penalty?: number | null;
  solved_at?: string | null;
  best_submission_id?: string;
  best_submitted_at?: string;
  best_status: string | null;
};

export type ScoreboardProblemStat = {
  problem_id: string;
  problem_code: string;
  total_submissions: number;
  accepted_submissions: number;
  accepted_team_count: number;
  attempted_team_count?: number;
  total_team_count?: number;
  acceptance_rate: number | null;
  team_acceptance_rate?: number | null;
  first_accepted_team_id?: string | null;
  first_accepted_team_name?: string | null;
  first_accepted_at?: string | null;
  first_accepted_elapsed_minutes?: number | null;
};

export type ScoreboardRow = {
  total_score?: number;
  max_score?: number;
  score_achieved_at?: string | null;
  is_finalized?: boolean;
  is_revealed?: boolean;
  /** Manual release: whether rank is the published final rank or a frozen rank. */
  rank_is_final?: boolean;
  rank: number;
  team_id?: string;
  team_name: string;
  division: string | null;
  division_id?: string;
  solved: number;
  penalty?: number | null;
  submission_count: number;
  last_improved_at?: string | null;
  last_solved_at?: string | null;
  problem_scores: ScoreboardProblemScore[];
};

export type ScoreboardResponse = {
  scoring_mode?: ContestScoringMode;
  release?: ScoreboardRelease;
  division: Division;
  frozen: boolean;
  problem_stats?: ScoreboardProblemStat[];
  rows: ScoreboardRow[];
};

export type OperatorScoreboardResponse = {
  scoring_mode?: ContestScoringMode;
  release?: ScoreboardRelease | null;
  frozen_public_view: boolean;
  operator_live_view: boolean;
  problem_stats?: ScoreboardProblemStat[];
  rows: (ScoreboardRow & { visible_to_team?: boolean })[];
};

export type OperatorPresentationScoreboardSection = {
  scoring_mode?: ContestScoringMode;
  release?: ScoreboardRelease | null;
  division: Division;
  frozen: boolean;
  problems: {
    problem_id: string;
    division_id?: string;
    problem_code: string;
    title: string;
    display_order?: number;
  }[];
  rows: ScoreboardRow[];
};

export type OperatorPresentationScoreboardResponse = {
  scoring_mode?: ContestScoringMode;
  available_divisions?: Pick<Division, 'division_id' | 'code' | 'name'>[];
  contest: {
    scoring_mode?: ContestScoringMode;
    status?: string;
    contest_id: string;
    title: string;
    start_at: string;
    end_at: string;
    freeze_at: string;
    scoreboard_freeze_mode?: string | null;
    scoreboard_release_mode?: ScoreboardReleaseMode;
  };
  sections: OperatorPresentationScoreboardSection[];
};

export type ScoreboardRelease = {
  revision?: number;
  undo?: {
    action: 'start' | 'rank' | 'next' | 'all' | 'automatic' | 'legacy';
    rank?: number;
  } | null;
  strategy?: ScoreboardReleaseMode;
  mode: 'not_started' | 'partial' | 'all';
  ranks: { rank: number; team_count: number; revealed: boolean }[];
  revealed_count: number;
  total_count: number;
  resolver?: {
    step: number;
    total_steps: number;
    pending_count: number;
    last_event: {
      team_id: string;
      team_name: string;
      problem_code: string;
      status: string;
      from_score?: number;
      to_score?: number;
      score_delta?: number;
      from_rank: number;
      to_rank: number;
    } | null;
  } | null;
};

export type ScoreboardReleaseAction = {
  action: 'start' | 'rank' | 'all' | 'next' | 'undo';
  rank?: number;
  expected_step?: number;
  expected_revision?: number;
};

export type JudgeDetail = {
  caseFiles: string;
  inputText: string;
  expectedText: string;
  actualText: string;
};
