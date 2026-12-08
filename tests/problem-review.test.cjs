const { test, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://judge.test/',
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
const {
  MemoryRouter,
  Routes,
  Route,
  useLocation,
} = require('react-router-dom');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
const h = React.createElement;
const divisions = [
  { division_id: 'a', name: '일반부' },
  { division_id: 'b', name: '고등부' },
];
const problems = [
  {
    problem_id: 'a1',
    division_id: 'a',
    problem_code: 'A',
    title: '두 수의 합',
    statement: '일반부 문제 본문',
    editorial: '일반부 풀이',
    display_order: 1,
  },
  {
    problem_id: 'b1',
    division_id: 'b',
    problem_code: 'A',
    title: '경로 찾기',
    statement: '고등부 문제 본문',
    editorial: '고등부 풀이',
    display_order: 1,
  },
];
let session,
  creates,
  waits,
  problemReads,
  assetReads,
  rejectCreate,
  rejectWait,
  reviewIdentity,
  currentLocation,
  contestAllowedLanguages,
  problemAllowedLanguages;
function deferred() {
  let resolve, reject;
  const promise = new Promise((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}
const mocks = {
  '@/utils/Icons': { SvgIcon: () => null },
  '@/domains/identityAccess/queryIdentity': {
    tokenQueryIdentity: () => reviewIdentity,
  },
  '@/domains/identityAccess/sessionStore': {
    useSessionStore: (selector) => selector({ generalSession: session }),
  },
  '@/domains/contestAdministration/api': {
    getOperatorContestDashboard: async () => ({
      contest: {
        title: '검수 대회',
        contest_id: 'contest',
        allowed_languages: contestAllowedLanguages,
      },
      divisions,
    }),
  },
  '@/domains/serviceCommunication/api': {
    listOperatorContestNotices: async () => [],
    listOperatorContestQuestions: async () => [],
  },
  '@/domains/problemManagement/api': {
    getOperatorProblems: async (contestId, token) => {
      problemReads.push({ contestId, token });
      return problems.map((problem) => ({
        ...problem,
        allowed_languages: problemAllowedLanguages[problem.problem_id],
      }));
    },
    getProblemAssets: async (contestId, problemId, token) => {
      assetReads.push({ contestId, problemId, token });
      return [{ asset_id: problemId, original_filename: 'diagram.png' }];
    },
  },
  '@/domains/submissionScoreboard/api': {
    createOperatorTestSubmission: (contestId, problemId, token, body) => {
      const gate = deferred();
      creates.push({ contestId, problemId, token, body, gate });
      return rejectCreate
        ? Promise.reject(new Error('create failed'))
        : gate.promise;
    },
    waitOperatorTestSubmissionStatus: (contestId, submissionId, token) => {
      const gate = deferred();
      waits.push({ contestId, submissionId, token, gate });
      return rejectWait
        ? Promise.reject(new Error('poll failed'))
        : gate.promise;
    },
  },
  '@/components/contest/problem/ProblemStatementPanel': {
    default: ({ problem, assets }) =>
      h(
        'article',
        null,
        h('h1', null, problem.title),
        problem.statement,
        assets?.map((a) => a.original_filename).join(','),
      ),
  },
  '@/components/contest/problem/ProblemEditorialPanel': {
    default: ({ problem }) => h('article', null, problem.editorial),
  },
  '@/shared/ui/CodeEditor': {
    default: ({ value, onChange, disabled }) =>
      h('textarea', {
        'aria-label': '검수 코드',
        value,
        disabled,
        onChange: (event) => onChange(event.target.value),
      }),
  },
};
for (const mock of Object.values(mocks))
  if ('default' in mock) mock.__esModule = true;
const cache = new Map();
function source(relative) {
  const filename = path.resolve(__dirname, '../src', relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const native = loaded.require.bind(loaded);
  loaded.require = (id) => {
    if (id.endsWith('.css')) return {};
    if (mocks[id]) return mocks[id];
    if (!id.startsWith('@/')) return native(id);
    return source(
      ['.ts', '.tsx']
        .map((ext) => id.slice(2) + ext)
        .find((file) => fs.existsSync(path.resolve(__dirname, '../src', file))),
    );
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
const Page = source('pages/operator/OperatorProblemReviewPage.tsx').default;
const { saveCodeDraft } = source('shared/lib/codeDraftStorage.ts');
let root, container, client;
beforeEach(() => {
  session = {
    account: { email: 'reviewer@test' },
    operatorContests: [],
    operatorSession: {
      accessToken: 'token',
      staff: {
        email: 'reviewer@test',
        contest_scopes: { contest: ['contest.*'] },
        is_service_master: false,
      },
    },
  };
  creates = [];
  waits = [];
  problemReads = [];
  assetReads = [];
  rejectCreate = false;
  rejectWait = false;
  reviewIdentity = 'reviewer:full-access';
  contestAllowedLanguages = undefined;
  problemAllowedLanguages = {};
  document.body.innerHTML = '';
  window.localStorage.clear();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  client.clear();
});
after(() => dom.window.close());
function Observer() {
  currentLocation = useLocation();
  return null;
}
async function render(url = '/operator/contests/contest/problem-review') {
  await act(async () =>
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { initialEntries: [url] },
          h(Observer),
          h(
            Routes,
            null,
            h(Route, {
              path: '/operator/contests/:contestId/problem-review',
              element: h(Page),
            }),
          ),
        ),
      ),
    ),
  );
  await flush();
}
async function flush() {
  await act(
    async () => new Promise((resolve) => global.setTimeout(resolve, 10)),
  );
}
async function leaveReview() {
  await act(async () => root.render(null));
  await flush();
}
function button(text) {
  return [...container.querySelectorAll('button')].find(
    (b) => b.textContent.trim() === text,
  );
}
function problemButton(title) {
  return [
    ...container.querySelectorAll('aside[aria-label="문제 목록"] button'),
  ].find((b) => b.textContent.includes(title));
}
async function click(element) {
  assert.ok(element);
  const submitsReview = element.textContent.trim() === '테스트 제출';
  await act(async () => element.click());
  await flush();
  // These tests exercise job/history behavior with intentionally arbitrary
  // source text. Explicitly continue any new advisory guard, as a user would.
  if (submitsReview)
    for (let stage = 0; stage < 2; stage++) {
      const confirmation = [
        ...document.querySelectorAll('dialog[open] button'),
      ].find((button) => button.textContent.trim() === '그대로 제출');
      if (!confirmation) break;
      await act(async () => confirmation.click());
      await flush();
    }
}
async function input(element, value) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(element),
      'value',
    ).set;
    setter.call(element, value);
    element.dispatchEvent(
      new dom.window.Event(element.tagName === 'SELECT' ? 'change' : 'input', {
        bubbles: true,
      }),
    );
  });
  await flush();
}
const editor = () =>
  container.querySelector('textarea[aria-label="검수 코드"]');
