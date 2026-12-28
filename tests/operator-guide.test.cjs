const { test, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://guide.test/',
  pretendToBeVisual: true,
});
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
dom.window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
dom.window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const React = require('react');
const { act } = React;
const { createRoot } = require('react-dom/client');
const { MemoryRouter, Routes, Route } = require('react-router-dom');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
const h = React.createElement;
let session, networkRequests;
const originalFetch = global.fetch;
const mocks = {
  '@/utils/Icons': { SvgIcon: () => null },
  '@/domains/identityAccess/sessionStore': {
    useSessionStore: (selector) => selector({ generalSession: session }),
  },
  '@/domains/contestAdministration/api': {
    getOperatorContestDashboard: async () => ({
      contest: { title: 'Example' },
      divisions: [],
      participant_count: 0,
    }),
  },
  '@/domains/problemManagement/api': { getOperatorProblems: async () => [] },
  '@/domains/serviceCommunication/api': {
    listOperatorContestNotices: async () => [],
    listOperatorContestQuestions: async () => [],
  },
};
const modules = new Map();
function source(relative) {
  const filename = path.resolve(__dirname, '../src', relative);
  if (modules.has(filename)) return modules.get(filename).exports;
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const native = loaded.require.bind(loaded);
  loaded.require = (id) => {
    if (id.endsWith('.css')) return {};
    if (mocks[id]) return mocks[id];
    if (id.startsWith('@/') || id.startsWith('./')) {
      const base = id.startsWith('@/')
        ? path.resolve(__dirname, '../src', id.slice(2))
        : path.resolve(path.dirname(filename), id);
      const file = ['.ts', '.tsx']
        .map((ext) => base + ext)
        .find((file) => fs.existsSync(file));
      if (file)
        return source(path.relative(path.resolve(__dirname, '../src'), file));
    }
    return native(id);
  };
  modules.set(filename, loaded);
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
const { operatorGuideCategories, searchOperatorGuide } = source(
  'data/operatorGuideContent.ts',
);
const Page = source('pages/operator/OperatorGuidePage.tsx').default;
let host, root, client;
beforeEach(() => {
  networkRequests = [];
  global.fetch = window.fetch = async (...args) => {
    networkRequests.push(args);
    throw new Error('The guide must not send requests to a live service');
  };
  window.matchMedia = () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  });
  session = {
    account: { email: 'reviewer@test', display_name: 'Reviewer' },
    operatorContests: [],
    operatorSession: {
      accessToken: 'fixture',
      defaultRedirect: '/operator',
      staff: {
        email: 'reviewer@test',
        display_name: 'Reviewer',
        is_service_master: false,
        contest_scopes: { contest: ['contest.view', 'contest.problem.review'] },
      },
    },
  };
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  client.clear();
  host.remove();
  global.fetch = originalFetch;
  delete window.fetch;
});
after(() => dom.window.close());
async function render(query = '') {
  await act(async () => {
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { initialEntries: ['/operator/contests/contest/guide' + query] },
          h(
            Routes,
            null,
            h(Route, {
              path: '/operator/contests/:contestId/guide',
              element: h(Page),
            }),
          ),
        ),
      ),
    );
  });
}
function button(text, scope = host) {
  return [...scope.querySelectorAll('button')].find(
    (el) => el.textContent.trim() === text,
  );
}
async function click(element) {
  assert.ok(element);
  await act(async () => element.click());
}
function practiceMode(label, scope) {
  return [
    ...scope.querySelectorAll('[aria-label="체험 공개 방식"] button'),
  ].find((item) => item.querySelector('strong').textContent === label);
}

