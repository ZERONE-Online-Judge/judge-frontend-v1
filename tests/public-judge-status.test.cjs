const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { MemoryRouter } = require('react-router-dom');
const sourceRoot = path.resolve(__dirname, '../src');
let query,
  visible = true,
  options;
const cache = new Map();
function source(relative) {
  const filename = path.resolve(sourceRoot, relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const native = loaded.require.bind(loaded);
  loaded.require = (id) => {
    if (id.endsWith('.css')) return {};
    if (id === '@/utils/Icons') return { SvgIcon: () => null };
    if (id === '@tanstack/react-query')
      return {
        useQuery: (value) => {
          options = value;
          return query;
        },
      };
    if (id === '@/domains/auditMonitoring/api')
      return { getPublicJudgeStatus: () => {} };
    if (id === '@/shared/hooks/useDocumentVisibility')
      return { __esModule: true, default: () => visible };
    const base = id.startsWith('@/')
      ? path.resolve(sourceRoot, id.slice(2))
      : id.startsWith('.')
        ? path.resolve(path.dirname(filename), id)
        : undefined;
    const moduleFile =
      base && ['.ts', '.tsx'].map((ext) => base + ext).find(fs.existsSync);
    return moduleFile
      ? source(path.relative(sourceRoot, moduleFile))
      : native(id);
  };
  cache.set(filename, loaded);
  loaded._compile(
    ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    filename,
  );
  return loaded.exports;
}
const JudgeStatus = source('pages/public/JudgeStatusPage.tsx').default;
function render(data, extra = {}) {
  query = {
    data,
    isError: false,
    isFetching: false,
    dataUpdatedAt: data ? 1234567890000 : 0,
    ...extra,
  };
  return renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(JudgeStatus)),
  );
}
const status = {
  active_node_count: 5,
};

test('the public language table shows current time and memory adjustment formulas and examples', () => {
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM(render(status));
  const guide = dom.window.document.querySelector('#judge-languages');
  assert.deepEqual(
    [...guide.querySelectorAll('thead th')]
      .slice(1, 3)
      .map((cell) => cell.textContent),
    ['시간 제한 자동 보정', '메모리 제한 자동 보정'],
  );
  assert.deepEqual(
    [...guide.querySelectorAll('tbody tr')].map((row) => [
      row.querySelector('th').textContent,
      ...[...row.querySelectorAll('.judge-language-adjustment')].flatMap(
        (cell) => [
          cell.querySelector('strong').textContent,
          cell.querySelector('small').textContent,
        ],
      ),
    ]),
    require('@zoj/judge-guide-ui').ACTIVE_LANGUAGES.map((profile) => [
      profile.label,
      profile.timeMultiplier === 1 && profile.timeBonusMs === 0
        ? '기본 시간'
        : `기본 시간 × ${profile.timeMultiplier} + ${profile.timeBonusMs / 1000}초`,
      `기본 1초 → ${profile.timeMultiplier + profile.timeBonusMs / 1000}초`,
      profile.memoryMultiplier === 1 && profile.memoryBonusMb === 0
        ? '기본 메모리'
        : `기본 메모리 × ${profile.memoryMultiplier} + ${profile.memoryBonusMb} MiB`,
      `기본 256 MiB → ${256 * profile.memoryMultiplier + profile.memoryBonusMb} MiB`,
    ]),
  );
  assert.match(
    guide.textContent,
    /테스트별 제한, 언어별 직접 설정값, 자동 보정 순/,
  );
  dom.window.close();
});

