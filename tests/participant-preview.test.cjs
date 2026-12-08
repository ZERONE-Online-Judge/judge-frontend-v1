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
global.Event = dom.window.Event;
global.IS_REACT_ACT_ENVIRONMENT = true;
global.ResizeObserver = class {
  observe() {}
  disconnect() {}
};
const React = require('react');
const { act } = React;
const h = React.createElement;
const { createRoot } = require('react-dom/client');
const {
  MemoryRouter,
  Routes,
  Route,
  useLocation,
} = require('react-router-dom');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
let state, calls, serverDivision, rejectOptions, savedSession, currentPath;
let notices, questions, notificationItems;
let publicContest, publicContestError, problemRestriction, problemReadError;
const listeners = new Set();
const division = (id) => ({
  division_id: id,
  code: id,
  name: id === 'a' ? '일반부' : '고등부',
  description: '',
});
const contest = {
  contest_id: 'contest',
  title: '예정된 검수 대회',
  organization_name: 'ZOJ',
  overview: '',
  status: 'scheduled',
  start_at: '2099-01-01T01:00:00Z',
  freeze_at: '2099-01-01T04:00:00Z',
  end_at: '2099-01-01T05:00:00Z',
  problem_access_after_end: 'private',
  submission_access_after_end: 'private',
  scoreboard_access_after_end: 'private',
  board_access_after_end: 'participants',
  notice_access_after_end: 'public',
  emergency_notice: '긴급 공지 확인',
};
const problem = {
  problem_id: 'problem',
  contest_id: 'contest',
  division_id: 'a',
  problem_code: 'A',
  title: '합 구하기',
  statement: '두 수를 더하세요.',
  editorial: '',
  time_limit_ms: 1000,
  memory_limit_mb: 256,
  display_order: 1,
};
function previewSession(id = 'a') {
  return {
    accessToken: 'general-token',
    isPreview: true,
    contestId: 'contest',
    member: { name: '점검자', email: 'preview@example.test' },
    team: { team_name: '점검자 미리보기' },
    division: division(id),
  };
}
function setState(patch) {
  state = { ...state, ...patch };
  for (const notify of listeners) notify();
}
function useSessionStore(selector) {
  return React.useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => selector(state),
  );
}
useSessionStore.getState = () => state;
async function apiRequest(url, token, init) {
  calls.push({
    url,
    token,
    body: init?.body ? JSON.parse(init.body) : undefined,
  });
  if (url.endsWith('/participant-preview')) {
    if (rejectOptions) throw new Error('권한 없음');
    return {
      contest,
      divisions: [division('a'), division('b')],
      selected_division_id: serverDivision,
    };
  }
  if (url.endsWith('/participant-preview-session')) {
    serverDivision = JSON.parse(init.body).division_id;
    const next = previewSession(serverDivision);
    return {
      access_token: token,
      is_preview: true,
      team: next.team,
      member: next.member,
      division: next.division,
    };
  }
  if (url === '/public/contests/contest') {
    if (publicContestError) throw publicContestError;
    return {
      contest: publicContest,
      divisions: [division('a'), division('b')],
      problem_restriction: problemRestriction,
    };
  }
  if (url.includes('/problems') && init?.method === 'POST')
    return {
      submission_id: 'submission',
      problem_id: 'problem',
      status: 'accepted',
    };
  if (url.endsWith('/problems/problem/assets')) return [];
  if (url.endsWith('/problems/problem')) {
    if (problemReadError) throw problemReadError;
    return problem;
  }
  if (url.endsWith('/problems'))
    return [{ ...problem, division_id: serverDivision || 'a' }];
  if (url.endsWith('/boards') && init?.method === 'POST') {
    const question = {
      contest_question_id: 'preview-question',
      ...JSON.parse(init.body),
      author_name: '점검자',
      author_email: 'preview@example.test',
      answers: [],
      created_at: new Date().toISOString(),
    };
    questions.unshift(question);
    return question;
  }
  if (url.endsWith('/answers') && init?.method === 'POST') {
    const answer = {
      contest_answer_id: 'reply',
      ...JSON.parse(init.body),
      created_by_role: 'participant',
      created_by_name: '점검자',
      created_at: new Date().toISOString(),
    };
    const questionId = url.split('/boards/')[1].split('/')[0];
    questions
      .find((question) => question.contest_question_id === questionId)
      .answers.push(answer);
    return answer;
  }
  if (url.startsWith('/notifications'))
    return {
      items: notificationItems,
      next_offset: null,
      unread_count: notificationItems.filter((item) => !item.read_at).length,
      total_count: notificationItems.length,
    };
  if (url.endsWith('/notices')) return global.structuredClone(notices);
  if (url.endsWith('/boards')) return global.structuredClone(questions);
  if (url.startsWith('/contests/contest/submissions')) return [];
  throw new Error(`Unexpected API ${url}`);
}
const mocks = {
  '@/domains/identityAccess/sessionStore': { useSessionStore },
  '@/domains/identityAccess/useRefreshGeneralSession': {
    useRefreshGeneralSession: () => false,
  },
  '@/domains/identityAccess/queryIdentity': {
    tokenQueryIdentity: () => 'preview-identity',
  },
  '@/domains/identityAccess/sessionStorage': {
    PARTICIPANT_PREVIEW_MODE_KEY: 'zoj.participantPreviewMode',
    saveParticipantSession: (next) => {
      savedSession = next;
    },
  },
  '@/domains/identityAccess/api': {
    getGeneralMe: async () => state.generalSession,
  },
  '@/shared/api/client': {
    apiRequest,
    apiPageRequest: async (...args) => ({
      data: await apiRequest(...args),
      page: {},
    }),
    API_BASE_URL: '/api',
  },
  '@/shared/unsaved/useUnsavedForm': {
    default: () => ({ formProps: {}, confirm: (callback) => callback() }),
  },
  '@/shared/unsaved/UnsavedChangesContext': {
    useUnsavedNavigation: () => ({
      confirmTransition: (callback) => callback(),
    }),
  },
  '@/utils/Icons': { SvgIcon: () => null },
  '@/shared/ui/MarkdownPreview': {
    default: ({ statement }) => h('p', null, statement),
  },
  '@/shared/ui/CodeEditor': {
    default: ({ value, onChange }) =>
      h('textarea', {
        'aria-label': '제출 코드',
        value,
        onChange: (event) => onChange(event.target.value),
      }),
  },
  '@/components/contest/problem/ProblemStatementPanel': {
    default: ({ problem }) => h('article', null, problem.statement),
  },
  '@/components/contest/problem/ProblemEditorialPanel': { default: () => null },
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
    if (id.startsWith('.')) {
      const dependency = ['.ts', '.tsx']
        .map((extension) =>
          path.resolve(path.dirname(filename), id + extension),
        )
        .find((file) => fs.existsSync(file));
      if (dependency)
        return source(
          path.relative(path.resolve(__dirname, '../src'), dependency),
        );
    }
    return id.startsWith('@/')
      ? source(
          ['.ts', '.tsx']
            .map((ext) => id.slice(2) + ext)
            .find((file) =>
              fs.existsSync(path.resolve(__dirname, '../src', file)),
            ),
        )
      : native(id);
  };
  cache.set(filename, loaded);
  loaded._compile(
    ts.transpileModule(
      fs
        .readFileSync(filename, 'utf8')
        .replaceAll('import.meta.env.VITE_LSP_ENABLED', "'false'"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    filename,
  );
  return loaded.exports;
}
const Shell = source('components/contest/ContestPageShell.tsx').default;
const Navigation = source(
  'components/contest/ContestPageNavigation.tsx',
).default;
const Problems = source('pages/contest/ContestProblemsPage.tsx').default;
const Detail = source('pages/contest/ContestProblemDetailPage.tsx').default;
const { ApiClientError } = source('shared/api/errors.ts');
const { getFrontendUpdateSafety } = source(
  'shared/lib/frontendUpdateSafety.ts',
);
const Board = source('pages/contest/ContestBoardPage.tsx').default;
const Notifications = source(
  'components/layout/HeaderNotifications.tsx',
).default;
const RoleSelector = source(
  'components/operator/ContestRoleSelector.tsx',
).default;
const { contestRoleTitle, contestRoleTitleForScopes } = source(
  'domains/identityAccess/contestRoles.ts',
);
const { hasParticipantPreviewAccess } = source(
  'domains/identityAccess/participantPreview.ts',
);
function Home() {
  return h(Shell, null, (detail) =>
    h(Navigation, { contest: detail.contest, contestId: 'contest' }),
  );
}
function Observer() {
  currentPath = useLocation().pathname;
  return null;
}
let root, container, client;
beforeEach(() => {
  state = {
    generalSession: {
      accessToken: 'general-token',
      account: { email: 'preview@example.test', display_name: '점검자' },
      participantContests: [],
      operatorContests: [
        { contest, scopes: ['contest.view', 'contest.participant.preview'] },
      ],
    },
    participantSession: null,
    setParticipantSession: (next) => setState({ participantSession: next }),
    setGeneralSession: (next) => setState({ generalSession: next }),
  };
  calls = [];
  publicContest = contest;
  publicContestError = undefined;
  problemRestriction = undefined;
  problemReadError = undefined;
  serverDivision = null;
  rejectOptions = false;
  savedSession = null;
  notificationItems = [];
  notices = [];
  questions = [];
  document.body.innerHTML = '';
  window.localStorage.clear();
  window.sessionStorage.clear();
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
async function flush() {
  await act(
    async () => new Promise((resolve) => global.setTimeout(resolve, 10)),
  );
}
async function render(
  url = '/contests/contest?preview=1',
  showNotifications = false,
) {
  await act(async () =>
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { initialEntries: [url] },
          h(Observer),
          showNotifications ? h(Notifications) : null,
          h(
            Routes,
            null,
            h(Route, { path: '/contests/:contestId', element: h(Home) }),
            h(Route, {
              path: '/contests/:contestId/problems',
              element: h(Problems),
            }),
            h(Route, {
              path: '/contests/:contestId/problems/:problemId/:problemView',
              element: h(Detail),
            }),
            h(Route, { path: '/contests/:contestId/board', element: h(Board) }),
            h(Route, {
              path: '/contests/:contestId/submissions',
              element: h('p', null, '참가자 채점현황'),
            }),
          ),
        ),
      ),
    ),
  );
  await flush();
  // Preview/public data enables the detail queries in a later render.
  let settled = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const idle =
      client.isFetching({
        predicate: (query) =>
          [
            'public-contest',
            'participant-preview',
            'contest-problem',
            'contest-problems',
            'contest-problem-assets',
          ].includes(query.queryKey[0]),
      }) === 0;
    if (settled && idle) return;
    settled = idle;
    await flush();
  }
  assert.fail('Initial participant queries did not settle');
}
function button(text) {
  return [...container.querySelectorAll('button')].find(
    (item) => item.textContent.trim() === text,
  );
}
async function click(element) {
  assert.ok(element);
  await act(async () => element.click());
  await flush();
}
async function waitForElement(selector) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const element = container.querySelector(selector);
    if (element) return element;
    await flush();
  }
  assert.fail(`Element did not appear: ${selector}`);
}
async function input(element, value) {
  assert.ok(element);
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(element),
      'value',
    ).set.call(element, value);
    element.dispatchEvent(
      new dom.window.Event(element.tagName === 'SELECT' ? 'change' : 'input', {
        bubbles: true,
      }),
    );
  });
  await flush();
}

