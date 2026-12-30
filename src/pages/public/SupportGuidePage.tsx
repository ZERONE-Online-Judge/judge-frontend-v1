import ContestCertificationGuide from './ContestCertificationGuide';
import usePublicMotion from '@/shared/hooks/usePublicMotion';
import ServiceHelp from '@/ServiceHelp';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import ContestRules from './ContestRules';
import PortalRedirectPage from '@/pages/public/PortalRedirectPage';
import { createElement, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  ExperienceArrow,
  ExperienceReveal,
} from '@/components/common/PublicExperience';
import './PublicExperience.css';
import {
  operatorGuideSteps,
  supportSections,
  type SupportTabId,
} from '@/data/supportGuideContent';
import { useFrontendUpdateBlocker } from '@/shared/hooks/useFrontendUpdateBlocker';

const supportHero = {
  guide: {
    title: '대회 참가 방법',
    action: '참가 방법 살펴보기',
    icon: 'list',
    detail: '로그인 · 대회 참가 · 코드 제출',
    topics: ['참가', '제출', '채점'],
    caption: '대회를 더 편리하게',
  },
  help: {
    title: '대회 도움말',
    action: '궁금한 점 찾아보기',
    icon: null,
    detail: '로그인 · 대회 참가 · 코드 제출',
    topics: ['로그인', '제출', '채점'],
    caption: '궁금한 점을 하나씩',
  },
  contact: {
    title: '대회 문의',
    action: '문의 작성하기',
    icon: 'mail',
    detail: '대회 개설 · 참가 · 서비스 문의',
    topics: ['문의', '이메일', '답변'],
    caption: '운영팀에 남겨 주세요',
  },
} as const;

function supportPath(tabId: SupportTabId) {
  return tabId === 'guide' ? '/support' : `/support/${tabId}`;
}

export default function SupportGuidePage() {
  const motion = usePublicMotion();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const pathTab = location.pathname.split('/')[2];
  const hosting = pathTab === 'host';
  const requestedTab = hosting ? 'contact' : pathTab || searchParams.get('tab');
  const activeTab = supportSections.some(
    (section) => section.id === requestedTab,
  )
    ? (requestedTab as SupportTabId)
    : 'guide';
  const [contactState, setContactState] = useState({
    dirty: false,
    pending: false,
  });
  const activeSection =
    supportSections.find((section) => section.id === activeTab) ??
    supportSections[0];
  useFrontendUpdateBlocker(activeTab === 'contact' && contactState.dirty);
  useFrontendUpdateBlocker(
    activeTab === 'contact' && contactState.pending,
    'operation',
  );

  if (!pathTab && requestedTab === 'privacy') return <PortalRedirectPage />;

  if (pathTab === 'guide' || (!pathTab && activeTab !== 'guide')) {
    const params = new URLSearchParams(searchParams);
    params.delete('tab');
    return (
      <Navigate
        replace
        to={{
          pathname: supportPath(activeTab),
          search: params.size ? `?${params}` : '',
          hash: location.hash,
        }}
      />
    );
  }

  if (pathTab === 'certification') return <ContestCertificationGuide />;

  if (activeTab === 'rules') {
    return <ContestRules section={activeSection} />;
  }

  if (activeTab === 'help') {
    return (
      <ServiceHelp
        title="대회 도움말"
        questions={activeSection.groups}
        contact={<Link to="/support/contact">대회 문의</Link>}
      >
        <Link to="/support">참가 방법</Link>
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
        <h1>{hosting ? '대회 개최 신청서' : supportHero[activeTab].title}</h1>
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
          aria-labelledby={`support-title-${activeTab}`}
          id={`support-panel-${activeTab}`}
          role="region"
        >
          <ExperienceReveal key={activeTab}>
            <div className="experience-section-heading">
              <div>
                <p className="experience-eyebrow">{activeSection.eyebrow}</p>
                <h2 id={`support-title-${activeTab}`}>
                  {hosting
                    ? '개최 정보'
                    : activeTab === 'contact'
                      ? '문의 내용 남기기'
                      : activeSection.title}
                </h2>
              </div>
              <p>
                {hosting
                  ? '회신받을 이메일과 대회 계획을 남겨 주세요.'
                  : activeSection.description}
              </p>
            </div>

            {activeTab === 'contact' ? (
              createElement('zoj-contact-form', {
                key: hosting ? 'host' : 'contact',
                'heading-hidden': '',
                style: { '--zoj-contact-padding': '0' },
                'onzoj:contact-state': (
                  event: CustomEvent<{ dirty: boolean; pending: boolean }>,
                ) => setContactState(event.detail),
              })
            ) : (
              <>
                <ol className="support-steps">
                  {activeSection.groups.map((group, i) => (
                    <li key={group.title}>
                      <div className="support-step-number">0{i + 1}</div>
                      <div>
                        <h3>{group.title}</h3>
                        {group.items.map((item) => (
                          <p key={item}>{item}</p>
                        ))}
                      </div>
                      <span className="support-step-icon" aria-hidden="true">
                        <InterfaceIcon
                          name={(['arrowUpRight', 'code', 'check'] as const)[i]}
                        />
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="support-guide-links">
                  <Link to="/contests" className="experience-button is-dark">
                    대회 둘러보기 <ExperienceArrow />
                  </Link>
                  <Link to="/judge-status" className="experience-text-link">
                    채점 서버 상태 확인 <ExperienceArrow />
                  </Link>
                </div>
                <section className="support-operator">
                  <div>
                    <p className="experience-eyebrow">FOR ORGANIZERS</p>
                    <h2>
                      대회를 만드는
                      <br />
                      사람들을 위해.
                    </h2>
                    <p>부여받은 권한에 따라 운영 메뉴가 표시됩니다.</p>
                  </div>
                  <ol>
                    {operatorGuideSteps.map((step, i) => (
                      <li key={step.title}>
                        <span>0{i + 1}</span>
                        <div>
                          <h3>{step.title}</h3>
                          <p>{step.description}</p>
                          {i === 0 ? (
                            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
                              <Link
                                className="experience-text-link"
                                to="/support/contact"
                              >
                                대회 개설 문의 <ExperienceArrow />
                              </Link>
                              <a
                                className="experience-text-link"
                                href={`mailto:zoj.service@gmail.com?subject=${encodeURIComponent('ZOJ 대회 개설 문의')}`}
                              >
                                이메일 보내기 <ExperienceArrow />
                              </a>
                            </div>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
                <div className="support-inline-note">
                  <strong>대회가 끝나도 배움은 계속돼요.</strong>
                  <p>
                    운영진이 공개한 문제와 해설을 다시 살펴보세요. 모의채점이
                    허용된 대회에서는 순위에 영향을 주지 않고 코드를 실행해 볼
                    수 있습니다.
                  </p>
                </div>
              </>
            )}
          </ExperienceReveal>
        </div>
      </article>
      {activeTab !== 'contact' && (
        <section className="experience-soft-section">
          <div className="experience-container support-bottom">
            <div>
              <h2>찾는 답이 없었나요?</h2>
              <p>대회에 관해 궁금한 점을 남겨 주세요.</p>
            </div>
            <Link
              className="experience-button is-dark"
              onClick={() => {
                document
                  .getElementById('support-content')
                  ?.scrollIntoView({ block: 'start' });
              }}
              to="/support/contact"
            >
              문의 남기기 <ExperienceArrow />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
