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
const {
  MemoryRouter,
  Routes,
  Route,
  useNavigate,
} = require('react-router-dom');
const {
  QueryClient,
  QueryClientProvider,
  timeoutManager,
  focusManager,
  keepPreviousData,
} = require('@tanstack/react-query');

// Drive real QueryObserver polling deterministically without shortening its
// production intervals or waiting a minute for the original 60-poll cutoff.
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
const pageMocks = {};
function source(relative) {
  const filename = path.resolve(__dirname, '../src', relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const native = loaded.require.bind(loaded);
  loaded.require = (id) => {
    if (id.endsWith('.css')) return {};
    if (pageMocks[id]) return pageMocks[id];
    if (id === '@/shared/api/client')
      return {
        apiPageRequest: async () => ({
          data: [],
          page: { limit: 10, next_cursor: null },
        }),
        apiRequest: (url, token, init) => {
          const response = deferred();
          // Leave aborted responses unresolved so tests also cover a transport
          // that delivers an old response after cancellation.
          calls.push({
            url,
            token,
            method: init?.method,
            signal: init?.signal,
            ...response,
          });
          return response.promise;
        },
      };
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
    ts.transpileModule(fs.readFileSync(filename, 'utf8').replaceAll('import.meta.env.VITE_LSP_ENABLED', "'false'"), {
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
const { useMockSubmission } = source(
  'domains/submissionScoreboard/useMockSubmission.ts',
);
const { ApiClientError } = source('shared/api/errors.ts');
const row = (id, status = 'judging', progress = null) => ({
  submission_id: id,
  problem_id: 'problem-a',
  status,
  language: 'cpp17',
  submitted_at: '2026-12-06T00:00:00Z',
  progress_percent: progress,
});
let host, root, client, last, scope, enabled, create, creations, errors;
function Harness() {
  last = useMockSubmission({
    contestId: 'contest',
    scope,
    enabled,
    createSubmission: create,
    onCreateError: (error) => errors.push(error),
  });
  return h(
    'div',
    null,
    `${last.result?.submission_id ?? '-'}:${last.result?.status ?? '-'}:${last.result?.progress_percent ?? '-'}|${last.feedback.status}|${last.feedback.message}`,
  );
}
const flush = () =>
  act(async () => {
    await new Promise((resolve) => global.setTimeout(resolve, 5));
  });
async function render() {
  await act(async () => {
    root.render(h(QueryClientProvider, { client }, h(Harness)));
  });
  await flush();
}
async function submit() {
  await act(async () => {
    last.submit({ language: 'cpp17', source_code: 'int main() {}' });
  });
  await flush();
}
async function settle(call, result, error = false) {
  await act(async () => {
    if (error) call.reject(result);
    else call.resolve(result);
  });
  await flush();
}
async function poll(delay = 100) {
  const interval = [...intervals.values()].find((item) => item.delay === delay);
  assert.ok(interval, `a ${delay}ms poll is scheduled`);
  await act(async () => interval.callback());
  await flush();
}
beforeEach(async () => {
  intervals.clear();
  calls = [];
  creations = [];
  errors = [];
  scope = 'contest:problem-a:account-a';
  enabled = true;
  create = async (body) => {
    creations.push(body);
    return { submission: row(`job-${creations.length}`), token: 'token-a' };
  };
  focusManager.setFocused(true);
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
});
after(() => {
  focusManager.setFocused(undefined);
  dom.window.close();
});

test('polls beyond sixty pending responses and announces completion only for a terminal result', async () => {
  await submit();
  assert.equal(creations.length, 1);
  for (let index = 0; index < 65; index++) {
    assert.equal(calls.length, index + 1);
    assert.match(
      calls[index].url,
      /wait_seconds=1&poll_interval_seconds=0.15$/,
    );
    assert.equal(calls[index].token, 'token-a');
    assert.ok(calls[index].signal);
    await settle(
      calls[index],
      row(
        'job-1',
        index === 0 ? 'waiting' : index === 1 ? 'preparing' : 'judging',
        Math.min(index, 98),
      ),
    );
    assert.equal(last.feedback.status, 'loading');
    assert.equal(last.isPending, true);
    assert.doesNotMatch(host.textContent, /완료되었습니다/);
    assert.equal(last.result.progress_percent, Math.min(index, 98));
    await poll();
  }
  await settle(calls[65], {
    ...row('job-1', 'accepted', 100),
    runtime_ms: 123,
    memory_kb: 456,
  });
  assert.equal(last.feedback.status, 'ready');
  assert.equal(last.feedback.message, '모의채점이 완료되었습니다.');
  assert.equal(last.isPending, false);
  assert.equal(last.result.runtime_ms, 123);
  assert.equal(last.result.memory_kb, 456);
  assert.equal(intervals.size, 0);
});

test('switching problem drafts cancels old reads and resumes the correct job on return', async () => {
  await submit();
  const a = calls[0];
  scope = 'contest:problem-b:account-a';
  await render();
  assert.equal(a.signal.aborted, true);
  assert.equal(last.result, null);
  assert.equal(last.feedback.status, 'idle');
  await submit();
  const b = calls[1];
  await settle(a, row('job-1', 'accepted', 100));
  assert.equal(last.result.submission_id, 'job-2');
  assert.equal(last.feedback.status, 'loading');
  await settle(b, row('job-2', 'wrong_answer', 100));
  assert.equal(last.feedback.status, 'ready');
  scope = 'contest:problem-a:account-a';
  await render();
  assert.equal(last.result.submission_id, 'job-1');
  assert.equal(last.feedback.status, 'loading');
  await settle(calls[2], row('job-1', 'accepted', 100));
  assert.equal(last.feedback.status, 'ready');
  scope = 'contest:problem-b:account-a';
  await render();
  assert.equal(last.result.status, 'wrong_answer');
  assert.equal(
    calls.length,
    3,
    'returning to a final result does not read again',
  );
});

test('hiding the submit view cancels its wait and tab return resumes the same submission', async () => {
  await submit();
  enabled = false;
  await render();
  assert.equal(calls[0].signal.aborted, true);
  assert.equal(last.feedback.status, 'loading');
  assert.doesNotMatch(host.textContent, /완료되었습니다/);
  enabled = true;
  await render();
  assert.equal(creations.length, 1);
  assert.equal(calls.length, 2);
  await settle(calls[1], row('job-1', 'accepted', 100));
  assert.equal(last.feedback.status, 'ready');
});

test('a transient timeout keeps the pending result and recovers without creating a second job', async () => {
  await submit();
  await settle(calls[0], row('job-1', 'judging', 98));
  await poll();
  await settle(calls[1], new Error('connection timeout'), true);
  assert.equal(last.result.progress_percent, 98);
  assert.equal(last.feedback.status, 'loading');
  assert.match(last.feedback.message, /다시 확인/);
  await poll(3_000);
  await settle(calls[2], row('job-1', 'accepted', 100));
  assert.equal(creations.length, 1);
  assert.equal(last.feedback.status, 'ready');
});

test('a background browser tab resumes polling on focus without announcing early completion', async () => {
  await submit();
  await settle(calls[0], row('job-1', 'judging', 98));
  await act(async () => focusManager.setFocused(false));
  await poll();
  assert.equal(
    calls.length,
    1,
    'polling pauses while the browser tab is hidden',
  );
  assert.equal(last.feedback.status, 'loading');
  await act(async () => focusManager.setFocused(true));
  await flush();
  assert.equal(calls.length, 2);
  await settle(calls[1], row('job-1', 'accepted', 100));
  assert.equal(last.feedback.status, 'ready');
  assert.equal(creations.length, 1);
});

test('a replacement attempt ignores both late creation and late status responses', async () => {
  const firstCreate = deferred();
  const secondCreate = deferred();
  let count = 0;
  create = () => (++count === 1 ? firstCreate.promise : secondCreate.promise);
  await render();
  await submit();
  await submit();
  await settle(secondCreate, { submission: row('new'), token: 'new-token' });
  const newWait = calls[0];
  await settle(firstCreate, { submission: row('old'), token: 'old-token' });
  assert.equal(last.result.submission_id, 'new');
  assert.equal(calls.length, 1);
  create = async () => ({ submission: row('newest'), token: 'newest-token' });
  await render();
  await submit();
  assert.equal(newWait.signal.aborted, true);
  await settle(newWait, row('new', 'accepted', 100));
  assert.equal(last.result.submission_id, 'newest');
  assert.equal(last.feedback.status, 'loading');
  await settle(calls[1], row('newest', 'compile_error', 100));
  assert.equal(last.result.status, 'compile_error');
  assert.equal(last.feedback.status, 'ready');
});

test('account scope isolates jobs and unmount cancels the current request', async () => {
  await submit();
  scope = 'contest:problem-a:account-b';
  await render();
  assert.equal(calls[0].signal.aborted, true);
  assert.equal(last.result, null);
  assert.equal(last.feedback.status, 'idle');
  await submit();
  await act(async () => root.unmount());
  assert.equal(calls[1].signal.aborted, true);
  root = createRoot(host);
});

test('access errors stop polling, show an error and allow a fresh attempt', async () => {
  await submit();
  await settle(
    calls[0],
    new ApiClientError(403, 'permission_denied', 'denied'),
    true,
  );
  assert.equal(last.feedback.status, 'error');
  assert.equal(last.isPending, false);
  assert.doesNotMatch(host.textContent, /완료되었습니다/);
  assert.equal(intervals.size, 0);
  await submit();
  await settle(calls[1], row('job-2', 'accepted', 100));
  assert.equal(last.feedback.status, 'ready');
});

test('creation errors preserve the draft retry path and terminal create responses finish immediately', async () => {
  create = async () => {
    throw new Error('create failed');
  };
  await render();
  await submit();
  assert.equal(last.feedback.status, 'error');
  assert.equal(last.isPending, false);
  assert.equal(errors.length, 1);
  create = async () => ({ submission: row('done', 'accepted', 100) });
  await render();
  await submit();
  assert.equal(last.feedback.status, 'ready');
  assert.equal(calls.length, 0);
});

test('the contest page keeps its active mock job when an account obtains its participant session', async () => {
  const passChildren = ({ children }) => h(React.Fragment, null, children);
  const nothing = () => null;
  const defaultMock = (component) => ({ __esModule: true, default: component });
  const contest = {
    contest_id: 'contest',
    title: '모의채점 대회',
    mock_judging_enabled: true,
    allowed_languages: ['cpp17', 'python311'],
  };
  const division = { division_id: 'division', name: '일반부' };
  const participantContest = {
    contest,
    division,
    member: { email: 'member@example.test' },
    team: { participant_team_id: 'team-id', team_name: 'Different team name' },
  };
  const participant = {
    ...participantContest,
    contestId: 'contest',
    accessToken: 'participant-token',
  };
  const problem = {
    problem_id: 'problem-a',
    division_id: 'division',
    problem_code: 'A',
    title: '문제 A',
    allowed_languages: ['cpp17', 'python311'],
  };
  let activeParticipantSession = null;
  let panel;
  let navigatePage;
  const nextProblem = deferred();
  function RouteControl() {
    navigatePage = useNavigate();
    return null;
  }
  Object.assign(pageMocks, {
    '@zoj/problem-workspace-ui': {
      resolveDraftLanguage:
        require('@zoj/problem-workspace-ui').resolveDraftLanguage,
      StatementFontSizeProvider: passChildren,
      WorkspaceFontSizeControl: nothing,
      ResizableProblemWorkspace: ({ editor }) => editor,
    },
    '@/components/common/PageLayout': { PageHeading: nothing },
    '@/utils/Icons': { SvgIcon: nothing },
    '@/components/contest/ContestPageShell': defaultMock(({ children }) =>
      children({ contest, divisions: [division] }),
    ),
    '@/components/contest/ContestPageFrame': defaultMock(passChildren),
    '@/components/contest/ContestPageNavigation': defaultMock(nothing),
    '@/components/contest/problem/ProblemSidebar': {
      ...defaultMock(nothing),
      ProblemMenuButton: nothing,
    },
    '@/components/contest/problem/ProblemNavigationPills': defaultMock(nothing),
    '@/components/contest/problem/ProblemStatementPanel': defaultMock(nothing),
    '@/components/contest/problem/ProblemEditorialPanel': defaultMock(nothing),
    '@/components/contest/submissions/SubmissionScoreDetails':
      defaultMock(nothing),
    '@/components/contest/problem/ProblemSubmitPanel': defaultMock((props) => {
      panel = props;
      return h(
        'section',
        { 'data-mock-submit': true },
        h('p', null, props.message),
        props.footer,
      );
    }),
    '@/domains/contestAdministration/logic': {
      contestAccessPhase: () => 'ended',
      contestResourceAccess: (_contest, resource) =>
        resource === 'problem' ? 'participants' : 'public',
      canViewContestResource: () => true,
      contestResourceAccessMessage: () => '',
    },
    '@/domains/contestRuntime/useContestParticipantSession': {
      useContestParticipantSession: () => ({
        activeParticipantSession,
        generalSession: {
          accessToken: 'general-token',
          account: { email: 'member@example.test' },
        },
        participantContest,
        ensureParticipantSession: async () => participant,
        isPreview: false,
        problemRestriction: 'none',
      }),
    },
    '@/domains/problemManagement/api': {
      getContestProblem: async (_contestId, id) =>
        id === 'problem-b' ? nextProblem.promise : problem,
      getContestProblemAssets: async () => [],
      getContestProblems: async () => [problem],
      getDivisionProblems: async () => [problem],
    },
    '@/domains/submissionScoreboard/languagePreference': {
      effectiveJudgeLanguages: () => ['cpp17', 'python311'],
      isJudgeLanguage: (language) => ['cpp17', 'python311'].includes(language),
      loadLastJudgeLanguage: () => 'cpp17',
      saveLastJudgeLanguage: nothing,
    },
    '@/shared/hooks/useFrontendUpdateBlocker': {
      useFrontendUpdateBlocker: nothing,
    },
    '@/shared/ui/Select': defaultMock(nothing),
    '@/shared/ui/PageNotice': defaultMock(({ message }) =>
      h('p', null, message),
    ),
    '@/shared/ui/ProgressMotion': {
      MotionProgress: nothing,
      MotionProgressText: ({ text }) => h('span', null, text),
      ResultTransition: passChildren,
    },
  });
  const Page = source('pages/contest/ContestProblemDetailPage.tsx').default;
  async function renderPage() {
    await act(async () => {
      root.render(
        h(
          QueryClientProvider,
          { client },
          h(
            MemoryRouter,
            { initialEntries: ['/contests/contest/problems/problem-a/submit'] },
            h(RouteControl),
            h(
              Routes,
              null,
              h(Route, {
                path: '/contests/:contestId/problems/:problemId/:problemView',
                element: h(Page),
              }),
            ),
          ),
        ),
      );
    });
    await flush();
  }
  await renderPage();
  assert.ok(panel);
  await act(async () => panel.onSourceCodeChange('int main(){}'));
  await act(async () => panel.onSubmit());
  await flush();
  const creation = calls.find((call) => call.method === 'POST');
  assert.ok(creation);
  assert.equal(panel.messageStatus, 'loading');

  // queryKeys uses team ID before restoration and team name afterwards.
  // Both identities still belong to the same signed-in account and draft.
  activeParticipantSession = participant;
  await renderPage();
  assert.equal(panel.messageStatus, 'loading');
  await settle(creation, row('session-scope-job'));
  const wait = calls.find((call) => call.url.includes('/status:wait'));
  assert.ok(wait, 'the restored session must not orphan the created mock job');
  assert.equal(panel.isSubmitting, true);
  await settle(wait, row('session-scope-job', 'accepted', 100));
  assert.equal(panel.messageStatus, 'ready');
  assert.equal(panel.message, '모의채점이 완료되었습니다.');
  assert.match(host.textContent, /맞았습니다/);

  // B has only a stale language. Its first edit should pin the new choice.
  const draftB = 'zoj.codeDraft.contest%3Acontest.problem%3Aproblem-b';
  window.localStorage.setItem(
    draftB,
    JSON.stringify({ language: 'cpp17', sourceCode: '' }),
  );
  await act(async () => panel.onLanguageChange('python311'));

  // The app keeps previous query data globally. A delayed B fetch must not
  // expose A's editor/submit action under B's route while its data is loading.
  const postsBeforeSwitch = calls.filter(
    (call) => call.method === 'POST',
  ).length;
  await act(async () =>
    navigatePage('/contests/contest/problems/problem-b/submit'),
  );
  await flush();
  assert.equal(host.querySelector('[data-mock-submit]'), null);
  assert.match(host.textContent, /문제를 불러오는 중/);
  assert.equal(
    calls.filter((call) => call.method === 'POST').length,
    postsBeforeSwitch,
  );
  await settle(nextProblem, {
    ...problem,
    problem_id: 'problem-b',
    problem_code: 'B',
    title: '문제 B',
  });
  assert.equal(panel.problemCode, 'B');
  assert.equal(panel.language, 'python311');
  await act(async () => panel.onSourceCodeChange('print(1)'));
  assert.equal(panel.language, 'python311');
  assert.equal(JSON.parse(window.localStorage.getItem(draftB)).language, 'python311');
  await act(async () => panel.onSubmit());
  await flush();
  const newCreation = calls.filter((call) => call.method === 'POST').at(-1);
  assert.equal(
    newCreation.url,
    '/contests/contest/problems/problem-b/mock-submissions',
  );
  await settle(newCreation, {
    ...row('problem-b-result', 'accepted', 100),
    problem_id: 'problem-b',
  });
});