test('guide covers every shipped operator tab and links have unique article identities', () => {
  const expected = [
    '',
    'settings',
    'operators',
    'notices',
    'board',
    'participants',
    'problems',
    'problem-review',
    'submissions',
    'scoreboard',
    'audit-logs',
  ];
  for (const route of expected)
    assert.ok(
      operatorGuideCategories.some((c) => c.route === route),
      route,
    );
  const ids = operatorGuideCategories.flatMap((c) =>
    c.articles.map((a) => a.id),
  );
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 40);
  for (const c of operatorGuideCategories)
    for (const a of c.articles) {
      assert.ok(a.steps.length >= 3);
      assert.ok(a.effect);
    }
});
test('search finds detailed instructions and requires every keyword', () => {
  assert.ok(
    searchOperatorGuide('마지막 활동').some(
      (r) => r.article.id === 'session-status',
    ),
  );
  assert.ok(
    searchOperatorGuide('countdown:freeze').some(
      (r) => r.article.id === 'notice-options',
    ),
  );
  assert.ok(
    searchOperatorGuide('파일 .out').some(
      (r) => r.article.id === 'testcase-files',
    ),
  );
  assert.equal(searchOperatorGuide('없는검색어1000xyz').length, 0);
  assert.equal(searchOperatorGuide('    ').length, 0);
  assert.ok(
    searchOperatorGuide('삭제').some(
      (r) =>
        r.article.id === 'divisions' && r.article.note.includes('유형 삭제'),
    ),
  );
});
test('review-only operators can read the guide without receiving settings controls', async () => {
  await render('?section=settings');
  assert.match(host.textContent, /대회 설정과 참가자 공개 범위/);
  assert.equal(host.querySelector('a[href$="/settings"]'), null);
  assert.ok(host.querySelector('a[href$="/guide"]'));
  assert.match(host.textContent, /해당 관리 화면을 열려면 담당 권한이 필요/);
  assert.equal(host.querySelector('.og-category-header a'), null);
});
test('unauthenticated visitors cannot open the operator guide', async () => {
  session = null;
  await render();
  assert.equal(host.querySelector('.operator-guide'), null);
  assert.ok(host.querySelector('a[href="/login"]'));
});
test('deep links open the requested article without unrelated autoplay controls', async () => {
  await render('?section=participants&article=session-status');
  const article = host.querySelector('#guide-session-status');
  assert.equal(
    article.querySelector('h3 button').getAttribute('aria-expanded'),
    'true',
  );
  assert.equal(article.querySelector('[id^="guide-body"]').hidden, false);
  assert.match(article.textContent, /마지막 사용 시각 옆의 상대시간/);
  assert.equal(host.querySelector('.og-player'), null);
  assert.equal(host.querySelector('.og-overview-art'), null);
});
test('search result navigation opens its exact category and article', async () => {
  await render('?q=countdown%3Afreeze');
  const result = host.querySelector('.og-search-result');
  assert.ok(result);
  await click(result);
  assert.ok(host.querySelector('#guide-notice-options'));
  assert.equal(
    host
      .querySelector('#guide-notice-options h3 button')
      .getAttribute('aria-expanded'),
    'true',
  );
  assert.equal(host.querySelector('#operator-guide-search').value, '');
});
test('only the scoreboard guide includes an interactive practice with fictional data', async () => {
  await render();
  for (const category of operatorGuideCategories) {
    const link = [
      ...host.querySelectorAll('[aria-label="가이드 카테고리"] button'),
    ].find((el) => el.querySelector('strong').textContent === category.label);
    await click(link);
    const content = host.querySelector('.og-content');
    assert.equal(content.getAttribute('aria-label'), category.title);
    assert.equal(
      content.querySelectorAll('.og-article').length,
      category.articles.length,
    );
    assert.equal(content.querySelector('form, textarea, dialog'), null);
    if (category.id === 'scoreboard') {
      assert.equal(content.querySelectorAll('.scoreboard-practice').length, 1);
      assert.match(content.textContent, /가상 7팀 · 5문제/);
      assert.match(content.textContent, /실제 대회의 설정이나 순위는 바뀌지/);
    } else {
      assert.equal(
        content.querySelector(
          '.scoreboard-practice, [class*="og-practice"], [aria-label="검수 채점 결과"]',
        ),
        null,
      );
      assert.doesNotMatch(
        content.textContent,
        /연습용 예제|처음부터 다시하기|데이터에만 적용/,
      );
    }
  }
  assert.doesNotMatch(
    host.querySelector('.operator-guide-summary').textContent,
    /조작을 연습|화면 요소로 연습/,
  );
});

