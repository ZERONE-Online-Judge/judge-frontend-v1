const { test, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><body></body>', {
  url: 'https://judge.test/',
  pretendToBeVisual: true,
});
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { act, createElement: h } = React;
const { createRoot } = require('react-dom/client');
const { MemoryRouter } = require('react-router-dom');
const {
  QueryClient,
  QueryClientProvider,
  keepPreviousData,
  timeoutManager,
} = require('@tanstack/react-query');
const intervals = new Map();
let nextInterval = 0;
timeoutManager.setTimeoutProvider({
  setTimeout: (...args) => global.setTimeout(...args),
  clearTimeout: (id) => global.clearTimeout(id),
  setInterval: (callback, delay) => {
    const id = ++nextInterval;
    intervals.set(id, { callback, delay });
    return id;
  },
  clearInterval: (id) => intervals.delete(id),
});
let calls;
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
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
    if (id === '@/utils/Icons') return { SvgIcon: () => null };
    if (id === '@/shared/ui/ProgressMotion')
      return {
        ResultTransition: ({ children }) => h('span', null, children),
        MotionProgress: () => null,
        MotionProgressText: ({ text }) => h('span', null, text),
        MotionNumber: ({ value }) => h('span', null, value),
      };
    if (id === '@/shared/api/client') {
      const request = (url, token, init) => {
        const response = deferred();
        calls.push({ url, token, signal: init?.signal, ...response });
        return response.promise;
      };
      return { apiRequest: request, apiPageRequest: request };
    }
    if (id.startsWith('@/') || id.startsWith('.')) {
      const base = id.startsWith('@/')
        ? path.resolve(__dirname, '../src', id.slice(2))
        : path.resolve(path.dirname(filename), id);
      const file = ['', '.ts', '.tsx']
        .map((ext) => base + ext)
        .find(fs.existsSync);
      if (file)
        return source(path.relative(path.resolve(__dirname, '../src'), file));
    }
    return native(id);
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
const { useMockSubmissionHistory, mockSubmissionPrincipal } = source(
  'domains/submissionScoreboard/useMockSubmissionHistory.ts',
);
const { useMockSubmission } = source(
  'domains/submissionScoreboard/useMockSubmission.ts',
);
const History = source(
  'components/contest/problem/MockSubmissionHistory.tsx',
).default;
const { ApiClientError } = source('shared/api/errors.ts');
const { loadCodeDraft, saveCodeDraft } = source(
  'shared/lib/codeDraftStorage.ts',
);
const row = (id, status = 'accepted', extra = {}) => ({
  submission_id: id,
  problem_id: 'problem-a',
  language: 'cpp17',
  status,
  submitted_at: '2026-12-06T00:00:00Z',
  runtime_ms: 12,
  memory_kb: 2048,
  ...extra,
});
const page = (rows, cursor = null) => ({
  data: rows,
  page: {
    limit: 10,
    current_cursor: null,
    next_cursor: cursor,
    total_count: rows.length,
  },
});
let root,
  host,
  client,
  history,
  judge,
  principal,
  problemId,
  token,
  enabled,
  reused,
  creations;
function Harness() {
  const getToken = async () => token;
  history = useMockSubmissionHistory({
    contestId: 'contest',
    problemId,
    principal,
    enabled,
    getToken,
  });
  judge = useMockSubmission({
    contestId: 'contest',
    scope: JSON.stringify(['contest', problemId, principal]),
    enabled,
    restoredSubmission: history.latest,
    getToken,
    createSubmission: async () => {
      creations++;
      return { submission: row('created', 'waiting'), token };
    },
    onCreateError: () => {},
  });
  return h(
    React.Fragment,
    null,
    h(
      'output',
      null,
      `${judge.result?.submission_id ?? '-'}:${judge.result?.status ?? '-'}:${judge.feedback.status}`,
    ),
    h(History, {
      history,
      loginPath: '/login',
      isSubmitting: judge.isPending,
      onReuse: (submission) => reused.push(submission),
    }),
  );
}
const flush = () =>
  act(async () => {
    await new Promise((resolve) => global.setTimeout(resolve, 10));
  });
