import { ACTIVE_LANGUAGES } from '../shared/judgeCatalog.ts';
import { judgeMemoryBenchmark as memoryBenchmark } from './judgeMemoryBenchmark';
import type { GuideCategory } from './operatorGuideContent';
import { judgeBenchmark } from './judgeBenchmark';
import { judgeTimeBenchmark as timeBenchmark } from './judgeTimeBenchmark';
import { judgeInfrastructure as infrastructure } from './judgeInfrastructure';

const runRange = (id: string, field: 'runtime_ms' | 'memory_kb') => {
  const values = judgeBenchmark.cases
    .find((item) => item.id === id)!
    .runs.map((run) => run[field]);
  const min = Math.min(...values).toLocaleString('ko-KR');
  const max = Math.max(...values).toLocaleString('ko-KR');
  return min === max ? min : `${min}~${max}`;
};

const agentSource =
  'https://github.com/ZERONE-Online-Judge/judge-agent-v1/blob/main/app/executor.py';
const languageNames: Record<string, string> = {
  cpp17: 'C++17',
  python313: 'Python 3.13',
  java8: 'Java 8 호환',
};

export const judgeServerGuide: GuideCategory = {
  id: 'judge-servers',
  label: '채점 서버 · 실행 환경과 결과',
  title: 'ZOJ는 코드를 어디서, 어떻게 채점하나요?',
  description:
    'ZOJ가 제공하는 실제 채점 환경, 예제 코드의 시간·메모리 실측, 대기열부터 판정 저장까지의 과정을 안내합니다. 운영자가 직접 설정하는 문제 제한·테스트·검증 작업과 연결해 읽어 보세요.',
  checklist: [
    '현재 CPU 시간과 전체 채점 경과 시간·과거 측정 기록을 구분',
    '사용할 언어의 정답·느린 풀이를 전체 테스트로 검증',
    '기본·언어별·테스트별로 적용되는 제한 확인',
    '이상 시 제출 ID·시각·판정·메시지와 함께 서비스에 문의',
  ],
  articles: [
    {
      id: 'server-speed',
      title: '현재 ZOJ가 제공하는 채점 환경',
      summary: `운영 기준은 채점 VM ${infrastructure.vm.planned_count}대이며, 각 VM에 ${infrastructure.vm.vcpus_per_agent} vCPU·${infrastructure.vm.memory_gib_per_agent}GiB를 할당합니다.`,
      stepsTitle: '제공 환경을 이렇게 이해하세요',
      effectTitle: '대회 운영자가 관리하는 범위',
      steps: [
        '채점 서버 설치·VM 자원 배정·에이전트 연결과 업데이트는 ZOJ가 담당합니다. 대회 운영자가 서버 사양을 직접 맞추거나 VM을 구성할 필요는 없습니다.',
        `${infrastructure.host.cpu_model} ${infrastructure.host.cpu_sockets}개의 물리 코어 총 ${infrastructure.host.physical_cores}개 중 ${infrastructure.vm.allocated_physical_cores}개를 채점 전용으로 사용합니다. 채점 전용 코어는 ${infrastructure.host.clock_policy.target_mhz / 1000}GHz로 고정하고 부스트를 끕니다. VM마다 물리 코어 ${infrastructure.vm.physical_host_cores_per_agent}개와 그 코어의 하드웨어 스레드 ${infrastructure.vm.vcpus_per_agent}개를 배정합니다.`,
        `채점 VM ${infrastructure.vm.planned_count}대의 제출 슬롯은 각 ${infrastructure.vm.submission_slots_per_agent}개, 합계 ${infrastructure.vm.planned_submission_slots}개입니다. 슬롯은 동시에 맡을 제출 수입니다. vCPU 수로 단일 스레드 풀이의 실행 시간을 나누지 않습니다.`,
        `현재 지원 언어 ${ACTIVE_LANGUAGES.length}종은 공통 언어 카탈로그의 버전·명령·보정식을 사용합니다. Python·Java·Kotlin의 버전별 프로필은 서로 구분하며 각 테스트에는 게스트 논리 CPU 하나를 배정합니다. 아래 연산·메모리 표는 현재 지원 언어의 실측값입니다. 이전 환경의 자료는 과거 측정으로 구분합니다.`,
        `각 에이전트는 제출당 테스트를 최대 ${infrastructure.agent_configuration.testcases_parallel_per_submission}개 병렬 실행하는 정책입니다. 노드당 테스트 작업은 최대 ${infrastructure.agent_configuration.max_parallel_testcases_per_agent}개이며 실제 개수는 테스트 수와 준비 상태에 따라 다릅니다. 연산별 시간은 VM ${timeBenchmark.method.measuredNodes}대에서 각 VM당 한 번에 테스트 하나씩 실행해 측정했습니다.`,
        '같은 코드도 서버 성능과 실행 환경에 따라 시간이 달라집니다. 출제자 PC의 측정값을 그대로 시간 제한으로 옮기기보다 아래 실측 예제를 참고하고, 본인의 문제는 ZOJ 검증 코드 채점으로 확인하세요.',
      ],
      effect:
        '운영자는 문제 관리에서 시간·메모리 제한, 언어별 제한, 테스트케이스, checker·validator와 검증 코드를 준비합니다. 채점 노드 선택이나 CPU 성능 보정값을 직접 설정하는 기능은 없습니다.',
      table: {
        headers: ['항목', '제공 구성', '적용 범위'],
        rows: [
          [
            '채점 에이전트',
            `${infrastructure.vm.planned_count}대 · 각 물리 코어 ${infrastructure.vm.physical_host_cores_per_agent}개 / ${infrastructure.vm.vcpus_per_agent} vCPU / ${infrastructure.vm.memory_gib_per_agent}GiB`,
            '운영 구성 · 실제 연결 상태는 실시간 조회',
          ],
          [
            '제출 슬롯',
            `각 ${infrastructure.vm.submission_slots_per_agent}개 · 합계 ${infrastructure.vm.planned_submission_slots}개`,
            '각 에이전트가 동시에 맡는 제출 수',
          ],
          [
            '채점 전용 CPU',
            `${infrastructure.host.cpu_model} × ${infrastructure.host.cpu_sockets} · 물리 코어 ${infrastructure.host.physical_cores}개 중 ${infrastructure.vm.allocated_physical_cores}개`,
            `${infrastructure.host.clock_policy.target_mhz / 1000}GHz 고정 · 부스트 비활성화`,
          ],
          [
            'VM별 자원',
            `${infrastructure.vm.vcpus_per_agent} vCPU · 14GiB`,
            'VM 할당량 · 제출별 시간·메모리 제한과 구분',
          ],
          [
            '테스트 병렬 실행',
            `제출당 최대 ${infrastructure.agent_configuration.testcases_parallel_per_submission}개 · 노드당 최대 ${infrastructure.agent_configuration.max_parallel_testcases_per_agent}개`,
            `제출 슬롯 ${infrastructure.vm.submission_slots_per_agent}개 × 테스트 병렬 ${infrastructure.agent_configuration.testcases_parallel_per_submission}개`,
          ],
          [
            '격리 기본값',
            '3초 · 1024MB · PID 128',
            '문제·언어·테스트 제한이 없을 때의 fallback',
          ],
          [
            '출력 상한',
            '128MiB',
            '테스트케이스마다 표준출력과 표준오류에 각각 적용',
          ],
          ...ACTIVE_LANGUAGES.map((profile) => [
            profile.label,
            profile.version,
            profile.compileCommand + ' / ' + profile.runCommand,
          ]),
          [
            'Java·Kotlin 실행 설정',
            'SerialGC · UTF-8 · 스택 512MiB · CPU 1개',
            'JVM 힙은 유효 메모리 제한에 맞춰 동적으로 계산',
          ],
          [
            '격리와 제한',
            'isolate · 테스트별 시간·메모리·출력 제한',
            '프로그램·checker 실행 환경을 분리',
          ],
        ],
      },
      note: `${infrastructure.as_of} 기준입니다. 실제 가동 대수는 채점 현황에서 확인하세요. 연산·메모리 표는 현재 장비의 실측값이고, 단독 실행 예제 8종은 2026-12-04에 이전 장비에서 측정한 기록입니다.`,
      references: [
        { label: '현재 채점 현황', url: '/judge-status' },
        {
          label: '채점기 구현 · 언어별 실행 준비',
          url: agentSource,
        },
      ],
    },
    {
      id: 'judge-queue',
      title: '에이전트가 채점 큐에서 작업을 가져오는 방법',
      summary:
        '빈 슬롯이 있는 에이전트가 요청하고, ZOJ 서버가 한 작업을 한 에이전트에 배정합니다.',
      stepsTitle: '실제 배정 순서',
      effectTitle: '대기열을 볼 때 알아둘 점',
      steps: [
        '제출을 받으면 서버가 제출 기록과 대기 중인 채점 작업을 DB에 저장합니다. 채점은 브라우저 안에서 실행되지 않으므로 화면을 닫아도 계속됩니다.',
        '각 에이전트는 자신이 실행 중인 작업 수를 기준으로 빈 슬롯을 계산하고, 그 수만큼 작업을 요청합니다. 큐가 비어 있으면 요청을 잠시 유지하는 long polling을 사용해 새 작업을 기다립니다.',
        '백엔드는 일반 채점 작업을 AI 검증 에이전트의 추가 실행보다 먼저 배정합니다. 같은 우선순위에서는 큐 순서를 따릅니다. 이미 실행 중인 AI 작업을 중간에 강제로 빼앗는 방식은 아닙니다.',
        '선택한 작업은 DB 잠금으로 중복 배정을 막고 에이전트에 임대합니다. 해당 작업의 토큰과 노드 인증을 확인해야 진행률·결과를 반영할 수 있습니다.',
        '에이전트는 채점 중 임대를 갱신하고 완료 결과를 보낸 뒤 다음 작업을 가져갑니다. 현재 서버의 임대 만료 설정은 45초, 에이전트의 갱신 간격은 30초입니다. 갱신이 멈춰 임대가 만료된 작업은 회수 처리에서 다시 대기열로 돌아갑니다.',
      ],
      effect:
        '처음 제출했다고 반드시 먼저 결과가 나오는 것은 아닙니다. 코드 컴파일 시간과 테스트 개수가 다르고 여러 제출이 동시에 실행되기 때문입니다. 운영자는 특정 채점기를 선택하지 않아도 됩니다.',
      note: '임대 45초는 문제 풀이의 시간 제한이 아닙니다. 정상적인 갱신이 계속되면 긴 채점도 진행됩니다. 재배정 후 이전 토큰으로 도착한 결과는 거부해 새 판정을 덮어쓰지 못하게 합니다.',
      references: [
        {
          label: '현재 백엔드 · 우선순위·배정·임대 검증',
          url: 'https://github.com/ZERONE-Online-Judge/backend-v1/blob/952a4667a27a9a43c29d0a531ca75b871d2add7f/app/services/store.py#L5085',
        },
      ],
    },
    {
      id: 'judge-execution',
      title: '배정 뒤에는 어떤 순서로 실제 채점을 하나요?',
      summary:
        '자료 준비 → 컴파일 → 테스트별 실행 → 출력 검사 → 결과 보고 순서입니다.',
      stepsTitle: '한 제출의 처리 과정',
      effectTitle: '화면에 표시되는 상태의 의미',
      steps: [
        '문제의 제한과 활성 테스트 세트, checker와 공용 리소스를 준비합니다. 채점 번들이 있으면 파일을 묶어서 전달받고, 없으면 개별 자료를 읽는 경로를 사용합니다.',
        '각 언어의 공통 카탈로그에 지정된 명령으로 격리 환경에서 컴파일하거나 문법을 검사합니다. C/C++ 표준과 Java 버전은 선택한 프로필을 따르며 Java 8 호환과 Java 17·21·25는 구분합니다. Python·PyPy는 문법 검사 뒤 해당 인터프리터로 실행합니다. JavaScript는 Node.js로 직접 실행하고, TypeScript는 컴파일한 JavaScript를 실행합니다. 컴파일이나 문법 검사가 실패하면 테스트 실행으로 넘어가지 않습니다.',
        '각 테스트 입력으로 프로그램을 새로 실행하고 해당 테스트의 유효 시간·메모리 제한을 적용합니다. 제출 프로그램에는 해당 테스트의 실행 파일이 보이며, 다른 테스트나 checker의 정답 파일을 함께 공개하지 않습니다.',
        '정상 종료했다면 checker로 출력을 검사합니다. checker가 없으면 줄바꿈 형식과 끝 공백을 정리한 기본 출력 비교를 사용합니다. 프로그램이 종료됐다는 이유만으로 정답 처리되지는 않습니다.',
        '테스트 실행 단위는 에이전트에 설정된 병렬 수입니다. 한 묶음에서 실패하면 그 묶음의 결과를 모은 뒤 테스트 번호 순으로 실패를 선택하고 다음 묶음은 실행하지 않습니다. 순차 실행은 첫 실패에서 멈춥니다.',
        '진행률과 최종 판정, 실패 테스트 번호, 시간·메모리를 서버에 저장합니다. 브라우저를 다시 열어도 저장된 결과를 볼 수 있습니다.',
      ],
      effect:
        '준비 중에는 자료 다운로드와 컴파일이 포함되고, 채점 중에는 실제 테스트 실행과 출력 검사가 진행됩니다. 여러 테스트가 병렬로 끝나면 진행률이 몇 개씩 늘어날 수 있습니다.',
      note: '실패 뒤의 모든 테스트까지 실행됐다고 해석하지 마세요. validator는 입력 자료 검증에 사용하는 파일이며, 모든 참가자 제출에서 입력 validator를 다시 실행하는 것은 아닙니다.',
      references: [
        {
          label: '채점기 · 테스트 묶음 실행과 결과 집계',
          url: agentSource,
        },
      ],
    },
    {
      id: 'judge-time-metrics',
      title: '결과의 시간(ms)은 무엇을 측정한 값인가요?',
      summary:
        '현재 표시값은 isolate가 기록한 테스트 프로그램의 CPU 시간입니다. 큐에서 기다리거나 CPU 배정을 기다린 시간은 포함하지 않습니다.',
      stepsTitle: '측정 구간을 구분하세요',
      effectTitle: '시간 결과를 읽는 방법',
      steps: [
        '채점 대기, 자료 다운로드, 제출 코드 컴파일, checker의 출력 검사는 제출 요약의 실행 시간에 합산하지 않습니다. 결과가 나올 때까지 10초를 기다렸다고 풀이 실행 시간이 10초인 것은 아닙니다.',
        '현재 채점기는 isolate 메타데이터의 time을 밀리초로 바꿔 표시합니다. 프로그램 초기화·배열 생성·JVM/JIT가 사용한 CPU 시간은 포함하지만, sleep·스케줄러 대기·isolate 준비 시간은 CPU 시간에 더하지 않습니다.',
        '한 제출의 요약 시간은 결과에 집계된 테스트 시간 중 최댓값입니다. 모든 테스트의 합계도, 평균도 아닙니다. 예를 들어 세 테스트가 80ms·120ms·90ms이면 요약은 120ms입니다.',
        'TLE의 기본 제한은 유효 CPU 시간입니다. 별도로 wall time은 max(CPU 제한 × 3, CPU 제한 + 2초)로 두어 정지·장시간 대기를 막습니다. 예를 들어 CPU 제한이 1초이면 wall 제한은 3초입니다. wall 시간만으로 CPU 사용량을 대신 해석하지 않습니다.',
        'CPU 시간을 사용해도 캐시·메모리 대역폭·공유 자원 경합에 따른 실제 연산 지연은 남습니다. 아주 짧은 작업에는 밀리초 반올림과 실행 편차가 있으므로 최대 입력을 여러 번 실행하여 확인합니다.',
      ],
      effect:
        '연산별 표는 현재 채점 전용 코어에서 측정한 Isolate CPU 시간입니다. 단독 실행 예제 8종은 이전 장비의 기록입니다. 시간 제한은 현재 환경에서 정답 풀이를 반복 검증한 결과에 여유를 두어 정합니다.',
      table: {
        headers: ['값', '포함하는 범위'],
        rows: [
          [
            '제출부터 결과까지 기다린 시간',
            '큐 대기 + 자료 준비 + 컴파일 + 실행 + 출력 검사 + 전달',
          ],
          [
            '화면의 테스트 실행 시간',
            'isolate time에 기록된 프로그램의 CPU 사용 시간',
          ],
          ['제출 요약 시간', '집계된 테스트 실행 시간의 최댓값'],
          [
            'isolate의 CPU 시간 제한',
            '프로그램이 CPU를 실제 사용한 시간에 대한 제한',
          ],
          [
            'isolate의 wall time 제한',
            '격리 실행이 시작된 뒤 흐른 시간에 대한 제한',
          ],
        ],
      },
      references: [
        { label: '현재 표시 시간 계산 코드', url: agentSource },
        {
          label: 'isolate 공식 매뉴얼 · CPU time과 wall time',
          url: 'https://github.com/ioi/isolate/blob/master/isolate.1.txt',
        },
      ],
    },
    {
      id: 'judge-memory-metrics',
      title: '메모리(KB)는 배열 크기인가요, 전체 서버 메모리인가요?',
      summary:
        '채점기가 보고한 테스트 실행의 메모리 값입니다. VM 전체 RAM이나 코드 파일 크기가 아닙니다.',
      stepsTitle: '메모리 결과를 읽는 순서',
      effectTitle: '메모리 제한을 정할 때',
      steps: [
        '현재 isolate 경로는 메타데이터의 cg-mem을 우선 사용하고, 없으면 max-rss를 읽습니다. 두 값이 모두 없으면 메모리 측정값이 없는 상태로 처리합니다. 표시는 계측 도구의 보고값이지 메모리 내용을 바이트별로 센 값은 아닙니다.',
        '제출 요약 메모리는 집계된 테스트 중 최댓값입니다. 시간 최댓값과 메모리 최댓값은 서로 다른 테스트에서 나올 수 있으며, 병렬 테스트의 메모리를 모두 더한 값도 아닙니다.',
        `이전 장비의 단독 실행 예제(2026-12-04)에서 C++ vector<int> 100만 개의 메모리는 ${runRange('array-cpp', 'memory_kb')}KiB이며, Python list(range(1000000))은 ${runRange('array-python', 'memory_kb')}KiB입니다. 같은 원소 개수여도 자료구조·객체 표현·런타임 때문에 크기가 달라집니다.`,
        '이 값은 제출 프로그램 실행에서 얻은 값입니다. 제출 코드 컴파일이나 checker가 사용한 메모리를 합쳐 표시하지 않습니다. 메모리 할당 실패를 프로그램이 직접 처리하거나 언어가 예외로 종료하면 항상 같은 실패 메시지가 나오지는 않습니다.',
        '사이트에서 KB·MB로 표기하는 값의 해석을 명확히 하기 위해 실행 예제는 원시 KiB와 1,024로 나눈 MiB를 함께 표시합니다. 실제 제한은 문제·언어·테스트에 저장된 값을 따릅니다.',
      ],
      effect:
        'C++ 배열의 원소 크기만 계산해 모든 언어의 제한으로 삼지 마세요. 허용할 언어와 자료구조의 정답 코드를 채점하고, 최대 입력의 메모리 사용량을 기준으로 제한을 정하세요.',
      note: '언어 런타임, 공유 메모리·페이지의 집계 방식과 계측 시점 때문에 개발 PC 작업 관리자의 숫자와 일치하지 않을 수 있습니다. 작은 메모리 차이보다 제한 근처에서 반복해 안정적으로 통과하는지 확인하세요.',
      references: [
        {
          label: '채점기 · isolate 메모리 값 읽기',
          url: agentSource,
        },
      ],
    },
    {
      id: 'judge-memory-reference',
      title: '22개 언어의 정수 배열 메모리 단일 실측',
      summary:
        '22개 언어로 같은 수를 저장하고 합산한 결과입니다. 조건별로 3회씩 실행했습니다. 정상 측정 198회는 모두 정답이었고, 제한을 낮춘 66회는 실제 판정을 기록했습니다.',
      stepsTitle: '측정 방법과 숫자 읽기',
      steps: [
        '동일 코드에 N=0, 1,000,000, 10,000,000을 넣어 각각 3회 실행했습니다. C는 int32_t 배열, C++은 vector<int32_t>, Python은 list(range(N)), Java는 int[]를 사용합니다. 모든 원소를 채운 뒤 합계를 출력해 실제 저장과 접근을 확인했습니다.',
        '일반 측정에서는 모든 언어의 제한을 10초·512MiB로 직접 설정하고 언어별 보정은 적용하지 않았습니다. 각 VM에서 한 번에 테스트 하나를 새 프로세스로 실행했습니다.',
        '표의 단위는 MiB입니다. 프로세스 최대 RSS(KiB)를 1024로 나누었습니다. 1MiB=1,048,576바이트이며, 문제 설정의 MB는 실행 시 이 이진 단위로 변환합니다. 평균·최소·최대와 소스는 다운로드 기록에 보관합니다.',
        '표에는 해당 프로그램의 실행 환경 비용이 포함됩니다. 빈 배열 수치를 모든 프로그램의 고정 시작 비용으로 빼지 마세요. 같은 원소 수라도 Python의 객체·참조, Java의 JVM·힙, 자료구조의 여유 공간 때문에 차이가 납니다.',
      ],
      table: {
        headers: [
          '언어·저장 방식',
          '빈 배열 평균',
          '100만 개 평균',
          '1000만 개 평균',
        ],
        rows: [
          ...new Set(
            memoryBenchmark.cases
              .filter((c) => c.group === 'measurement')
              .map((c) => c.language),
          ),
        ].map((language) => {
          const cases = memoryBenchmark.cases.filter(
            (c) => c.language === language && c.group === 'measurement',
          );
          return [
            cases[0].label,
            ...cases.map((c) => `${(c.memoryKiB.mean / 1024).toFixed(2)}MiB`),
          ];
        }),
      },
      effectTitle: '공간 복잡도를 실제 제한과 연결하기',
      effect:
        '4바이트 정수 배열은 원소 수 × 4바이트가 데이터 크기입니다. 1000×1000은 약 3.81MiB, 10000×10000은 약 381.47MiB입니다. 실행 환경·복사본·컨테이너 용량은 별도이며 Python 리스트에 이 공식을 그대로 적용하지 않습니다. 최대 입력의 실제 채점 결과로 확인하세요.',
      note: 'VM의 14GiB는 제출 하나의 메모리 허용량이 아닙니다. 제출 요약은 실행한 테스트의 메모리 최댓값이며 병렬 테스트 3개의 메모리를 합산하지 않습니다.',
      references: [
        {
          label: '22개 언어 소스·264회 단일 측정 원본',
          url: memoryBenchmark.snapshotPath,
        },
      ],
    },
    {
      id: 'judge-mle-investigation',
      title: 'MLE를 실제로 재현하고 원인 찾기',
      summary:
        '낮은 메모리 제한에서 66회 실행해 AC 6회·MLE 60회를 확인했습니다. 표시 메모리와 제한 숫자만으로 원인을 단정하지 않습니다.',
      stepsTitle: '문제 관리에서 확인할 순서',
      steps: [
        '실패 테스트의 입력 크기와 유효 메모리 제한을 확인합니다. 테스트별 지정, 언어별 지정, 문제 기본값·언어 보정 순서입니다. 전체 VM 메모리나 예제용 512MiB와 혼동하지 않습니다.',
        '배열·DP·그래프·문자열·객체의 최대 개수와 동시에 살아 있는 복사본을 계산합니다. 필요한 행만 남기는 DP, 불필요한 복사 제거, 더 작은 자료형·저장 방식 등 문제에 맞는 수정 후보를 검토합니다.',
        'Java·Kotlin은 전체 메모리M(MiB)에서 reserve=min((M+1)//2,max(64,(M+3)//4))를 남기고 힙을 max(1,M-reserve)로 지정합니다. 128·256·512MiB 제한의 힙 상한은 각각64·192·384MiB이며, 현재 실행 환경의 스레드 스택 상한은 BOJ 공개 설정과 같은 -Xss512m입니다. 이전 실측 자료의 실행 설정과는 구분합니다.',
        'JVM 힙 할당 실패와 실제 cgroup OOM은 별도의 관측입니다. 새 측정표에는 언어별 실제 판정 횟수와 cg-oom-killed 관측을 함께 기록했습니다. 할당 요청 크기나 프로세스 RSS만으로 MLE를 가정하지 않습니다.',
        '최대 입력과 실패 입력에서 원본·수정 후보를 같은 제한으로 재채점합니다. 메모리를 줄인 대신 시간이 늘어날 수 있으므로 TLE도 함께 확인합니다. 스택 초과·할당 실패는 언어와 종료 경로에 따라 런타임 에러일 수 있어 상세 메시지도 읽습니다.',
      ],
      table: {
        headers: ['메모리 압박 실험', '원소 수', '적용 제한', '결과'],
        rows: memoryBenchmark.cases
          .filter((c) => c.group === 'limit-probe')
          .map((c) => [
            c.label,
            c.elements.toLocaleString('en-US'),
            `${c.memory_limit_mb}MiB`,
            Object.entries(c.actualStatusCounts)
              .map(([status, count]) =>
                `${status === 'accepted' ? 'AC' : 'MLE'} ${count}회`,
              )
              .join(' · '),
          ]),
      },
      effectTitle: '판정을 구분하세요',
      effect:
        'MLE는 제출 프로그램의 메모리 문제입니다. checker 준비·번들·격리 환경 장애 같은 시스템 에러와 구분합니다. 시스템 에러는 운영자 제출 화면에서 원인 복구 후 재채점하며 오답 패널티에 포함하지 않습니다.',
      references: [
        {
          label: '메모리 압박 실험의 판정 기록',
          url: memoryBenchmark.snapshotPath,
        },
        {
          label: 'isolate 메모리 제한과 보고값',
          url: 'https://www.ucw.cz/isolate/isolate.1.html',
        },
        {
          label: 'Python 객체 크기와 참조의 구분',
          url: 'https://docs.python.org/3/library/sys.html#sys.getsizeof',
        },
      ],
    },
    {
      id: 'judge-hundred-million',
      title: '현재 22개 언어·6종 작업 CPU 단일 실측',
      summary:
        '현재 지원하는 22개 언어로 단순 계산·의존 산술·연속 및 무작위 메모리 접근·이진 탐색·분기 연산을 각각 3회, 총 396회 측정했습니다. 표에는 평균과 관측 최댓값을 표시합니다.',
      stepsTitle: '실측 조건과 단위',
      effectTitle: '최악 입력의 시간 예산 계산',
      steps: [
        timeBenchmark.method.cpu,
        timeBenchmark.calibrationNote,
        '연속 접근과 의존 무작위 접근은 4,194,304개 32비트 정수 배열(16MiB), 이진 탐색은 1,048,576개 정수 배열(4MiB)을 사용합니다. 반복 횟수와 시드 123456789를 입력으로 받고 기대 출력과 비교했습니다.',
        `에이전트 ${timeBenchmark.agentVersion}에서 각 프로그램을 논리 CPU 하나에 배정하고 매번 새 프로세스로 실행했습니다. 실험 제한은 10초·512MiB로 직접 설정했습니다. 실제 문제의 제한은 문제별로 다릅니다.`,
      ],
      table: {
        headers: ['언어 · 작업', '측정 작업 수', '평균 CPU 시간', '관측 최대'],
        rows: timeBenchmark.cases.map((item) => [
          `${timeBenchmark.languages.find((l) => l.id === item.language)!.label} · ${timeBenchmark.profiles.find((p) => p.id === item.profile)!.label}`,
          `${item.iterations.toLocaleString('ko-KR')}회`,
          `${(item.runtimeMs.mean / 1000).toFixed(3)}초`,
          `${(item.serialMaxMs / 1000).toFixed(3)}초`,
        ]),
      },
      effect:
        '보수적 시간 예산 = 최악 입력의 작업 수 ÷ 해당 언어·작업의 측정 작업 수 × 관측 최대 CPU 시간 × 여유 계수(기본 2). 실제 반복문과 비슷한 작업을 선택하세요. 계수 2는 계획상 여유이며 최악 실행시간의 보장 상한이 아닙니다. 채점 안내 계산기에서 입력 크기·반복 구조·언어·연산 종류를 바꿔 볼 수 있습니다.',
      note: `${timeBenchmark.displayDate} 실측입니다. 메모리 크기·캐시 경계·입력 분포가 달라지면 비례 추정도 벗어날 수 있습니다. 평균은 언어 간 속도 순위가 아닙니다.`,
      references: [
        {
          label: '22개 언어 소스·입력·기대 출력·396회 단독 실행 기록',
          url: timeBenchmark.snapshotPath,
        },
        {
          label: '참가자용 연산별 시간 예산 계산기',
          url: '/judge-status#judge-performance',
        },
      ],
    },
    {
      id: 'judge-worst-input-budget',
      title: '최악의 입력에서 실제 작업 수를 계산하는 법',
      summary:
        '시간복잡도 기호를 초로 바로 바꾸지 않습니다. 최대 크기·반복문 범위·반복 안에서 하는 작업을 함께 셉니다.',
      stepsTitle: '반복 횟수와 연산 비용 분리',
      effectTitle: '시간 제한과 비교하기',
      steps: [
        'N=10000의 두 겹 전체 순회는 N²=100000000회입니다. j=i+1부터 도는 쌍 순회는 N(N-1)/2=49995000회입니다. 같은 O(N²)라도 실제 횟수부터 다릅니다.',
        '한 단계에서 길이 L의 문자열을 비교한다면 공통 접두사가 긴 입력에서 최대 L개 문자를 살펴봅니다. 이진 탐색·트리 검색·정렬을 반복문 안에서 호출하면 그 내부 작업도 포함합니다. 정렬의 N log N은 규모 설명이며 정확한 비교 수나 문자열 처리 수와 같지 않습니다.',
        '한 실행에서 T개 입력 묶음을 처리하면 Σ f(Nᵢ)를 계산합니다. 각 Nᵢ의 최댓값뿐 아니라 문제의 총합 제한도 반영합니다. 반면 별도 프로세스로 채점하는 독립 테스트 파일은 시간을 합산해 TLE를 판단하지 않습니다.',
        '작업 종류가 일치하는 실측 최댓값에 작업 수 비율과 여유 계수를 곱합니다. 검색 벤치마크의 단위는 탐색 전체 1회이므로 log N을 다시 곱하지 않습니다. 배열 크기나 자료구조가 다른 경우 실제 코드로 다시 측정합니다.',
      ],
      effect:
        '문제의 실제 언어별 제한을 확인하고 최대 입력·편향된 입력·반복 실행 결과와 비교합니다. 단일 스레드 실행 시간을 vCPU 수나 VM 대수로 나누지 않습니다. 계산된 예산은 설계 참고값이며 채점 결과를 대체하지 않습니다.',
      note: '실측 최대는 관측한 표본의 최대입니다. 무한 루프, 긴 문자열, 해시 충돌, 할당·GC, 입출력 등은 벤치마크보다 비쌀 수 있습니다. 일반 코드 전체를 보장하는 “1초당 최소 연산 수”는 제공하지 않습니다.',
    },
    {
      id: 'judge-tle-investigation',
      title: '검증 에이전트는 TLE를 어떻게 조사하나요?',
      summary:
        '서버 구성·실측 기준과 실제 제한을 도구로 조회한 뒤, 복잡도 계산 가설을 실제 채점으로 확인합니다.',
      stepsTitle: '문제별 요청창에서 TLE 검증 요청하기',
      effectTitle: '결과에서 확인할 내용',
      steps: [
        '문제와 검증 코드를 선택하고 “최대 입력에서 TLE가 타당한지, 더 빠른 풀이가 필요한지 검증해줘”처럼 요청합니다. AI 분석하기를 누르거나 자유 검증 요청을 제출해야 시작됩니다.',
        'inspect_judge는 물리 CPU·VM 할당, 운영 계획과 실제 활성 대수, 언어·연산별 실측 최댓값, 문제·언어·테스트별 제한을 알려줍니다. 상세 원문은 파일 목록의 judge-performance에서 필요한 범위만 읽습니다.',
        'estimate_runtime은 언어·연산 profile·최대 입력·반복 구조·단계당 작업 수·한 실행의 입력 묶음 수·여유 계수를 받아 관측 최댓값 기반 시간 예산을 계산합니다. 실제 작업과 맞는 profile을 선택하고, 탐색 전체 비용에 log N을 중복 적용하지 않습니다. 결과는 시간 보장이나 판정이 아닙니다.',
        '에이전트는 원본과 수정 후보를 기존 채점기의 run_code로 실패 테스트·최대 입력에서 검증합니다. 제한에 가까우면 반복 실행의 편차도 확인하고, 실행 범위와 실제 시간·판정에 근거해 결론을 작성합니다.',
      ],
      effect:
        '보고서에서 “복잡도로 추정한 시간”과 “실제로 채점한 시간”을 구분하세요. 플레이그라운드의 성능은 공식 채점기와 다르며, 14GiB VM 메모리는 해당 문제에 허용된 메모리가 아닙니다. 기준 파일을 수정하거나 시간 제한을 자동으로 완화하여 통과시키지 않습니다.',
      note: 'N²=1억이라는 숫자만으로 TLE를 확정하지 않습니다. 무한 루프, 느린 입출력, 컨테이너·문자열 연산 비용과 실제 유효 제한도 함께 조사합니다.',
    },
    {
      id: 'judge-measured-examples',
      title: '단독 실행 예제 · 이전 채점 환경',
      summary:
        '2026-12-04에 이전 장비(2.0GHz)에서 원본 출력·500만 회 연산·배열·sleep 예제를 각각 3회 단독 실행하고 Isolate CPU 시간을 기록했습니다.',
      stepsTitle: '예제의 측정 조건',
      effectTitle: '결과를 활용하는 방법',
      steps: [
        `실험 시각은 ${judgeBenchmark.displayWindow}입니다. 예제 8종 × 단독 3회, 총 ${judgeBenchmark.measurementCount.toLocaleString()}건입니다. 위 실행 예제에서 소스·입력·기대 출력과 조건별 측정값을 제공합니다.`,
        '같은 소스와 입력을 한 제출·한 테스트씩 채점 큐에 등록하고, 완료를 확인한 뒤 다음 1건을 실행합니다. 다른 제출의 대기·실행 작업은 0건입니다. 기존 운영 큐에서 채점기가 자동 배정됩니다.',
        '모든 예제는 테스트 1개이며 언어별 제한은 시간 3,000ms·메모리 256MB입니다. 기본 언어 보정은 적용하지 않고 C++은 -O2로 컴파일합니다. 조건별 정답 수와 회차별 기록은 위 표에 표시합니다.',
        '표의 값은 채점 결과에 저장된 실행 시간과 메모리입니다. 같은 코드도 입력·실행 노드·동시 부하에 따라 값이 달라지므로, 자신의 문제는 실제 최대 입력과 허용 언어로 별도 검증하세요.',
      ],
      effect:
        '언어 시작 비용, 같은 반복문의 언어별 차이, 자료구조의 메모리 차이, 대기 시간이 표시값에 미치는 영향을 구체적으로 볼 수 있습니다. “1초에 연산 몇 번”이라는 단일 숫자로 모든 알고리즘을 환산할 수는 없습니다.',
      table: {
        headers: ['단독 실행 예제', '3회 시간 범위', '메모리 범위'],
        rows: judgeBenchmark.cases.map((item) => [
          `${item.label} · ${languageNames[item.language]}`,
          `${Math.min(...item.runs.map((r) => r.runtime_ms))}~${Math.max(...item.runs.map((r) => r.runtime_ms))}ms`,
          `${Math.min(...item.runs.map((r) => r.memory_kb)).toLocaleString('en-US')}~${Math.max(...item.runs.map((r) => r.memory_kb)).toLocaleString('en-US')}KiB`,
        ]),
      },
      note: '실행 예제는 저장된 채점 기록입니다. 처리 단계를 선택하면 해당 상태의 실제 검수 결과 화면과 내부 처리 설명이 함께 표시됩니다.',
    },
    {
      id: 'judge-language-limits',
      title: '내가 설정한 시간·메모리 제한은 어떻게 적용되나요?',
      summary:
        '테스트별 지정 → 언어별 지정 → 문제 기본값과 언어 보정 순으로 적용됩니다.',
      stepsTitle: '적용 순서',
      effectTitle: '문제 관리에서 확인할 값',
      steps: [
        '테스트에 개별 시간·메모리 제한을 지정했다면 해당 항목은 그 값이 우선합니다. 시간과 메모리는 각각 결정합니다.',
        '테스트별 지정이 없는 항목은 해당 제출 언어에 명시한 제한을 사용합니다. 언어별 명시값에는 기본 언어 보정을 다시 더하지 않습니다.',
        '언어별 명시값도 없으면 문제 기본값에 해당 언어의 공개 자동 보정식을 적용합니다. 언어·버전마다 보정이 다르므로 아래 표와 공통 채점 안내의 지원 언어 표를 확인하세요. 자동 보정을 끄면 문제 기본값을 그대로 사용합니다.',
        '검증 결과를 비교할 때에는 문제의 기본 제한만 보지 말고 해당 언어·테스트에 실제 적용되는 값을 확인하세요. 언어 보정은 CPU 모델별 속도 차이를 보정하는 기능이 아닙니다.',
      ],
      effect:
        '아래는 기본 1,000ms·128MiB이고 언어별·테스트별 명시값이 없는 경우입니다. 언어별 제한을 직접 지정하면 그 값에 자동 보정을 다시 적용하지 않습니다.',
      table: {
        headers: ['언어', '유효 시간 제한', '유효 메모리 제한'],
        rows: ACTIVE_LANGUAGES.map((profile) => [
          profile.label,
          `${(1000 * profile.timeMultiplier + profile.timeBonusMs).toLocaleString('ko-KR')}ms`,
          `${128 * profile.memoryMultiplier + profile.memoryBonusMb}MiB`,
        ]),
      },
      note: '언어별 실행 특성과 데이터 크기는 문제마다 다릅니다. 보정 공식만 믿고 확정하지 말고 허용할 언어의 정답·느린 풀이를 실제 검증하세요.',
      references: [
        { label: '채점기 · 제한 적용과 언어 보정', url: agentSource },
      ],
    },
    {
      id: 'judge-time-calibration',
      title: '운영자가 실제 화면에서 시간·메모리 제한 정하기',
      summary:
        '서버 설정 대신 문제 관리의 검증 코드와 전체 테스트 결과를 기준으로 조정합니다.',
      stepsTitle: '출제·검수 화면에서 할 일',
      effectTitle: '제한을 확정하는 기준',
      steps: [
        '문제 관리에서 지문·예제·전체 테스트와 채점 파일을 준비하고, 의도한 정답 풀이와 느린 풀이·오답 풀이를 검증 코드로 등록합니다. 허용할 언어별로 대표 풀이를 준비합니다.',
        '최대 크기와 최악 구조의 입력을 포함해 전체 테스트로 채점합니다. 예제 입력 통과만으로 시간·메모리 제한을 정하지 않습니다.',
        '정답 코드의 저장된 시간·메모리와 실패 테스트를 확인하고 필요한 경우 다시 채점해 편차를 봅니다. 정답 풀이가 제한에 걸치는 경우와 느린 풀이가 통과하는 경우를 함께 살핍니다.',
        '문제 기본값 또는 언어별 제한을 조정한 뒤 같은 검증 코드들을 다시 채점합니다. 제한을 늘려 정답을 살렸다면, 제외하려던 느린 풀이까지 통과하지 않는지도 확인합니다.',
        '예상 오답 코드가 전체 테스트를 통과했다면 코드만 수정하기보다 테스트의 검출력을 먼저 검토합니다. 필요한 경우 AI 분석하기를 눌러 반례와 실행 근거를 확인하고, 검증한 테스트를 추가합니다.',
      ],
      effect:
        '정답 풀이에 실행 편차를 흡수할 여유를 주면서 의도하지 않은 느린 풀이를 구분합니다. 두 풀이의 실행 시간 범위가 겹치면 제한값만 조정하기보다 테스트와 문제 의도를 다시 검토하세요.',
      note: '저장된 검증 결과는 그 실행 당시의 기록입니다. 코드·제한·테스트를 바꾼 후에는 다시 채점해야 새 조건의 결과를 확인할 수 있습니다. 대회 중 판정 기준 변경은 영향 범위와 안내를 함께 검토하세요.',
    },
    {
      id: 'judge-performance-troubleshooting',
      title: '대기가 길거나 예상과 다른 판정이 나오면',
      summary:
        '운영자가 확인할 항목과 ZOJ에 전달할 정보를 증상별로 구분합니다.',
      stepsTitle: '운영 화면에서 대응하기',
      effectTitle: '서비스에 전달할 정보',
      steps: [
        '채점 대기만 길다면 공개 채점 현황과 다른 제출의 진행 여부를 확인합니다. 반복해서 재채점 버튼을 누르면 같은 업무를 더 쌓을 수 있습니다.',
        '한 코드·테스트에서만 실패하면 상세 메시지, 실패 입력, 실제·기대 출력과 적용 제한을 먼저 확인합니다. 컴파일 오류는 실행 전 실패이고, 판정 시스템 오류는 풀이 오답과 구분해 다뤄야 합니다.',
        '여러 문제의 정상 코드가 같은 시기에 갑자기 느려지거나 시스템 오류가 반복되면 문제별 제한을 일괄 변경하기 전에 ZOJ에 점검을 요청합니다. VM·CPU 설정을 운영자가 직접 바꿀 필요는 없습니다.',
        '문의에 대회·문제, 제출 ID, 발생 시각, 언어, 적용 제한, 최종 판정과 오류 메시지를 포함합니다. 같은 코드의 이전 정상 결과가 있으면 비교할 기록도 함께 남깁니다.',
      ],
      effect:
        '서비스 담당자가 해당 작업을 맡은 노드·임대·실행 기록과 같은 시간대의 상태를 추적할 수 있습니다. 공지나 재채점은 확인된 영향 범위에 맞춰 결정하세요.',
      table: {
        headers: ['증상', '운영자가 확인할 것', '서비스 점검이 필요한 경우'],
        rows: [
          [
            '대기만 길어짐',
            '채점 현황 · 다른 제출의 진행',
            '대기가 계속 쌓이거나 모든 작업이 멈춤',
          ],
          [
            '한 테스트에서 WA / TLE / MLE',
            '상세 입력·출력 · 제한 · 검증 코드',
            '같은 조건에서 판정 편차가 지속됨',
          ],
          [
            '컴파일 오류',
            '언어 선택 · 컴파일 메시지',
            '정상적인 단순 코드도 반복 실패',
          ],
          [
            '판정 시스템 오류',
            '제출 ID · 발생 시각 · 원본 오류',
            '반복 발생 시 점검 요청',
          ],
        ],
      },
    },
  ],
};