test('preview combines with operator roles and masters can open it explicitly', async () => {
  function Fixture() {
    const [roles, setRoles] = React.useState([
      'problem_author',
      'audit_viewer',
    ]);
    return h(RoleSelector, {
      canAssignMaster: true,
      value: roles,
      onChange: setRoles,
    });
  }
  await act(async () => root.render(h(Fixture)));
  const role = (text) =>
    [...container.querySelectorAll('label')]
      .find((item) => item.textContent.includes(text))
      .querySelector('input');
  await click(role('참가자 미리보기'));
  assert.equal(role('출제진').checked, true);
  assert.equal(role('참가자 미리보기').checked, true);
  await click(role('공지 작성'));
  assert.equal(role('참가자 미리보기').checked, true);
  assert.equal(contestRoleTitle(['participant_preview']), '운영진');
  assert.equal(
    contestRoleTitleForScopes(['contest.participant.preview']),
    '운영진',
  );
  assert.equal(
    hasParticipantPreviewAccess(
      {
        ...state.generalSession,
        operatorContests: [{ contest, scopes: ['contest.*'] }],
      },
      'contest',
    ),
    true,
  );
});

test('a preview permission alone does not switch a normal contest page into preview', async () => {
  await render('/contests/contest');
  assert.equal(
    calls.some((call) => call.url.endsWith('/participant-preview')),
    false,
  );
  assert.equal(
    calls.some((call) => call.url === '/public/contests/contest'),
    true,
  );
});