async function render() {
  await act(async () =>
    root.render(
      h(QueryClientProvider, { client }, h(MemoryRouter, null, h(Harness))),
    ),
  );
  await flush();
}
async function settle(call, value, reject = false) {
  await act(async () => (reject ? call.reject(value) : call.resolve(value)));
  await flush();
}
async function click(name) {
  const button = [...host.querySelectorAll('button')].find(
    (item) => item.textContent === name,
  );
  assert.ok(button, `button ${name} exists`);
  await act(async () => button.click());
  await flush();
}
beforeEach(async () => {
  calls = [];
  reused = [];
  creations = 0;
  intervals.clear();
  principal = 'account:stable-a';
  token = 'token-a';
  problemId = 'problem-a';
  enabled = true;
  client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
        placeholderData: keepPreviousData,
      },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  host = document.createElement('main');
  document.body.append(host);
  root = createRoot(host);
  await render();
});
afterEach(async () => {
  await act(async () => root.unmount());
  client.clear();
  host.remove();
  intervals.clear();
  window.localStorage.clear();
});
after(() => dom.window.close());

test('loads only the current problem and keeps source lazy until explicitly requested', async () => {
  assert.match(
    calls[0].url,
    /\/contests\/contest\/mock-submissions\?problem_id=problem-a&limit=10$/,
  );
  assert.equal(calls[0].token, 'token-a');
  assert.ok(calls[0].signal);
  await settle(calls[0], page([row('saved')]));
  assert.match(host.textContent, /내 모의채점 기록/);
  assert.match(host.textContent, /맞았습니다/);
  assert.match(host.textContent, /12 ms/);
  assert.equal(judge.result.submission_id, 'saved');
  assert.equal(calls.length, 1);
  assert.equal(reused.length, 0);
  await click('코드 보기');
  assert.equal(calls[1].url, '/contests/contest/mock-submissions/saved');
  await settle(
    calls[1],
    row('saved', 'accepted', { source_code: 'private source A' }),
  );
  assert.match(host.textContent, /private source A/);
  assert.equal(reused.length, 0);
  await click('편집기에 불러오기');
  assert.equal(reused[0].source_code, 'private source A');
});

test('uses cursor pagination, closes source and returns to the cached first page', async () => {
  await settle(calls[0], page([row('one')], 'cursor-two'));
  await click('코드 보기');
  const detail = calls[1];
  await click('다음');
  assert.match(calls[2].url, /cursor=cursor-two$/);
  await settle(calls[2], page([row('two', 'wrong_answer')]));
  assert.equal(history.pageIndex, 1);
  assert.equal(detail.signal.aborted, true);
  await settle(
    detail,
    row('one', 'accepted', { source_code: 'hidden old page' }),
  );
  assert.doesNotMatch(host.textContent, /hidden old page/);
  assert.equal(history.latest.submission_id, 'one');
  await click('이전');
  assert.equal(history.pageIndex, 0);
  assert.equal(history.rows[0].submission_id, 'one');
});

test('account changes abort source reads and never show late data from the old account', async () => {
  await settle(calls[0], page([row('account-a')]));
  await click('코드 보기');
  const oldSource = calls[1];
  principal = 'account:stable-b';
  token = 'token-b';
  await render();
  assert.equal(oldSource.signal.aborted, true);
  assert.equal(history.rows.length, 0);
  assert.equal(history.selected, undefined);
  await settle(
    oldSource,
    row('account-a', 'accepted', { source_code: 'secret account A' }),
  );
  assert.doesNotMatch(host.textContent, /secret account A/);
  await settle(calls[2], page([row('account-b')]));
  assert.equal(history.rows[0].submission_id, 'account-b');
  assert.doesNotMatch(host.textContent, /secret account A/);
});

test('logout hides records and source immediately despite retained query caches', async () => {
  await settle(calls[0], page([row('private')]));
  await click('코드 보기');
  await settle(
    calls[1],
    row('private', 'accepted', { source_code: 'private logout source' }),
  );
  principal = undefined;
  token = undefined;
  await render();
  assert.equal(history.rows.length, 0);
  assert.equal(history.selected, undefined);
  assert.doesNotMatch(host.textContent, /private logout source/);
  assert.match(host.textContent, /통합 로그인/);
  assert.equal(calls.length, 2);
});

