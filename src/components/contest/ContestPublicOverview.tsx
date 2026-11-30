import InterfaceIcon from '@/components/common/InterfaceIcon';
import { PageHeading } from '@/components/common/PageLayout';
import ContestOverviewBanner from '@/components/contest/ContestOverviewBanner';
import ContestPublicSchedule from '@/components/contest/ContestPublicSchedule';
import ContestStaffCredits from '@/components/contest/ContestStaffCredits';
import { useClockTick } from '@/shared/hooks/useAutoRefresh';
import { Link } from 'react-router-dom';
import ContestPageFrame from '@/components/contest/ContestPageFrame';
import ContestPageNavigation from '@/components/contest/ContestPageNavigation';
import { contestAccessPhase } from '@/domains/contestAdministration/logic';
import type { PublicContestDetail } from '@/domains/contestAdministration/types';
import './ContestPublicOverview.css';

type PublicOverviewDetail = PublicContestDetail & {
  participant_count?: number;
  team_count?: number;
};

function durationLabel(start: string, end: string, scheduleTbd: boolean) {
  const duration = new Date(end).getTime() - new Date(start).getTime();
  if (scheduleTbd || !Number.isFinite(duration) || duration <= 0) return '미정';
  const minutes = Math.floor(duration / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const restMinutes = minutes % 60;
  return (
    [
      days && `${days}일`,
      hours && `${hours}시간`,
      restMinutes && `${restMinutes}분`,
    ]
      .filter(Boolean)
      .join(' ') || '1분 미만'
  );
}

function isKnownCount(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export default function ContestPublicOverview({
  detail,
  showOperatorLink,
}: {
  detail: PublicOverviewDetail;
  showOperatorLink: boolean;
}) {
  const {
    contest,
    divisions,
    participant_count: participantCount,
    team_count: teamCount,
  } = detail;
  const now = useClockTick(250);
  const phase = contestAccessPhase(contest);
  const ended = phase === 'ended';
  const hideCounts = Boolean(
    contest.hide_participation_counts_before_start &&
    (phase === 'before' || phase === 'schedule_tbd'),
  );
  const scheduleTbd = phase === 'schedule_tbd';

  return (
    <ContestPageFrame>
      <div className="contest-public-links">
        <Link className="contest-public-back" to="/contests">
          <span aria-hidden="true">
            <InterfaceIcon name="arrowLeft" />
          </span>{' '}
          대회 목록
        </Link>
        {showOperatorLink ? (
          <Link
            className="contest-public-operator"
            to={`/operator/contests/${encodeURIComponent(contest.contest_id)}`}
          >
            운영 화면 <InterfaceIcon name="arrowRight" size={14} />
          </Link>
        ) : null}
      </div>
      <PageHeading
        eyebrow={contest.title}
        className="gap-4"
        title="대회 개요"
        variant="contest"
      />

      <div className="contest-public-overview">
        <ContestPageNavigation
          contest={contest}
          contestId={contest.contest_id}
        />

        <section
          className="contest-public-description"
          id="contest-public-introduction"
          aria-label="대회 소개"
        >
          <ContestOverviewBanner
            contest={contest}
            footerContent={
              <dl className="contest-public-facts" aria-label="대회 참가 정보">
                <div className="contest-public-stat">
                  <dt>
                    <InterfaceIcon name="clock" size={14} />
                    진행 시간
                  </dt>
                  <dd>
                    <strong>
                      {durationLabel(
                        contest.start_at,
                        contest.end_at,
                        scheduleTbd,
                      )}
                    </strong>
                  </dd>
                </div>
                {!hideCounts ? (
                  <div className="contest-public-stat">
                    <dt>
                      <InterfaceIcon name="people" size={14} />
                      {ended ? '참가자' : '등록된 참가자'}
                    </dt>
                    <dd>
                      <strong>
                        {isKnownCount(participantCount)
                          ? `${participantCount.toLocaleString('ko-KR')}명`
                          : '집계 정보 없음'}
                      </strong>
                      {isKnownCount(teamCount) ? (
                        <span className="contest-public-stat-caption">
                          {teamCount.toLocaleString('ko-KR')}개 참가팀
                        </span>
                      ) : null}
                    </dd>
                  </div>
                ) : null}
              </dl>
            }
          />
          <div className="contest-public-description-body">
            <ContestPublicSchedule contest={contest} phase={phase} now={now} />
            {divisions.length > 0 ? (
              <section
                className="contest-public-divisions"
                aria-labelledby="contest-public-divisions-title"
              >
                <h3 id="contest-public-divisions-title">참가 부문</h3>
                <ul>
                  {[...divisions]
                    .sort(
                      (left, right) =>
                        (left.display_order ?? 0) - (right.display_order ?? 0),
                    )
                    .map((division) => (
                      <li key={division.division_id}>
                        <strong>{division.name}</strong>
                        {division.description?.trim() ? (
                          <p>{division.description}</p>
                        ) : null}
                      </li>
                    ))}
                </ul>
              </section>
            ) : null}
          </div>
          <ContestStaffCredits credits={detail.staff_credits} />
        </section>
      </div>
    </ContestPageFrame>
  );
}
