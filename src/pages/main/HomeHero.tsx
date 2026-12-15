import InterfaceIcon from '@/components/common/InterfaceIcon';
import { usePublicEasterEggs } from '@/components/public/easterEggs/context';
import { Link } from 'react-router-dom';
import type { PropsWithChildren } from 'react';
import './HomeHero.css';

const scoreRows = [
  { team: '제로원', solved: 3, cells: ['accepted', 'accepted', 'accepted'] },
  {
    team: '경계값 탐험대',
    solved: 2,
    cells: ['accepted', 'accepted', 'pending'],
  },
  { team: '런타임', solved: 1, cells: ['accepted', 'attempted', 'empty'] },
];

export default function HomeHero({ children }: PropsWithChildren) {
  const { openTyping, tapSpotlight, openSnake, snakeActive } =
    usePublicEasterEggs();
  return (
    <div className="home-launch">
      <section className="zh-hero" aria-labelledby="home-launch-title">
        <div className="zh-wrap">
          <div className="zh-copy">
            <span className="zh-brand">ZOJ CONTEST</span>
            <h1 id="home-launch-title">프로그래밍 대회</h1>
            <p>개인이나 팀으로 참가하고 실시간 순위표에서 결과를 확인하세요.</p>
            <div className="zh-actions">
              <Link to="/contests">
                대회 목록 <InterfaceIcon name="arrowRight" size={17} />
              </Link>
              <Link to="/contests?view=mine">
                내 대회 <InterfaceIcon name="arrowRight" size={17} />
              </Link>
            </div>
          </div>
          <div className="zh-art" aria-hidden="true">
            <i className="zh-orbit" />
            <i className="zh-orbit" />
            <div className="zh-object" />
          </div>
        </div>
      </section>
      {children}
      <section className="zh-band" aria-labelledby="contest-guide-title">
        <div className="zh-wrap zh-section contest-home-guide">
          <div>
            <h2 id="contest-guide-title">실시간 순위표</h2>
            <p>
              ICPC 대회는 해결한 문제 수와 페널티로,
              <br />
              IOI 대회는 문제별 점수의 합으로 순위를 정해요.
            </p>
            <div className="contest-guide-links">
              <Link className="zh-link" to="/support">
                대회 참가 방법 <InterfaceIcon name="arrowRight" size={16} />
              </Link>
              <Link className="zh-link" to="/support/rules">
                대회 규칙 <InterfaceIcon name="arrowRight" size={16} />
              </Link>
              <Link className="zh-link" to="/support/host">
                대회 개최 문의 <InterfaceIcon name="arrowRight" size={16} />
              </Link>
            </div>
          </div>
          <div className="contest-hero-art">
            <div className="contest-hero-board">
              <div className="contest-hero-board-heading">
                <button
                  type="button"
                  className={`contest-hero-board-mark ${snakeActive ? 'is-playing' : ''}`}
                  aria-label="ZOJ 네모 점"
                  onClick={(event) => {
                    event.currentTarget.focus({ preventScroll: true });
                    openSnake(
                      (
                        event.currentTarget.firstElementChild ??
                        event.currentTarget
                      ).getBoundingClientRect(),
                    );
                  }}
                >
                  <span aria-hidden="true" />
                </button>
                <span aria-hidden="true">스코어보드</span>
                <span className="contest-hero-example" aria-hidden="true">
                  예시
                </span>
                <button
                  type="button"
                  className="contest-hero-code"
                  aria-label="예제 코드"
                  onClick={(event) =>
                    openTyping(event.currentTarget.getBoundingClientRect())
                  }
                >
                  <InterfaceIcon name="code" size={17} />
                </button>
                <button
                  type="button"
                  className="contest-hero-star"
                  aria-label="별"
                  onClick={(event) =>
                    tapSpotlight({ x: event.clientX, y: event.clientY })
                  }
                >
                  <InterfaceIcon name="sparkle" size={19} />
                </button>
              </div>
              <div
                role="img"
                aria-label="팀별 순위와 문제 풀이 현황을 표시한 스코어보드 예시"
              >
                <div
                  className="contest-hero-score-row contest-hero-score-labels"
                  aria-hidden="true"
                >
                  <span>순위</span>
                  <span>팀명</span>
                  {['A', 'B', 'C'].map((code) => (
                    <span className="contest-hero-problem" key={code}>
                      {code}
                    </span>
                  ))}
                  <span>해결</span>
                </div>
                {scoreRows.map(({ team, solved, cells }, index) => (
                  <div
                    className="contest-hero-score-row"
                    aria-hidden="true"
                    key={team}
                  >
                    <strong>{index + 1}</strong>
                    <span>{team}</span>
                    {cells.map((status, cell) => (
                      <span className="contest-hero-problem" key={cell}>
                        <span
                          className="contest-hero-verdict"
                          data-verdict={status}
                        >
                          {status === 'accepted' ? (
                            <InterfaceIcon name="check" size={13} />
                          ) : status === 'pending' ? (
                            '?'
                          ) : (
                            '–'
                          )}
                        </span>
                      </span>
                    ))}
                    <strong>{solved}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
