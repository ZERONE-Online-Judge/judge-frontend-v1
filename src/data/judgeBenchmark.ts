import type { JudgeLanguage } from '@/domains/submissionScoreboard/types';

export type BenchmarkStats = {
  min: number;
  median: number;
  p95: number;
  max: number;
  mean: number;
  sampleSd?: number;
};
export type JudgeLoadRound = {
  round: number;
  startedAt: string;
  sampleCount: number;
  statuses: Record<string, number>;
  nodeCounts: Record<string, number>;
  runtimeMs: BenchmarkStats;
  memoryKb: BenchmarkStats;
};
export type JudgeLoadScenario = Omit<
  JudgeLoadRound,
  'round' | 'startedAt' | 'batchCompletionMs'
> & {
  batchSize: number;
  rounds: JudgeLoadRound[];
};
export type JudgeBenchmarkCase = {
  id: string;
  label: string;
  language: JudgeLanguage;
  input: string;
  output: string;
  source: string;
  note: string;
  runs: {
    runtime_ms: number;
    memory_kb: number;
    node: string;
    agent_version: string;
    status: string;
    submitted_at: string;
    finished_at: string;
  }[];
  loadScenarios: JudgeLoadScenario[];
};
export type JudgeBenchmarkDataset = {
  measuredAt: string;
  finishedAt: string;
  displayDate: string;
  displayWindow: string;
  snapshotPath: string;
  loadSamplesPath: string;
  method: string;
  timeLimitMs: number;
  memoryLimitMb: number;
  limitsNote: string;
  measurementCount: number;
  batchCount: number;
  rounds: number;
  otherJudgeJobs: number;
  nodeCount: number;
  slotsPerNode: number;
  agentVersion: string;
  environment: {
    scope: string;
    cpu: string;
    gcc: string;
    python: string;
    configurationNote: string;
  };
  cases: JudgeBenchmarkCase[];
};
// Generated from current exact single-run records.
export const judgeBenchmark: JudgeBenchmarkDataset = {
  measuredAt: '2026-12-04T11:48:18.058779+00:00',
  finishedAt: '2026-12-04T11:55:21.872895+00:00',
  displayDate: '2026. 12. 04.',
  displayWindow: '2026. 12. 04. 단독 실행',
  snapshotPath: '/guides/judge-benchmark-2026-12-04.json',
  loadSamplesPath: '/guides/judge-benchmark-2026-12-04.json',
  method:
    '같은 원본8개 소스·입력·기대출력을 각각3회 단독 실행했습니다. 수치는 공식 Isolate CPU 시간이며 큐·준비·컴파일을 포함한 경과 시간이 아닙니다.',
  timeLimitMs: 3000,
  memoryLimitMb: 256,
  limitsNote:
    '예제별 테스트 1개. 모든 언어의 제한은 3000ms / 256MB이며 기본 언어 보정은 적용하지 않습니다.',
  measurementCount: 24,
  batchCount: 24,
  rounds: 3,
  otherJudgeJobs: 0,
  nodeCount: 12,
  slotsPerNode: 1,
  agentVersion: '0.3.5',
  environment: {
    scope: '전체 채점 에이전트 공통',
    cpu: 'AMD EPYC 7452 × 2',
    gcc: '14.2.0',
    python: '3.13.16 (이전 문제 호환)',
    configurationNote:
      '채점 전용 CPU2.0GHz 고정 · 에이전트0.3.5 · 테스트별 Isolate CPU 시간',
  },
  cases: [
    {
      id: 'hello-cpp',
      label: '42 출력',
      language: 'cpp17',
      input: '',
      output: '42\n',
      source: '#include <iostream>\nint main() { std::cout << 42 << "\\n"; }\n',
      note: '단순 출력에도 프로그램 자체의 시작 CPU 비용이 들어갑니다. 격리 준비는 이 CPU 시간에 포함하지 않습니다. 짧은 코드의 몇 ms 차이를 일반적인 알고리즘 성능으로 해석하지 마세요.',
      runs: [
        {
          runtime_ms: 2,
          memory_kb: 584,
          node: 'zoj-judge-agent-09',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:48:18.058779+00:00',
          finished_at: '2026-12-04T11:48:18.611885+00:00',
        },
        {
          runtime_ms: 2,
          memory_kb: 584,
          node: 'zoj-judge-agent-02',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:51:44.592813+00:00',
          finished_at: '2026-12-04T11:51:45.222969+00:00',
        },
        {
          runtime_ms: 2,
          memory_kb: 584,
          node: 'zoj-judge-agent-09',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:55:14.222040+00:00',
          finished_at: '2026-12-04T11:55:14.860621+00:00',
        },
      ],
      loadScenarios: [
        {
          batchSize: 1,
          sampleCount: 3,
          statuses: {
            accepted: 3,
          },
          nodeCounts: {
            'zoj-judge-agent-09': 2,
            'zoj-judge-agent-02': 1,
          },
          runtimeMs: {
            min: 2,
            max: 2,
            mean: 2,
            sampleSd: 0.0,
            median: 2,
            p95: 2.0,
          },
          memoryKb: {
            min: 584,
            max: 584,
            mean: 584,
            sampleSd: 0.0,
            median: 584,
            p95: 584.0,
          },
          rounds: [
            {
              round: 1,
              startedAt: '2026-12-04T11:48:18.058779+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-09': 1,
              },
              runtimeMs: {
                min: 2,
                median: 2,
                p95: 2,
                max: 2,
                mean: 2,
              },
              memoryKb: {
                min: 584,
                median: 584,
                p95: 584,
                max: 584,
                mean: 584,
              },
            },
            {
              round: 2,
              startedAt: '2026-12-04T11:51:44.592813+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-02': 1,
              },
              runtimeMs: {
                min: 2,
                median: 2,
                p95: 2,
                max: 2,
                mean: 2,
              },
              memoryKb: {
                min: 584,
                median: 584,
                p95: 584,
                max: 584,
                mean: 584,
              },
            },
            {
              round: 3,
              startedAt: '2026-12-04T11:55:14.222040+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-09': 1,
              },
              runtimeMs: {
                min: 2,
                median: 2,
                p95: 2,
                max: 2,
                mean: 2,
              },
              memoryKb: {
                min: 584,
                median: 584,
                p95: 584,
                max: 584,
                mean: 584,
              },
            },
          ],
        },
      ],
    },
    {
      id: 'hello-python',
      label: '42 출력',
      language: 'python313',
      input: '',
      output: '42\n',
      source: 'print(42)\n',
      note: 'Python 인터프리터가 시작한 뒤 출력합니다. 같은 출력 코드라도 C++ 실행 파일과 시작 비용이 다릅니다.',
      runs: [
        {
          runtime_ms: 20,
          memory_kb: 3348,
          node: 'zoj-judge-agent-08',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:48:18.774621+00:00',
          finished_at: '2026-12-04T11:48:19.004773+00:00',
        },
        {
          runtime_ms: 20,
          memory_kb: 3136,
          node: 'zoj-judge-agent-05',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:51:45.407693+00:00',
          finished_at: '2026-12-04T11:51:45.669972+00:00',
        },
        {
          runtime_ms: 20,
          memory_kb: 3184,
          node: 'zoj-judge-agent-05',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:55:14.937093+00:00',
          finished_at: '2026-12-04T11:55:15.179324+00:00',
        },
      ],
      loadScenarios: [
        {
          batchSize: 1,
          sampleCount: 3,
          statuses: {
            accepted: 3,
          },
          nodeCounts: {
            'zoj-judge-agent-08': 1,
            'zoj-judge-agent-05': 2,
          },
          runtimeMs: {
            min: 20,
            max: 20,
            mean: 20,
            sampleSd: 0.0,
            median: 20,
            p95: 20.0,
          },
          memoryKb: {
            min: 3136,
            max: 3348,
            mean: 3222.6666666666665,
            sampleSd: 111.16354318450512,
            median: 3184,
            p95: 3331.6,
          },
          rounds: [
            {
              round: 1,
              startedAt: '2026-12-04T11:48:18.774621+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-08': 1,
              },
              runtimeMs: {
                min: 20,
                median: 20,
                p95: 20,
                max: 20,
                mean: 20,
              },
              memoryKb: {
                min: 3348,
                median: 3348,
                p95: 3348,
                max: 3348,
                mean: 3348,
              },
            },
            {
              round: 2,
              startedAt: '2026-12-04T11:51:45.407693+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-05': 1,
              },
              runtimeMs: {
                min: 20,
                median: 20,
                p95: 20,
                max: 20,
                mean: 20,
              },
              memoryKb: {
                min: 3136,
                median: 3136,
                p95: 3136,
                max: 3136,
                mean: 3136,
              },
            },
            {
              round: 3,
              startedAt: '2026-12-04T11:55:14.937093+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-05': 1,
              },
              runtimeMs: {
                min: 20,
                median: 20,
                p95: 20,
                max: 20,
                mean: 20,
              },
              memoryKb: {
                min: 3184,
                median: 3184,
                p95: 3184,
                max: 3184,
                mean: 3184,
              },
            },
          ],
        },
      ],
    },
    {
      id: 'hello-java',
      label: '42 출력',
      language: 'java8',
      input: '',
      output: '42\n',
      source:
        'public class Main {\n    public static void main(String[] args) {\n        System.out.println(42);\n    }\n}\n',
      note: 'JVM을 시작하고 Main을 실행합니다. 언어 선택의 java8은 Java 8 호환 빌드 대상이며, 서버의 실제 JVM 버전과 같은 의미는 아닙니다.',
      runs: [
        {
          runtime_ms: 41,
          memory_kb: 17332,
          node: 'zoj-judge-agent-07',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:48:19.289297+00:00',
          finished_at: '2026-12-04T11:48:20.796261+00:00',
        },
        {
          runtime_ms: 41,
          memory_kb: 17376,
          node: 'zoj-judge-agent-07',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:51:45.921850+00:00',
          finished_at: '2026-12-04T11:51:47.498191+00:00',
        },
        {
          runtime_ms: 41,
          memory_kb: 17224,
          node: 'zoj-judge-agent-11',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:55:15.451318+00:00',
          finished_at: '2026-12-04T11:55:17.015121+00:00',
        },
      ],
      loadScenarios: [
        {
          batchSize: 1,
          sampleCount: 3,
          statuses: {
            accepted: 3,
          },
          nodeCounts: {
            'zoj-judge-agent-07': 2,
            'zoj-judge-agent-11': 1,
          },
          runtimeMs: {
            min: 41,
            max: 41,
            mean: 41,
            sampleSd: 0.0,
            median: 41,
            p95: 41.0,
          },
          memoryKb: {
            min: 17224,
            max: 17376,
            mean: 17310.666666666668,
            sampleSd: 78.21338333899982,
            median: 17332,
            p95: 17371.6,
          },
          rounds: [
            {
              round: 1,
              startedAt: '2026-12-04T11:48:19.289297+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-07': 1,
              },
              runtimeMs: {
                min: 41,
                median: 41,
                p95: 41,
                max: 41,
                mean: 41,
              },
              memoryKb: {
                min: 17332,
                median: 17332,
                p95: 17332,
                max: 17332,
                mean: 17332,
              },
            },
            {
              round: 2,
              startedAt: '2026-12-04T11:51:45.921850+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-07': 1,
              },
              runtimeMs: {
                min: 41,
                median: 41,
                p95: 41,
                max: 41,
                mean: 41,
              },
              memoryKb: {
                min: 17376,
                median: 17376,
                p95: 17376,
                max: 17376,
                mean: 17376,
              },
            },
            {
              round: 3,
              startedAt: '2026-12-04T11:55:15.451318+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-11': 1,
              },
              runtimeMs: {
                min: 41,
                median: 41,
                p95: 41,
                max: 41,
                mean: 41,
              },
              memoryKb: {
                min: 17224,
                median: 17224,
                p95: 17224,
                max: 17224,
                mean: 17224,
              },
            },
          ],
        },
      ],
    },
    {
      id: 'loop-cpp',
      label: '나머지 연산 500만 회',
      language: 'cpp17',
      input: '5000000\n',
      output: '239998879\n',
      source:
        '#include <iostream>\nint main() {\n    int n; std::cin >> n;\n    long long total = 0;\n    for (int i = 0; i < n; ++i) total += i % 97;\n    std::cout << total << "\\n";\n}\n',
      note: '컴파일러가 -O2로 최적화한 나머지 연산 반복입니다. 다른 연산·메모리 접근·입출력까지 모두 같은 속도로 처리한다는 뜻은 아닙니다.',
      runs: [
        {
          runtime_ms: 12,
          memory_kb: 584,
          node: 'zoj-judge-agent-04',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:48:20.909140+00:00',
          finished_at: '2026-12-04T11:48:21.576630+00:00',
        },
        {
          runtime_ms: 12,
          memory_kb: 584,
          node: 'zoj-judge-agent-08',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:51:47.741910+00:00',
          finished_at: '2026-12-04T11:51:48.431823+00:00',
        },
        {
          runtime_ms: 13,
          memory_kb: 584,
          node: 'zoj-judge-agent-12',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:55:17.271573+00:00',
          finished_at: '2026-12-04T11:55:17.952680+00:00',
        },
      ],
      loadScenarios: [
        {
          batchSize: 1,
          sampleCount: 3,
          statuses: {
            accepted: 3,
          },
          nodeCounts: {
            'zoj-judge-agent-04': 1,
            'zoj-judge-agent-08': 1,
            'zoj-judge-agent-12': 1,
          },
          runtimeMs: {
            min: 12,
            max: 13,
            mean: 12.333333333333334,
            sampleSd: 0.5773502691896257,
            median: 12,
            p95: 12.9,
          },
          memoryKb: {
            min: 584,
            max: 584,
            mean: 584,
            sampleSd: 0.0,
            median: 584,
            p95: 584.0,
          },
          rounds: [
            {
              round: 1,
              startedAt: '2026-12-04T11:48:20.909140+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-04': 1,
              },
              runtimeMs: {
                min: 12,
                median: 12,
                p95: 12,
                max: 12,
                mean: 12,
              },
              memoryKb: {
                min: 584,
                median: 584,
                p95: 584,
                max: 584,
                mean: 584,
              },
            },
            {
              round: 2,
              startedAt: '2026-12-04T11:51:47.741910+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-08': 1,
              },
              runtimeMs: {
                min: 12,
                median: 12,
                p95: 12,
                max: 12,
                mean: 12,
              },
              memoryKb: {
                min: 584,
                median: 584,
                p95: 584,
                max: 584,
                mean: 584,
              },
            },
            {
              round: 3,
              startedAt: '2026-12-04T11:55:17.271573+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-12': 1,
              },
              runtimeMs: {
                min: 13,
                median: 13,
                p95: 13,
                max: 13,
                mean: 13,
              },
              memoryKb: {
                min: 584,
                median: 584,
                p95: 584,
                max: 584,
                mean: 584,
              },
            },
          ],
        },
      ],
    },
    {
      id: 'loop-python',
      label: '나머지 연산 500만 회',
      language: 'python313',
      input: '5000000\n',
      output: '239998879\n',
      source:
        'n = int(input())\ntotal = 0\nfor i in range(n):\n    total += i % 97\nprint(total)\n',
      note: 'C++ 예제와 같은 반복 횟수·출력입니다. 이 코드에서는 언어 실행 방식의 차이가 크게 나타납니다. 언어별 제한은 해당 언어의 실제 풀이로 정하세요.',
      runs: [
        {
          runtime_ms: 1229,
          memory_kb: 3332,
          node: 'zoj-judge-agent-10',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:48:21.627124+00:00',
          finished_at: '2026-12-04T11:48:23.234404+00:00',
        },
        {
          runtime_ms: 1160,
          memory_kb: 3344,
          node: 'zoj-judge-agent-06',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:51:48.760473+00:00',
          finished_at: '2026-12-04T11:51:50.206220+00:00',
        },
        {
          runtime_ms: 1134,
          memory_kb: 3292,
          node: 'zoj-judge-agent-04',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:55:18.088729+00:00',
          finished_at: '2026-12-04T11:55:19.455583+00:00',
        },
      ],
      loadScenarios: [
        {
          batchSize: 1,
          sampleCount: 3,
          statuses: {
            accepted: 3,
          },
          nodeCounts: {
            'zoj-judge-agent-10': 1,
            'zoj-judge-agent-06': 1,
            'zoj-judge-agent-04': 1,
          },
          runtimeMs: {
            min: 1134,
            max: 1229,
            mean: 1174.3333333333333,
            sampleSd: 49.09514572066502,
            median: 1160,
            p95: 1222.1,
          },
          memoryKb: {
            min: 3292,
            max: 3344,
            mean: 3322.6666666666665,
            sampleSd: 27.227437142216182,
            median: 3332,
            p95: 3342.8,
          },
          rounds: [
            {
              round: 1,
              startedAt: '2026-12-04T11:48:21.627124+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-10': 1,
              },
              runtimeMs: {
                min: 1229,
                median: 1229,
                p95: 1229,
                max: 1229,
                mean: 1229,
              },
              memoryKb: {
                min: 3332,
                median: 3332,
                p95: 3332,
                max: 3332,
                mean: 3332,
              },
            },
            {
              round: 2,
              startedAt: '2026-12-04T11:51:48.760473+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-06': 1,
              },
              runtimeMs: {
                min: 1160,
                median: 1160,
                p95: 1160,
                max: 1160,
                mean: 1160,
              },
              memoryKb: {
                min: 3344,
                median: 3344,
                p95: 3344,
                max: 3344,
                mean: 3344,
              },
            },
            {
              round: 3,
              startedAt: '2026-12-04T11:55:18.088729+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-04': 1,
              },
              runtimeMs: {
                min: 1134,
                median: 1134,
                p95: 1134,
                max: 1134,
                mean: 1134,
              },
              memoryKb: {
                min: 3292,
                median: 3292,
                p95: 3292,
                max: 3292,
                mean: 3292,
              },
            },
          ],
        },
      ],
    },
    {
      id: 'array-cpp',
      label: '정수 100만 개 저장·합산',
      language: 'cpp17',
      input: '1000000\n',
      output: '499999500000\n',
      source:
        '#include <iostream>\n#include <vector>\nint main() {\n    int n; std::cin >> n;\n    std::vector<int> values(n);\n    for (int i = 0; i < n; ++i) values[i] = i;\n    long long total = 0;\n    for (int value : values) total += value;\n    std::cout << total << "\\n";\n}\n',
      note: 'vector<int> 원소 자체는 약 3.8MiB입니다. 표의 값은 원소 크기의 단순 합계가 아니라 격리 실행에서 보고된 메모리입니다.',
      runs: [
        {
          runtime_ms: 6,
          memory_kb: 4424,
          node: 'zoj-judge-agent-01',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:48:23.446868+00:00',
          finished_at: '2026-12-04T11:48:24.225058+00:00',
        },
        {
          runtime_ms: 6,
          memory_kb: 4424,
          node: 'zoj-judge-agent-12',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:51:50.280289+00:00',
          finished_at: '2026-12-04T11:51:51.029599+00:00',
        },
        {
          runtime_ms: 6,
          memory_kb: 4344,
          node: 'zoj-judge-agent-10',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:55:19.707776+00:00',
          finished_at: '2026-12-04T11:55:20.545846+00:00',
        },
      ],
      loadScenarios: [
        {
          batchSize: 1,
          sampleCount: 3,
          statuses: {
            accepted: 3,
          },
          nodeCounts: {
            'zoj-judge-agent-01': 1,
            'zoj-judge-agent-12': 1,
            'zoj-judge-agent-10': 1,
          },
          runtimeMs: {
            min: 6,
            max: 6,
            mean: 6,
            sampleSd: 0.0,
            median: 6,
            p95: 6.0,
          },
          memoryKb: {
            min: 4344,
            max: 4424,
            mean: 4397.333333333333,
            sampleSd: 46.18802153517006,
            median: 4424,
            p95: 4424.0,
          },
          rounds: [
            {
              round: 1,
              startedAt: '2026-12-04T11:48:23.446868+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-01': 1,
              },
              runtimeMs: {
                min: 6,
                median: 6,
                p95: 6,
                max: 6,
                mean: 6,
              },
              memoryKb: {
                min: 4424,
                median: 4424,
                p95: 4424,
                max: 4424,
                mean: 4424,
              },
            },
            {
              round: 2,
              startedAt: '2026-12-04T11:51:50.280289+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-12': 1,
              },
              runtimeMs: {
                min: 6,
                median: 6,
                p95: 6,
                max: 6,
                mean: 6,
              },
              memoryKb: {
                min: 4424,
                median: 4424,
                p95: 4424,
                max: 4424,
                mean: 4424,
              },
            },
            {
              round: 3,
              startedAt: '2026-12-04T11:55:19.707776+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-10': 1,
              },
              runtimeMs: {
                min: 6,
                median: 6,
                p95: 6,
                max: 6,
                mean: 6,
              },
              memoryKb: {
                min: 4344,
                median: 4344,
                p95: 4344,
                max: 4344,
                mean: 4344,
              },
            },
          ],
        },
      ],
    },
    {
      id: 'array-python',
      label: '정수 100만 개 저장·합산',
      language: 'python313',
      input: '1000000\n',
      output: '499999500000\n',
      source: 'n = int(input())\nvalues = list(range(n))\nprint(sum(values))\n',
      note: 'list(range(n))은 정수 객체와 목록을 함께 만듭니다. C++ int 배열과 같은 원소 수여도 메모리가 같지 않습니다.',
      runs: [
        {
          runtime_ms: 95,
          memory_kb: 42528,
          node: 'zoj-judge-agent-05',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:48:24.565322+00:00',
          finished_at: '2026-12-04T11:48:24.936486+00:00',
        },
        {
          runtime_ms: 102,
          memory_kb: 42600,
          node: 'zoj-judge-agent-09',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:51:51.097413+00:00',
          finished_at: '2026-12-04T11:51:51.449770+00:00',
        },
        {
          runtime_ms: 94,
          memory_kb: 42540,
          node: 'zoj-judge-agent-08',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:55:20.723795+00:00',
          finished_at: '2026-12-04T11:55:21.041269+00:00',
        },
      ],
      loadScenarios: [
        {
          batchSize: 1,
          sampleCount: 3,
          statuses: {
            accepted: 3,
          },
          nodeCounts: {
            'zoj-judge-agent-05': 1,
            'zoj-judge-agent-09': 1,
            'zoj-judge-agent-08': 1,
          },
          runtimeMs: {
            min: 94,
            max: 102,
            mean: 97,
            sampleSd: 4.358898943540674,
            median: 95,
            p95: 101.3,
          },
          memoryKb: {
            min: 42528,
            max: 42600,
            mean: 42556,
            sampleSd: 38.57460304397182,
            median: 42540,
            p95: 42594.0,
          },
          rounds: [
            {
              round: 1,
              startedAt: '2026-12-04T11:48:24.565322+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-05': 1,
              },
              runtimeMs: {
                min: 95,
                median: 95,
                p95: 95,
                max: 95,
                mean: 95,
              },
              memoryKb: {
                min: 42528,
                median: 42528,
                p95: 42528,
                max: 42528,
                mean: 42528,
              },
            },
            {
              round: 2,
              startedAt: '2026-12-04T11:51:51.097413+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-09': 1,
              },
              runtimeMs: {
                min: 102,
                median: 102,
                p95: 102,
                max: 102,
                mean: 102,
              },
              memoryKb: {
                min: 42600,
                median: 42600,
                p95: 42600,
                max: 42600,
                mean: 42600,
              },
            },
            {
              round: 3,
              startedAt: '2026-12-04T11:55:20.723795+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-08': 1,
              },
              runtimeMs: {
                min: 94,
                median: 94,
                p95: 94,
                max: 94,
                mean: 94,
              },
              memoryKb: {
                min: 42540,
                median: 42540,
                p95: 42540,
                max: 42540,
                mean: 42540,
              },
            },
          ],
        },
      ],
    },
    {
      id: 'sleep-python',
      label: '0.2초 기다린 뒤 출력',
      language: 'python313',
      input: '',
      output: '42\n',
      source: 'import time\ntime.sleep(0.2)\nprint(42)\n',
      note: '0.2초의 sleep은 경과 시간에 포함되지만 Isolate CPU 시간에는 포함되지 않습니다. 여기에 표시하는 값은 인터프리터 시작과 코드가 사용한 CPU 시간입니다.',
      runs: [
        {
          runtime_ms: 20,
          memory_kb: 3296,
          node: 'zoj-judge-agent-02',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:48:25.080349+00:00',
          finished_at: '2026-12-04T11:48:25.609316+00:00',
        },
        {
          runtime_ms: 20,
          memory_kb: 3140,
          node: 'zoj-judge-agent-03',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:51:51.612260+00:00',
          finished_at: '2026-12-04T11:51:52.138157+00:00',
        },
        {
          runtime_ms: 21,
          memory_kb: 3288,
          node: 'zoj-judge-agent-06',
          agent_version: '0.3.5',
          status: 'accepted',
          submitted_at: '2026-12-04T11:55:21.237587+00:00',
          finished_at: '2026-12-04T11:55:21.872895+00:00',
        },
      ],
      loadScenarios: [
        {
          batchSize: 1,
          sampleCount: 3,
          statuses: {
            accepted: 3,
          },
          nodeCounts: {
            'zoj-judge-agent-02': 1,
            'zoj-judge-agent-03': 1,
            'zoj-judge-agent-06': 1,
          },
          runtimeMs: {
            min: 20,
            max: 21,
            mean: 20.333333333333332,
            sampleSd: 0.5773502691896257,
            median: 20,
            p95: 20.9,
          },
          memoryKb: {
            min: 3140,
            max: 3296,
            mean: 3241.3333333333335,
            sampleSd: 87.84835418682204,
            median: 3288,
            p95: 3295.2,
          },
          rounds: [
            {
              round: 1,
              startedAt: '2026-12-04T11:48:25.080349+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-02': 1,
              },
              runtimeMs: {
                min: 20,
                median: 20,
                p95: 20,
                max: 20,
                mean: 20,
              },
              memoryKb: {
                min: 3296,
                median: 3296,
                p95: 3296,
                max: 3296,
                mean: 3296,
              },
            },
            {
              round: 2,
              startedAt: '2026-12-04T11:51:51.612260+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-03': 1,
              },
              runtimeMs: {
                min: 20,
                median: 20,
                p95: 20,
                max: 20,
                mean: 20,
              },
              memoryKb: {
                min: 3140,
                median: 3140,
                p95: 3140,
                max: 3140,
                mean: 3140,
              },
            },
            {
              round: 3,
              startedAt: '2026-12-04T11:55:21.237587+00:00',
              sampleCount: 1,
              statuses: {
                accepted: 1,
              },
              nodeCounts: {
                'zoj-judge-agent-06': 1,
              },
              runtimeMs: {
                min: 21,
                median: 21,
                p95: 21,
                max: 21,
                mean: 21,
              },
              memoryKb: {
                min: 3288,
                median: 3288,
                p95: 3288,
                max: 3288,
                mean: 3288,
              },
            },
          ],
        },
      ],
    },
  ],
};
