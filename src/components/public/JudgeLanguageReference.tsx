import { ExperienceReveal } from '@/components/common/PublicExperience';
import {
  LANGUAGE_MEMORY_ADJUSTMENTS,
  LANGUAGE_TIME_ADJUSTMENTS,
} from '@/domains/problemManagement/resourceLimits';
import type { JudgeLanguage } from '@/domains/submissionScoreboard/types';

const languages: {
  id: JudgeLanguage;
  name: string;
  version: string;
  execution: string;
}[] = [
  {
    id: 'c99',
    name: 'C99',
    version: 'GCC 14.2.0',
    execution: 'C99 표준 · -std=c99 · -O2 최적화',
  },
  {
    id: 'cpp17',
    name: 'C++17',
    version: 'G++ 14.2.0',
    execution: 'C++17 표준 · -std=c++17 · -O2 최적화',
  },
  {
    id: 'python311',
    name: 'Python 3.11',
    version: 'CPython 3.11.17',
    execution: '문법 검사 후 CPython으로 실행',
  },
  {
    id: 'pypy3',
    name: 'PyPy 3.11',
    version: 'PyPy 8.0.1 · Python 3.11.17 호환',
    execution: '문법 검사 후 PyPy로 실행',
  },
  {
    id: 'java8',
    name: 'Java 8 호환',
    version: 'Temurin OpenJDK 21.0.12.1+1 LTS',
    execution: 'javac --release 8로 컴파일 · JDK 21에서 실행',
  },
  {
    id: 'kotlin',
    name: 'Kotlin',
    version: 'Kotlin/JVM 1.9.24',
    execution: 'Temurin OpenJDK 21.0.12.1+1 LTS에서 실행',
  },
];

const exampleBaseSeconds = 1;
const exampleBaseMemoryMib = 256;

export default function JudgeLanguageReference() {
  return (
    <section
      className="experience-container experience-section"
      id="judge-languages"
    >
      <ExperienceReveal>
        <div className="experience-section-heading">
          <div>
            <p className="experience-eyebrow">SUPPORTED LANGUAGES</p>
            <h2>지원 언어와 버전</h2>
          </div>
          <p>
            언어별 실행 환경과 시간·메모리 제한이 적용되는 방식을 확인하세요.
          </p>
        </div>
        <div
          className="zoj-horizontal-scroll"
          role="region"
          aria-label="지원 언어와 시간·메모리 제한 보정 표"
          tabIndex={0}
        >
          <table className="judge-language-table">
            <caption className="sr-only">
              지원 언어 6종의 실행 환경과 시간·메모리 제한 자동 보정
            </caption>
            <thead>
              <tr>
                <th scope="col">언어</th>
                <th scope="col">시간 제한 자동 보정</th>
                <th scope="col">메모리 제한 자동 보정</th>
                <th scope="col">컴파일러·런타임 버전</th>
                <th scope="col">컴파일 및 실행 방식</th>
              </tr>
            </thead>
            <tbody>
              {languages.map((language) => {
                const time = LANGUAGE_TIME_ADJUSTMENTS[language.id];
                const memory = LANGUAGE_MEMORY_ADJUSTMENTS[language.id];
                const timeFormula = time
                  ? `기본 시간 × ${time.multiplier} + ${time.bonusMs / 1000}초`
                  : '기본 시간 그대로';
                const memoryFormula = memory
                  ? `기본 메모리 × ${memory.multiplier} + ${memory.bonusMb} MiB`
                  : '기본 메모리 그대로';
                const exampleSeconds = time
                  ? exampleBaseSeconds * time.multiplier + time.bonusMs / 1000
                  : exampleBaseSeconds;
                const exampleMemoryMib = memory
                  ? exampleBaseMemoryMib * memory.multiplier + memory.bonusMb
                  : exampleBaseMemoryMib;
                return (
                  <tr key={language.id}>
                    <th scope="row">{language.name}</th>
                    <td className="judge-language-adjustment">
                      <strong>{timeFormula}</strong>
                      <small>
                        기본 {exampleBaseSeconds}초 → {exampleSeconds}초
                      </small>
                    </td>
                    <td className="judge-language-adjustment">
                      <strong>{memoryFormula}</strong>
                      <small>
                        기본 {exampleBaseMemoryMib} MiB → {exampleMemoryMib} MiB
                      </small>
                    </td>
                    <td>{language.version}</td>
                    <td>{language.execution}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="judge-section-footnote">
          시간과 메모리는 각각 테스트별 제한, 언어별 직접 설정값, 자동 보정
          순으로 적용합니다. 자동 보정을 끈 언어는 따로 지정한 제한이 없으면
          문제의 기본 제한을 사용합니다. 문제 화면에 MB로 표시된 메모리 값은
          채점 시 MiB 단위로 적용됩니다.
        </p>
        <p className="judge-section-footnote">
          문제마다 허용 언어가 다를 수 있어요. 실제 제출 화면에서 선택 가능한
          언어를 확인하세요. Python 3.13은 기존 제출의 기록·재채점용으로
          유지하며, 새 Python 제출은 3.11을 사용합니다.
        </p>
      </ExperienceReveal>
    </section>
  );
}
