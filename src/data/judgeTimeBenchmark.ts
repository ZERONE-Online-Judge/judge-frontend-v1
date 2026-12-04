// Generated from verified current single-execution CPU records.
export const judgeTimeBenchmark = {
  schemaVersion: 4,
  measuredAt: '2026-12-04T11:34:16.229120+00:00',
  finishedAt: '2026-12-04T11:55:14.082973+00:00',
  displayDate: '2026. 12. 04.',
  snapshotPath: '/guides/judge-solo-benchmark-2026-12-04.json',
  runtimeMetric: 'isolate_cpu_time_ms',
  profiles: [
    {
      id: 'simple',
      label: '단순 나머지 누적',
      countLabel: '반복',
      description:
        '상수 97로 나머지를 구하고 더해요. 최적화가 잘 되는 반복이에요.',
    },
    {
      id: 'dependent',
      label: '의존 곱셈·나머지',
      countLabel: '반복',
      description:
        '직전 계산값으로 다음 값을 구해요. 계산 사이에 의존성이 있어요.',
    },
    {
      id: 'sequential',
      label: '연속 메모리 접근',
      countLabel: '반복',
      description: '4,194,304개 정수 배열을 연속으로 읽고 더해요.',
    },
    {
      id: 'pointer',
      label: '의존 무작위 메모리 접근',
      countLabel: '반복',
      description:
        '4,194,304개 정수 배열에서 읽은 값으로 다음 위치를 찾아가요.',
    },
    {
      id: 'search',
      label: '배열 이진 탐색',
      countLabel: '반복',
      description:
        '1,048,576개 정렬 배열을 검색해요. 탐색 1회 전체가 작업 단위예요.',
    },
    {
      id: 'branches',
      label: '분기·비트 연산',
      countLabel: '반복',
      description: '입력값의 비트에 따라 분기하고 시프트·XOR 연산을 해요.',
    },
  ],
  languages: [
    {
      id: 'c99',
      label: 'C99',
      version: 'GCC 14.2.0 · -O2 · C99',
    },
    {
      id: 'cpp17',
      label: 'C++17',
      version: 'GCC 14.2.0 · -O2 · C++17',
    },
    {
      id: 'python311',
      label: 'Python 3.11',
      version: 'CPython 3.11.17',
    },
    {
      id: 'pypy3',
      label: 'PyPy 3.11',
      version: 'PyPy 8.0.1 · Python 3.11.17',
    },
    {
      id: 'java8',
      label: 'Java 8 호환',
      version: 'Temurin 21.0.12.1+1-LTS · javac --release 8',
    },
    {
      id: 'kotlin',
      label: 'Kotlin',
      version: 'Kotlin 1.9.24 · Temurin 21.0.12.1+1-LTS',
    },
  ],
  safetyFactor: 2,
  method:
    '같은 코드·입력으로 6개 언어 × 6개 작업을 각각3회 단독 실행했습니다. 총108건의 공식 Isolate CPU 시간이며 외부 작업과 겹치지 않은 완료 기록을 사용했습니다. 큐·컴파일·준비·의도적인 대기는 CPU 시간에 포함하지 않습니다.',
  limits: {
    time_ms: 120000,
    memory_mib: 1024,
  },
  environment: {
    cpu: 'AMD EPYC 7452 × 2',
    nodeCount: 12,
    agentVersion: '0.3.5',
    runtimePolicy: 'zoj-runtime-v1',
    cpuPerExecution: 1,
  },
  calibrationNote:
    '언어·작업별로 약 1.2초를 목표로 반복 횟수를 보정한 뒤 고정했습니다. 작업 수가 서로 다르므로 CPU 시간만으로 언어 간 속도 순위를 비교하지 마세요.',
  cases: [
    {
      id: 'simple-c99',
      profile: 'simple',
      language: 'c99',
      iterations: 589635316,
      sampleCount: 3,
      runtimeMs: {
        min: 1137,
        max: 1150,
        mean: 1142.3333333333333,
        sampleSd: 6.8068592855540455,
      },
      serialMaxMs: 1150,
    },
    {
      id: 'dependent-c99',
      profile: 'dependent',
      language: 'c99',
      iterations: 171428571,
      sampleCount: 3,
      runtimeMs: {
        min: 1346,
        max: 1365,
        mean: 1355.6666666666667,
        sampleSd: 9.504384952922168,
      },
      serialMaxMs: 1365,
    },
    {
      id: 'sequential-c99',
      profile: 'sequential',
      language: 'c99',
      iterations: 1000000000,
      sampleCount: 3,
      runtimeMs: {
        min: 850,
        max: 860,
        mean: 853.3333333333334,
        sampleSd: 5.773502691896257,
      },
      serialMaxMs: 860,
    },
    {
      id: 'pointer-c99',
      profile: 'pointer',
      language: 'c99',
      iterations: 16000000,
      sampleCount: 3,
      runtimeMs: {
        min: 869,
        max: 914,
        mean: 889,
        sampleSd: 22.9128784747792,
      },
      serialMaxMs: 914,
    },
    {
      id: 'search-c99',
      profile: 'search',
      language: 'c99',
      iterations: 2560000,
      sampleCount: 3,
      runtimeMs: {
        min: 848,
        max: 877,
        mean: 859,
        sampleSd: 15.716233645501712,
      },
      serialMaxMs: 877,
    },
    {
      id: 'branches-c99',
      profile: 'branches',
      language: 'c99',
      iterations: 154838709,
      sampleCount: 3,
      runtimeMs: {
        min: 1020,
        max: 1031,
        mean: 1027,
        sampleSd: 6.082762530298219,
      },
      serialMaxMs: 1031,
    },
    {
      id: 'simple-cpp17',
      profile: 'simple',
      language: 'cpp17',
      iterations: 589635316,
      sampleCount: 3,
      runtimeMs: {
        min: 1137,
        max: 1151,
        mean: 1145.3333333333333,
        sampleSd: 7.371114795831994,
      },
      serialMaxMs: 1151,
    },
    {
      id: 'dependent-cpp17',
      profile: 'dependent',
      language: 'cpp17',
      iterations: 171428571,
      sampleCount: 3,
      runtimeMs: {
        min: 1344,
        max: 1354,
        mean: 1350.3333333333333,
        sampleSd: 5.507570547286102,
      },
      serialMaxMs: 1354,
    },
    {
      id: 'sequential-cpp17',
      profile: 'sequential',
      language: 'cpp17',
      iterations: 1000000000,
      sampleCount: 3,
      runtimeMs: {
        min: 845,
        max: 853,
        mean: 848,
        sampleSd: 4.358898943540674,
      },
      serialMaxMs: 853,
    },
    {
      id: 'pointer-cpp17',
      profile: 'pointer',
      language: 'cpp17',
      iterations: 16000000,
      sampleCount: 3,
      runtimeMs: {
        min: 852,
        max: 891,
        mean: 876.3333333333334,
        sampleSd: 21.221058723196006,
      },
      serialMaxMs: 891,
    },
    {
      id: 'search-cpp17',
      profile: 'search',
      language: 'cpp17',
      iterations: 2560000,
      sampleCount: 3,
      runtimeMs: {
        min: 825,
        max: 855,
        mean: 839.6666666666666,
        sampleSd: 15.01110699893027,
      },
      serialMaxMs: 855,
    },
    {
      id: 'branches-cpp17',
      profile: 'branches',
      language: 'cpp17',
      iterations: 154838709,
      sampleCount: 3,
      runtimeMs: {
        min: 1020,
        max: 1035,
        mean: 1029.6666666666667,
        sampleSd: 8.386497083606082,
      },
      serialMaxMs: 1035,
    },
    {
      id: 'simple-python311',
      profile: 'simple',
      language: 'python311',
      iterations: 4633204,
      sampleCount: 3,
      runtimeMs: {
        min: 872,
        max: 906,
        mean: 889.6666666666666,
        sampleSd: 17.039170558842745,
      },
      serialMaxMs: 906,
    },
    {
      id: 'dependent-python311',
      profile: 'dependent',
      language: 'python311',
      iterations: 3438395,
      sampleCount: 3,
      runtimeMs: {
        min: 832,
        max: 858,
        mean: 847.6666666666666,
        sampleSd: 13.79613472438325,
      },
      serialMaxMs: 858,
    },
    {
      id: 'sequential-python311',
      profile: 'sequential',
      language: 'python311',
      iterations: 1000000,
      sampleCount: 3,
      runtimeMs: {
        min: 1298,
        max: 1375,
        mean: 1324.3333333333333,
        sampleSd: 43.89001405027496,
      },
      serialMaxMs: 1375,
    },
    {
      id: 'pointer-python311',
      profile: 'pointer',
      language: 'python311',
      iterations: 1000000,
      sampleCount: 3,
      runtimeMs: {
        min: 1218,
        max: 1228,
        mean: 1222,
        sampleSd: 5.291502622129181,
      },
      serialMaxMs: 1228,
    },
    {
      id: 'search-python311',
      profile: 'search',
      language: 'python311',
      iterations: 69181,
      sampleCount: 3,
      runtimeMs: {
        min: 785,
        max: 810,
        mean: 795.3333333333334,
        sampleSd: 13.051181300301261,
      },
      serialMaxMs: 810,
    },
    {
      id: 'branches-python311',
      profile: 'branches',
      language: 'python311',
      iterations: 1000000,
      sampleCount: 3,
      runtimeMs: {
        min: 713,
        max: 757,
        mean: 736.6666666666666,
        sampleSd: 22.18858565419016,
      },
      serialMaxMs: 757,
    },
    {
      id: 'simple-pypy3',
      profile: 'simple',
      language: 'pypy3',
      iterations: 307692297,
      sampleCount: 3,
      runtimeMs: {
        min: 1407,
        max: 1428,
        mean: 1417.6666666666667,
        sampleSd: 10.503967504392486,
      },
      serialMaxMs: 1428,
    },
    {
      id: 'dependent-pypy3',
      profile: 'dependent',
      language: 'pypy3',
      iterations: 72800807,
      sampleCount: 3,
      runtimeMs: {
        min: 926,
        max: 934,
        mean: 928.6666666666666,
        sampleSd: 4.618802153517006,
      },
      serialMaxMs: 934,
    },
    {
      id: 'sequential-pypy3',
      profile: 'sequential',
      language: 'pypy3',
      iterations: 189761040,
      sampleCount: 3,
      runtimeMs: {
        min: 1008,
        max: 1014,
        mean: 1011.3333333333334,
        sampleSd: 3.0550504633038935,
      },
      serialMaxMs: 1014,
    },
    {
      id: 'pointer-pypy3',
      profile: 'pointer',
      language: 'pypy3',
      iterations: 9447267,
      sampleCount: 3,
      runtimeMs: {
        min: 725,
        max: 747,
        mean: 734,
        sampleSd: 11.532562594670797,
      },
      serialMaxMs: 747,
    },
    {
      id: 'search-pypy3',
      profile: 'search',
      language: 'pypy3',
      iterations: 1691002,
      sampleCount: 3,
      runtimeMs: {
        min: 835,
        max: 856,
        mean: 844.6666666666666,
        sampleSd: 10.598742063723098,
      },
      serialMaxMs: 856,
    },
    {
      id: 'branches-pypy3',
      profile: 'branches',
      language: 'pypy3',
      iterations: 176616036,
      sampleCount: 3,
      runtimeMs: {
        min: 1275,
        max: 1287,
        mean: 1281.6666666666667,
        sampleSd: 6.110100926607787,
      },
      serialMaxMs: 1287,
    },
    {
      id: 'simple-java8',
      profile: 'simple',
      language: 'java8',
      iterations: 498345335,
      sampleCount: 3,
      runtimeMs: {
        min: 1074,
        max: 1081,
        mean: 1077.6666666666667,
        sampleSd: 3.511884584284246,
      },
      serialMaxMs: 1081,
    },
    {
      id: 'dependent-java8',
      profile: 'dependent',
      language: 'java8',
      iterations: 96096090,
      sampleCount: 3,
      runtimeMs: {
        min: 904,
        max: 926,
        mean: 913,
        sampleSd: 11.532562594670797,
      },
      serialMaxMs: 926,
    },
    {
      id: 'sequential-java8',
      profile: 'sequential',
      language: 'java8',
      iterations: 527717331,
      sampleCount: 3,
      runtimeMs: {
        min: 695,
        max: 707,
        mean: 701.6666666666666,
        sampleSd: 6.110100926607787,
      },
      serialMaxMs: 707,
    },
    {
      id: 'pointer-java8',
      profile: 'pointer',
      language: 'java8',
      iterations: 16354157,
      sampleCount: 3,
      runtimeMs: {
        min: 961,
        max: 1000,
        mean: 979,
        sampleSd: 19.672315572906,
      },
      serialMaxMs: 1000,
    },
    {
      id: 'search-java8',
      profile: 'search',
      language: 'java8',
      iterations: 3201775,
      sampleCount: 3,
      runtimeMs: {
        min: 1056,
        max: 1087,
        mean: 1068.3333333333333,
        sampleSd: 16.441816606851365,
      },
      serialMaxMs: 1087,
    },
    {
      id: 'branches-java8',
      profile: 'branches',
      language: 'java8',
      iterations: 341555975,
      sampleCount: 3,
      runtimeMs: {
        min: 1194,
        max: 1201,
        mean: 1198,
        sampleSd: 3.605551275463989,
      },
      serialMaxMs: 1201,
    },
    {
      id: 'simple-kotlin',
      profile: 'simple',
      language: 'kotlin',
      iterations: 389610375,
      sampleCount: 3,
      runtimeMs: {
        min: 896,
        max: 901,
        mean: 898.3333333333334,
        sampleSd: 2.516611478423583,
      },
      serialMaxMs: 901,
    },
    {
      id: 'dependent-kotlin',
      profile: 'dependent',
      language: 'kotlin',
      iterations: 128182978,
      sampleCount: 3,
      runtimeMs: {
        min: 1218,
        max: 1244,
        mean: 1231,
        sampleSd: 13.0,
      },
      serialMaxMs: 1244,
    },
    {
      id: 'sequential-kotlin',
      profile: 'sequential',
      language: 'kotlin',
      iterations: 709919986,
      sampleCount: 3,
      runtimeMs: {
        min: 944,
        max: 961,
        mean: 952,
        sampleSd: 8.54400374531753,
      },
      serialMaxMs: 961,
    },
    {
      id: 'pointer-kotlin',
      profile: 'pointer',
      language: 'kotlin',
      iterations: 16968924,
      sampleCount: 3,
      runtimeMs: {
        min: 949,
        max: 954,
        mean: 952.3333333333334,
        sampleSd: 2.8867513459481287,
      },
      serialMaxMs: 954,
    },
    {
      id: 'search-kotlin',
      profile: 'search',
      language: 'kotlin',
      iterations: 2569132,
      sampleCount: 3,
      runtimeMs: {
        min: 911,
        max: 959,
        mean: 932.6666666666666,
        sampleSd: 24.33789911502908,
      },
      serialMaxMs: 959,
    },
    {
      id: 'branches-kotlin',
      profile: 'branches',
      language: 'kotlin',
      iterations: 279349094,
      sampleCount: 3,
      runtimeMs: {
        min: 1027,
        max: 1040,
        mean: 1031.6666666666667,
        sampleSd: 7.234178138070235,
      },
      serialMaxMs: 1040,
    },
  ],
} as const;