test('live team or member restrictions remove the editor and cached statement without ending the participant session', async () => {
  const now = Date.now();
  publicContest = {
    ...contest,
    status: 'running',
    start_at: new Date(now - 60_000).toISOString(),
    freeze_at: new Date(now + 3_600_000).toISOString(),
    end_at: new Date(now + 7_200_000).toISOString(),
  };
  const participant = {
    ...previewSession(),
    accessToken: 'participant-token',
    isPreview: false,
  };
  setState({ participantSession: participant });
  problemRestriction = 'none';
  await render('/contests/contest/problems/problem/combined');
  assert.match(
    (await waitForElement('article')).textContent,
    /두 수를 더하세요/,
  );
  assert.ok(await waitForElement('textarea[aria-label="제출 코드"]'));

  const updateRestriction = async (next) => {
    problemRestriction = next;
    await act(async () => {
      await client.refetchQueries({ queryKey: ['public-contest', 'contest'] });
    });
    await flush();
  };
  await updateRestriction('submit_only');
  assert.match(container.textContent, /코드 제출이 제한되었습니다/);
  assert.match(
    container.querySelector('article').textContent,
    /두 수를 더하세요/,
  );
  assert.equal(
    container.querySelector('textarea[aria-label="제출 코드"]'),
    null,
  );

  await updateRestriction('view_and_submit');
  assert.match(container.textContent, /문제 열람과 제출이 제한되었습니다/);
  assert.doesNotMatch(container.textContent, /두 수를 더하세요/);
  assert.ok(button('문제집').disabled);
  assert.ok(container.querySelector('a[href="/contests/contest/board"]'));
  assert.equal(state.participantSession, participant);

  await updateRestriction('none');
  assert.match(
    (await waitForElement('article')).textContent,
    /두 수를 더하세요/,
  );
  assert.ok(await waitForElement('textarea[aria-label="제출 코드"]'));
  assert.equal(state.participantSession, participant);
});

