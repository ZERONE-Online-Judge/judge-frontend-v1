import InterfaceIcon from '@/components/common/InterfaceIcon';
import ContestPublicPageHeading from '@/components/contest/ContestPublicPageHeading';
import PortalRedirectPage from '@/pages/public/PortalRedirectPage';
import { createElement, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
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

function supportPath(tabId: SupportTabId) {
  return tabId === 'guide' ? '/support' : `/support/${tabId}`;
}

export default function SupportGuidePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const pathTab = location.pathname.split('/')[2];
  const requestedTab = pathTab || searchParams.get('tab');
  const activeTab = supportSections.some(
    (section) => section.id === requestedTab,
  )
    ? (requestedTab as SupportTabId)
    : 'guide';
  const [contactState, setContactState] = useState({ dirty: false, pending: false });
  const activeSection =
    supportSections.find((section) => section.id === activeTab) ??
    supportSections[0];
  useFrontendUpdateBlocker(activeTab === 'contact' && contactState.dirty);
  useFrontendUpdateBlocker(activeTab === 'contact' && contactState.pending, 'operation');

  function changeTab(tabId: SupportTabId) {
    navigate(supportPath(tabId));
  }

  if (activeTab === 'contact') {
    return createElement('zoj-contact-form', {
      'onzoj:contact-state': (event: CustomEvent<{ dirty: boolean; pending: boolean }>) =>
        setContactState(event.detail),
    });
  }

  if (!pathTab && requestedTab === 'privacy') return <PortalRedirectPage />;

  return (
    <div className="public-experience support-experience">
      <div className="experience-container contest-public-page-content">
        <ContestPublicPageHeading
          title="대회 지원"
          description="참가 방법과 규칙을 확인하고 대회 이용에 관한 질문을 남길 수 있습니다."
        />
      </div>

      <div className="support-navigation">
        <div className="experience-container">
          <div
            role="tablist"
            aria-label="지원 안내 메뉴"
            onKeyDown={(event) => {
              if (
                !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
              )
                return;
              const tabs = Array.from(
                event.currentTarget.querySelectorAll<HTMLAnchorElement>(
                  '[role="tab"]',
                ),
              );
              const current = tabs.indexOf(
                document.activeElement as HTMLAnchorElement,
              );
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? tabs.length - 1
                    : (current +
                        (event.key === 'ArrowRight' ? 1 : -1) +
                        tabs.length) %
                      tabs.length;
              event.preventDefault();
              tabs[next]?.focus();
              tabs[next]?.click();
            }}
          >
            {supportSections.map((section) => (
              <Link
                aria-controls={`support-panel-${section.id}`}
                aria-selected={section.id === activeTab}
                className={section.id === activeTab ? 'is-active' : ''}
                id={`support-tab-${section.id}`}
                key={section.id}
                onClick={(event) => {
                  if (
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  )
                    return;
                  event.preventDefault();
                  changeTab(section.id);
                }}
                role="tab"
                tabIndex={section.id === activeTab ? 0 : -1}
                to={supportPath(section.id)}
              >
                {section.label}
              </Link>
            ))}
          </div>
        </div>
      </div>

      <article
        className="experience-container experience-section support-content"
        id="support-content"
      >
        <div
          aria-labelledby={`support-tab-${activeTab}`}
          id={`support-panel-${activeTab}`}
          role="tabpanel"
          tabIndex={0}
        >
          <ExperienceReveal key={activeTab}>
            <div className="support-section-intro">
              <p className="experience-eyebrow">{activeSection.eyebrow}</p>
              <h2>{activeSection.title}</h2>
              <p>{activeSection.description}</p>
            </div>

            {activeTab === 'guide' ? (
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
    </div>
  );
}
