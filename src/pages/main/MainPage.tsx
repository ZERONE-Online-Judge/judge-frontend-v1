import InterfaceIcon from '@/components/common/InterfaceIcon';
import { ExperienceArrow } from '@/components/common/PublicExperience';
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
import { createElement, useEffect } from 'react';
import { Link } from 'react-router-dom';
import '@/pages/public/PublicExperience.css';
import './MainPage.css';

const phases = [
  {
    key: 'running',
    title: '진행 중',
    spotlight: '진행 중인 대회',
    empty: '진행 중인 대회가 없습니다.',
  },
  {
    key: 'upcoming',
    title: '다가오는 대회',
    spotlight: '다음 대회',
    empty: '공개된 예정 대회가 없습니다.',
  },
  {
    key: 'ended',
    title: '종료된 대회',
    spotlight: '최근 종료 대회',
    empty: '공개된 종료 대회가 없습니다.',
  },
] as const satisfies readonly {
  key: ContestDirectoryPhase;
  title: string;
  spotlight: string;
  empty: string;
}[];

type HomeContestPhase = (typeof phases)[number] & { contests: Contest[] };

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

function ContestSpotlight({
  section,
  pending,
  failed,
}: {
  section?: HomeContestPhase;
  pending: boolean;
  failed: boolean;
}) {
  const contest = section?.contests[0];
  return (
    <div className="contest-home-spotlight">
      <div className="contest-home-spotlight-label">
        <span className={`contest-home-dot is-${section?.key ?? 'empty'}`} />
        <span>{section?.spotlight ?? '대회 일정'}</span>
      </div>
      {section && contest ? (
        <>
          <h2>{contest.title}</h2>
          {contest.organization_name ? (
            <p>{contest.organization_name}</p>
          ) : null}
          <div className="contest-home-spotlight-meta">
            <div>
              <InterfaceIcon name="clock" />
              <ContestSchedule contest={contest} phase={section.key} />
            </div>
            <Link
              to={contestPath(contest)}
              className="contest-home-spotlight-link"
            >
              대회 보기 <ExperienceArrow />
            </Link>
          </div>
        </>
      ) : (
        <p className="contest-home-spotlight-empty" role="status">
          {pending
            ? '대회 일정을 불러오는 중입니다.'
            : failed
              ? '대회 일정을 불러오지 못했습니다.'
              : '공개된 대회가 없습니다.'}
        </p>
      )}
    </div>
  );
}

function ContestPhasePreview({ phase }: { phase: HomeContestPhase }) {
  return (
    <section className="contest-home-phase" aria-label={phase.title}>
      <div className="contest-home-phase-heading">
        <span
          className={`contest-home-dot is-${phase.key}`}
          aria-hidden="true"
        />
        <h3>{phase.title}</h3>
        <span>{phase.contests.length}</span>
      </div>
      {phase.contests.length ? (
        <ul>
          {phase.contests.slice(0, 2).map((contest) => (
            <li key={contest.contest_id}>
              <Link to={contestPath(contest)}>
                <div>
                  <strong>{contest.title}</strong>
                  <ContestSchedule contest={contest} phase={phase.key} />
                </div>
                <ExperienceArrow />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="contest-home-phase-empty">{phase.empty}</p>
      )}
      <Link
        className="contest-home-phase-link"
        to={`/contests?phase=${phase.key}`}
        aria-label={`${phase.title} 전체 보기`}
      >
        전체 보기 <ExperienceArrow />
      </Link>
    </section>
  );
}

export default function MainPage() {
  useEffect(() => {
    const moduleId = 'zoj-public-notices-module';
    if (
      document.getElementById(moduleId) ||
      window.customElements.get('zoj-public-notices')
    )
      return;
    const script = document.createElement('script');
    script.id = moduleId;
    script.type = 'module';
    script.src = '/assets/zoj-shared/v5/zoj-public-notices.js';
    document.head.append(script);
  }, []);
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
  return (
    <div className="public-experience home-experience">
      <HomeHero />
      <section
        className="experience-container contest-home-directory"
        aria-labelledby="contest-home-directory-title"
      >
        <div className="contest-home-heading">
          <h2 id="contest-home-directory-title">대회 일정과 결과</h2>
          <Link className="experience-text-link" to="/contests">
            전체 대회 보기 <ExperienceArrow />
          </Link>
        </div>
        {contestsQuery.isError ? (
          <div className="home-feed-message is-error" role="alert">
            <p>대회 정보를 갱신하지 못했습니다.</p>
            <button
              type="button"
              disabled={contestsQuery.isFetching}
              onClick={() => void contestsQuery.refetch()}
            >
              다시 확인하기 <InterfaceIcon name="refresh" />
            </button>
          </div>
        ) : null}
        <ContestSpotlight
          section={sections.find(({ contests }) => contests.length > 0)}
          pending={contestsQuery.isPending}
          failed={contestsQuery.isError}
        />
        {contestsQuery.data ? (
          <div className="contest-home-phase-grid">
            {sections.map((phase) => (
              <ContestPhasePreview key={phase.key} phase={phase} />
            ))}
          </div>
        ) : null}
        <div className="contest-home-utility">
          <Link className="experience-text-link" to="/support">
            대회 참가 방법 <ExperienceArrow />
          </Link>
        </div>
      </section>
      {createElement('zoj-public-notices')}
    </div>
  );
}