function enrollWithStoredProblemRestriction(restriction) {
  const participantSession = {
    ...previewSession(),
    accessToken: 'participant-token',
    isPreview: false,
    problemRestriction: restriction,
  };
  setState({ participantSession });
  return participantSession;
}

test('stored problem restrictions expire at the scheduled end in an open tab', async (t) => {
  const endDelay = 7_500;
  let now = Date.now();
  const endsAt = now + endDelay;
  const windowTimeout = window.setTimeout.bind(window);
  let reachEnd;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(window, 'setTimeout', (callback, delay, ...args) => {
    if (delay === endDelay) {
      reachEnd = callback;
      return 0;
    }
    return windowTimeout(callback, delay, ...args);
  });
  publicContest = {
    ...contest,
    status: 'running',
    start_at: new Date(now - 60_000).toISOString(),
    end_at: new Date(endsAt).toISOString(),
    problem_access_after_end: 'participants',
  };
  const participant = enrollWithStoredProblemRestriction('view_and_submit');
  problemRestriction = 'view_and_submit';
  await render('/contests/contest/problems/problem/combined');
  assert.match(container.textContent, /문제 열람과 제출이 제한되었습니다/);
  assert.ok(button('문제집').disabled);
  assert.equal(container.querySelector('article'), null);
  assert.equal(typeof reachEnd, 'function');
  const overviewReads = calls.filter(
    ({ url }) => url === '/public/contests/contest',
  ).length;

  // The API can keep returning the same status and restriction until the next poll.
  now = endsAt;
  await act(async () => reachEnd());
  assert.match(
    (await waitForElement('article')).textContent,
    /두 수를 더하세요/,
  );
  assert.ok(container.querySelector('a[href="/contests/contest/problems"]'));
  assert.doesNotMatch(
    container.textContent,
    /문제 열람과 제출이 제한되었습니다/,
  );
  assert.equal(button('제출하기'), undefined);
  assert.equal(state.participantSession, participant);
  assert.equal(
    calls.filter(({ url }) => url === '/public/contests/contest').length,
    overviewReads,
  );
});