test('the public ranking guide explains both scoring modes and their tie rules', () => {
  const { JSDOM } = require('jsdom');
  const Ranking = source(
    'components/public/JudgeParticipantExperience.tsx',
  ).ContestRankingGuide;
  const dom = new JSDOM(renderToStaticMarkup(React.createElement(Ranking)));
  const guide = dom.window.document.querySelector('#judge-scoreboard');
  const icpc = guide.querySelector('#judge-scoreboard-icpc');
  const ioi = guide.querySelector('#judge-scoreboard-ioi');
  assert.equal(guide.querySelector('h2').textContent, '순위 산정 방식');
  assert.match(icpc.querySelector('h3').textContent, /^ICPC/);
  assert.match(icpc.textContent, /첫 정답 중 가장 늦은 제출 시각/);
  assert.match(
    icpc.textContent,
    /미해결 문제에서 나온 실패는 총시간과 순위에 영향을 주지/,
  );
  assert.match(icpc.textContent, /경과 시간을 분 단위로 내림/);
  assert.match(icpc.textContent, /초까지 포함한 실제 제출 시각/);
  assert.match(
    icpc.textContent,
    /컴파일 에러·시스템 에러와 채점이 끝나지 않은 제출은 제외/,
  );
  assert.match(ioi.querySelector('h3').textContent, /^IOI/);
  assert.match(ioi.textContent, /서브태스크마다 가장 높은 점수/);
  assert.match(ioi.textContent, /총점이 높은 팀이 앞서고, 같으면 공동 순위/);
  assert.match(ioi.textContent, /제출 시각과 오답 페널티는 순위에 반영하지/);
  assert.deepEqual(
    [...ioi.querySelectorAll('table tbody tr, table tfoot tr')].map((row) =>
      [...row.cells].map((cell) => cell.textContent),
    ),
    [
      ['첫 제출', '30점', '0점', '30점'],
      ['두 번째 제출', '0점', '70점', '70점'],
      ['문제 점수', '30점', '70점', '100점'],
    ],
  );
  dom.window.close();
});

test('unloaded judge status hides counts instead of fabricated zeros or a connected state', () => {
  const html = render(undefined, { isFetching: true });
  assert.match(html, /채점 서버 연결 확인 중/);
  assert.equal((html.match(/<strong>—<\/strong>/g) || []).length, 0);
  assert.doesNotMatch(html, /서버 연결됨/);
});

test('public judge status only presents server connectivity, even with cached workload fields', (t) => {
  t.mock.timers.enable({
    apis: ['Date'],
    now: Date.parse('2026-11-13T06:00:00Z'),
  });
  const html = render({
    ...status,
    total_running_jobs: 7,
    total_queue_depth: 2,
    allocation_policy: 'internal claim FIFO',
  });
  assert.match(html, /채점 서버 연결됨/);
  assert.doesNotMatch(html, /<strong>5<\/strong>/);
  assert.equal((html.match(/class="judge-metric"/g) || []).length, 0);
  assert.doesNotMatch(
    html,
    /지금 채점 중|차례를 기다리는 코드|<strong>[27]<\/strong>|internal claim FIFO|할당 정책|is-busy/,
  );
  assert.equal(html, render(status));
});

test('zero connected servers and stale data never claim a live connection', () => {
  const offline = render({ ...status, active_node_count: 0 });
  assert.match(offline, /연결된 채점 서버 없음/);
  assert.doesNotMatch(offline, /서버 연결됨/);
  const stale = render(status, { isError: true });
  assert.match(stale, /연결 상태를 확인하지 못했습니다/);
  assert.match(stale, /다시 확인하기/);
  assert.doesNotMatch(stale, /서버 연결됨/);
});

test('judge status polling pauses when the document is hidden', () => {
  visible = true;
  render(status);
  assert.equal(options.refetchInterval, 30000);
  const refreshing = render(status, { isFetching: true });
  assert.match(refreshing, /마지막 확인/);
  assert.doesNotMatch(refreshing, /상태를 갱신|is-refreshing/);
  assert.equal(options.refetchIntervalInBackground, false);
  visible = false;
  render(status);
  assert.equal(options.refetchInterval, false);
  visible = true;
});

