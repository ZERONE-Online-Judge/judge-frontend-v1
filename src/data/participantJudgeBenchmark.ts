// Current five-sample CPU measurements.
export const participantJudgeBenchmark = {
  displayDate: '2026. 12. 04. 21:36~21:39 KST',
  snapshotPath: '/guides/judge-100m-benchmark-2026-12-04.json',
  iterations: 100000000,
  runtimeMetric: 'isolate_cpu_time_ms',
  clockPolicy: {
    target_mhz: 2000,
    source:
      'pve01 acpi-cpufreq min=max and per-policy boost=0 for dedicated judge threads',
    host_policy_independently_verified: true,
  },
  environment: {
    scope: '실제 공용 큐의 12대 채점기; 각 표본은 배정된 한 노드에서 단독 실행',
    cpu: 'AMD EPYC 7452 × 2',
    gcc: '14.2.0',
    python: '3.11.17 (기본), 3.13.16 (이전 문제 호환)',
    configurationNote:
      '채점 전용 물리 24코어/48스레드만 2.0GHz 고정, 서비스 CPU 정책과 구분. 에이전트 0.3.5, 제출 12슬롯, 제출별 2테스트 병렬. 이 자료는 1제출·1테스트씩 순차 실행.',
  },
  cases: [
    {
      id: 'loop-c',
      label: 'C99',
      sampleCount: 5,
      runtimeMs: {
        min: 196,
        max: 199,
        mean: 198.2,
        median: 199,
      },
    },
    {
      id: 'loop-cpp',
      label: 'C++17',
      sampleCount: 5,
      runtimeMs: {
        min: 200,
        max: 201,
        mean: 200.4,
        median: 200,
      },
    },
    {
      id: 'loop-python',
      label: 'Python 3.13',
      sampleCount: 5,
      runtimeMs: {
        min: 22515,
        max: 23631,
        mean: 23145.8,
        median: 23234,
      },
    },
    {
      id: 'loop-java',
      label: 'Java 8 호환',
      sampleCount: 5,
      runtimeMs: {
        min: 229,
        max: 235,
        mean: 231.8,
        median: 232,
      },
    },
  ],
} as const;