test('an archived detail fetch does not reuse a live problem restriction error', async () => {
  const now = Date.now();
  publicContest = {
    ...contest,
    status: 'running',
    start_at: new Date(now - 60_000).toISOString(),
    end_at: new Date(now + 60_000).toISOString(),
    problem_access_after_end: 'public',
  };
  enrollWithStoredProblemRestriction('none');
  problemReadError = new ApiClientError(
    403,
    'participant_problem_view_restricted',
    '문제 열람 제한',
  );
  await render('/contests/contest/problems/problem/combined');
  assert.match(container.textContent, /문제 열람과 제출이 제한되었습니다/);
  assert.equal(container.querySelector('article'), null);

  publicContest = { ...publicContest, status: 'archived' };
  problemReadError = undefined;
  await act(async () => {
    await client.refetchQueries({ queryKey: ['public-contest', 'contest'] });
  });
  assert.match(
    (await waitForElement('article')).textContent,
    /두 수를 더하세요/,
  );
  assert.equal(
    calls.filter(({ url }) => url.endsWith('/problems/problem')).length,
    2,
  );
});

test('an archived contest keeps its private problem policy after restrictions expire', async () => {
  publicContest = { ...contest, status: 'archived' };
  enrollWithStoredProblemRestriction('view_and_submit');
  problemRestriction = 'view_and_submit';
  await render('/contests/contest/problems/problem/combined');
  assert.match(
    container.textContent,
    /문제집은 대회 설정에서 종료 후 비공개로 설정되어 있습니다/,
  );
  assert.doesNotMatch(
    container.textContent,
    /문제 열람과 제출이 제한되었습니다/,
  );
  assert.equal(container.querySelector('article'), null);
  assert.equal(
    calls.some(({ url }) => url.includes('/problems')),
    false,
  );
});

test('ended contests retain practice judging and prefer the signed-in account token', async () => {
  publicContest = {
    ...contest,
    status: 'ended',
    problem_access_after_end: 'participants',
    mock_judging_enabled: true,
  };
  enrollWithStoredProblemRestriction('submit_only');
  // Simulate a pre-expiry participant session even when the overview no longer reports a limit.
  await render('/contests/contest/problems/problem/combined');
  const editor = await waitForElement('textarea[aria-label="제출 코드"]');
  assert.doesNotMatch(container.textContent, /코드 제출이 제한되었습니다/);
  assert.equal(button('제출하기'), undefined);
  await input(editor, 'int main() {}');
  await click(button('모의채점 실행'));
  assert.ok(
    calls.some(
      ({ url, token, body }) =>
        url.endsWith('/mock-submissions') &&
        token === 'general-token' &&
        body?.source_code === 'int main() {}',
    ),
  );
});

for (const [withdrawn, text] of [
  [false, /대회 접근이 차단되었습니다/],
  [true, /소속 팀이 기권했습니다/],
]) {
  test(`an ended contest preserves ${withdrawn ? 'withdrawal' : 'access blocks'}`, async () => {
    publicContest = { ...contest, status: 'ended' };
    enrollWithStoredProblemRestriction('view_and_submit');
    publicContestError = new ApiClientError(
      403,
      'participant_access_blocked',
      '대회 접근이 차단되었습니다',
      undefined,
      { withdrawn },
    );
    await render('/contests/contest/problems/problem/combined');
    assert.match(container.textContent, text);
    assert.equal(container.querySelector('article'), null);
    assert.equal(
      calls.some(({ url }) => url.includes('/problems')),
      false,
    );
  });
}

