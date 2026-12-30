import { ContestName } from '@/components/contest/CertificationBadge';
import { ExperienceArrow } from '@/components/common/PublicExperience';
import ContestVisibilityTag from '@/components/ui/ContestVisibilityTag';
import type { ContestCardVisibility } from '@/domains/contestAdministration/presentation';
import { Link } from 'react-router-dom';

export type ContestDirectoryMeta = {
  phase: 'running' | 'upcoming' | 'ended';
  startAt: string;
  endAt: string;
  scheduleTbd: boolean;
};

function moment(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()))
    return { date: '일정 확인 중', time: '—', dateTime: undefined };
  return {
    date: new Intl.DateTimeFormat('ko-KR', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      weekday: 'short',
    }).format(date),
    time: new Intl.DateTimeFormat('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date),
    dateTime: value,
  };
}

function resourceGroups(labels: string[], visibility: ContestCardVisibility) {
  const groups = new Map<string, string[]>([
    ['비로그인 공개', []],
    ['참가자 전용', []],
  ]);
  for (const label of labels) {
    const suffix = label.endsWith(' 비로그인 공개')
      ? ' 비로그인 공개'
      : label.endsWith(' 참가자 공개 유지')
        ? ' 참가자 공개 유지'
        : '';
    const access =
      suffix === ' 비로그인 공개' && visibility === 'public'
        ? '비로그인 공개'
        : suffix
          ? '참가자 전용'
          : '자료';
    const names = groups.get(access) ?? [];
    names.push(suffix ? label.slice(0, -suffix.length) : label);
    groups.set(access, names);
  }
  return [...groups];
}

export default function ContestDirectoryCardContent({
  title,
  certified,
  organization,
  meta,
  participant,
  operatorActions,
  visibility,
  countdown,
  publicLabels,
}: {
  title: string;
  certified?: boolean;
  organization: string;
  meta: ContestDirectoryMeta;
  participant: boolean;
  operatorActions?: { operatorHref: string; overviewHref: string };
  visibility: ContestCardVisibility;
  countdown?: string;
  publicLabels: string[];
}) {
  const start = new Date(meta.startAt);
  const showResources = meta.phase === 'ended';
  const hasDate = !meta.scheduleTbd && Number.isFinite(start.getTime());
  const label = meta.scheduleTbd
    ? '일정 준비 중'
    : { running: '진행 중', upcoming: '시작 예정', ended: '종료' }[meta.phase];
  return (
    <div
      className={`directory-card-content is-${meta.phase} ${showResources ? 'has-resources' : ''} ${operatorActions ? 'has-operator-actions' : ''}`}
    >
      <div className="directory-card-topline">
        <div className="directory-card-labels">
          <span className={`directory-status is-${meta.phase}`}>
            <i />
            {label}
          </span>
          {participant ? (
            <span className="directory-personal">내 참가</span>
          ) : null}
          {operatorActions ? (
            <span className="directory-personal">운영</span>
          ) : null}
          <ContestVisibilityTag visibility={visibility} />
        </div>
        <div className="directory-card-trailing">
          {countdown && !meta.scheduleTbd ? (
            <span className="directory-countdown">{countdown}</span>
          ) : null}
          {operatorActions ? (
            <div className="directory-card-actions">
              <Link
                className="directory-card-action directory-card-action-primary"
                aria-label={`${title} 운영 화면`}
                to={operatorActions.operatorHref}
              >
                운영 화면 <ExperienceArrow />
              </Link>
              <Link
                className="directory-card-action directory-card-action-secondary"
                aria-label={`${title} 개요 화면`}
                to={operatorActions.overviewHref}
              >
                개요 화면 <ExperienceArrow />
              </Link>
            </div>
          ) : (
            <span className="directory-card-action">
              <span className="directory-card-action-label">대회 보기</span>
              <ExperienceArrow />
            </span>
          )}
        </div>
      </div>
      <div className="directory-card-heading">
        <div className="directory-card-date" aria-hidden="true">
          <span>{hasDate ? `${start.getMonth() + 1}월` : '일정'}</span>
          <strong>
            {hasDate ? String(start.getDate()).padStart(2, '0') : '—'}
          </strong>
          <span>{hasDate ? start.getFullYear() : '미정'}</span>
        </div>
        <div className="directory-card-info">
          <h3 title={certified ? undefined : title}>
            <ContestName title={title} certified={certified} />
          </h3>
          <span
            className="directory-organization"
            title={organization || 'ZOJ'}
          >
            {organization || 'ZOJ'}
          </span>
        </div>
      </div>
      <div className="directory-card-details">
        {meta.scheduleTbd ? (
          <p className="directory-schedule-tbd">대회 일정 미정</p>
        ) : (
          <ol className="directory-card-schedule" aria-label="대회 일정">
            {[
              { label: '시작', value: meta.startAt },
              { label: '종료', value: meta.endAt },
            ].map(({ label, value }) => {
              const schedule = moment(value);
              return (
                <li key={label}>
                  <span className="directory-schedule-label">{label}</span>
                  <div className="directory-schedule-detail">
                    <time
                      className="directory-schedule-time"
                      dateTime={schedule.dateTime}
                    >
                      {schedule.time}
                    </time>
                    <time dateTime={schedule.dateTime}>{schedule.date}</time>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      {showResources ? (
        <div className="directory-card-footer">
          <dl
            className="directory-resources"
            aria-label="종료 후 자료 공개 범위"
          >
            {resourceGroups(publicLabels, visibility).map(([access, names]) => (
              <div key={access}>
                <dt>{access}</dt>
                <dd title={names.length ? names.join(' · ') : undefined}>
                  {names.length ? names.join(' · ') : '없음'}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </div>
  );
}