test('submission activity never changes public text or animation state', (t) => {
  t.mock.timers.enable({
    apis: ['Date'],
    now: Date.parse('2026-11-13T06:00:00Z'),
  });
  const idle = render({
    ...status,
    total_running_jobs: 0,
    total_queue_depth: 0,
  });
  const queued = render({
    ...status,
    total_running_jobs: 0,
    total_queue_depth: 3,
  });
  const running = render({
    ...status,
    total_running_jobs: 7,
    total_queue_depth: 0,
  });
  assert.equal(queued, idle);
  assert.equal(running, idle);
  assert.doesNotMatch(
    idle,
    /다음 제출을 기다리는 중|코드를 확인하는 중|접수된 코드가 기다리는 중/,
  );
});

test('participant runtime averages come from all five actual 100M runs for each language', () => {
  const curated = source(
    'data/participantJudgeBenchmark.ts',
  ).participantJudgeBenchmark;
  const recorded = JSON.parse(
    fs.readFileSync(
      path.resolve(
        __dirname,
        '../public' +
          new URL(curated.snapshotPath, 'https://contest.zoj.kr').pathname,
      ),
      'utf8',
    ),
  );
  assert.equal(curated.displayDate, recorded.displayDate);
  assert.equal(curated.iterations, 100000000);
  assert.equal(recorded.measurementCount, 20);
  assert.deepEqual(
    curated.cases.map((item) => item.id),
    ['loop-c', 'loop-cpp', 'loop-python', 'loop-java'],
  );
  for (const example of curated.cases) {
    const reference = recorded.cases.find((item) => item.id === example.id);
    assert.equal(reference.input, '100000000\n');
    assert.equal(reference.output, '4799999352\n');
    assert.equal(reference.runs.length, 5);
    assert.equal(example.sampleCount, 5);
    assert.deepEqual(
      reference.runs.map((run) => run.repeat),
      [1, 2, 3, 4, 5],
    );
    assert.ok(
      reference.runs.every(
        (run) => run.status === 'accepted' && run.other_jobs_observed === 0,
      ),
    );
    const times = reference.runs.map((run) => run.runtime_ms);
    assert.equal(example.runtimeMs.mean, times.reduce((a, b) => a + b, 0) / 5);
    assert.equal(example.runtimeMs.min, Math.min(...times));
    assert.equal(example.runtimeMs.max, Math.max(...times));
    assert.deepEqual(example.runtimeMs, reference.runtimeMs);
  }
});

test('memory reference matches all real measurements and MLE probes', () => {
  const curated = require('@zoj/judge-guide-ui').historicalJudgeMemoryBenchmark;
  const raw = JSON.parse(
    fs.readFileSync(
      path.resolve(
        __dirname,
        '../public' +
          new URL(curated.snapshotPath, 'https://contest.zoj.kr').pathname,
      ),
      'utf8',
    ),
  );
  assert.equal(raw.measurementCount, 48);
  assert.equal(
    raw.cases.reduce((n, c) => n + c.runs.length, 0),
    48,
  );
  for (const example of curated.cases) {
    const recorded = raw.cases.find((c) => c.id === example.id);
    const values = recorded.runs.map((r) => r.memory_kb);
    assert.equal(values.length, 3);
    assert.equal(
      example.memoryKiB.mean,
      values.reduce((a, b) => a + b, 0) / values.length,
    );
    assert.equal(example.memoryKiB.min, Math.min(...values));
    assert.equal(example.memoryKiB.max, Math.max(...values));
    assert.ok(
      recorded.runs.every(
        (r) =>
          r.status === example.expected_status && r.other_jobs_observed === 0,
      ),
    );
    assert.deepEqual(recorded.memoryKiB, example.memoryKiB);
    assert.equal(
      Number(recorded.output.trim()),
      Math.max(0, (example.elements * (example.elements - 1)) / 2),
    );
  }
  const html = render(status);
  const current = source('data/judgeMemoryBenchmark.ts').judgeMemoryBenchmark;
  assert.match(html, /메모리 실측 원소 수/);
  assert.ok(
    html.includes(
      (
        current.cases.find(
          (c) => c.language === 'python311' && c.elements === 1000000,
        ).memoryKiB.mean / 1024
      ).toFixed(2),
    ),
  );
  assert.match(html, /264회 측정 기록/);
});