test('a review-only operator opens the actual practice table and release controls through the guide shortcut', async () => {
  await render();
  assert.equal(host.querySelector('.scoreboard-practice'), null);
  await click(button('스코어보드 체험'));
  const article = host.querySelector('#guide-scoreboard-practice');
  assert.equal(
    article.querySelector('h3 button').getAttribute('aria-expanded'),
    'true',
  );
  const practice = article.querySelector('.scoreboard-practice');
  assert.ok(practice.querySelector('.zoj-scoreboard-table'));
  assert.ok(practice.querySelector('.scoreboard-release'));
  assert.equal(practice.querySelectorAll('[data-scoreboard-row]').length, 7);
  assert.equal(host.querySelector('a[href$="/scoreboard"]'), null);
  assert.equal(
    practiceMode('리졸버', practice).getAttribute('aria-pressed'),
    'true',
  );
  assert.equal(
    practice.querySelectorAll('[aria-label="체험 공개 방식"] button').length,
    4,
  );
  await click(button('결과 순차 공개 시작', practice));
  assert.ok(button('다음 문제 공개', practice));
  assert.deepEqual(networkRequests, []);
});

test('manual practice keeps announced final ranks stable and confirms undo before restoring the prior reveal', async () => {
  await render('?section=scoreboard&article=scoreboard-practice');
  const practice = host.querySelector('.scoreboard-practice');
  await click(practiceMode('순위별 공개', practice));
  const lightning = () =>
    practice.querySelector('[data-scoreboard-row="guide-team-lightning"]');
  assert.equal(
    lightning().querySelector('td').getAttribute('aria-label'),
    null,
  );
  assert.equal(lightning().querySelector('td').textContent, '2위');
  assert.equal(
    practice.querySelector('[data-scoreboard-rank-section="frozen"]'),
    null,
  );
  await click(button('개별 순위 공개 시작', practice));
  await click(button('5위 공개', practice));
  assert.equal(
    lightning().querySelector('td').getAttribute('aria-label'),
    '확정 5위',
  );
  assert.ok(practice.querySelector('[data-scoreboard-rank-section="final"]'));
  assert.ok(practice.querySelector('[data-scoreboard-rank-section="frozen"]'));
  await click(button('4위 공개', practice));
  assert.equal(
    lightning().querySelector('td').getAttribute('aria-label'),
    '확정 5위',
  );
  assert.match(
    practice.querySelector('.scoreboard-practice__coach').textContent,
    /4위를 공개해도 5위는 그대로/,
  );
  assert.equal(
    practice.querySelectorAll('.zoj-score-team [role="img"]').length,
    0,
  );
  await click(button('되돌리기', practice));
  assert.match(document.querySelector('dialog').textContent, /4위 공개를 취소/);
  assert.match(
    document.querySelector('dialog').textContent,
    /체험용 가상 순위표에만 적용됩니다\. 실제 대회는 바뀌지 않습니다/,
  );
  assert.equal(button('4위 공개 완료', practice).disabled, true);
  await click(button('취소', document.querySelector('dialog')));
  assert.equal(button('4위 공개 완료', practice).disabled, true);
  await click(button('되돌리기', practice));
  await click(button('되돌리기', document.querySelector('dialog')));
  assert.equal(document.querySelector('dialog'), null);
  assert.ok(button('4위 공개', practice));
  assert.equal(button('5위 공개 완료', practice).disabled, true);
  assert.equal(
    lightning().querySelector('td').getAttribute('aria-label'),
    '확정 5위',
  );
  await click(button('체험 초기화', practice));
  assert.ok(button('개별 순위 공개 시작', practice));
  assert.equal(
    lightning().querySelector('td').getAttribute('aria-label'),
    null,
  );
  assert.equal(lightning().querySelector('td').textContent, '2위');
  assert.equal(
    practice.querySelector('[data-scoreboard-rank-section="final"]'),
    null,
  );
  assert.equal(button('되돌리기', practice).disabled, true);
  assert.deepEqual(networkRequests, []);
});