test('private scheduled contest starts preview through division selection then uses actual participant problems API', async () => {
  await render();
  assert.equal(
    calls.some((call) => call.url === '/public/contests/contest'),
    false,
  );
  assert.equal(container.querySelector('nav'), null);
  await input(container.querySelector('select'), 'b');
  await click(button('미리보기 시작'));
  assert.equal(savedSession.isPreview, true);
  assert.equal(savedSession.division.division_id, 'b');
  await click(container.querySelector('a[href="/contests/contest/problems"]'));
  assert.equal(
    (await waitForElement('.zoj-problem-title-link')).textContent,
    '합 구하기',
  );
  assert.ok(
    calls.some(
      (call) =>
        call.url === '/contests/contest/divisions/b/problems' &&
        call.token === 'general-token',
    ),
  );
  assert.equal(
    calls.some((call) => call.url.startsWith('/operator/')),
    false,
  );
});

test('selected preview can submit code before start using the ordinary participant submission endpoint', async () => {
  state.participantSession = previewSession();
  serverDivision = 'a';
  await render('/contests/contest/problems/problem/submit?preview=1');
  await input(
    await waitForElement('select[aria-label="제출 언어"]'),
    'python311',
  );
  await input(
    await waitForElement('textarea[aria-label="제출 코드"]'),
    'print(3)',
  );
  await click(button('제출하기'));
  assert.ok(
    calls.some(
      (call) =>
        call.url === '/contests/contest/problems/problem/submissions' &&
        call.body.source_code === 'print(3)' &&
        call.token === 'general-token',
    ),
  );
  assert.equal(currentPath, '/contests/contest/submissions');
});

test('an unsaved code draft stays protected after hiding the submit panel when storage is unavailable', async () => {
  state.participantSession = previewSession();
  serverDivision = 'a';
  const nativeSetItem = window.Storage.prototype.setItem;
  window.Storage.prototype.setItem = () => {
    throw new Error('Synthetic storage unavailable');
  };
  try {
    await render('/contests/contest/problems/problem/submit?preview=1');
    const editor = await waitForElement('textarea[aria-label="제출 코드"]');
    await input(editor, 'print("keep this draft")');
    assert.ok(getFrontendUpdateSafety().drafts > 0);
    await click(container.querySelector('a[href*="/statement"]'));
    assert.equal(editor.closest('.zoj-workspace-code')?.hidden, true);
    assert.equal(editor.value, 'print("keep this draft")');
    assert.ok(
      getFrontendUpdateSafety().drafts > 0,
      'The draft stays protected while its mounted editor is hidden',
    );
    await click(container.querySelector('a[href*="/submit"]'));
    assert.equal(editor.closest('.zoj-workspace-code')?.hidden, false);
    assert.equal(
      (await waitForElement('textarea[aria-label="제출 코드"]')).value,
      'print("keep this draft")',
    );
  } finally {
    window.Storage.prototype.setItem = nativeSetItem;
  }
});

test('selected preview can post a question through the actual participant board', async () => {
  state.participantSession = previewSession();
  serverDivision = 'a';
  await render('/contests/contest/board?preview=1');
  await click(button('질문하기'));
  await input(
    container.querySelector('input[placeholder="제목을 입력하세요."]'),
    '미리보기 질문',
  );
  await input(
    container.querySelector('textarea[placeholder="질문 내용을 입력하세요."]'),
    '이 입력을 확인해 주세요.',
  );
  await click(button('등록'));
  assert.ok(
    calls.some(
      (call) =>
        call.url === '/contests/contest/boards' &&
        call.body?.title === '미리보기 질문' &&
        call.token === 'general-token',
    ),
  );
});

