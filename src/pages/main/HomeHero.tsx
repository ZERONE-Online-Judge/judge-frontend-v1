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
      <header className="zh-wrap zh-hero" aria-labelledby="home-launch-title">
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
        <div className="zh-visual" aria-hidden="true">
          <RankingExample />
        </div>
      </header>
      <div className="zh-wrap zh-dashboard">
        {children}
        <section
          className="contest-home-guide"
          aria-labelledby="contest-guide-title"
        >
          <div>
            <h2 id="contest-guide-title">실시간 순위표</h2>
            <p>
              ICPC 대회는 해결한 문제 수와 페널티로,
              <br />
              IOI 대회는 문제별 점수의 합으로 순위를 정해요.
            </p>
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
        </section>
      </div>
    </div>
  );
}

// Each column shows the three teams' ranks at a checkpoint.
const rankings = [
  [1, 1, 2, 3, 3, 3],
  [3, 2, 1, 1, 2, 2],
  [2, 3, 3, 2, 1, 1],
];

function RankingExample() {
  return (
    <svg viewBox="0 0 480 240" className="contest-ranks" focusable="false">
      <path
        d="M16 28V212M96 28V212M176 28V212M256 28V212M336 28V212M416 28V212"
        stroke="currentColor"
        strokeDasharray="3 5"
        opacity=".26"
      />
      {rankings.map((ranks) => {
        const points = ranks.map((rank, i) => ({
          x: 16 + i * 80,
          y: 120 + (rank - 2) * 70,
        }));
        const finish = points[points.length - 1];
        const path = points
          .map(({ x, y }, i) =>
            i === 0
              ? `M${x},${y}`
              : `C${x - 40},${points[i - 1].y} ${x - 40},${y} ${x},${y}`,
          )
          .join(' ');
        return (
          <g key={ranks[0]} className="contest-trace">
            <path d={path} fill="none" stroke="currentColor" strokeWidth="5" />
            {points.map(({ x, y }) => (
              <circle
                key={x}
                cx={x}
                cy={y}
                r="7"
                fill="currentColor"
                stroke="var(--zt-panel, white)"
                strokeWidth="3"
              />
            ))}
            <circle
              cx={finish.x}
              cy={finish.y}
              r="15"
              fill="currentColor"
              opacity=".15"
            />
            <text x="443" y={finish.y} fill="currentColor">
              #{ranks[ranks.length - 1]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
