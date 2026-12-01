import InterfaceIcon from '@/components/common/InterfaceIcon';
import PublicHero from '@/components/common/PublicHero';
import { ContestRankingGuide } from '@/components/public/JudgeParticipantExperience';
import PortalRedirectPage from '@/pages/public/PortalRedirectPage';
import { createElement, useEffect, useState } from 'react';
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
  rules: {
    title: '대회 규칙',
    action: '규칙 살펴보기',
    icon: 'check',
    detail: '참가 권한 · 순위 · 자료 공개',
    topics: ['ICPC', 'IOI', '프리즈'],
    caption: '대회 기준을 한눈에',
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
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const pathTab = location.pathname.split('/')[2];
  const requestedTab = pathTab || searchParams.get('tab');
  const activeTab = supportSections.some(
    (section) => section.id === requestedTab,
  )
    ? (requestedTab as SupportTabId)
    : 'guide';
  const [contactState, setContactState] = useState({
    dirty: false,
    pending: false,
  });
  const hero = supportHero[activeTab];
  const activeSection =
    supportSections.find((section) => section.id === activeTab) ??
    supportSections[0];
  useFrontendUpdateBlocker(activeTab === 'contact' && contactState.dirty);
  useFrontendUpdateBlocker(
    activeTab === 'contact' && contactState.pending,
    'operation',
  );

  useEffect(() => {
    if (activeTab !== 'rules' || !location.hash.startsWith('#judge-scoreboard'))
      return;
    document
      .getElementById(location.hash.slice(1))
      ?.scrollIntoView({ block: 'start' });
  }, [activeTab, location.hash]);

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

  return (
    <div className="public-experience judge-experience support-experience">
      <PublicHero className="support-hero">
        <div className="experience-hero-grid">
          <div className="experience-hero-copy">
            <p className="experience-eyebrow">ZOJ</p>
            <h1>{hero.title}</h1>
            <p className="experience-lead">{activeSection.description}</p>
            <a className="experience-button is-lime" href="#support-content">
              {hero.action} <ExperienceArrow />
            </a>
          </div>
          <div className="support-art" aria-hidden="true">
            <div className="support-art-orbit" />
            <div className="support-art-card back">
              <span>ZOJ CONTEST</span>
              <i />
              <i />
              <i />
            </div>
            <div className="support-art-card front">
              <span className="support-art-mark">
                {hero.icon ? <InterfaceIcon name={hero.icon} /> : '?'}
              </span>
              <strong>{activeSection.label}</strong>
              <p>{hero.detail}</p>
              <div>
                {hero.topics.map((topic) => (
                  <span key={topic}>{topic}</span>
                ))}
              </div>
            </div>
            <div className="support-art-ticket">
              <span>
                <InterfaceIcon name="check" />
              </span>
              <div>{hero.caption}</div>
              <InterfaceIcon name="arrowUpRight" />
            </div>
            <i className="support-spark">
              <InterfaceIcon name="asterisk" />
            </i>
          </div>
        </div>
      </PublicHero>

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
                  {activeTab === 'contact'
                    ? '문의 내용 남기기'
                    : activeSection.title}
                </h2>
              </div>
              <p>{activeSection.description}</p>
            </div>

            {activeTab === 'contact' ? (
              createElement('zoj-contact-form', {
                'heading-hidden': '',
                style: { '--zoj-contact-padding': '0' },
                'onzoj:contact-state': (
                  event: CustomEvent<{ dirty: boolean; pending: boolean }>,
                ) => setContactState(event.detail),
              })
            ) : activeTab === 'guide' ? (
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
            ) : activeTab === 'help' ? (
              <div className="support-faq-layout">
                <aside>
                  <span className="support-large-mark" aria-hidden="true">
                    ?
                  </span>
                  <h3>
                    궁금한 점을
                    <br />
                    하나씩 풀어볼까요?
                  </h3>
                  <p>대회 문제에 관한 질문은 해당 대회 게시판에 남겨 주세요.</p>
                  <Link to="/judge-status" className="experience-text-link">
                    현재 채점 상태 <ExperienceArrow />
                  </Link>
                </aside>
                <div className="support-faq">
                  {activeSection.groups.map((group, i) => (
                    <details key={group.title}>
                      <summary>
                        <span>{String(i + 1).padStart(2, '0')}</span>
                        <h3>{group.title}</h3>
                        <i aria-hidden="true">+</i>
                      </summary>
                      <div>
                        {group.items.map((item) => (
                          <p key={item}>{item}</p>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="support-rules">
                  {activeSection.groups.map((group, i) => (
                    <section key={group.title}>
                      <span className="support-rule-index">0{i + 1} /</span>
                      <div className="support-rule-art" aria-hidden="true">
                        <InterfaceIcon
                          name={
                            (['exchange', 'clock', 'arrowUpRight'] as const)[i]
                          }
                        />
                      </div>
                      <h3>{group.title}</h3>
                      {group.items.map((item) => (
                        <p key={item}>{item}</p>
                      ))}
                    </section>
                  ))}
                </div>
                <div className="support-inline-note">
                  <strong>대회별 안내도 꼭 확인해 주세요.</strong>
                  <p>
                    참가 자격, 허용 자료, 순위 산정 등 세부 규정은 대회마다 다를
                    수 있습니다. 해당 대회 공지와 운영진 안내를 함께 확인해
                    주세요.
                  </p>
                </div>
              </>
            )}
          </ExperienceReveal>
        </div>
      </article>
      {activeTab === 'rules' && <ContestRankingGuide />}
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
