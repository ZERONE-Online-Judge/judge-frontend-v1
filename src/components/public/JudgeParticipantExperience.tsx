import InterfaceIcon from '@/components/common/InterfaceIcon';
import JudgeSubmissionJourney from '@/components/public/JudgeSubmissionJourney';
import JudgeMemoryReference from '@/components/public/JudgeMemoryReference';
import JudgeLanguageReference from '@/components/public/JudgeLanguageReference';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExperienceReveal } from '@/components/common/PublicExperience';
import ContestScoreboardProblemCell from '@/components/contest/scoreboard/ContestScoreboardProblemCell';
import JudgeTimeReference from '@/components/public/JudgeTimeReference';
import { JudgeVerdictReference } from '@zoj/judge-guide-ui';
import '@zoj/judge-guide-ui/styles.css';
import './JudgeParticipantExperience.css';

function IcpcRanking() {
  const [wrong, setWrong] = useState(2);
  const [solved, setSolved] = useState(false);
  const penalty = solved ? 35 + wrong * 20 : 0;
  return (
    <section
      className="judge-ranking-format"
      id="judge-scoreboard-icpc"
      aria-labelledby="judge-icpc-title"
    >
      <h3 id="judge-icpc-title">ICPC · 해결 수와 총시간</h3>
      <div className="judge-score-layout">
        <div className="judge-score-explanation">
          <ol className="judge-rank-rules">
            <li>
              <span>01</span>
              <div>
                <h4>해결한 문제 수</h4>
                <p>맞힌 문제 수가 많은 팀이 높은 순위입니다.</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <h4>해결 수가 같으면, 더 적은 총시간</h4>
                <p>
                  해결한 문제마다 첫 정답 제출까지의 경과 시간에, 그 전에 제출한
                  페널티 대상 판정 1회당 20분을 더해 합산해요. 미해결 문제에서
                  나온 실패는 총시간과 순위에 영향을 주지 않아요.
                </p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <h4>총시간까지 같으면, 마지막으로 푼 시각</h4>
                <p>
                  해결한 각 문제의 첫 정답 중 가장 늦은 제출 시각을 비교해요. 이
                  시각이 더 이른 팀이 앞서고, 시각까지 같으면 공동 순위입니다.
                </p>
              </div>
            </li>
          </ol>
          <p className="judge-card-caption">
            총시간을 계산할 때는 각 문제의 경과 시간을 분 단위로 내림해요.
            동점을 비교할 때는 초까지 포함한 <strong>실제 제출 시각</strong>을
            사용해요.
          </p>
        </div>
        <div className="judge-demo-surface judge-score-demo">
          <p className="judge-small-label">우리 팀의 A번 문제 · 계산 예시</p>
          <h4>35분에 정답을 제출한다면?</h4>
          <div className="judge-burst-control">
            <span>그 전에 틀린 횟수</span>
            <div
              className="judge-segmented"
              role="group"
              aria-label="정답 전 오답 횟수"
            >
              {[0, 1, 2].map((count) => (
                <button
                  type="button"
                  key={count}
                  aria-pressed={wrong === count}
                  onClick={() => setWrong(count)}
                >
                  {count}회
                </button>
              ))}
            </div>
          </div>
          <div className="judge-mini-scoreboard" aria-live="polite">
            <div>
              <span>팀</span>
              <span>해결</span>
              <span>A</span>
              <span>총시간</span>
            </div>
            <div>
              <strong>우리 팀</strong>
              <b>{solved ? 1 : 0}</b>
              <span key={`${wrong}-${solved}`} className="judge-animate-in">
                <ContestScoreboardProblemCell
                  score={{
                    problem_code: 'A',
                    attempts: wrong,
                    wrong_attempts: wrong,
                    solved,
                    best_status: solved ? 'accepted' : null,
                    penalty: solved ? penalty : null,
                  }}
                />
              </span>
              <b key={penalty} className="judge-animate-in">
                {penalty}분
              </b>
            </div>
          </div>
          <div className="judge-score-equation" aria-live="polite">
            {solved ? (
              <>
                <span>
                  35<small>정답 제출 시점</small>
                </span>
                <i>+</i>
                <span>
                  {wrong} × 20<small>첫 정답 전 페널티</small>
                </span>
                <i>=</i>
                <span className="is-total">
                  {penalty}분<small>A번의 총시간</small>
                </span>
              </>
            ) : (
              <p>아직 못 푼 문제는 총시간에 더하지 않아요.</p>
            )}
          </div>
          <button
            type="button"
            className={`experience-button ${solved ? 'is-dark' : 'is-lime'}`}
            onClick={() => setSolved(!solved)}
          >
            {solved ? (
              <>
                정답 이전으로 돌아가기 <InterfaceIcon name="refresh" />
              </>
            ) : (
              <>
                35분에 정답 제출해 보기 <InterfaceIcon name="arrowRight" />
              </>
            )}
          </button>
          <p className="judge-card-caption">
            다른 문제도 풀었다면 각 문제의 시간을 합산해요. 정답 이후의 제출은
            해당 문제 점수에 영향을 주지 않아요.
          </p>
        </div>
      </div>
      <details className="judge-inline-details judge-ranking-note">
        <summary>어떤 판정이 20분에 포함되나요?</summary>
        <div>
          <p>
            해당 문제의 첫 정답보다 먼저 제출한 오답·런타임 에러·시간
            초과·메모리 초과·출력 초과를 세요. 컴파일 에러·시스템 에러와 채점이
            끝나지 않은 제출은 제외해요.
          </p>
          <p>
            시스템 에러가 보이면 운영자에게 알려 주세요. 재채점으로 판정이
            바뀌면 변경된 결과로 순위를 다시 계산해요.
          </p>
        </div>
      </details>
    </section>
  );
}

