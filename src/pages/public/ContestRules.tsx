import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ContestPublicPageHeading from '@/components/contest/ContestPublicPageHeading';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { ContestRankingGuide } from '@/components/public/JudgeParticipantExperience';
import type { SupportSection } from '@/data/supportGuideContent';
import './ContestRules.css';

export default function ContestRules({ section }: { section: SupportSection }) {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash.startsWith('#judge-scoreboard')) {
      document
        .getElementById(hash.slice(1))
        ?.scrollIntoView({ block: 'start' });
    }
  }, [hash]);

  return (
    <div className="public-experience contest-rules">
      <article
        className="experience-container experience-section contest-public-page-content"
        id="support-content"
      >
        <ContestPublicPageHeading
          title={section.label}
          description={section.description}
        />
        <section
          id="support-panel-rules"
          role="region"
          aria-labelledby="support-title-rules"
        >
          <h2 id="support-title-rules" className="sr-only">
            {section.title}
          </h2>
          <dl className="rules-list">
            {section.groups.map((group, index) => (
              <div key={group.title}>
                <dt>
                  <span aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {group.title}
                </dt>
                <dd>
                  {group.items.map((item) => (
                    <p key={item}>{item}</p>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
          <aside className="rules-note">
            <InterfaceIcon name="info" />
            <div>
              <strong>대회별 안내도 꼭 확인해 주세요.</strong>
              <p>
                참가 자격, 허용 자료, 순위 산정 등 세부 규정은 대회마다 다를 수
                있습니다. 해당 대회 공지와 운영진 안내를 함께 확인해 주세요.
              </p>
            </div>
          </aside>
        </section>
        <ContestRankingGuide />
        <footer className="rules-contact">
          <div>
            <strong>찾는 답이 없었나요?</strong>
            <p>대회에 관해 궁금한 점을 남겨 주세요.</p>
          </div>
          <Link to="/support/certification">ZOJ 인증 대회란?</Link>
          <Link to="/support/contact">
            문의 남기기 <InterfaceIcon name="arrowRight" />
          </Link>
        </footer>
      </article>
    </div>
  );
}