const result = () =>
  container.querySelector('section[aria-label="검수 채점 결과"]');
const submission = (id, status = 'waiting') => ({
  submission_id: id,
  problem_id: id === 'a-submit' ? 'a1' : 'b1',
  status,
  language: 'cpp17',
  submitted_at: new Date().toISOString(),
});
function reviewHistory() {
  return [...container.querySelectorAll('section')].find((section) =>
    section.querySelector('h3')?.textContent.includes('이번 검수의 제출 이력'),
  );
}
async function createCompletedRun(sourceCode, id, status = 'accepted') {
  await input(editor(), sourceCode);
  await click(button('테스트 제출'));
  await act(async () =>
    creates.at(-1).gate.resolve({
      ...submission(id, status),
      problem_id: 'a1',
    }),
  );
  await flush();
}

test('problem viewers read and navigate statements without review or editorial controls', async () => {
  session.operatorSession.staff.contest_scopes.contest = [
    'contest.view',
    'contest.problem.view',
  ];
  await render();
  assert.ok(problemButton('두 수의 합'));
  assert.match(
    container.querySelector('[aria-label="문제 본문"]').textContent,
    /일반부 문제 본문/,
  );
  assert.ok(assetReads.length > 0);
  assert.equal(editor(), null);
  assert.equal(button('테스트 제출'), undefined);
  assert.doesNotMatch(
    container.textContent,
    /검수 코드 제출|해설 확인|일반부 풀이/,
  );
  assert.equal(creates.length, 0);
  await click(problemButton('경로 찾기'));
  assert.match(
    container.querySelector('[aria-label="문제 본문"]').textContent,
    /고등부 문제 본문/,
  );
});