test('participant walkthrough autoplays and loops without controls or operator progress', async () => {
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<div id="test-root"></div>', {
    url: 'http://localhost/',
  });
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = require('react-dom/client');
  const { act } = React;
  const host = document.getElementById('test-root');
  const root = createRoot(host);
  let nextFrame;
  window.setTimeout = (fn) => {
    nextFrame = fn;
    return 1;
  };
  window.clearTimeout = () => {
    nextFrame = undefined;
  };
  window.setInterval = () => 1;
  window.clearInterval = () => {};
  window.matchMedia = () => ({ matches: true }); // Skip decorative reveals in jsdom.
  let onIntersection;
  window.IntersectionObserver = class {
    constructor(callback) {
      onIntersection = callback;
    }
    observe() {}
    disconnect() {}
  };
  const Journey = source(
    'components/public/JudgeSubmissionJourney.tsx',
  ).default;
  const click = async (label) => {
    const button = [...host.querySelectorAll('button')].find(
      (node) => node.textContent === label,
    );
    assert.ok(button, label);
    await act(() => button.click());
  };
  visible = true;
  try {
    await act(() =>
      root.render(
        React.createElement(MemoryRouter, null, React.createElement(Journey)),
      ),
    );
    assert.equal(
      nextFrame,
      undefined,
      'offscreen example does not start a timer',
    );
    await act(() => onIntersection([{ isIntersecting: true }]));
    assert.equal(host.querySelectorAll('.zoj-submission-row').length, 1);
    assert.equal(host.querySelectorAll('a[href*="/contests/"]').length, 0);
    assert.match(host.textContent, /채점 대기 중/);
    assert.doesNotMatch(host.textContent, /17 ms/);
    await click('C++17');
    assert.match(host.querySelector('pre').textContent, /a \+ b/);
    assert.ok(nextFrame, 'autoplay starts without a click');
    assert.equal(
      host.querySelectorAll('select, .judge-flow-steps button').length,
      0,
    );
    assert.doesNotMatch(
      host.textContent,
      /일시정지|다시 재생|처음으로|진행률|테스트 \d|채점 메시지/,
    );
    await act(() => nextFrame());
    assert.match(
      host.querySelector('.zoj-result-badge').textContent,
      /채점 준비 중/,
    );
    await act(() => nextFrame());
    assert.match(
      host.querySelector('.zoj-result-badge').textContent,
      /채점 중/,
    );
    assert.doesNotMatch(
      host.querySelector('.zoj-result-badge').textContent,
      /%/,
    );
    assert.equal(
      host.querySelectorAll('.zoj-result-badge [style*="width"]').length,
      0,
    );
    assert.doesNotMatch(host.textContent, /17 ms/);
    await act(() => nextFrame());
    assert.match(host.querySelector('.zoj-result-badge').textContent, /정답/);
    assert.match(host.textContent, /17 ms/);
    assert.ok(nextFrame, 'terminal result automatically loops');
    await act(() => nextFrame());
    assert.match(
      host.querySelector('.zoj-result-badge').textContent,
      /채점 대기 중/,
    );
    assert.doesNotMatch(host.textContent, /17 ms/);
    assert.equal(host.querySelectorAll('a[href*="/contests/"]').length, 0);
    visible = false;
    await act(() =>
      root.render(
        React.createElement(MemoryRouter, null, React.createElement(Journey)),
      ),
    );
    assert.equal(nextFrame, undefined, 'background tab suspends timers');
    visible = true;
    await act(() =>
      root.render(
        React.createElement(MemoryRouter, null, React.createElement(Journey)),
      ),
    );
    assert.ok(nextFrame, 'returning to the page resumes autoplay');
    await act(() => onIntersection([{ isIntersecting: false }]));
    assert.equal(nextFrame, undefined, 'scrolling past the journey pauses it');
    await act(() => onIntersection([{ isIntersecting: true }]));
    await act(() =>
      root.render(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(Journey, { manual: true }),
        ),
      ),
    );
    assert.equal(nextFrame, undefined, 'manual example has no recurring timer');
    const buttons = host.querySelectorAll('.judge-flow-steps button');
    assert.equal(buttons.length, 4);
    await act(() => buttons[3].click());
    assert.match(host.textContent, /17 ms/);
  } finally {
    await act(() => root.unmount());
    dom.window.close();
    delete global.window;
    delete global.document;
    delete global.IS_REACT_ACT_ENVIRONMENT;
  }
});

