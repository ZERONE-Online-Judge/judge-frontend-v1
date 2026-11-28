import { contestTimerState } from '@/domains/contestAdministration/contestTimer';
import { countdownParts } from '@/domains/contestAdministration/operatorStatus';
import type { Contest } from '@/domains/contestAdministration/types';
import { useClockTick } from '@/shared/hooks/useAutoRefresh';

const labels = {
  draft: '일정 미정',
  unknown: '일정 확인 필요',
  before: '시작 전',
  running: '진행 중',
  ended: '종료',
};

function remainingLabel(milliseconds: number) {
  const parts = countdownParts(milliseconds);
  const hours = Number(parts.hours);
  const minutes = Number(parts.minutes);
  if (parts.days)
    return hours ? `${parts.days}일 ${hours}시간` : `${parts.days}일`;
  if (hours) return minutes ? `${hours}시간 ${minutes}분` : `${hours}시간`;
  return minutes ? `${minutes}분` : `${Number(parts.seconds)}초`;
}

export default function ContestHeaderStatus({ contest }: { contest: Contest }) {
  const now = useClockTick();
  if (!now) return null;

  const { phase, remaining } = contestTimerState(contest, now);
  return (
    <span className="site-contest-timing">
      <span className="site-contest-phase" data-phase={phase}>
        {labels[phase]}
      </span>
      {remaining !== null && (
        <span className="site-contest-remaining" role="timer" aria-live="off">
          {phase === 'before' ? '시작까지 ' : '종료까지 '}
          {remainingLabel(remaining)}
        </span>
      )}
    </span>
  );
}
