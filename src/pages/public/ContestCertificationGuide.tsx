import { useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import ContestPublicPageHeading from '@/components/contest/ContestPublicPageHeading';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import './ContestRules.css';
import './ContestCertificationGuide.css';

const milestones = [
  [
    '시작 14일 전까지',
    '개최 신청',
    '개최 신청서에서 ZOJ 인증 대회를 선택하세요. 신청서가 접수된 시각이 기준입니다.',
  ],
  [
    '시작 7일 전까지',
    '심사 자료 제출',
    '문제와 테스트를 완성하고 자격 증빙, 외부 검수 보고서, 대회 구성 점검까지 저장하세요.',
  ],
  [
    '대회 시작 전',
    'ZOJ 최종 승인',
    'ZOJ 운영진이 제출본을 검토합니다. 승인되면 대회 목록과 상세 화면에 인증 표시가 붙습니다.',
  ],
];

const questions = [
  [
    '어떤 문제를 출제할 수 있나요?',
    '난이도와 관계없이 직접 창작한 문제를 출제하세요. 널리 알려진 문제의 재사용, 단순 출력이나 구현, 운에 의존하는 문제와 넌센스 문제는 제외됩니다.',
  ],
  [
    '문제별 검수 보고서에 무엇을 적나요?',
    '출제자와 검수자를 배정하고 완성도와 평가 이유, 유형과 태그, 유사 문제와 차이점을 기록하세요. 본문만으로 풀 수 있는지, 오탈자와 예제 오류는 없는지, 정해와 채점기, 경계값과 반례가 올바른지 검증하고 수정 결과를 남기세요.',
  ],
  [
    '승인 후 운영진이 바뀌면 인증이 취소되나요?',
    '운영자를 추가하거나 교체해도 인증과 개최 승인은 유지됩니다. 심사 기록에는 승인 당시의 출제진과 검수진이 남습니다.',
  ],
  [
    '승인 후 문제나 일정이 바뀌면 어떻게 되나요?',
    '문제, 테스트, 채점 설정, 일정, 대회명 또는 주최·주관 기관이 바뀌면 인증 표시가 사라집니다. 변경된 자료를 기한 내에 다시 제출하고 재승인을 받아야 합니다.',
  ],
  [
    '승인 전에 시작 시각이 지나면 어떻게 되나요?',
    '대회 시작이 보류되고 일정 미정 상태로 돌아갑니다. 운영진과 일정을 다시 정하고 승인 절차를 마쳐 주세요.',
  ],
  [
    '일반 대회로 바꿀 수 있나요?',
    '대회 총괄은 체크리스트에서 직접 전환할 수 있습니다. 마스터는 사유를 적어 전환을 요청할 수 있고 ZOJ 운영진도 직접 전환할 수 있습니다. 요청만으로는 인증 상태가 바뀌지 않습니다.',
  ],
];

function subscribeAppearance(refresh: () => void) {
  const observer = new window.MutationObserver(refresh);
  observer.observe(document.documentElement, {
    attributeFilter: ['lang', 'data-zoj-theme'],
  });
  return () => observer.disconnect();
}

function exampleVersion() {
  const { lang, dataset } = document.documentElement;
  const locale = ['en', 'ja', 'zh-CN'].includes(lang) ? lang : 'ko';
  return locale + (dataset.zojTheme === 'dark' ? '-dark' : '-light');
}

function CertificationExample() {
  const version = useSyncExternalStore(
    subscribeAppearance,
    exampleVersion,
    () => 'ko-light',
  );
  const capture = `/guides/certification/hepc-2026-${version}`;

  return (
    <section className="cert-example" aria-labelledby="cert-example-title">
      <div>
        <h2 id="cert-example-title">인증 대회 표시 예시</h2>
        <p>
          대회 목록과 상세 화면에서 인증 대회 이름 오른쪽에 보라색 체크 마크가
          표시됩니다.
        </p>
        <p>
          마크에 마우스를 올리거나 키보드로 초점을 맞추면 ‘ZOJ 인증 대회’라는
          안내가 뜹니다. 마크를 누르면 이 페이지가 열립니다.
        </p>
        <Link to="/contests/33c0009c-9219-4bb8-93ad-0b7dd092fe70">
          2026 HEPC 대회 보기 <InterfaceIcon name="arrowRight" />
        </Link>
      </div>
      <picture>
        <source
          media="(max-width: 639px)"
          srcSet={`${capture}-narrow.png`}
          width="385"
          height="349"
        />
        <img
          src={`${capture}-wide.png`}
          width="724"
          height="249"
          alt="2026 HEPC 이름 옆에 보라색 체크 마크와 ‘ZOJ 인증 대회’ 안내가 보이는 대회 목록 화면"
        />
      </picture>
    </section>
  );
}

export default function ContestCertificationGuide() {
  return (
    <div className="public-experience contest-rules">
      <article
        className="experience-container experience-section contest-public-page-content cert-guide"
        id="support-content"
      >
        <ContestPublicPageHeading
          title="ZOJ 인증 대회란?"
          description="출제진의 자격과 문제 완성도, 외부 검수 결과를 ZOJ 운영진이 확인하고 승인한 대회입니다."
        >
          <Link className="cert-apply" to="/support/host?certification=1">
            인증 대회 신청하기 <InterfaceIcon name="arrowRight" />
          </Link>
        </ContestPublicPageHeading>
        <CertificationExample />
        <section>
          <h2>신청부터 승인까지</h2>
          <ol className="cert-timeline">
            {milestones.map(([when, title, detail]) => (
              <li key={when}>
                <span>{when}</span>
                <strong>{title}</strong>
                <p>{detail}</p>
              </li>
            ))}
          </ol>
          <aside className="rules-note">
            <InterfaceIcon name="info" />
            <div>
              <strong>
                인증을 신청하면 최종 승인 전까지 대회를 시작할 수 없습니다.
              </strong>
              <p>
                마감은 대회 시작 시각에서 각각 14일과 7일을 뺀 시각입니다.
                심사와 보완에 필요한 시간을 고려해 일찍 준비해 주세요.
              </p>
            </div>
          </aside>
        </section>
        <section>
          <h2>출제·검수 자격</h2>
          <p>
            각자 해당 기준에서 한 가지 이상을 충족해야 합니다. 연동한 solved.ac
            해결 수를 먼저 확인하고, 부족하면 최고 레이팅이나 대회 성적을 증빙할
            수 있습니다.
          </p>
          <table>
            <thead>
              <tr>
                <th scope="col">인정 항목</th>
                <th scope="col">총괄·출제자 A</th>
                <th scope="col">검수자 B</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">solved.ac 해결 수</th>
                <td>1,000문제 이상</td>
                <td>2,000문제 이상</td>
              </tr>
              <tr>
                <th scope="row">Codeforces</th>
                <td>1,600 이상</td>
                <td>1,900 이상</td>
              </tr>
              <tr>
                <th scope="row">AtCoder</th>
                <td>1,200 이상</td>
                <td>1,600 이상</td>
              </tr>
              <tr>
                <th scope="row">ICPC 리저널 본선</th>
                <td>30위 이내</td>
                <td>20위 이내</td>
              </tr>
            </tbody>
          </table>
          <p>
            대회 총괄은 대회 운영 경험도 1회 이상 필요합니다. 공동 출제자도 모두
            기준 A를 충족해야 합니다.
          </p>
        </section>
        <section>
          <h2>외부 검수는 필수입니다</h2>
          <dl className="rules-list">
            <div>
              <dt>문제별 검수자</dt>
              <dd>
                문제마다 서로 다른 검수자가 3명 이상 필요합니다. 같은 대회의
                출제자는 검수자로 인정되지 않습니다. 검수자는 해설을 보기 전에
                독립적으로 문제를 풀어야 합니다.
              </dd>
            </div>
            <div>
              <dt>대회 전체 외부 검수자</dt>
              <dd>
                주최 학교나 동아리 소속이 아닌 검수자를 최소 3명 확보하세요.
                12문제를 넘으면 4문제마다 1명씩 올림해 계산합니다. 예를 들어
                13~16문제는 4명이 필요하고, 여러 문제를 검수해도 한 명으로
                셉니다.
              </dd>
            </div>
          </dl>
        </section>
        <section>
          <h2>자주 묻는 질문</h2>
          {questions.map(([title, answer]) => (
            <details key={title}>
              <summary>{title}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
        <footer className="rules-contact">
          <Link to="/support/rules">대회 규칙</Link>
          <Link to="/support/host?certification=1">
            인증 대회 신청하기 <InterfaceIcon name="arrowRight" />
          </Link>
        </footer>
      </article>
    </div>
  );
}