test('legacy review scopes still include reading and allow review submissions', async () => {
  session.operatorSession.staff.contest_scopes.contest = [
    'contest.view',
    'contest.problem.review',
    'contest.problem.test',
  ];
  await render();
  assert.ok(editor());
  assert.doesNotMatch(container.textContent, /해설 확인/);
  await input(editor(), 'code');
  await click(button('테스트 제출'));
  assert.equal(creates.length, 1);
});

test('review problem index orders codes naturally across divisions and conflicting display orders', async () => {
  const original = problems.slice();
  try {
    problems.splice(
      0,
      problems.length,
      ...['A2', 'A10', 'A1'].map((code, index) => ({
        ...original[0],
        problem_id: code,
        problem_code: code,
        title: code,
        division_id: index === 0 ? 'a' : 'b',
        display_order: index,
      })),
    );
    await render();
    const labels = [
      ...container.querySelectorAll(
        'aside[aria-label="문제 목록"] button > span:first-child',
      ),
    ].map((el) => el.textContent);
    assert.deepEqual(labels, ['A1. A1', 'A2. A2', 'A10. A10']);
  } finally {
    problems.splice(0, problems.length, ...original);
  }
});

test('review tab lists all divisions, filters and links to a problem while keeping editorial collapsed', async () => {
  await render();
  assert.ok(
    [...container.querySelectorAll('a')].some(
      (a) =>
        a.textContent === '문제 모아보기' && a.href.endsWith('/problem-review'),
    ),
  );
  assert.ok(problemButton('두 수의 합'));
  assert.ok(problemButton('경로 찾기'));
  assert.match(
    container.querySelector('[aria-label="문제 본문"]').textContent,
    /일반부 문제 본문/,
  );
  assert.equal(
    [...container.querySelectorAll('details')].find((d) =>
      d.textContent.includes('일반부 풀이'),
    ).open,
    false,
  );
  const filter = container.querySelector('select');
  await input(filter, 'b');
  assert.equal(problemButton('두 수의 합'), undefined);
  assert.match(
    container.querySelector('[aria-label="문제 본문"]').textContent,
    /고등부 문제 본문/,
  );
  await click(problemButton('경로 찾기'));
  assert.match(currentLocation.search, /problemId=b1/);
  await input(container.querySelector('input[type="search"]'), '없는문제');
  assert.match(container.textContent, /조건에 맞는 문제가 없습니다/);
  await click(button('전체 문제 보기'));
  assert.ok(problemButton('두 수의 합'));
  assert.ok(problemButton('경로 찾기'));
  assert.ok(assetReads.some((read) => read.problemId === 'a1'));
  assert.ok(assetReads.some((read) => read.problemId === 'b1'));
});

test('review uses the intersection of contest and problem languages and preserves drafts when restrictions change', async () => {
  contestAllowedLanguages = ['python311', 'pypy3', 'kotlin'];
  problemAllowedLanguages = {
    a1: ['cpp17', 'python311', 'kotlin'],
    b1: ['java8'],
  };
  const scope = 'operator-review:reviewer@test:contest';
  saveCodeDraft(scope, 'a1', { language: 'pypy3', sourceCode: 'print(3)' });
  saveCodeDraft(scope, 'b1', { language: 'java8', sourceCode: 'draft B' });
  await render();

  const language = () =>
    container.querySelector('select[aria-label="제출 언어"]');
  const options = () =>
    Array.from(language().options, (option) => option.value);
  assert.deepEqual(options(), ['python311', 'kotlin']);
  assert.equal(language().value, 'python311');
  assert.equal(editor().value, 'print(3)');
  await click(button('테스트 제출'));
  assert.deepEqual(creates[0].body, {
    language: 'python311',
    source_code: 'print(3)',
  });
  await act(async () =>
    creates[0].gate.resolve(submission('a-submit', 'accepted')),
  );

  await click(problemButton('경로 찾기'));
  assert.deepEqual(options(), ['']);
  assert.equal(editor().value, 'draft B');
  assert.equal(language().disabled, true);
  assert.equal(button('테스트 제출').disabled, true);
  assert.match(container.textContent, /공통으로 허용한 제출 언어가 없습니다/);
  await click(button('테스트 제출'));
  assert.equal(creates.length, 1);

  await click(problemButton('두 수의 합'));
  await act(async () => {
    client.setQueryData(
      ['operator', 'dashboard', 'contest', reviewIdentity],
      (previous) => ({
        ...previous,
        contest: { ...previous.contest, allowed_languages: ['kotlin'] },
      }),
    );
  });
  await flush();
  assert.deepEqual(options(), ['kotlin']);
  assert.equal(language().value, 'kotlin');
  assert.equal(editor().value, 'print(3)');
});