test('time reference publishes all six languages and verified solo CPU samples', () => {
  const { historicalJudgeTimeBenchmark: data } = require('@zoj/judge-guide-ui');
  const raw = JSON.parse(
    fs.readFileSync(
      path.resolve(
        __dirname,
        '../public' +
          new URL(data.snapshotPath, 'https://contest.zoj.kr').pathname,
      ),
      'utf8',
    ),
  );
  const {
    historicalJudgeTimeSources: sources,
  } = require('@zoj/judge-guide-ui');
  assert.equal(raw.cases.length, 36);
  assert.equal(raw.cases.flatMap((c) => c.runs).length, 108);
  assert.deepEqual(
    data.languages.map((l) => l.id),
    ['c99', 'cpp17', 'python311', 'pypy3', 'java8', 'kotlin'],
  );
  assert.equal(raw.runtimeMetric, 'isolate_cpu_time_ms');
  assert.equal(raw.environment.runtimePolicy, 'zoj-runtime-v1');
  assert.match(raw.method, /격리 준비.*제외/);
  assert.match(raw.calibrationNote, /작업 수가 서로 다르므로/);
  assert.doesNotMatch(
    JSON.stringify(raw),
    /load[14]|solo4|comparison_to_serial|increase_percent/,
  );
  const crypto = require('node:crypto');
  for (const c of data.cases) {
    const evidence = raw.cases.find((r) => r.id === c.id);
    assert.equal(sources[c.id].source, evidence.source);
    assert.equal(sources[c.id].input, evidence.input);
    assert.equal(sources[c.id].output, evidence.output);
    for (const key of ['source', 'input', 'output'])
      assert.equal(
        crypto.createHash('sha256').update(evidence[key]).digest('hex'),
        evidence[key + '_sha256'],
      );
    const values = evidence.runs.map((r) => r.runtime_ms);
    assert.deepEqual(sources[c.id].serialMs, values);
    assert.equal(c.sampleCount, 3);
    assert.equal(values.length, 3);
    assert.deepEqual(
      evidence.runs.map((r) => r.round),
      [1, 2, 3],
    );
    assert.ok(
      evidence.runs.every(
        (r) =>
          r.status === 'accepted' &&
          r.other_jobs_observed === 0 &&
          r.condition === 'serial' &&
          r.testcases === 1,
      ),
    );
    assert.equal(c.runtimeMs.max, Math.max(...values));
    assert.equal(c.runtimeMs.min, Math.min(...values));
    const mean = values.reduce((sum, value) => sum + value, 0) / 3;
    assert.equal(c.runtimeMs.mean, mean);
    const sd = Math.sqrt(
      values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / 2,
    );
    assert.ok(Math.abs(c.runtimeMs.sampleSd - sd) < 1e-9);
    assert.equal(c.serialMaxMs, c.runtimeMs.max);
    assert.equal(evidence.input.split(/\s+/)[1], String(c.iterations));
    assert.equal(evidence.input.split(/\s+/)[3], '0');
    assert.equal('loadMaxMs' in c, false);
  }
  const html = render(status);
  assert.match(html, /평균 CPU 시간/);
  assert.match(html, /표준편차/);
  assert.match(html, /단독 3회/);
  assert.match(html, /396건/);
  assert.match(html, /PyPy 3.11/);
  assert.match(html, /Kotlin/);
  assert.match(html, /보수적 시간 예산/);
  assert.doesNotMatch(html, /동시 요청 최대|단독.*병렬.*차이|같은 1억 번도/);
  assert.match(html, /isolate가 기록한 CPU 시간/);
  const selected = source(
    'data/judgeTimeBenchmark.ts',
  ).judgeTimeBenchmark.cases.find(
    (c) => c.profile === 'pointer' && c.language === 'cpp17',
  );
  assert.ok(
    html.includes(
      (selected.runtimeMs.mean / 1000).toLocaleString('ko-KR', {
        maximumFractionDigits: 3,
      }),
    ),
  );
  assert.match(html, /최악 실행시간의 상한이 아니/);
});

