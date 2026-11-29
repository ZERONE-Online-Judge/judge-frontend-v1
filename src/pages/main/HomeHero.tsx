import InterfaceIcon from '@/components/common/InterfaceIcon';
import { usePublicEasterEggs } from '@/components/public/easterEggs/context';
import { Link } from 'react-router-dom';
import '@/pages/public/PublicExperience.css';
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

export default function HomeHero() {
  const { openTyping, tapSpotlight, openSnake, snakeActive } =
    usePublicEasterEggs();
  return (
    <section className="home-launch" aria-labelledby="home-launch-title">
      <div className="home-launch-aurora" aria-hidden="true" />
      <div className="experience-container contest-hero">
        <div className="contest-hero-copy">
          <h1 id="home-launch-title">프로그래밍 대회</h1>
          <p>대회에 참가하고 코드 제출부터 실시간 순위까지 확인하세요.</p>
          <div className="contest-hero-actions">
            <Link to="/contests">
              대회 목록 <InterfaceIcon name="arrowRight" size={17} />
            </Link>
            <Link to="/contests?view=mine">
              내 대회 <InterfaceIcon name="arrowRight" size={17} />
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
          <div className="contest-hero-result" aria-hidden="true">
            <span className="contest-hero-result-icon">
              <InterfaceIcon name="check" size={21} />
            </span>
            <span>
              <small>문제 B</small>
              <strong>맞았습니다</strong>
            </span>
          </div>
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
      </div>
    </section>
  );
}