test('the count option hides pending counts while preserving the current manual reveal', async () => {
  await render('?section=scoreboard&article=scoreboard-practice');
  const practice = host.querySelector('.scoreboard-practice');
  await click(practiceMode('순위별 공개', practice));
  await click(button('개별 순위 공개 시작', practice));
  await click(button('5위 공개', practice));
  const pendingCounts = () =>
    practice.querySelectorAll('[aria-label^="미공개 제출"]');
  assert.ok(pendingCounts().length > 0);
  const checkbox = practice.querySelector('input[type="checkbox"]');
  assert.equal(checkbox.checked, true);
  const table = practice.querySelector('table');
  const publicTotals = () =>
    [...table.querySelectorAll('[data-scoreboard-row]')].map((row) =>
      [...row.querySelectorAll('td')]
        .filter((_, index) => [0, 2, 3, 9].includes(index))
        .map((cell) => cell.textContent),
    );
  const before = publicTotals();
  await click(checkbox);
  assert.equal(checkbox.checked, false);
  assert.equal(pendingCounts().length, 0);
  assert.ok(
    practice
      .querySelector('[data-scoreboard-row="guide-team-duck"]')
      .textContent.includes('-2'),
  );
  assert.equal(button('5위 공개 완료', practice).disabled, true);
  assert.deepEqual(publicTotals(), before);
  await click(checkbox);
  assert.ok(pendingCounts().length > 0);
  assert.deepEqual(publicTotals(), before);
  assert.deepEqual(networkRequests, []);
});

test('resolver and immediate practice use the real release controls without contacting release APIs', async () => {
  await render('?section=scoreboard&article=scoreboard-practice');
  const practice = host.querySelector('.scoreboard-practice');
  const mode = (label) =>
    [...practice.querySelectorAll('[aria-label="체험 공개 방식"] button')].find(
      (item) => item.querySelector('strong').textContent === label,
    );
  await click(mode('리졸버'));
  assert.equal(mode('리졸버').getAttribute('aria-pressed'), 'true');
  assert.ok(button('결과 순차 공개 시작', practice));
  await click(button('결과 순차 공개 시작', practice));
  const progress = () =>
    practice.querySelector(
      '[role="progressbar"][aria-label="팀·문제 공개 진행률"]',
    );
  assert.match(
    progress().getAttribute('aria-valuetext'),
    /^0 \/ \d+팀·문제 공개$/,
  );
  const frozen = practice.querySelector('table').textContent;
  await click(button('다음 문제 공개', practice));
  assert.match(
    progress().getAttribute('aria-valuetext'),
    /^1 \/ \d+팀·문제 공개$/,
  );
  assert.ok(practice.querySelector('.scoreboard-release__event'));
  assert.notEqual(practice.querySelector('table').textContent, frozen);
  await click(button('되돌리기', practice));
  assert.match(
    document.querySelector('dialog').textContent,
    /직전에 공개한 팀·문제의 제출 전체/,
  );
  await click(button('되돌리기', document.querySelector('dialog')));
  assert.match(
    progress().getAttribute('aria-valuetext'),
    /^0 \/ \d+팀·문제 공개$/,
  );
  assert.equal(practice.querySelector('table').textContent, frozen);
  await click(mode('종료 즉시 전체 공개'));
  assert.equal(
    practice.querySelector('.scoreboard-practice__board-state').textContent,
    '최종 순위',
  );
  assert.ok(practice.querySelector('[aria-label="1위 금메달"]'));
  assert.equal(button('개별 순위 공개 시작', practice), undefined);
  await click(button('되돌리기', practice));
  assert.match(
    document.querySelector('dialog').textContent,
    /자동 전체 공개를 되돌리고/,
  );
  assert.match(
    document.querySelector('dialog').textContent,
    /체험용 가상 순위표에만 적용됩니다\. 실제 대회는 바뀌지 않습니다/,
  );
  await click(button('되돌리기', document.querySelector('dialog')));
  assert.equal(practice.querySelector('[aria-label="1위 금메달"]'), null);
  assert.ok(button('다시 전체 공개', practice));
  await click(button('다시 전체 공개', practice));
  assert.match(document.querySelector('dialog').textContent, /최신 성적/);
  assert.match(
    document.querySelector('dialog').textContent,
    /체험용 가상 순위표에만 적용됩니다\. 실제 대회는 바뀌지 않습니다/,
  );
  await click(button('공개', document.querySelector('dialog')));
  assert.ok(practice.querySelector('[aria-label="1위 금메달"]'));
  assert.deepEqual(networkRequests, []);
});

