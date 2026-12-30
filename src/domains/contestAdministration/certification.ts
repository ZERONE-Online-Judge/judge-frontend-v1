import { apiRequest } from '@/shared/api/client';

export type Qualification = {
  kind: 'codeforces' | 'atcoder' | 'icpc' | null;
  value: number | null;
  proof: string;
  external: boolean;
};
export type Review = {
  authors: string[];
  reviewers: string[];
  quality: string;
  topics: string;
  similarity: string;
  statement_notes: string;
  test_notes: string;
  checks: string[];
  note: string;
};
export type Sheet = {
  applied: boolean;
  prepared: boolean;
  history_proof: string;
  qualifications: Record<string, Qualification>;
  problems: Record<string, Review>;
  checks: string[];
  note: string;
  reviewed: boolean;
};
export type Member = {
  id: string;
  name: string;
  owner: boolean;
  handle?: string;
  title: string;
  role: 'author' | 'reviewer' | 'lead';
  solved_handle?: string;
  solved_count?: number | null;
  affiliations?: string[];
  level?: 'A' | 'B';
  method?: string;
};
export type ProblemInfo = {
  id: string;
  code: string;
  division: string;
  title: string;
  statement: boolean;
  editorial: boolean;
  time_ms: number;
  memory_mb: number;
  version: number | null;
  tests: number;
  assets: number;
  ready: boolean;
  runs: Record<string, { accepted: number; attempts: number }>;
  report: {
    reason: string;
    tags: string[];
    quality: string;
    errors: number;
    warnings: number;
    runs: number;
    similar: { label: string; reason: string; number: number | null }[];
    findings: {
      area: string;
      reason: string;
      example: string;
      error: boolean;
    }[];
  };
};
export type Decision =
  | 'voluntary'
  | 'force'
  | 'request'
  | 'accept'
  | 'reject'
  | 'cancel';
type Event = {
  action: Decision | 'applied' | 'approved' | 'retrospective';
  at: string;
  actor: string;
  reason: string;
};
export type Certification = {
  retrospective: boolean;
  can_convert: boolean;
  is_owner: boolean;
  conversion_request: Event | null;
  events: Event[];
  title: string;
  organization: string;
  revision: number;
  fingerprint: string;
  checklist: Sheet;
  can_edit: boolean;
  can_review: boolean;
  certified_at: string | null;
  updated_at: string | null;
  updated_by: string | null;
  stale: boolean;
  steps: boolean[];
  ready: boolean;
  members: Member[];
  has_owner: boolean;
  history: number;
  external_count: number;
  external_needed: number;
  problems: ProblemInfo[];
  problem_checks: Record<string, string>;
  contest_checks: Record<string, string>;
  thresholds: Record<string, Record<string, number>>;
  schedule: {
    applied_at: string | null;
    submitted_at: string | null;
    apply_by: string | null;
    submit_by: string | null;
    start: string | null;
    late: boolean;
    overdue: boolean;
    open: boolean;
    timely: boolean;
  };
};
export function certification(
  cid: string,
  token: string,
  update?: Pick<Certification, 'revision' | 'fingerprint'> &
    ({ checklist: Sheet } | { action: Decision; reason: string }),
) {
  return apiRequest<Certification>(
    `/operator/contests/${cid}/certification`,
    token,
    update ? { method: 'PUT', body: JSON.stringify(update) } : undefined,
  );
}
