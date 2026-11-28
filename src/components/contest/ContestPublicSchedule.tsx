import type { Contest } from '@/domains/contestAdministration/types';
import type { contestAccessPhase } from '@/domains/contestAdministration/logic';
import ContestScheduleClock from '@/components/contest/ContestScheduleClock';

export default function ContestPublicSchedule({
  contest,
  phase,
  now,
}: {
  contest: Contest;
  phase: ReturnType<typeof contestAccessPhase>;
  now: number;
}) {
  return (
    <section
      className="contest-public-schedule"
      data-phase={phase}
      aria-labelledby="contest-public-schedule-title"
    >
      <header className="contest-public-schedule-heading">
        <h3 id="contest-public-schedule-title">대회 일정</h3>
        <span>한국 시간 (KST)</span>
      </header>
      <ContestScheduleClock contest={contest} now={now} />
    </section>
  );
}
