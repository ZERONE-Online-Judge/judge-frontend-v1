import { useState } from 'react';
import { JudgeHardwareSpecs } from '@zoj/judge-guide-ui';
import '@zoj/judge-guide-ui/styles.css';
import { judgeBenchmark } from '@/data/judgeBenchmark';
import { judgeInfrastructure } from '@/data/judgeInfrastructure';
import JudgeBenchmarkExamples from './JudgeBenchmarkExamples';

export default function JudgeServerReference() {
  const [selected, setSelected] = useState('loop-cpp');
  const example = judgeBenchmark.cases.find((item) => item.id === selected)!;

  return (
    <section className="og-server-reference" aria-label="채점 성능 측정 자료">
      <header className="og-reference-header">
        <div>
          <span className="og-eyebrow">ZOJ가 제공하는 채점 환경</span>
          <h3>채점 장비와 이전 환경의 단독 실행 기록</h3>
        </div>
        <span className="og-reference-date">
          {judgeInfrastructure.as_of} 구성
        </span>
      </header>
      <JudgeHardwareSpecs />
      <p className="og-reference-note">
        아래 예제는 {judgeBenchmark.displayDate} 이전 실행 환경의 CPU 시간
        기록입니다. 언어·컴파일러·런타임이 바뀌면 실행 시간도 달라지므로 현재
        환경의 성능으로 사용하지 마세요.
      </p>
      <JudgeBenchmarkExamples example={example} onSelect={setSelected} />
      <p className="og-reference-note">
        서버 설치·자원 배정·채점기 운영은 ZOJ가 담당합니다. 운영자는 문제의
        제한·테스트·검증 코드를 관리합니다. 제공 구성은{' '}
        {judgeInfrastructure.as_of} 기준이며, 현재 연결 상태는 채점 현황에
        표시됩니다.
      </p>
    </section>
  );
}