test('time budget distinguishes full pairs, triangular pairs, search calls and extrapolation', () => {
  const { estimateTimeBudget: calc, judgeTimeBenchmark: data } = source(
    'data/judgeTimeBenchmark.ts',
  );
  const c = data.cases.find(
    (c) => c.language === 'cpp17' && c.profile === 'pointer',
  );
  assert.equal(calc(c, 'quadratic', 10000).count, 100000000);
  assert.equal(
    calc(c, 'quadratic', 10000).budgetMs,
    (100000000 / c.iterations) * c.runtimeMs.max * 2,
  );
  assert.equal(calc(c, 'pairs', 10000).count, 49995000);
  assert.equal(calc(c, 'pairs', 1).budgetMs, 0);
  assert.equal(calc(c, 'n_log_n', 1).count, 0);
  assert.equal(calc(c, 'n_log_n', 3).count, 6);
  assert.equal(calc(c, 'linear', c.iterations + 1).extrapolated, true);
  const search = data.cases.find(
    (c) => c.language === 'cpp17' && c.profile === 'search',
  );
  assert.equal(
    calc(search, 'linear', 1000000, 3).budgetMs,
    (1000000 / search.iterations) * search.runtimeMs.max * 3,
  );
  assert.equal(calc(search, 'n_log_n', 1000000), null);
  for (const n of [NaN, Infinity, 0, -1, 1.5, 1000000001])
    assert.equal(calc(c, 'linear', n), null);
  for (const margin of [NaN, Infinity, 0, 11])
    assert.equal(calc(c, 'linear', 100, margin), null);
});

test('judging information links to the rules without duplicating ranking content', () => {
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM(render(status));
  assert.equal(dom.window.document.querySelector('#judge-scoreboard'), null);
  assert.ok(
    dom.window.document.querySelector(
      'a[href="/support/rules#judge-scoreboard"]',
    ),
  );
  dom.window.close();
});

test('current catalog raw downloads preserve132CPU and88memory conditions', () => {
  const current = require('@zoj/judge-guide-ui');
  for (const [data, count] of [
    [current.judgeTimeBenchmark, 132],
    [current.judgeMemoryBenchmark, 88],
  ]) {
    const raw = JSON.parse(
      fs.readFileSync(
        path.resolve(
          __dirname,
          '../public' + new URL(data.snapshotPath).pathname,
        ),
        'utf8',
      ),
    );
    assert.equal(raw.cases.length, count);
    assert.equal(raw.catalog_digest, current.CATALOG_DIGEST);
    assert.equal(
      data.cases.reduce((n, c) => n + c.sampleCount, 0),
      count * 3,
    );
    for (const item of data.cases) {
      const evidence = raw.sources[item.id];
      assert.ok(evidence.source && evidence.input);
      assert.equal(item.sampleCount, 3);
      if (item.group === 'measurement' || item.profile)
        assert.deepEqual(item.actualStatusCounts, { accepted: 3 });
    }
  }
});
