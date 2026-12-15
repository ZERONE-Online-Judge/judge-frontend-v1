import InterfaceIcon from '@/components/common/InterfaceIcon';
import { getPublicContests } from '@/domains/contestAdministration/api';
import { contestAccessPhase } from '@/domains/contestAdministration/logic';
import {
  contestDirectoryPhase,
  sortContestsForDirectory,
  type ContestDirectoryPhase,
} from '@/domains/contestAdministration/presentation';
import type { Contest } from '@/domains/contestAdministration/types';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { useSessionStore } from '@/domains/identityAccess/sessionStore';
import HomeHero from '@/pages/main/HomeHero';
import useDocumentVisibility from '@/shared/hooks/useDocumentVisibility';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import '@/service-home.css';
import './MainPage.css';

const phases = [
  {
    key: 'running',
    title: '진행 중',
    empty: '진행 중인 대회가 없습니다.',
  },
  {
    key: 'upcoming',
    title: '다가오는 대회',
    empty: '공개된 예정 대회가 없습니다.',
  },
  {
    key: 'ended',
    title: '종료된 대회',
    empty: '공개된 종료 대회가 없습니다.',
  },
] as const satisfies readonly {
  key: ContestDirectoryPhase;
  title: string;
  empty: string;
}[];

const timeFormatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function contestPath(contest: Contest) {
  return `/contests/${encodeURIComponent(contest.contest_id)}`;
}

function ContestSchedule({
  contest,
  phase,
}: {
  contest: Contest;
  phase: ContestDirectoryPhase;
}) {
  const value = phase === 'upcoming' ? contest.start_at : contest.end_at;
  if (
    contestAccessPhase(contest) === 'schedule_tbd' ||
    !Number.isFinite(Date.parse(value))
  ) {
    return <span>일정 미정</span>;
  }
  return (
    <span>
      <time dateTime={value}>{timeFormatter.format(new Date(value))}</time>{' '}
      {phase === 'upcoming' ? '시작' : '종료'}
    </span>
  );
}

export default function MainPage() {
  const [selected, selectPhase] = useState<ContestDirectoryPhase>();
  const visible = useDocumentVisibility();
  const directoryToken = useSessionStore(
    (state) =>
      state.generalSession?.accessToken ??
      state.participantSession?.accessToken,
  );
  const contestsQuery = useQuery({
    queryKey: ['public-contests', tokenQueryIdentity(directoryToken)],
    queryFn: () => getPublicContests(directoryToken),
    refetchInterval: visible ? 15_000 : false,
    refetchIntervalInBackground: false,
  });
  const contests = contestsQuery.data ?? [];
  const sections = phases.map((phase) => ({
    ...phase,
    contests: sortContestsForDirectory(
      contests.filter(
        (contest) => contestDirectoryPhase(contest) === phase.key,
      ),
    ),
  }));

  const active =
    sections.find(({ key }) => key === selected) ??
    sections.find((section) => section.contests.length) ??
    sections[0];
  return (
    <div className="zh-home contest-home">
      <HomeHero>
        <section
          className="zh-wrap zh-section"
          aria-labelledby="contest-home-directory-title"
        >
          <div className="zh-heading">
            <h2 id="contest-home-directory-title">대회 일정과 결과</h2>
            <Link className="zh-link" to="/contests">
              전체 대회 보기 <InterfaceIcon name="arrowRight" size={16} />
            </Link>
          </div>
          {contestsQuery.isError && (
            <div className="zh-feedback" role="alert">
              대회 정보를 갱신하지 못했습니다.
              <button
                type="button"
                disabled={contestsQuery.isFetching}
                onClick={() => void contestsQuery.refetch()}
              >
                다시 확인하기
              </button>
            </div>
          )}
          {contestsQuery.data && (
            <>
              <div
                className="contest-home-phases"
                role="group"
                aria-label="대회 상태"
              >
                {sections.map((section) => (
                  <button
                    key={section.key}
                    type="button"
                    aria-pressed={section.key === active.key}
                    onClick={() => selectPhase(section.key)}
                  >
                    {section.title} <span>{section.contests.length}</span>
                  </button>
                ))}
              </div>
              <section
                className="contest-home-results"
                aria-label={active.title}
              >
                {active.contests.length > 0 ? (
                  <ul>
                    {active.contests.slice(0, 4).map((contest) => (
                      <li key={contest.contest_id}>
                        <Link to={contestPath(contest)}>
                          <strong>{contest.title}</strong>
                          <span>{contest.organization_name}</span>
                          <ContestSchedule
                            contest={contest}
                            phase={active.key}
                          />
                          <InterfaceIcon name="arrowRight" size={18} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="zh-feedback">{active.empty}</p>
                )}
                {active.contests.length > 0 && (
                  <Link
                    className="zh-link contest-home-phase-link"
                    to={'/contests?phase=' + active.key}
                  >
                    {active.title} 전체 보기{' '}
                    <InterfaceIcon name="arrowRight" size={16} />
                  </Link>
                )}
              </section>
            </>
          )}
        </section>
      </HomeHero>
    </div>
  );
}