test('operator bulk release waits for explicit confirmation and returns to frozen waiting after undo', async () => {
  await render('?section=scoreboard&article=scoreboard-practice');
  const practice = host.querySelector('.scoreboard-practice');
  await click(practiceMode('운영진 일괄 공개', practice));
  assert.equal(
    practiceMode('운영진 일괄 공개', practice).getAttribute('aria-pressed'),
    'true',
  );
  assert.match(
    practice.querySelector('.scoreboard-practice__coach').textContent,
    /운영자가 전체 공개 버튼을 누를 때까지/,
  );
  assert.equal(button('개별 순위 공개 시작', practice), undefined);
  assert.equal(button('결과 순차 공개 시작', practice), undefined);
  assert.equal(button('다음 문제 공개', practice), undefined);
  assert.equal(practice.querySelector('.scoreboard-release__ranks'), null);
  assert.equal(button('되돌리기', practice).disabled, true);
  assert.match(
    practice.querySelector('.scoreboard-release__status').textContent,
    /공개 대기/,
  );
  const waiting = practice.querySelector('table').textContent;
  assert.ok(practice.querySelector('[aria-label^="미공개 제출"]'));
  await click(button('이 유형 전체 공개', practice));
  assert.match(document.querySelector('dialog').textContent, /전체 공개 확인/);
  assert.match(
    document.querySelector('dialog').textContent,
    /실제 대회는 바뀌지 않습니다/,
  );
  assert.equal(practice.querySelector('table').textContent, waiting);
  await click(button('취소', document.querySelector('dialog')));
  assert.equal(practice.querySelector('table').textContent, waiting);
  await click(button('이 유형 전체 공개', practice));
  await click(button('공개', document.querySelector('dialog')));
  assert.match(
    practice.querySelector('.scoreboard-release__status').textContent,
    /전체 성적 공개 중/,
  );
  assert.equal(
    practice.querySelector('.scoreboard-practice__board-state').textContent,
    '최종 순위',
  );
  assert.equal(practice.querySelector('[aria-label^="미공개 제출"]'), null);
  assert.equal(practice.querySelector('[data-scoreboard-rank-section]'), null);
  assert.ok(practice.querySelector('[aria-label="1위 금메달"]'));
  assert.match(
    practice.querySelector('.scoreboard-practice__coach').textContent,
    /남은 채점과 재채점 결과도 계속 반영/,
  );
  await click(button('되돌리기', practice));
  await click(button('되돌리기', document.querySelector('dialog')));
  assert.equal(practice.querySelector('table').textContent, waiting);
  assert.equal(practice.querySelector('[aria-label="1위 금메달"]'), null);
  assert.match(
    practice.querySelector('.scoreboard-release__status').textContent,
    /공개 대기/,
  );
  assert.ok(button('이 유형 전체 공개', practice));
  assert.equal(button('결과 순차 공개 시작', practice), undefined);
  assert.equal(button('개별 순위 공개 시작', practice), undefined);
  await click(button('이 유형 전체 공개', practice));
  await click(button('공개', document.querySelector('dialog')));
  assert.ok(practice.querySelector('[aria-label="1위 금메달"]'));
  await click(practiceMode('종료 즉시 전체 공개', practice));
  assert.ok(practice.querySelector('[aria-label="1위 금메달"]'));
  await click(practiceMode('운영진 일괄 공개', practice));
  assert.equal(practice.querySelector('table').textContent, waiting);
  assert.deepEqual(networkRequests, []);
});