test('restores a saved pending job and follows its completion without submitting again', async () => {
  await settle(calls[0], page([row('persisted', 'judging')]));
  const wait = calls.find((call) => call.url.includes('/status:wait'));
  assert.ok(wait);
  assert.equal(judge.feedback.status, 'loading');
  await settle(wait, row('persisted', 'accepted'));
  assert.equal(judge.feedback.status, 'ready');
  assert.equal(creations, 0);
  assert.ok(
    calls.filter((call) => call.url.includes('?problem_id=')).length >= 2,
    'completion refreshes saved history',
  );
});

test('a terminal history refresh cannot regress to an older pending status response', async () => {
  await settle(calls[0], page([row('persisted', 'judging')]));
  const wait = calls[1];
  void history.history.refetch();
  await flush();
  await settle(calls[2], page([row('persisted', 'accepted')]));
  assert.equal(judge.result.status, 'accepted');
  await settle(wait, row('persisted', 'judging'));
  assert.equal(judge.result.status, 'accepted');
  assert.equal(judge.feedback.status, 'ready');
});

test('new submissions refresh the history and replace the restored result', async () => {
  await settle(calls[0], page([row('old')]));
  await act(async () =>
    judge.submit({ language: 'cpp17', source_code: 'new source' }),
  );
  await flush();
  assert.equal(creations, 1);
  assert.equal(judge.result.submission_id, 'created');
  assert.ok(
    calls.filter((call) => call.url.includes('?problem_id=')).length >= 2,
  );
  const wait = calls.find((call) => call.url.includes('/created/status:wait'));
  await settle(wait, row('created', 'compile_error'));
  assert.equal(judge.result.status, 'compile_error');
});

test('legacy participant account errors show the login path without exposing records', async () => {
  await settle(
    calls[0],
    new ApiClientError(
      403,
      'mock_history_account_required',
      '통합 로그인 필요',
    ),
    true,
  );
  assert.equal(history.accountRequired, true);
  assert.equal(history.rows.length, 0);
  assert.match(host.textContent, /통합 로그인 후/);
  assert.equal(intervals.size, 0);
});

test('a mismatched source response is rejected before its code is displayed', async () => {
  await settle(calls[0], page([row('mine')]));
  await click('코드 보기');
  await settle(
    calls[1],
    row('mine', 'accepted', {
      problem_id: 'other-problem',
      source_code: 'must not render',
    }),
  );
  assert.equal(history.source.isError, true);
  assert.equal(history.selected, undefined);
  assert.doesNotMatch(host.textContent, /must not render/);
});

test('stable IDs survive email/token changes while legacy sessions with the same email stay separate', () => {
  assert.equal(
    mockSubmissionPrincipal(
      { account_id: 'stable', email: 'old@example.test' },
      'one',
    ),
    mockSubmissionPrincipal(
      { account_id: 'stable', email: 'new@example.test' },
      'two',
    ),
  );
  assert.notEqual(
    mockSubmissionPrincipal(
      { account_id: 'a', email: 'same@example.test' },
      'one',
    ),
    mockSubmissionPrincipal(
      { account_id: 'b', email: 'same@example.test' },
      'two',
    ),
  );
  assert.notEqual(
    mockSubmissionPrincipal({ email: 'same@example.test' }, 'one'),
    mockSubmissionPrincipal({ email: 'same@example.test' }, 'two'),
  );
  assert.equal(mockSubmissionPrincipal(undefined, undefined), undefined);
});

test('legacy source selection metadata survives draft reload and retains the original code', () => {
  saveCodeDraft('contest:c', 'problem:p', {
    language: 'cpp17',
    sourceCode: 'legacy source',
    reusedSource: { language: 'cpp17', legacy_language: true },
  });
  const restored = loadCodeDraft('contest:c', 'problem:p');
  assert.equal(restored.sourceCode, 'legacy source');
  assert.equal(restored.reusedSource.legacy_language, true);
  assert.equal(restored.reusedSource.selectedLanguage, undefined);
  saveCodeDraft('contest:c', 'problem:p', {
    reusedSource: { ...restored.reusedSource, selectedLanguage: 'cpp17' },
  });
  assert.equal(
    loadCodeDraft('contest:c', 'problem:p').reusedSource.selectedLanguage,
    'cpp17',
  );
});