test('problem drafts and concurrent submissions stay isolated when switching problems', async () => {
  await render();
  await input(editor(), 'int main(){return 0;}');
  await click(button('테스트 제출'));
  assert.equal(creates.length, 1);
  assert.deepEqual(creates[0].body, {
    language: 'cpp17',
    source_code: 'int main(){return 0;}',
  });
  assert.match(result().textContent, /제출 중/);
  assert.equal(button('채점 진행 중').disabled, true);
  await act(async () => creates[0].gate.resolve(submission('a-submit')));
  await flush();
  await click(problemButton('경로 찾기'));
  assert.equal(editor().value, '');
  const language = container.querySelector('select[aria-label="제출 언어"]');
  await input(language, 'python311');
  await input(editor(), 'print(6)');
  await click(button('테스트 제출'));
  assert.equal(creates.length, 2);
  assert.equal(creates[1].problemId, 'b1');
  assert.equal(creates[1].body.language, 'python311');
  await act(async () =>
    creates[1].gate.resolve(submission('b-submit', 'accepted')),
  );
  await flush();
  assert.match(result().textContent, /맞았습니다/);
  await act(async () =>
    waits[0].gate.resolve(submission('a-submit', 'wrong_answer')),
  );
  await flush();
  assert.match(result().textContent, /맞았습니다/);
  assert.doesNotMatch(result().textContent, /틀렸습니다/);
  await click(problemButton('두 수의 합'));
  assert.equal(editor().value, 'int main(){return 0;}');
  assert.equal(
    container.querySelector('select[aria-label="제출 언어"]').value,
    'cpp17',
  );
  assert.match(result().textContent, /틀렸습니다/);
  await click(problemButton('경로 찾기'));
  assert.equal(editor().value, 'print(6)');
  assert.match(result().textContent, /맞았습니다/);
});

