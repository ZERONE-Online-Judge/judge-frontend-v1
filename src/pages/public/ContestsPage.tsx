import usePublicMotion from '@/shared/hooks/usePublicMotion';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import ContestPublicPageHeading from '@/components/contest/ContestPublicPageHeading';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ExperienceArrow,
  ExperienceReveal,
} from '@/components/common/PublicExperience';
import useDocumentVisibility from '@/shared/hooks/useDocumentVisibility';
import './PublicExperience.css';
import './ContestsPage.css';
import ContestListItem from '@/components/ui/ContestListItem';
import {
  getOperatorContests,
  getPublicContests,
} from '@/domains/contestAdministration/api';
import { contestAccessPhase } from '@/domains/contestAdministration/logic';
import {
  contestDirectoryPhase,
  sortContestsForDirectory,
  toContestCardData,
  type ContestDirectoryPhase,
} from '@/domains/contestAdministration/presentation';
import type { Contest } from '@/domains/contestAdministration/types';
import { isServiceMaster } from '@/domains/identityAccess/permissions';
import { tokenQueryIdentity } from '@/domains/identityAccess/queryIdentity';
import { useSessionStore } from '@/domains/identityAccess/sessionStore';
import { useRefreshGeneralSession } from '@/domains/identityAccess/useRefreshGeneralSession';

type ContestFilter = 'all' | 'mine';

type ContestSection = {
  contests: Contest[];
  description: string;
  key: ContestDirectoryPhase;
  title: string;
};

const contestSections: Omit<ContestSection, 'contests'>[] = [
  {
    description: '현재 진행 중인 대회입니다.',
    key: 'running',
    title: '진행 중인 대회',
  },
  {
    description: '시작 예정인 대회입니다.',
    key: 'upcoming',
    title: '시작을 기다리는 대회',
  },
  {
    description: '종료된 대회입니다.',
    key: 'ended',
    title: '종료된 대회',
  },
];

