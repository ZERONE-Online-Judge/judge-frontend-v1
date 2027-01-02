import ContestCertificationGuide from './ContestCertificationGuide';
import usePublicMotion from '@/shared/hooks/usePublicMotion';
import ServiceHelp from '@/ServiceHelp';
import NotFoundPage from './NotFoundPage';
import ContestRules from './ContestRules';
import PortalRedirectPage from '@/pages/public/PortalRedirectPage';
import { createElement, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { ExperienceReveal } from '@/components/common/PublicExperience';
import './PublicExperience.css';
import { supportSections } from '@/data/supportGuideContent';
import { useFrontendUpdateBlocker } from '@/shared/hooks/useFrontendUpdateBlocker';

export default function SupportGuidePage() {
  const motion = usePublicMotion();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const pathTab = location.pathname.split('/')[2];
  const hosting = pathTab === 'host';
  const requestedTab = hosting ? 'contact' : pathTab || searchParams.get('tab');
  const activeSection = supportSections.find(
    (section) => section.id === requestedTab,
  );
  const [contactState, setContactState] = useState({
    dirty: false,
    pending: false,
  });
  useFrontendUpdateBlocker(requestedTab === 'contact' && contactState.dirty);
  useFrontendUpdateBlocker(
    requestedTab === 'contact' && contactState.pending,
    'operation',
  );

  if (!pathTab && requestedTab === 'privacy') return <PortalRedirectPage />;

  if (pathTab === 'certification') return <ContestCertificationGuide />;
  if (!activeSection) return <NotFoundPage />;

  if (!pathTab) {
    const params = new URLSearchParams(searchParams);
    params.delete('tab');
    return (
      <Navigate
        replace
        to={{
          pathname: `/support/${activeSection.id}`,
          search: params.size ? `?${params}` : '',
          hash: location.hash,
        }}
      />
    );
  }

  if (activeSection.id === 'rules') {
    return <ContestRules section={activeSection} />;
  }

  if (activeSection.id === 'help') {
    return (
      <ServiceHelp
        title="대회 도움말"
        questions={activeSection.groups}
        contact={<Link to="/support/contact">대회 문의</Link>}
      >
        <Link to="/support/rules">대회 규칙</Link>
        <Link to="/support/certification">ZOJ 인증 대회란?</Link>
        <Link to="/judge-status">지원 언어</Link>
        <Link to="/support/host">개최 문의</Link>
      </ServiceHelp>
    );
  }

  return (
    <div
      data-motion={motion}
      className="public-experience judge-experience support-experience"
    >
      <header className="zs-guide-heading">
        <h1>{hosting ? '대회 개최 신청서' : activeSection.title}</h1>
        {hosting && (
          <ol className="zs-steps">
            <li>
              <strong>일정 정하기</strong>대회명과 주최 기관, 희망 일정, 예상
              참가 인원을 알려 주세요.
            </li>
            <li>
              <strong>운영 방식 협의</strong>개인전과 팀전, 순위 산정 방식과
              문제 준비 일정을 정합니다.
            </li>
            <li>
              <strong>리허설과 개최</strong>운영 권한을 받은 뒤 문제와 참가팀을
              등록하고 모의 제출로 확인하세요.
            </li>
          </ol>
        )}
      </header>
      <article
        className="experience-container experience-section support-content"
        id="support-content"
      >
        <div
          aria-labelledby="support-title-contact"
          id="support-panel-contact"
          role="region"
        >
          <ExperienceReveal>
            <div className="experience-section-heading">
              <div>
                <p className="experience-eyebrow">{activeSection.eyebrow}</p>
                <h2 id="support-title-contact">
                  {hosting ? '개최 정보' : '문의 내용 남기기'}
                </h2>
              </div>
              <p>
                {hosting
                  ? '회신받을 이메일과 대회 계획을 남겨 주세요.'
                  : activeSection.description}
              </p>
            </div>

            {createElement('zoj-contact-form', {
              key: hosting ? 'host' : 'contact',
              'heading-hidden': '',
              style: { '--zoj-contact-padding': '0' },
              'onzoj:contact-state': (
                event: CustomEvent<{ dirty: boolean; pending: boolean }>,
              ) => setContactState(event.detail),
            })}
          </ExperienceReveal>
        </div>
      </article>
    </div>
  );
}