test('local preview without a matching server selection must be restarted before pages are shown', async () => {
  state.participantSession = previewSession();
  client.setQueryData(['participant-preview', 'contest', 'preview-identity'], {
    contest,
    divisions: [division('a')],
    selected_division_id: 'a',
  });
  await render('/contests/contest/problems?preview=1');
  assert.ok(button('미리보기 시작'));
  assert.equal(button('미리보기 시작').disabled, false);
  assert.equal(
    calls.some((call) => call.url.endsWith('/problems')),
    false,
  );
  await click(button('미리보기 시작'));
  assert.equal(serverDivision, 'a');
});

test('server preview denial hides participant content even with a saved local session', async () => {
  state.participantSession = previewSession();
  serverDivision = 'a';
  rejectOptions = true;
  await render('/contests/contest/problems?preview=1');
  assert.equal(
    calls.some((call) => call.url.endsWith('/problems')),
    false,
  );
  assert.ok(
    container.textContent.includes('미리보기 권한을 확인하지 못했습니다.'),
  );
});

test('preview displays the same dismissible emergency notice as normal participant pages', async () => {
  state.participantSession = previewSession();
  serverDivision = 'a';
  await render();
  assert.ok(container.textContent.includes('긴급 공지 확인'));
  await click(container.querySelector('button[aria-label="긴급공지 닫기"]'));
  assert.equal(container.textContent.includes('긴급 공지 확인'), false);
});

test('preview keeps the account inbox independent of division selection and does not poll judging sources', async () => {
  state.participantSession = previewSession();
  await render('/contests/contest?preview=1', true);
  assert.ok(
    calls.some(
      (call) => call.url === '/notifications' && call.token === 'general-token',
    ),
  );
  assert.equal(
    calls.some(
      (call) =>
        call.url.startsWith('/contests/') &&
        ['/notices', '/boards', '/submissions?limit=10'].some((suffix) =>
          call.url.endsWith(suffix),
        ),
    ),
    false,
  );
  await click(button('미리보기 시작'));
  await flush();
  assert.equal(
    calls.some((call) => call.url.endsWith('/submissions?limit=10')),
    false,
  );
});

test('active preview shows its own server account inbox without creating participant source alerts', async () => {
  state.participantSession = previewSession();
  serverDivision = 'a';
  notificationItems = ['notice', 'answer'].map((type) => ({
    notification_id: type,
    notification_type: type,
    contest_id: 'other-contest',
    contest_title: '내가 참가한 대회',
    title: type === 'notice' ? '새 대회 공지' : '내 질문 답변',
    body: '서버에 저장된 개인 알림',
    href: '/contests/other-contest/board',
    created_at: new Date().toISOString(),
    read_at: null,
    dismissed_at: null,
  }));
  await render('/contests/contest?preview=1', true);
  await flush();
  assert.ok(container.textContent.includes('새 대회 공지'));
  assert.ok(container.textContent.includes('내 질문 답변'));
  assert.equal(state.generalSession.participantContests.length, 0);
  assert.equal(window.localStorage.getItem('zoj.headerNotifications.v1'), null);
});

test('ordinary participants retain the pre-start navigation and problem lock', async () => {
  state.generalSession.operatorContests = [];
  state.generalSession.participantContests = [
    {
      contest,
      division: division('a'),
      team: { participant_team_id: 'team' },
      member: { email: 'preview@example.test' },
    },
  ];
  state.participantSession = { ...previewSession(), isPreview: false };
  await render('/contests/contest/problems');
  assert.equal(
    calls.some((call) => call.url.endsWith('/problems')),
    false,
  );
  assert.equal(button('문제집').disabled, true);
  assert.equal(container.textContent.includes('참가자 미리보기'), false);
});

