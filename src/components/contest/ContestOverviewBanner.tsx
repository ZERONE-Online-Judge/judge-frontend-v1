import CertificationBadge from '@/components/contest/CertificationBadge';
import { useId, useMemo, type ReactNode } from 'react';
import ContestIntroduction from '@/components/contest/ContestIntroduction';
import { contestAccessPhase } from '@/domains/contestAdministration/logic';
import { contestOverviewText } from '@/domains/contestAdministration/overviewText';
import type { Contest } from '@/domains/contestAdministration/types';
import { useClockTick } from '@/shared/hooks/useAutoRefresh';
import './ContestOverviewBanner.css';

const phaseCopy = {
  schedule_tbd: ['일정 미정', '대회 일정을 준비하고 있습니다.'],
  before: ['진행 예정', '시작 예정인 대회입니다.'],
  running: ['진행 중', '대회가 진행 중입니다.'],
  ended: ['종료된 대회', '종료된 대회입니다.'],
};

export default function ContestOverviewBanner({
  contest,
  footerContent,
}: {
  contest: Contest;
  footerContent?: ReactNode;
}) {
  const titleId = useId();
  useClockTick();
  const phase = contestAccessPhase(contest);
  const [status, description] = phaseCopy[phase];
  const introduction = useMemo(
    () => contestOverviewText(contest.overview, contest.overview_format),
    [contest.overview, contest.overview_format],
  );
  const affiliations = (
    [
      ['주최', contest.organization_name],
      ['주관', contest.organizer_name],
      ['후원', contest.sponsor_name],
    ] as const
  ).filter(([, name]) => name?.trim());

  return (
    <section className="contest-public-hero" aria-labelledby={titleId}>
      <div className="contest-public-orbit" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="contest-public-hero-top">
        {contest.zoj_certified ? (
          <CertificationBadge />
        ) : (
          <span className="contest-public-eyebrow">ZOJ / CONTEST</span>
        )}
        <span className="contest-public-status" data-phase={phase}>
          <i aria-hidden="true" />
          {status}
        </span>
      </div>
      <div className="contest-public-hero-copy">
        <p className="contest-public-organization">
          {contest.organization_name || '주최 정보 준비 중'}
        </p>
        <p className="contest-public-hero-title" id={titleId}>
          {contest.title}
        </p>
        {introduction.trim() ? (
          <div className="contest-public-intro">
            <ContestIntroduction value={introduction} />
          </div>
        ) : (
          <p className="contest-public-intro">{description}</p>
        )}
      </div>
      {(footerContent || affiliations.length > 0) && (
        <div className="contest-public-hero-bottom">
          {footerContent}
          {affiliations.length > 0 && (
            <dl className="contest-banner-affiliations" aria-label="대회 기관">
              {affiliations.map(([label, name]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{name}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </section>
  );
}