test('polling recovery checks the same submission and preserves failure output whitespace', async () => {
  await render();
  await input(editor(), 'bad code');
  rejectWait = true;
  await click(button('테스트 제출'));
  await act(async () => creates[0].gate.resolve(submission('a-submit')));
  await flush();
  assert.match(result().textContent, /요청 오류/);
  rejectWait = false;
  await click(button('상태 다시 확인'));
  assert.equal(creates.length, 1);
  assert.equal(waits.length, 2);
  assert.equal(waits[1].submissionId, 'a-submit');
  await act(async () =>
    waits[1].gate.resolve({
      ...submission('a-submit', 'wrong_answer'),
      failed_testcase_order: 2,
      judge_message:
        'testcase #2: wrong answer\n[input]\n1  2\n[expected]\n3 \n[actual]\n4\n',
    }),
  );
  await flush();
  assert.match(result().textContent, /실패 테스트케이스 #2/);
  const details = [...result().querySelectorAll('details')].find((d) =>
    d.textContent.includes('출력 비교'),
  );
  assert.equal(details.open, false);
  assert.deepEqual(
    [...details.querySelectorAll('pre')].map((p) => p.textContent),
    ['1  2', '3 ', '4\n'],
  );
});

test('a failed create retains the draft and retry adds an independent attempt', async () => {
  await render();
  await input(editor(), 'draft');
  rejectCreate = true;
  await click(button('테스트 제출'));
  assert.equal(editor().value, 'draft');
  assert.match(result().textContent, /요청 오류/);
  rejectCreate = false;
  await click(button('테스트 제출'));
  assert.equal(creates.length, 2);
  await act(async () =>
    creates[1].gate.resolve({
      ...submission('a-submit', 'compile_error'),
      compile_message: 'line 1: missing semicolon',
    }),
  );
  await flush();
  assert.match(result().textContent, /컴파일 에러/);
  assert.match(result().textContent, /missing semicolon/);
  assert.match(container.textContent, /제출 이력 2건/);
});

test('drafts survive remounts but do not leak to a different reviewer', async () => {
  await render();
  await input(editor(), 'private draft');
  await act(async () => root.render(null));
  await render();
  assert.equal(editor().value, 'private draft');
  await act(async () => root.render(null));
  session.operatorSession.staff.email = 'another@test';
  session.account.email = 'another@test';
  session.operatorSession.accessToken = 'another-token';
  reviewIdentity = 'another-reviewer:full-access';
  await render();
  assert.equal(editor().value, '');
});

test('completed review attempts survive leaving and returning to the tab', async () => {
  await render();
  await createCompletedRun('accepted solution', 'first-review');
  await createCompletedRun('wrong solution', 'second-review', 'wrong_answer');
  assert.match(reviewHistory().textContent, /제출 이력 2건/);
  assert.match(result().textContent, /틀렸습니다/);
  await leaveReview();
  await render();
  assert.equal(creates.length, 2);
  assert.equal(waits.length, 0);
  assert.match(reviewHistory().textContent, /제출 이력 2건/);
  assert.match(result().textContent, /틀렸습니다/);
  const previous = [...reviewHistory().querySelectorAll('button')].find(
    (item) => item.textContent.includes('#1'),
  );
  await click(previous);
  assert.match(result().textContent, /맞았습니다/);
  assert.match(result().textContent, /accepted solution/);
  assert.doesNotMatch(result().textContent, /wrong solution/);
});

test('returning to a pending review resumes its existing submission without another POST', async () => {
  await render();
  await input(editor(), 'pending solution');
  await click(button('테스트 제출'));
  await act(async () => creates[0].gate.resolve(submission('a-submit')));
  await flush();
  assert.equal(waits.length, 1);
  await leaveReview();
  await render();
  assert.equal(creates.length, 1);
  assert.equal(waits.length, 2);
  assert.equal(waits[1].submissionId, 'a-submit');
  await act(async () =>
    waits[1].gate.resolve(submission('a-submit', 'accepted')),
  );
  await flush();
  assert.match(result().textContent, /맞았습니다/);
  assert.match(reviewHistory().textContent, /제출 이력 1건/);
  await act(async () =>
    waits[0].gate.resolve(submission('a-submit', 'judging')),
  );
  await flush();
  assert.match(
    result().textContent,
    /맞았습니다/,
    'an abandoned poll must not overwrite the newer completed result',
  );
  assert.equal(waits.length, 2);
});

test('a create response received while away retains the submission ID for return', async () => {
  await render();
  await input(editor(), 'response while away');
  await click(button('테스트 제출'));
  await leaveReview();
  await act(async () => creates[0].gate.resolve(submission('a-submit')));
  await flush();
  assert.equal(waits.length, 0, 'unmounted review must not keep polling');
  await render();
  assert.equal(creates.length, 1);
  assert.equal(waits.length, 1);
  assert.equal(waits[0].submissionId, 'a-submit');
  await act(async () =>
    waits[0].gate.resolve(submission('a-submit', 'accepted')),
  );
  await flush();
  assert.match(result().textContent, /맞았습니다/);
});

test('returning before the original create response never resubmits the code', async () => {
  await render();
  await input(editor(), 'slow create response');
  await click(button('테스트 제출'));
  await leaveReview();
  await render();
  assert.match(result().textContent, /제출 중/);
  assert.equal(creates.length, 1);
  assert.equal(waits.length, 0);
  await act(async () => creates[0].gate.resolve(submission('a-submit')));
  await flush();
  assert.equal(creates.length, 1);
  assert.equal(waits.length, 1);
  assert.equal(waits[0].submissionId, 'a-submit');
  await act(async () =>
    waits[0].gate.resolve(submission('a-submit', 'compile_error')),
  );
  await flush();
  assert.match(result().textContent, /컴파일 에러/);
});

test('polling errors remain visible after return until explicitly retried', async () => {
  await render();
  await input(editor(), 'poll error solution');
  rejectWait = true;
  await click(button('테스트 제출'));
  await act(async () => creates[0].gate.resolve(submission('a-submit')));
  await flush();
  assert.match(result().textContent, /요청 오류/);
  assert.equal(waits.length, 1);
  await leaveReview();
  await render();
  assert.match(result().textContent, /요청 오류/);
  assert.equal(waits.length, 1, 'returning must not retry a failed wait loop');
  assert.equal(creates.length, 1);
  rejectWait = false;
  await click(button('상태 다시 확인'));
  assert.equal(waits.length, 2);
  assert.equal(waits[1].submissionId, 'a-submit');
  await act(async () =>
    waits[1].gate.resolve(submission('a-submit', 'accepted')),
  );
  await flush();
  assert.match(result().textContent, /맞았습니다/);
});

test('review history is isolated by reviewer, permission identity and contest', async () => {
  await render();
  await createCompletedRun('private reviewer solution', 'private-review');
  await leaveReview();
  session.operatorSession.staff.email = 'another@test';
  session.account.email = 'another@test';
  session.operatorSession.accessToken = 'another-token';
  reviewIdentity = 'another-reviewer:full-access';
  await render();
  assert.equal(reviewHistory(), undefined);
  assert.equal(result(), null);
  assert.doesNotMatch(container.textContent, /private reviewer solution/);
  await leaveReview();
  session.operatorSession.staff.email = 'reviewer@test';
  session.account.email = 'reviewer@test';
  session.operatorSession.accessToken = 'token';
  reviewIdentity = 'reviewer:changed-permissions';
  await render();
  assert.equal(reviewHistory(), undefined);
  assert.equal(result(), null);
  await leaveReview();
  reviewIdentity = 'reviewer:full-access';
  session.operatorSession.staff.contest_scopes.other = ['contest.*'];
  await render('/operator/contests/other/problem-review');
  assert.equal(reviewHistory(), undefined);
  assert.equal(result(), null);
  await leaveReview();
  await render();
  assert.match(reviewHistory().textContent, /제출 이력 1건/);
  assert.match(result().textContent, /private reviewer solution/);
  assert.equal(creates.length, 1);
});

test('refreshing an access token preserves history and polls with the new token', async () => {
  await render();
  await input(editor(), 'refresh-token solution');
  await click(button('테스트 제출'));
  await act(async () => creates[0].gate.resolve(submission('a-submit')));
  await flush();
  assert.equal(waits.length, 1);
  await leaveReview();
  session.operatorSession.accessToken = 'refreshed-token';
  await render();
  assert.equal(creates.length, 1);
  assert.equal(waits.length, 2);
  assert.equal(waits[1].submissionId, 'a-submit');
  assert.equal(waits[1].token, 'refreshed-token');
  await act(async () =>
    waits[1].gate.resolve(submission('a-submit', 'accepted')),
  );
  await flush();
  assert.match(result().textContent, /맞았습니다/);
  assert.match(reviewHistory().textContent, /제출 이력 1건/);
});

test('a late create response cannot restore history after the session cache is cleared', async () => {
  await render();
  await input(editor(), 'discarded session solution');
  await click(button('테스트 제출'));
  await leaveReview();
  client.clear();
  await act(async () =>
    creates[0].gate.resolve(submission('a-submit', 'accepted')),
  );
  await flush();
  assert.equal(waits.length, 0);
  assert.equal(
    client
      .getQueriesData({})
      .some(
        ([, value]) =>
          Array.isArray(value) &&
          value.some((run) => run.sourceCode === 'discarded session solution'),
      ),
    false,
  );
  await render();
  assert.equal(reviewHistory(), undefined);
  assert.equal(result(), null);
  assert.equal(creates.length, 1);
});

test('problem view permission is required and unmount stops further polling', async () => {
  session.operatorSession.staff.contest_scopes.contest = [
    'contest.notice.view',
  ];
  await render();
  assert.match(container.textContent, /권한/);
  assert.equal(problemReads.length, 0);
  assert.equal(editor(), null);
  await act(async () => root.render(null));
  session.operatorSession.staff.contest_scopes.contest = ['contest.*'];
  await render();
  await input(editor(), 'code');
  await click(button('테스트 제출'));
  await act(async () => creates[0].gate.resolve(submission('a-submit')));
  await flush();
  assert.equal(waits.length, 1);
  await act(async () => root.render(null));
  await act(async () =>
    waits[0].gate.resolve(submission('a-submit', 'judging')),
  );
  await act(
    async () => new Promise((resolve) => global.setTimeout(resolve, 280)),
  );
  assert.equal(waits.length, 1);
});
