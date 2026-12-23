import { ProblemResultBadge } from '@zoj/problem-workspace-ui';
import '@zoj/problem-workspace-ui/result.css';
import type { Problem } from '@/domains/problemManagement/types';

export default function ContestProblemResult({
  problem,
  compact = false,
  scored = problem.scoring_mode === 'ioi',
}: {
  problem: Problem;
  compact?: boolean;
  scored?: boolean;
}) {
  const score = scored ? problem.score : null;
  // The scoreboard initializes even unattempted problems with zero points.
  const status =
    problem.solve_status === 'accepted' || score === 100
      ? 'accepted'
      : problem.solve_status === 'wrong' ||
          problem.solve_status === 'partial' ||
          (score != null && score > 0)
        ? 'wrong_answer'
        : problem.has_attempted
          ? 'pending'
          : 'unsubmitted';
  return (
    <ProblemResultBadge
      status={status}
      score={score}
      maximum={100}
      compact={compact}
    />
  );
}