function IoiRanking() {
  return (
    <section
      className="judge-ranking-format"
      id="judge-scoreboard-ioi"
      aria-labelledby="judge-ioi-title"
    >
      <h3 id="judge-ioi-title">IOI · 서브태스크 점수제</h3>
      <div className="judge-score-layout">
        <ol className="judge-rank-rules">
          <li>
            <span>01</span>
            <div>
              <h4>문제당 100점</h4>
              <p>
                한 서브태스크의 모든 테스트를 통과하면 해당 배점을 받아요.
                서브태스크가 없는 문제는 모든 테스트를 통과하면 100점입니다.
              </p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <h4>여러 제출에서 얻은 그룹별 최고점 합산</h4>
              <p>
                서브태스크마다 가장 높은 점수를 골라 문제 점수로 합산해요. 서로
                다른 제출에서 통과한 서브태스크의 점수도 더해져요.
              </p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <h4>문제 점수를 모두 더한 총점으로 순위 산정</h4>
              <p>
                총점이 높은 팀이 앞서고, 같으면 공동 순위입니다. 제출 시각과
                오답 페널티는 순위에 반영하지 않아요.
              </p>
            </div>
          </li>
        </ol>
        <div className="judge-demo-surface judge-score-demo">
          <p className="judge-small-label">우리 팀의 A번 문제 · 계산 예시</p>
          <h4>두 제출의 그룹 점수를 합치면?</h4>
          <div className="judge-mini-scoreboard judge-ioi-example">
            <table>
              <caption className="sr-only">
                A번 제출별 점수와 누적 문제 점수
              </caption>
              <thead>
                <tr>
                  <th scope="col">구분</th>
                  <th scope="col">그룹 1</th>
                  <th scope="col">그룹 2</th>
                  <th scope="col">합계</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">첫 제출</th>
                  <td>30점</td>
                  <td>0점</td>
                  <td>30점</td>
                </tr>
                <tr>
                  <th scope="row">두 번째 제출</th>
                  <td>0점</td>
                  <td>70점</td>
                  <td>70점</td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">문제 점수</th>
                  <td>30점</td>
                  <td>70점</td>
                  <td>100점</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="judge-card-caption">
            개별 제출은 30점과 70점으로 남고, 순위표에는 각 그룹의 최고점을 더한
            <strong> 100점</strong>이 반영돼요.
          </p>
        </div>
      </div>
    </section>
  );
}

export function ContestRankingGuide() {
  return (
    <section
      className="experience-container experience-section"
      id="judge-scoreboard"
    >
      <ExperienceReveal>
        <div className="experience-section-heading">
          <div>
            <p className="experience-eyebrow">스코어보드</p>
            <h2>순위 산정 방식</h2>
          </div>
          <p>대회 설정에 따라 ICPC 또는 IOI 방식으로 순위를 매겨요.</p>
        </div>
        <nav
          className="judge-ranking-links"
          aria-label="순위 산정 방식 바로가기"
        >
          <a href="#judge-scoreboard-icpc">
            ICPC <InterfaceIcon name="arrowUpRight" />
          </a>
          <a href="#judge-scoreboard-ioi">
            IOI <InterfaceIcon name="arrowUpRight" />
          </a>
        </nav>
        <IcpcRanking />
        <IoiRanking />
        <details className="judge-inline-details judge-ranking-note">
          <summary>제출했는데 스코어보드가 멈춰 있나요?</summary>
          <div>
            <p>
              대회에 프리즈가 설정되어 있으면 기준 시각 이후 제출의 결과는 공개
              스코어보드에 바로 반영되지 않아요. 제출과 채점은 계속되며, 대회의
              결과 공개 방식에 따라 나중에 반영됩니다.
            </p>
            <p>공개 순위표에서 총시간을 숨겨도 ICPC 순위 계산에는 반영돼요.</p>
          </div>
        </details>
      </ExperienceReveal>
    </section>
  );
}

export default function JudgeParticipantExperience({
  manual = false,
}: {
  manual?: boolean;
}) {
  return (
    <>
      <nav
        className="experience-container judge-topic-links"
        aria-label="채점 알아보기"
      >
        <a href="#judge-languages">
          지원 언어 <InterfaceIcon name="arrowUpRight" />
        </a>
        <a href="#judge-journey">
          채점 흐름 <InterfaceIcon name="arrowUpRight" />
        </a>
        <a href="#judge-performance">
          실행 시간 <InterfaceIcon name="arrowUpRight" />
        </a>
        <a href="#judge-memory">
          메모리 사용 <InterfaceIcon name="arrowUpRight" />
        </a>
        <a href="#judge-verdicts">
          결과 읽기 <InterfaceIcon name="arrowUpRight" />
        </a>
        <Link to="/support/rules#judge-scoreboard">
          대회 순위 규칙 <InterfaceIcon name="arrowUpRight" />
        </Link>
      </nav>
      <JudgeLanguageReference />
      <JudgeSubmissionJourney manual={manual} />
      <JudgeTimeReference />
      <JudgeMemoryReference />
      <JudgeVerdictReference />
    </>
  );
}