export default function ContestsPage() {
  const motion = usePublicMotion();
  const [params, setParams] = useSearchParams();
  const filter: ContestFilter = params.get('view') === 'mine' ? 'mine' : 'all';
  const requestedPhase = params.get('phase');
  const phaseFilter =
    contestSections.find(({ key }) => key === requestedPhase)?.key ?? 'all';
  const [search, setSearch] = useState('');
  function setFilterParam(key: 'view' | 'phase', value: string) {
    const next = new URLSearchParams(params);
    if (value === 'all') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true, preventScrollReset: true });
  }
  const isDocumentVisible = useDocumentVisibility();
  useRefreshGeneralSession();
  const generalSession = useSessionStore((state) => state.generalSession);
  const participantSession = useSessionStore(
    (state) => state.participantSession,
  );
  const directoryToken =
    generalSession?.accessToken ?? participantSession?.accessToken;
  const operatorToken = generalSession?.operatorSession?.accessToken;
  const operatorQueryIdentity = tokenQueryIdentity(operatorToken);
  const contestsQuery = useQuery({
    queryKey: ['public-contests', tokenQueryIdentity(directoryToken)],
    queryFn: () => getPublicContests(directoryToken),
    refetchInterval: isDocumentVisible ? 15_000 : false,
    refetchIntervalInBackground: false,
  });
  const operatorContestsQuery = useQuery({
    enabled: Boolean(operatorToken),
    queryKey: ['operator', 'contests', operatorQueryIdentity],
    queryFn: () => getOperatorContests(operatorToken!),
    refetchInterval: isDocumentVisible ? 15_000 : false,
    refetchIntervalInBackground: false,
  });

  const operatorContests =
    operatorContestsQuery.data ??
    generalSession?.operatorContests.map((entry) => entry.contest) ??
    [];
  const contestById = new Map<string, Contest>();
  for (const contest of contestsQuery.data ?? []) {
    contestById.set(contest.contest_id, contest);
  }
  for (const contest of operatorContests) {
    contestById.set(contest.contest_id, {
      ...contest,
      zoj_certified:
        contest.zoj_certified ??
        contestById.get(contest.contest_id)?.zoj_certified,
    });
  }
  const contests = [...contestById.values()];
  const participantContestIds = new Set(
    generalSession?.participantContests.map(
      (item) => item.contest.contest_id,
    ) ?? [],
  );
  const operatorContestIds = new Set(
    operatorContests.map((contest) => contest.contest_id),
  );
  const canOperateAllContests = Boolean(
    generalSession && isServiceMaster(generalSession),
  );
  const visibleContests =
    filter === 'mine'
      ? canOperateAllContests
        ? contests
        : contests.filter(
            (contest) =>
              participantContestIds.has(contest.contest_id) ||
              operatorContestIds.has(contest.contest_id),
          )
      : contests;
  const keyword = search.trim().toLocaleLowerCase('ko-KR');
  const searchedContests = visibleContests.filter(
    (contest) =>
      !keyword ||
      `${contest.title} ${contest.organization_name}`
        .toLocaleLowerCase('ko-KR')
        .includes(keyword),
  );
  const phaseCounts = Object.fromEntries(
    contestSections.map((section) => [
      section.key,
      searchedContests.filter(
        (contest) => contestDirectoryPhase(contest) === section.key,
      ).length,
    ]),
  );
  const sections = contestSections
    .filter((section) => phaseFilter === 'all' || phaseFilter === section.key)
    .map((section) => ({
      ...section,
      contests: sortContestsForDirectory(
        searchedContests.filter(
          (contest) => contestDirectoryPhase(contest) === section.key,
        ),
      ),
    }));

  const displayedCount = sections.reduce(
    (total, section) => total + section.contests.length,
    0,
  );
  const waiting =
    contestsQuery.isLoading ||
    (Boolean(operatorToken) && operatorContestsQuery.isLoading);
  const failed = contestsQuery.isError || operatorContestsQuery.isError;
  const showSignIn = filter === 'mine' && !generalSession;
  function clearFilters() {
    setSearch('');
    setFilterParam('phase', 'all');
  }

  return (
    <div data-motion={motion} className="public-experience contest-directory">
      <section
        className="experience-container experience-section contest-public-page-content directory-content"
        id="contest-directory"
      >
        <ContestPublicPageHeading
          title="대회 목록"
          description="진행 중인 대회와 다가오는 일정을 한눈에 확인하세요."
        >
          <span className="directory-total">
            {waiting && !contests.length
              ? '불러오는 중'
              : `전체 ${contests.length}개 대회`}
          </span>
        </ContestPublicPageHeading>
        <div className="directory-toolbar">
          <div className="directory-scope" role="group" aria-label="대회 범위">
            {[
              ['all', '전체 대회'],
              ['mine', '내 대회'],
            ].map(([value, label]) => (
              <button
                aria-pressed={filter === value}
                onClick={() => setFilterParam('view', value)}
                type="button"
                key={value}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="directory-search">
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 5 5" />
            </svg>
            <label className="sr-only" htmlFor="contest-directory-search">
              대회 검색
            </label>
            <input
              id="contest-directory-search"
              type="search"
              placeholder="대회명이나 주최 기관으로 검색"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search ? (
              <button
                aria-label="검색어 지우기"
                onClick={() => setSearch('')}
                type="button"
              >
                ×
              </button>
            ) : null}
          </div>
        </div>
        <div
          className="directory-phases"
          role="group"
          aria-label="대회 진행 상태"
        >
          {[
            ['all', '모든 일정'],
            ['running', '진행 중'],
            ['upcoming', '시작 예정'],
            ['ended', '종료'],
          ].map(([value, label]) => (
            <button
              aria-pressed={phaseFilter === value}
              onClick={() => setFilterParam('phase', value)}
              key={value}
              type="button"
            >
              {label}
              <span>
                {waiting && !contests.length
                  ? '—'
                  : value === 'all'
                    ? searchedContests.length
                    : phaseCounts[value]}
              </span>
            </button>
          ))}
        </div>
        {failed ? (
          <div className="directory-message is-error" role="alert">
            <div>
              <strong>
                {contests.length
                  ? '일부 대회 정보를 갱신하지 못했어요.'
                  : '대회 목록을 불러오지 못했어요.'}
              </strong>
              <p>
                {contests.length
                  ? '지금 보이는 정보를 참고하고 잠시 후 다시 확인해 주세요.'
                  : '연결 상태를 확인한 뒤 다시 시도해 주세요.'}
              </p>
            </div>
            <button
              disabled={
                contestsQuery.isFetching || operatorContestsQuery.isFetching
              }
              onClick={() => {
                void contestsQuery.refetch();
                if (operatorToken) void operatorContestsQuery.refetch();
              }}
              type="button"
            >
              다시 확인하기 <InterfaceIcon name="refresh" />
            </button>
          </div>
        ) : null}
        {showSignIn ? (
          <div className="directory-empty">
            <span aria-hidden="true">
              <InterfaceIcon name="arrowUpRight" />
            </span>
            <h3>내 대회 조회</h3>
            <p>
              ZOJ 계정으로 로그인하면 참가 중인 대회와 운영하는 대회를 확인할 수
              있습니다.
            </p>
            <Link
              className="experience-button is-dark"
              to={`/login?${new URLSearchParams({
                moveTo: `/contests?${params}`,
              })}`}
            >
              로그인하기 <ExperienceArrow />
            </Link>
          </div>
        ) : (
          <>
            {waiting && !contests.length ? (
              <div className="directory-loading" role="status">
                <p>대회 일정을 불러오는 중입니다.</p>
                <div aria-hidden="true">
                  {[0, 1, 2].map((i) => (
                    <div key={i}>
                      <i />
                      <span>
                        <b />
                        <b />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="directory-sections">
              {sections.map((section) =>
                section.contests.length ? (
                  <section
                    className={`directory-section is-${section.key}`}
                    key={section.key}
                  >
                    <header className="contest-public-section-heading">
                      <div>
                        <h2>{section.title}</h2>
                        <p>{section.description}</p>
                      </div>
                      <span>{section.contests.length}개</span>
                    </header>
                    <ul>
                      {section.contests.map((contest) => {
                        const isOperatorContest =
                          canOperateAllContests ||
                          operatorContestIds.has(contest.contest_id);
                        return (
                          <ContestListItem
                            key={contest.contest_id}
                            href={
                              isOperatorContest
                                ? `/operator/contests/${encodeURIComponent(contest.contest_id)}`
                                : undefined
                            }
                            directoryMeta={{
                              phase: section.key,
                              startAt: contest.start_at,
                              endAt: contest.end_at,
                              scheduleTbd:
                                contestAccessPhase(contest) === 'schedule_tbd',
                            }}
                            {...toContestCardData(contest)}
                          />
                        );
                      })}
                    </ul>
                  </section>
                ) : null,
              )}
            </div>
            {!waiting && !failed && displayedCount === 0 ? (
              <div className="directory-empty">
                <span aria-hidden="true">
                  <InterfaceIcon
                    name={
                      search || phaseFilter !== 'all' ? 'search' : 'asterisk'
                    }
                  />
                </span>
                <h3>
                  {search || phaseFilter !== 'all'
                    ? '조건에 맞는 대회가 없습니다.'
                    : filter === 'mine'
                      ? '등록된 대회가 없습니다.'
                      : '공개된 대회가 없습니다.'}
                </h3>
                <p>
                  {search || phaseFilter !== 'all'
                    ? '다른 검색어나 일정으로 다시 찾아보세요.'
                    : filter === 'mine'
                      ? '참가 등록에 사용한 이메일이 맞는지 확인해 주세요.'
                      : '공개된 대회는 이 목록에 표시됩니다.'}
                </p>
                {search || phaseFilter !== 'all' ? (
                  <button
                    className="experience-text-link"
                    onClick={clearFilters}
                    type="button"
                  >
                    검색 조건 초기화 <ExperienceArrow />
                  </button>
                ) : filter === 'mine' ? (
                  <button
                    className="experience-text-link"
                    onClick={() => setFilterParam('view', 'all')}
                    type="button"
                  >
                    전체 대회 둘러보기 <ExperienceArrow />
                  </button>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </section>
      <section className="experience-soft-section">
        <div className="experience-container directory-guide">
          <ExperienceReveal className="directory-guide-inner">
            <div>
              <p className="experience-eyebrow">참가 안내</p>
              <h2>대회 참가 방법</h2>
              <p>
                로그인, 코드 제출, 결과 확인 방법은 이용안내에서 확인할 수
                있습니다.
              </p>
            </div>
            <Link className="experience-button is-dark" to="/support">
              참가 방법 알아보기 <ExperienceArrow />
            </Link>
          </ExperienceReveal>
        </div>
      </section>
    </div>
  );
}