export type TimeComplexity =
  | 'linear'
  | 'n_log_n'
  | 'quadratic'
  | 'pairs'
  | 'cubic';
type Reference = {
  profile?: string;
  iterations: number;
  runtimeMs: { max: number };
};
export function estimateTimeBudget(
  reference: Reference,
  complexity: TimeComplexity,
  n: number,
  safetyFactor = 2,
) {
  if (
    !Number.isSafeInteger(n) ||
    n < 1 ||
    n > 1_000_000_000 ||
    !Number.isFinite(safetyFactor) ||
    safetyFactor < 1 ||
    safetyFactor > 10
  )
    return null;
  if (
    !Number.isFinite(reference.iterations) ||
    !Number.isFinite(reference.runtimeMs.max) ||
    !(reference.iterations > 0) ||
    !(reference.runtimeMs.max > 0)
  )
    return null;
  if (reference.profile === 'search' && complexity !== 'linear') return null;
  const count = {
    linear: n,
    n_log_n: n * Math.ceil(Math.log2(n)),
    quadratic: n * n,
    pairs: (n * (n - 1)) / 2,
    cubic: n * n * n,
  }[complexity];
  if (!Number.isFinite(count)) return null;
  return {
    count,
    budgetMs:
      (count / reference.iterations) * reference.runtimeMs.max * safetyFactor,
    extrapolated: count > reference.iterations,
  };
}
