import InterfaceIcon from '@/components/common/InterfaceIcon';
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ExperienceArrow,
  ExperienceReveal,
} from '@/components/common/PublicExperience';
import { getPublicJudgeStatus } from '@/domains/auditMonitoring/api';
import useDocumentVisibility from '@/shared/hooks/useDocumentVisibility';
import JudgeParticipantExperience from '@/components/public/JudgeParticipantExperience';
import './PublicExperience.css';

export default function JudgeStatusPage() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  useEffect(() => {
    const sectionId = hash.slice(1);
    if (sectionId.startsWith('judge-scoreboard')) {
      navigate(`/support/rules${hash}`, { replace: true });
      return;
    }
    if (sectionId.startsWith('judge-')) {
      document.getElementById(sectionId)?.scrollIntoView({ block: 'start' });
    }
  }, [hash, navigate]);

  const isDocumentVisible = useDocumentVisibility();
  const query = useQuery({
    queryKey: ['public-judge-status'],
    queryFn: getPublicJudgeStatus,
    refetchInterval: isDocumentVisible ? 5_000 : false,
    refetchIntervalInBackground: false,
  });
  const status = query.data;
  const unavailable = query.isError;
  const connected = !!status && status.active_node_count > 0 && !unavailable;
  const tone = unavailable
    ? 'unknown'
    : !status
      ? 'loading'
      : connected
        ? 'online'
        : 'offline';
  const title = unavailable
    ? '연결 상태를 확인하지 못했습니다.'
    : !status
      ? '채점 서버 연결 확인 중'
      : !connected
        ? '연결된 채점 서버 없음'
        : '채점 서버 연결됨';
  const description = unavailable
    ? '최신 상태를 가져오지 못했습니다.'
    : !status
      ? '채점 서버의 연결 상태를 확인하고 있습니다.'
      : !connected
        ? '현재 연결된 채점 서버가 없습니다. 제출한 코드의 상태는 대회 채점현황에서 확인해 주세요.'
        : '서버 연결을 확인했습니다. 내 코드의 진행 상황과 결과는 대회 채점현황에서 확인해 주세요.';
  return (
    <div className={`public-experience judge-experience is-${tone}`}>
      <header className="zs-guide-heading">
        <h1>채점 안내</h1>
      </header>
      <section
        className="experience-section experience-container"
        id="judge-now"
      >
        <ExperienceReveal>
          <div className="experience-section-heading">
            <div>
              <p className="experience-eyebrow">RIGHT NOW</p>
              <h2>채점 서버 연결 상태</h2>
            </div>
          </div>
          <div className={`judge-status-note is-${tone}`} role="status">
            <span className="judge-status-symbol">
              <InterfaceIcon
                name={connected ? 'check' : unavailable ? 'alert' : 'circle'}
              />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
          </div>
          <div className="judge-refresh">
            <span>
              <i
                className={query.isFetching ? 'is-refreshing' : ''}
                aria-hidden="true"
              />
              {query.isFetching ? '상태를 갱신하는 중입니다' : ''}
            </span>
            <span>
              마지막 확인{' '}
              <time
                dateTime={
                  query.dataUpdatedAt
                    ? new Date(query.dataUpdatedAt).toISOString()
                    : undefined
                }
              >
                {query.dataUpdatedAt
                  ? new Date(query.dataUpdatedAt).toLocaleTimeString('ko-KR', {
                      hour12: false,
                    })
                  : '아직 확인 전'}
              </time>
            </span>
            {unavailable ? (
              <button
                className="experience-text-link"
                disabled={query.isFetching}
                onClick={() => void query.refetch()}
                type="button"
              >
                다시 확인하기 <InterfaceIcon name="refresh" />
              </button>
            ) : null}
          </div>
        </ExperienceReveal>
      </section>

      <JudgeParticipantExperience />
      <section className="experience-container experience-section">
        <ExperienceReveal className="experience-callout">
          <div>
            <p className="experience-eyebrow">NEED A HAND?</p>
            <h2>
              결과가 궁금하거나,
              <br />
              도움이 필요하다면.
            </h2>
            <p>
              개별 제출은 대회 채점현황에서, 이용 중 궁금한 점은 도움말에서
              확인하세요.
            </p>
          </div>
          <div className="experience-actions">
            <Link className="experience-button is-dark" to="/contests">
              대회 목록 <ExperienceArrow />
            </Link>
            <Link className="experience-text-link" to="/support/help">
              채점 도움말 <ExperienceArrow />
            </Link>
          </div>
        </ExperienceReveal>
      </section>
    </div>
  );
}