test('the guide distinguishes all four release modes, new defaults and live bulk results', () => {
  const scoreboard = operatorGuideCategories.find(
    (category) => category.id === 'scoreboard',
  );
  const modes = scoreboard.articles.find(
    (article) => article.id === 'release-modes',
  );
  assert.equal(modes.table.rows.length, 4);
  assert.match(modes.title, /네 가지/);
  const text = JSON.stringify(modes);
  assert.match(text, /새 대회는 리졸버가 기본이며 기존 대회의 설정은 유지/);
  assert.match(text, /운영진 일괄 공개/);
  assert.match(text, /종료 후에도 프리즈 순위표를 유지/);
  assert.match(text, /남은 채점·재채점 결과를 계속 반영/);
  const counts = operatorGuideCategories
    .flatMap((category) => category.articles)
    .find((article) => article.id === 'freeze-counts');
  assert.match(
    counts.steps.join(' '),
    /리졸버·순위별 공개·운영진 일괄 공개·종료 즉시 전체 공개 모두/,
  );
});

test('original execution example controls use current single-only values', async () => {
  await render('?section=judge-servers');
  assert.match(
    host.querySelector('[data-zoj-judge-section=hardware]').textContent,
    /40코어 중 채점 전용 32코어.*2\.2GHz.*8대.*8vCPU.*14GiB/,
  );
  assert.equal(
    host.querySelector('.og-benchmark-select select').options.length,
    8,
  );
  assert.match(host.querySelector('.og-load-selector').textContent, /총 3건/);
  assert.equal(button('동시 100건'), undefined);
  assert.equal(button('동시 10건'), undefined);
  const choice = host.querySelector('.og-benchmark-select select');
  await act(async () => {
    choice.value = 'array-python';
    choice.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  assert.match(
    host.querySelector('.og-benchmark-code').textContent,
    /list\(range\(n\)\)/,
  );
  const example = source('data/judgeBenchmark.ts').judgeBenchmark.cases.find(
    (item) => item.id === 'array-python',
  );
  assert.equal(require('../src/pageMessages.json')[example.note]?.length, 3);
  assert.match(
    host.querySelector('.og-benchmark-metrics').textContent,
    /CPU 시간 평균/,
  );
  assert.equal(
    host.querySelectorAll('.og-benchmark-records tbody tr').length,
    3,
  );
  assert.equal(host.querySelectorAll('.og-load-comparison tbody tr').length, 1);
  assert.doesNotMatch(
    host.querySelector('.og-measured-example').textContent,
    /큐 대기 시간 중앙값|전체 묶음 완료|동시 100/,
  );
  assert.ok(
    host.querySelector(
      'a[download][href="/guides/judge-benchmark-2026-12-04.json"]',
    ),
  );
});

test('all eight original examples retain exact current sources and three actual CPU samples', () => {
  const { judgeBenchmark } = source('data/judgeBenchmark.ts');
  const download = JSON.parse(
    fs.readFileSync(
      path.resolve(__dirname, '../public' + judgeBenchmark.snapshotPath),
      'utf8',
    ),
  );
  assert.deepEqual(judgeBenchmark, download);
  assert.equal(judgeBenchmark.cases.length, 8);
  for (const example of judgeBenchmark.cases) {
    assert.equal(example.runs.length, 3);
    assert.ok(
      example.runs.every(
        (run) => run.status === 'accepted' && run.agent_version === '0.3.5',
      ),
    );
    assert.deepEqual(
      example.loadScenarios.map((s) => s.batchSize),
      [1],
    );
    const scenario = example.loadScenarios[0],
      values = example.runs.map((run) => run.runtime_ms);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    assert.equal(scenario.runtimeMs.mean, mean);
    assert.equal(scenario.runtimeMs.min, Math.min(...values));
    assert.equal(scenario.runtimeMs.max, Math.max(...values));
    const sd = Math.sqrt(values.reduce((n, v) => n + (v - mean) ** 2, 0) / 2);
    assert.ok(Math.abs(scenario.runtimeMs.sampleSd - sd) < 1e-9);
    assert.equal('queueWaitMs' in scenario, false);
    assert.equal('completionMs' in scenario, false);
  }
});

test('operator guide evaluates every current data lookup with the original sixty options', () => {
  const { judgeServerGuide } = source('data/judgeServerGuide.ts');
  assert.equal(
    source('data/judgeTimeBenchmark.ts').judgeTimeBenchmark.cases.length,
    132,
  );
  assert.equal(
    source('data/judgeMemoryBenchmark.ts').judgeMemoryBenchmark.cases.length,
    88,
  );
  assert.equal(source('data/judgeBenchmark.ts').judgeBenchmark.cases.length, 8);
  const text = JSON.stringify(judgeServerGuide);
  assert.match(text, /8대/);
  assert.match(text, /8 vCPU/);
  assert.match(text, /14GiB/);
  assert.match(text, /Intel Xeon E5-2698 v4/);
  const pressure = judgeServerGuide.articles.find(
    (article) => article.id === 'judge-mle-investigation',
  ).table.rows;
  assert.equal(pressure.filter((row) => row[3] === 'AC 3회').length, 2);
  assert.equal(pressure.filter((row) => row[3] === 'MLE 3회').length, 20);
  assert.doesNotMatch(
    text,
    /AMD EPYC|26GiB|단独8回|288회|7대·14슬롯|동시 100건/,
  );
  assert.ok(
    searchOperatorGuide('경과 시간').some(
      (result) => result.article.id === 'judge-time-metrics',
    ),
  );
  assert.ok(
    judgeServerGuide.articles.find(
      (article) => article.id === 'judge-hundred-million',
    ).table.rows.length === 132,
  );
});

test('current hardware download is the same verified configuration shown in the guide', () => {
  const { judgeInfrastructure: config } = source('data/judgeInfrastructure.ts');
  const downloaded = JSON.parse(
    fs.readFileSync(
      path.resolve(
        __dirname,
        '../public/guides/judge-environment-2026-12-15.json',
      ),
      'utf8',
    ),
  );
  assert.deepEqual(config, downloaded);
  assert.equal(config.vm.planned_count, 8);
  assert.equal(config.vm.vcpus_per_agent, 8);
  assert.equal(config.vm.memory_gib_per_agent, 14);
  assert.equal(config.runtime_verification.agent_version, '0.4.5');
  assert.equal(config.host.clock_policy.target_mhz, 2200);
  assert.equal(config.agent_configuration.output_limit_bytes, 128 * 1024 ** 2);
});

test('operator search includes localized article titles and original keywords', () => {
  const translate = (label) =>
    label === '처음 운영하는 대회 준비하기' ? 'Your first contest' : label;
  for (const q of ['first contest', '처음 운영하는']) {
    assert.ok(
      searchOperatorGuide(q, translate).some(
        ({ article }) => article.id === 'first-contest',
      ),
    );
  }
});

test('all guide chapters have translated summaries, checklists, examples and all instructions', () => {
  const messages = require('../src/pageMessages.json');
  for (const chapter of operatorGuideCategories) {
    const labels = [
      chapter.label,
      chapter.title,
      chapter.description,
      ...chapter.checklist,
      ...chapter.articles.flatMap((article) => [
        article.title,
        article.summary,
        ...article.steps,
        article.effect,
        ...(article.example && /[가-힣]/u.test(article.example)
          ? [article.example]
          : []),
      ]),
    ];
    for (const label of labels) {
      const translations = messages[label];
      assert.equal(translations?.length, 3, label);
      for (const translation of translations) {
        assert.ok(translation.trim(), label);
        assert.doesNotMatch(translation, /[가-힣]/u, label);
      }
    }
  }
});