test('question form keeps drafts on cancel, validates content and posts private questions', async () => {
  state.participantSession = previewSession();
  serverDivision = 'a';
  await render('/contests/contest/board?preview=1');
  await click(button('질문하기'));
  assert.equal(
    document.activeElement,
    container.querySelector('input[placeholder="제목을 입력하세요."]'),
  );
  await click(button('등록'));
  assert.match(
    container.querySelector('[role="alert"]').textContent,
    /질문 제목을 입력/,
  );
  await input(
    container.querySelector('input[placeholder="제목을 입력하세요."]'),
    '비공개 질문',
  );
  await input(
    container.querySelector('textarea[placeholder="질문 내용을 입력하세요."]'),
    '내용을 확인해 주세요.',
  );
  await click(container.querySelector('input[value="private"]'));
  await click(button('취소'));
  await click(button('질문하기'));
  assert.equal(container.querySelector('input[value="private"]').checked, true);
  assert.equal(
    container.querySelector('textarea').value,
    '내용을 확인해 주세요.',
  );
  await click(button('등록'));
  assert.ok(
    calls.some(
      (call) =>
        call.url.endsWith('/boards') &&
        call.body?.visibility === 'private' &&
        call.body?.title === '비공개 질문',
    ),
  );
  assert.equal(container.querySelector('form[aria-label="질문 작성"]'), null);
  assert.equal(
    container
      .querySelector('.contest-board-row[aria-expanded="true"]')
      ?.textContent.includes('비공개 질문'),
    true,
  );
});

test('board distinguishes operator answers from follow-ups and preserves inline replies', async () => {
  state.participantSession = previewSession();
  serverDivision = 'a';
  questions = [
    {
      contest_question_id: 'q1',
      title: '공개 질문',
      body: '질문 본문',
      visibility: 'public',
      created_at: '2026-10-20T01:00:00Z',
      answers: [
        {
          contest_answer_id: 'a1',
          body: '추가 설명',
          created_by_role: 'participant',
          created_at: '2026-10-20T01:01:00Z',
        },
      ],
    },
  ];
  await render('/contests/contest/board?questionId=q1&preview=1');
  assert.match(
    container.querySelector('.contest-board-row').textContent,
    /답변 대기/,
  );
  assert.match(container.textContent, /질문 본문/);
  await input(
    container.querySelector('textarea[placeholder="댓글을 입력하세요."]'),
    '추가 문의입니다.',
  );
  await click(button('댓글 등록'));
  assert.ok(
    calls.some(
      (call) =>
        call.url.endsWith('/boards/q1/answers') &&
        call.body.body === '추가 문의입니다.',
    ),
  );
  assert.match(container.textContent, /추가 문의입니다./);
  assert.match(
    container.querySelector('.contest-board-row').textContent,
    /답변 대기/,
  );
  questions[0].answers.push({
    contest_answer_id: 'operator-answer',
    body: '운영진 답변',
    created_by_name: '운영자',
    created_by_role: 'operator',
    created_at: '2026-10-20T01:03:00Z',
  });
  await act(async () =>
    client.invalidateQueries({ queryKey: ['contest-questions', 'contest'] }),
  );
  await flush();
  assert.match(
    container.querySelector('.contest-board-row').textContent,
    /답변 완료/,
  );
  assert.match(
    container.querySelector('[data-operator="true"]').textContent,
    /운영진 답변/,
  );
});

test('notice deep links select announcements and closing or paging stays in announcements', async () => {
  state.participantSession = previewSession();
  serverDivision = 'a';
  notices = Array.from({ length: 6 }, (_, i) => ({
    contest_notice_id: `n${i}`,
    title: `공지 ${i}`,
    body: `공지 내용 ${i}`,
    pinned: false,
    emergency: false,
    published_at: `2026-10-20T01:0${i}:00Z`,
  }));
  await render('/contests/contest/board?noticeId=n0&preview=1');
  assert.match(
    container.querySelector('.contest-notice-body').textContent,
    /공지 내용 0/,
  );
  assert.equal(
    container.querySelector('.contest-board-pagination [aria-current="page"]')
      .textContent,
    '2',
  );
  await click(
    container.querySelector('.contest-board-row[aria-expanded="true"]'),
  );
  assert.equal(container.querySelector('.contest-notice-body'), null);
  assert.equal(
    container
      .querySelector('.contest-board-switch [aria-pressed="true"]')
      .textContent.includes('공지사항'),
    true,
  );
  await click(button('1'));
  assert.equal(
    container.querySelector('.contest-board-pagination [aria-current="page"]')
      .textContent,
    '1',
  );
});
