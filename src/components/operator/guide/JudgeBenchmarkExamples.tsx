import Select from '@/shared/ui/Select';
import InterfaceIcon from '@/components/common/InterfaceIcon';
import { useState } from 'react';
import { judgeBenchmark, type JudgeBenchmarkCase } from '@/data/judgeBenchmark';

const languages: Record<string, string> = {
  cpp17: 'C++17',
  python313: 'Python 3.13',
  java8: 'Java 8 호환',
};
const number = (value: number) =>
  value.toLocaleString('ko-KR', { maximumFractionDigits: 1 });
const condition = (size: number) =>
  size === 1 ? '단독 1건' : `동시 ${size}건`;

export default function JudgeBenchmarkExamples({
  example,
  onSelect,
}: {
  example: JudgeBenchmarkCase;
  onSelect: (id: string) => void;
}) {
  const [batchSize, setBatchSize] = useState(1);
  const scenario = example.loadScenarios.find(
    (item) => item.batchSize === batchSize,
  )!;
  const accepted = scenario.statuses.accepted ?? 0;
  return (
    <section className="og-measured-example" aria-label="채점 성능 측정 기록">
      <p className="og-muted">
        2026-12-04 이전 실행 환경에서 원본 코드와 입력을 각각 3회 단독 실행한
        CPU 시간입니다. 현재 언어·버전의 성능으로 환산하지 않습니다.
      </p>
      <label className="og-benchmark-select">
        확인할 코드
        <Select
          value={example.id}
          onChange={(event) => onSelect(event.target.value)}
        >
          {judgeBenchmark.cases.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label} · {languages[item.language]}
            </option>
          ))}
        </Select>
      </label>
      <div className="og-load-selector">
        <span>저장된 단독 실행 조건</span>
        <div
          className="og-benchmark-tabs"
          role="group"
          aria-label="단독 채점 요청 수"
        >
          {example.loadScenarios.map((item) => (
            <button
              type="button"
              key={item.batchSize}
              aria-pressed={batchSize === item.batchSize}
              onClick={() => setBatchSize(item.batchSize)}
            >
              {condition(item.batchSize)}
            </button>
          ))}
        </div>
        <p>
          {condition(batchSize)} × 3회 · 총 {scenario.sampleCount}건의 저장된
          실행 기록
        </p>
      </div>
      <div className="og-benchmark-metrics" aria-live="polite">
        <div>
          <span>코드 CPU 시간 평균</span>
          <strong>
            {number(scenario.runtimeMs.mean)}
            <small>ms</small>
          </strong>
          <p>
            표준편차 {number(scenario.runtimeMs.sampleSd!)}ms · 범위{' '}
            {number(scenario.runtimeMs.min)}~{number(scenario.runtimeMs.max)}ms
          </p>
        </div>
        <div>
          <span>메모리 최댓값</span>
          <strong>
            {(scenario.memoryKb.max / 1024).toFixed(2)}
            <small>MiB</small>
          </strong>
          <p>
            {number(scenario.memoryKb.min)}~{number(scenario.memoryKb.max)}KiB
          </p>
        </div>
        <div>
          <span>실제 판정</span>
          <strong>
            {accepted === scenario.sampleCount ? '모두 정답' : '결과 확인'}
            <small>
              {accepted} / {scenario.sampleCount}건
            </small>
          </strong>
          <p>제출 하나마다 테스트 1개 실행</p>
        </div>
        <div>
          <span>CPU 시간 최솟값</span>
          <strong>
            {number(scenario.runtimeMs.min)}
            <small>ms</small>
          </strong>
          <p>측정한 3회 중 가장 빠른 실행</p>
        </div>
        <div>
          <span>CPU 시간 최댓값</span>
          <strong>
            {number(scenario.runtimeMs.max)}
            <small>ms</small>
          </strong>
          <p>측정한 3회 중 가장 느린 실행</p>
        </div>
        <div>
          <span>CPU 시간 표준편차</span>
          <strong>
            {number(scenario.runtimeMs.sampleSd!)}
            <small>ms</small>
          </strong>
          <p>표본 3회의 표준편차</p>
        </div>
      </div>
      <section className="og-load-comparison" aria-label="단독 실행 측정 요약">
        <h4>같은 코드의 단독 실행 기록</h4>
        <div
          className="og-table-scroll"
          tabIndex={0}
          role="region"
          aria-label="단독 측정값 요약표"
        >
          <table>
            <thead>
              <tr>
                <th>실행 조건</th>
                <th>CPU 평균</th>
                <th>CPU 최솟값</th>
                <th>CPU 최댓값</th>
                <th>표준편차</th>
              </tr>
            </thead>
            <tbody>
              {example.loadScenarios.map((item) => (
                <tr
                  key={item.batchSize}
                  data-batch-size={item.batchSize}
                  className={
                    item.batchSize === batchSize
                      ? 'og-load-selected'
                      : undefined
                  }
                >
                  <th scope="row">
                    {condition(item.batchSize)}
                    <small>{item.sampleCount}건 · 3회</small>
                  </th>
                  <td>
                    {number(item.runtimeMs.mean)}ms
                    <small>3회 산술평균</small>
                  </td>
                  <td>{number(item.runtimeMs.min)}ms</td>
                  <td>{number(item.runtimeMs.max)}ms</td>
                  <td>{number(item.runtimeMs.sampleSd!)}ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          평균·최솟값·최댓값·표준편차는 실제 3회 CPU 시간으로 계산했습니다.
          측정한 입력 이외의 실행 시간을 보장하지 않습니다.
        </p>
      </section>
      <p className="og-server-takeaway">
        한 번에 한 제출·한 테스트를 실행했습니다. CPU 시간은 대기·준비·컴파일을
        포함한 전체 경과 시간과 구분합니다.
      </p>
      <details className="og-benchmark-records">
        <summary>선택 조건의 3회차 기록과 측정 방식</summary>
        <p>
          {judgeBenchmark.displayWindow} · {judgeBenchmark.limitsNote}
        </p>
        <div
          className="og-table-scroll"
          tabIndex={0}
          role="region"
          aria-label="회차별 단독 실행 기록"
        >
          <table>
            <thead>
              <tr>
                <th>회차</th>
                <th>정답 / 요청</th>
                <th>CPU 시간</th>
                <th>메모리</th>
                <th>실행 언어</th>
                <th>사용 채점기</th>
              </tr>
            </thead>
            <tbody>
              {scenario.rounds.map((round) => (
                <tr key={round.round}>
                  <th scope="row">{round.round}회</th>
                  <td>
                    {round.statuses.accepted ?? 0} / {round.sampleCount}
                  </td>
                  <td>{number(round.runtimeMs.median)}ms</td>
                  <td>{number(round.memoryKb.max)}KiB</td>
                  <td>{languages[example.language]}</td>
                  <td>
                    {Object.keys(round.nodeCounts)
                      .map((node) => `${node.slice(-2)}번`)
                      .join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>{judgeBenchmark.method}</p>
        <p>
          각 회차의 실제 CPU 시간과 메모리·판정을 표시합니다. 같은 소스와 입력을
          유지한 단독 실행 결과이며, 버튼은 저장된 기록만 전환합니다.
        </p>
      </details>
      <div className="og-benchmark-code">
        <div>
          <strong>실행한 코드</strong>
          <span>{languages[example.language]}</span>
        </div>
        <pre tabIndex={0} aria-label="실행한 소스 코드">
          <code>{example.source}</code>
        </pre>
      </div>
      <div className="og-benchmark-io">
        <div>
          <span>입력</span>
          <pre>{example.input || '(입력 없음)'}</pre>
        </div>
        <div>
          <span>기대 출력</span>
          <pre>{example.output}</pre>
        </div>
      </div>
      <p className="og-server-takeaway">{example.note}</p>
      <div className="og-benchmark-downloads">
        <a
          className="og-benchmark-download"
          href={judgeBenchmark.snapshotPath}
          download
        >
          예제 8종 · 소스와 측정 요약 다운로드{' '}
          <InterfaceIcon name="arrowDown" />
        </a>
        <a
          className="og-benchmark-download"
          href={judgeBenchmark.loadSamplesPath}
          download
        >
          {judgeBenchmark.measurementCount.toLocaleString()}건 전체 실행 기록
          다운로드 <InterfaceIcon name="arrowDown" />
        </a>
      </div>
    </section>
  );
}
