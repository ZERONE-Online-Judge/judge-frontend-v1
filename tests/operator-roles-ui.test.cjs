const { test, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://judge.test/',
  pretendToBeVisual: true,
});
dom.window.HTMLElement.prototype.scrollIntoView = () => {};
dom.window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
dom.window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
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
let session, operators, reads, creates, updates, removals, replacements;
let updateError, sessionClears, currentLocation, apiCalls;
let contestOverrides, settingsChanges, transfers, transferError;
let divisionCreates, transferWait, problemReads;
const mocks = {
  '@/shared/unsaved/useUnsavedForm': {
    default: () => ({ formProps: {}, confirm: (callback) => callback() }),
  },
  '@/utils/Icons': { SvgIcon: () => null },
  '@/domains/identityAccess/queryIdentity': {
    tokenQueryIdentity: (token) => token,
  },
  '@/domains/identityAccess/sessionStore': {
    useSessionStore: (selector) =>
      selector({
        generalSession: session,
        clearSessions: () => {
          sessionClears++;
          session = null;
        },
      }),
  },
  '@/shared/api/client': {
    apiRequest: async (url, token, init) => {
      apiCalls.push({ url, token, init });
      return {};
    },
  },
  '@/domains/contestAdministration/api': {
    createOperatorDivision: async (contestId, token, body) => {
      divisionCreates.push({ contestId, token, body });
      return { division_id: 'new-division', ...body };
    },
    getOperatorContestDashboard: async () => ({
      contest: {
        contest_id: 'contest',
        title: '권한 테스트',
        organization_name: 'ZOJ',
        overview: '',
        status: 'draft',
        start_at: '2026-10-01T01:00:00Z',
        end_at: '2026-10-01T06:00:00Z',
        freeze_at: '2026-10-01T05:00:00Z',
        ...contestOverrides,
      },
      divisions: [],
    }),
    updateContestSettings: async (contestId, token, body) => {
      settingsChanges.push({ contestId, token, body });
      contestOverrides = { ...contestOverrides, ...body };
      return {
        contest_id: 'contest',
        title: '권한 테스트',
        organization_name: 'ZOJ',
        overview: '',
        status: 'draft',
        start_at: '2026-10-01T01:00:00Z',
        end_at: '2026-10-01T06:00:00Z',
        freeze_at: '2026-10-01T05:00:00Z',
        ...contestOverrides,
      };
    },
    listContestOperators: async () => {
      reads++;
      return operators;
    },
    createContestOperator: async (contestId, token, body) => {
      creates.push({ contestId, token, body });
      return body;
    },
    updateContestOperator: async (contestId, email, token, body) => {
      updates.push({ contestId, email, token, body });
      if (updateError) throw updateError;
      const result = { ...body, email: body.email.trim().toLowerCase() };
      operators = operators.map((operator) =>
        operator.email === email ? { ...operator, ...result } : operator,
      );
      return result;
    },
    replaceContestOperatorAccount: async (contestId, email, token, body) => {
      replacements.push({ contestId, email, token, body });
      if (updateError) throw updateError;
      const result = {
        ...staff(body.email.trim().toLowerCase(), body.roles),
        display_name: 'Existing account',
      };
      operators = operators
        .filter((operator) => operator.email !== email)
        .concat(result);
      return result;
    },
    transferContestOwner: async (contestId, token, email) => {
      transfers.push({ contestId, token, email });
      if (transferWait) await transferWait;
      if (transferError) throw transferError;
      const changed = operators
        .filter(
          (operator) =>
            operator.contest_roles.contest.includes('owner') ||
            operator.email === email,
        )
        .map((operator) => ({
          ...operator,
          contest_roles: {
            contest: [operator.email === email ? 'owner' : 'master'],
          },
          contest_scopes: {
            contest:
              operator.email === email
                ? ['contest.*', 'contest.owner']
                : ['contest.*'],
          },
          protected_master_contests:
            operator.email === email ? ['contest'] : [],
        }));
      operators = operators.map(
        (operator) =>
          changed.find((item) => item.email === operator.email) ?? operator,
      );
      return changed;
    },
    removeContestOperator: async (contestId, email, token) => {
      removals.push({ contestId, email, token });
      return {};
    },
  },
  '@/domains/serviceCommunication/api': {
    listOperatorContestNotices: async () => [],
    listOperatorContestQuestions: async () => [],
  },
  '@/domains/problemManagement/api': {
    getOperatorProblems: async () => {
      problemReads++;
      return [];
    },
  },
  '@/domains/teamParticipation/api': { listParticipantTeams: async () => [] },
};
mocks['@/domains/identityAccess/sessionStore'].useSessionStore.getState =
  () => ({
    generalSession: session,
    setGeneralSession: (next) => {
      session = next;
    },
  });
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
    if (id.endsWith('/judgeCatalog.ts'))
      return require('../src/shared/judgeCatalog.ts');
    if (id.endsWith('.css')) return {};
    if (mocks[id]) return mocks[id];
    if (!id.startsWith('@/') && !id.startsWith('.')) return native(id);
    const relative = id.startsWith('@/')
      ? id.slice(2)
      : path.relative(
          path.resolve(__dirname, '../src'),
          path.resolve(path.dirname(filename), id),
        );
    return source(
      ['.ts', '.tsx']
        .map((ext) => relative + ext)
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
const OperatorsPage = source(
  'pages/operator/OperatorOperatorsPage.tsx',
).default;
const SettingsPage = source('pages/operator/OperatorSettingsPage.tsx').default;
const HomePage = source('pages/operator/OperatorHomePage.tsx').default;
const ParticipantsPage = source(
  'pages/operator/OperatorParticipantsPage.tsx',
).default;
const LoginPage = source('pages/auth/LoginPage.tsx').default;
const { ApiClientError } = source('shared/api/errors.ts');
const { updateContestOperator, replaceContestOperatorAccount } = source(
  'domains/contestAdministration/api.ts',
);
let root, container, client;
function setActor(scopes) {
  session = {
    account: { email: 'actor@example.test', display_name: '운영자' },
    operatorContests: [],
    operatorSession: {
      accessToken: 'staff-token',
      defaultRedirect: '/operator',
      staff: {
        email: 'actor@example.test',
        display_name: '운영자',
        is_service_master: false,
        contest_scopes: { contest: scopes },
      },
    },
  };
}
function staff(email, roles, protectedMaster = false) {
  return {
    email,
    display_name: email.split('@')[0],
    is_service_master: false,
    contest_roles: { contest: roles },
    contest_scopes: {
      contest: roles.includes('owner')
        ? ['contest.*', 'contest.owner']
        : roles.includes('master')
          ? ['contest.*']
          : ['contest.problem.review'],
    },
    protected_master_contests: protectedMaster ? ['contest'] : [],
  };
}
beforeEach(() => {
  setActor(['contest.*']);
  operators = [
    staff('assigned@example.test', ['master'], true),
    staff('master@example.test', ['master']),
    staff('reviewer@example.test', ['problem_reviewer']),
  ];
  reads = 0;
  creates = [];
  updates = [];
  removals = [];
  replacements = [];
  updateError = null;
  sessionClears = 0;
  apiCalls = [];
  contestOverrides = {};
  settingsChanges = [];
  divisionCreates = [];
  transfers = [];
  transferError = null;
  transferWait = null;
  problemReads = 0;
  window.localStorage.removeItem('zoj.scoreboard.updated.contest');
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
  container.remove();
});
after(() => dom.window.close());
async function flush() {
  await act(
    async () => new Promise((resolve) => global.setTimeout(resolve, 10)),
  );
}
async function render(page = OperatorsPage, suffix = 'operators') {
  function Observer() {
    currentLocation = useLocation();
    return null;
  }
  await act(async () =>
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { initialEntries: [`/operator/contests/contest/${suffix}`] },
          h(Observer),
          h(
            Routes,
            null,
            h(Route, {
              path: `/operator/contests/:contestId/${suffix}`,
              element: h(page),
            }),
            h(Route, { path: '/login', element: h(LoginPage) }),
          ),
        ),
      ),
    ),
  );
  await flush();
}
function button(text, scope = container) {
  return [...scope.querySelectorAll('button')].find(
    (item) => item.textContent.trim() === text,
  );
}
function inputByLabel(text) {
  return [...container.querySelectorAll('label')]
    .find((item) => item.textContent.trim().startsWith(text))
    ?.querySelector('input');
}
function role(text) {
  return [...container.querySelectorAll('fieldset label')]
    .find((item) => item.textContent.includes(text))
    ?.querySelector('input');
}
async function click(element) {
  assert.ok(element);
  await act(async () => element.click());
  await flush();
}
async function input(element, value) {
  assert.ok(element);
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(element),
      'value',
    ).set.call(element, value);
    element.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  await flush();
}
function operatorCard(email) {
  return [...container.querySelectorAll('div')].find(
    (item) =>
      item.className.includes('flex-col') && item.textContent.includes(email),
  );
}

test('new operator requires name and roles, allows multiple roles, and treats master exclusively', async () => {
  await render();
  const submit = () => button('운영자 추가');
  assert.equal(submit().disabled, true);
  await input(inputByLabel('이메일 (필수)'), 'new@example.test');
  await input(inputByLabel('이름 (필수)'), '  검수 운영자  ');
  assert.equal(submit().disabled, true);
  await click(role('검수진'));
  await click(role('참가자 관리'));
  assert.equal(submit().disabled, false);
  await click(role('대회 마스터'));
  assert.equal(role('검수진').checked, false);
  assert.equal(role('참가자 관리').checked, false);
  await click(role('검수진'));
  assert.equal(role('대회 마스터').checked, false);
  await click(role('참가자 관리'));
  await click(submit());
  assert.deepEqual(creates, [
    {
      contestId: 'contest',
      token: 'staff-token',
      body: {
        email: 'new@example.test',
        display_name: '검수 운영자',
        roles: ['problem_reviewer', 'problems_viewer', 'participants_manager'],
      },
    },
  ]);
  assert.equal(inputByLabel('이름 (필수)').value, '');
});

test('participant preview remains selected when combined with other operator permissions', async () => {
  await render();
  await input(inputByLabel('이메일 (필수)'), 'preview@example.test');
  await input(inputByLabel('이름 (필수)'), '참가자 화면 검수자');
  await click(role('검수진'));
  await click(role('참가자 미리보기'));
  await click(role('공지 작성'));
  assert.equal(role('검수진').checked, true);
  assert.equal(role('참가자 미리보기').checked, true);
  await click(button('운영자 추가'));
  assert.deepEqual(creates[0].body.roles, [
    'problem_reviewer',
    'problems_viewer',
    'participant_preview',
    'notices_manager',
  ]);
});

test('choosing an author also selects and locks review until author is removed', async () => {
  await render();
  await input(inputByLabel('이메일 (필수)'), 'author@example.test');
  await input(inputByLabel('이름 (필수)'), '출제 담당');
  await click(role('출제진'));
  assert.equal(role('검수진').checked, true);
  assert.equal(role('검수진').disabled, true);
  assert.equal(role('문제 확인').checked, true);
  assert.equal(role('문제 확인').disabled, true);
  await click(button('운영자 추가'));
  assert.deepEqual(creates[0].body.roles, [
    'problem_author',
    'problem_reviewer',
    'problems_viewer',
  ]);
});

test('problem viewing is independent and review locks its included view permission', async () => {
  await render();
  await input(inputByLabel('이메일 (필수)'), 'viewer@example.test');
  await input(inputByLabel('이름 (필수)'), '문제 확인 담당');
  await click(role('문제 확인'));
  assert.equal(role('검수진').checked, false);
  assert.equal(role('출제진').checked, false);
  await click(button('운영자 추가'));
  assert.deepEqual(creates[0].body.roles, ['problems_viewer']);
  await click(role('검수진'));
  assert.equal(role('문제 확인').checked, true);
  assert.equal(role('문제 확인').disabled, true);
  await click(role('검수진'));
  assert.equal(role('문제 확인').disabled, false);
  await click(role('문제 확인'));
  assert.equal(role('문제 확인').checked, false);
});

test('notice, board, and audit roles can be selected independently and saved together', async () => {
  await render();
  await input(inputByLabel('이메일 (필수)'), 'operations@example.test');
  await input(inputByLabel('이름 (필수)'), '운영 담당자');
  await click(role('게시판 관리'));
  assert.equal(role('공지 작성').checked, false);
  assert.equal(role('운영로그 보기').checked, false);
  await click(role('공지 작성'));
  await click(role('운영로그 보기'));
  await click(role('게시판 관리'));
  assert.equal(role('공지 작성').checked, true);
  assert.equal(role('운영로그 보기').checked, true);
  await click(button('운영자 추가'));
  assert.deepEqual(creates[0].body.roles, ['notices_manager', 'audit_viewer']);
});

test('operator list shows one prioritized title beside each name while retaining assigned role details', async () => {
  operators = [
    { ...staff('master@example.test', ['master']), display_name: '대회 총괄' },
    {
      ...staff('author@example.test', [
        'problem_reviewer',
        'notices_manager',
        'problem_author',
      ]),
      display_name: '손동열',
    },
    {
      ...staff('operations@example.test', ['audit_viewer', 'problem_reviewer']),
      display_name: '운영 담당자',
    },
    {
      ...staff('reviewer@example.test', ['problem_reviewer']),
      display_name: '문제 검수자',
    },
    {
      ...staff('preview@example.test', ['participant_preview']),
      display_name: '미리보기 계정',
    },
    {
      ...staff('legacy@example.test', []),
      display_name: '기존 운영자',
      contest_scopes: { contest: ['contest.notice.create'] },
    },
  ];
  await render();
  for (const [email, label] of [
    ['master@example.test', '대회 총괄 / 마스터'],
    ['author@example.test', '손동열 / 출제진'],
    ['operations@example.test', '운영 담당자 / 검수진'],
    ['reviewer@example.test', '문제 검수자 / 검수진'],
    ['preview@example.test', '미리보기 계정 / 운영진'],
    ['legacy@example.test', '기존 운영자 / 운영진'],
  ])
    assert.equal(
      operatorCard(email).querySelector('strong').textContent,
      label,
    );
  const permissions = operatorCard('author@example.test').querySelector(
    '[aria-label="부여된 권한"]',
  );
  assert.match(permissions.textContent, /검수진/);
  assert.match(permissions.textContent, /공지 작성/);
  assert.match(permissions.textContent, /출제진/);
  assert.equal(
    container.querySelector('.operator-context__identity').textContent,
    '운영자마스터',
  );
});

test('settings manager sees settings without participant division or staff controls', async () => {
  setActor(['contest.view', 'contest.settings.manage']);
  await render(SettingsPage, 'settings');
  assert.ok(button('변경사항 저장'));
  assert.equal(button('유형 추가'), undefined);
  assert.equal(button('운영자 추가'), undefined);
  assert.equal(reads, 0);
  assert.equal(container.textContent.includes('assigned@example.test'), false);
});

test('participant manager creates divisions from participant management without settings permission', async () => {
  setActor([
    'contest.view',
    'contest.participant.view',
    'contest.participant.manage',
  ]);
  await render(ParticipantsPage, 'participants');
  assert.ok(button('유형 추가'));
  assert.equal(button('변경사항 저장'), undefined);
  await input(inputByLabel('유형 이름'), '고등부');
  await click(button('유형 추가'));
  assert.deepEqual(divisionCreates, [
    {
      contestId: 'contest',
      token: 'staff-token',
      body: { name: '고등부', description: '' },
    },
  ]);
  assert.match(container.textContent, /참가 유형을 저장했습니다/);
});

test('participant view-only permission does not expose division editing', async () => {
  setActor(['contest.view', 'contest.participant.view']);
  await render(ParticipantsPage, 'participants');
  assert.equal(button('유형 추가'), undefined);
  assert.equal(container.textContent.includes('참가 유형 관리'), false);
});

test('master settings page keeps staff management on its separate tab without fetching operators', async () => {
  await render(SettingsPage, 'settings');
  assert.ok(button('변경사항 저장'));
  assert.equal(button('유형 추가'), undefined);
  assert.equal(button('운영자 추가'), undefined);
  assert.equal(reads, 0);
  assert.equal(container.textContent.includes('assigned@example.test'), false);
});

test('operator home shows the contest introduction above its progress panel', async () => {
  contestOverrides = {
    overview: '운영 홈에서 볼 대회 소개',
    overview_format: 'text',
  };
  await render(HomePage, '');
  const banner = container.querySelector('.contest-public-hero');
  const progress = container.querySelector('[aria-label="대회 진행 현황"]');
  assert.match(banner.textContent, /운영 홈에서 볼 대회 소개/);
  assert.equal(banner.parentElement.nextElementSibling, progress);
});

test('contest settings leave per-problem language editing to the problem tab and still save normal settings', async () => {
  await render(SettingsPage, 'settings');
  assert.doesNotMatch(container.textContent, /문제별 제출 언어|언어 설정 저장/);
  // Navigation loads problem counts once; the removed editor must not fetch a
  // second independent copy of every problem just to open contest settings.
  assert.equal(problemReads, 1);
  assert.ok(
    container.querySelector('a[href="/operator/contests/contest/problems"]'),
  );
  await input(inputByLabel('대회명'), '언어 설정과 분리된 대회 설정');
  const overview = container.querySelector(
    'textarea[placeholder="대회 소개를 입력하세요."]',
  );
  assert.equal(
    container.querySelector('[aria-label="대회 소개 미리보기"]'),
    null,
  );
  await input(overview, '새 대회 소개');
  await click(button('변경사항 저장'));
  assert.deepEqual(settingsChanges, [
    {
      contestId: 'contest',
      token: 'staff-token',
      body: { title: '언어 설정과 분리된 대회 설정', overview: '새 대회 소개' },
    },
  ]);
  assert.match(container.textContent, /설정이 저장되었습니다/);
  assert.equal(problemReads, 1);
});

test('contest settings save an explicit language selection and reset to platform defaults', async () => {
  await render(SettingsPage, 'settings');
  const policy = (value) =>
    container.querySelector(
      `input[name="contest_language_policy"][value="${value}"]`,
    );
  const languages = () => [
    ...container.querySelectorAll('input[name="allowed_languages"]'),
  ];

  assert.equal(policy('default').checked, true);
  assert.equal(languages().length, 0);
  await click(policy('custom'));
  assert.equal(languages().filter((item) => item.checked).length, 22);
  for (const item of languages().filter(
    (language) => !['cpp17', 'python311'].includes(language.value),
  )) {
    await click(item);
  }
  await click(button('변경사항 저장'));
  assert.deepEqual(
    settingsChanges.map(({ body }) => body),
    [{ allowed_languages: ['cpp17', 'python311'] }],
  );

  await click(policy('default'));
  await click(button('변경사항 저장'));
  assert.deepEqual(
    settingsChanges.map(({ body }) => body),
    [
      { allowed_languages: ['cpp17', 'python311'] },
      { allowed_languages: null },
    ],
  );
});

test('contest language selection restores the persisted set and blocks an empty override', async () => {
  contestOverrides = { allowed_languages: ['python313', 'cpp17'] };
  await render(SettingsPage, 'settings');
  const language = (value) =>
    container.querySelector(
      `input[name="allowed_languages"][value="${value}"]`,
    );
  assert.equal(language('cpp17').checked, true);
  assert.equal(language('python313').checked, true);
  assert.equal(language('python311').checked, false);

  await click(language('cpp17'));
  await click(language('cpp17'));
  assert.equal(button('변경사항 저장').disabled, true);
  await click(language('cpp17'));
  await click(language('python313'));
  assert.equal(button('변경사항 저장').disabled, true);
  assert.match(
    container.textContent,
    /허용할 제출 언어를 하나 이상 선택해 주세요/,
  );

  await click(button('되돌리기'));
  await click(button('되돌리기', document.querySelector('dialog')));
  assert.equal(language('cpp17').checked, true);
  assert.equal(language('python313').checked, true);
  assert.equal(language('python311').checked, false);
  assert.equal(button('변경사항 저장').disabled, true);
  assert.deepEqual(settingsChanges, []);
});

test('an unrelated settings draft preserves a server-side language change', async () => {
  contestOverrides = { allowed_languages: ['cpp17'] };
  await render(SettingsPage, 'settings');
  await input(inputByLabel('대회명'), '수정한 대회명');
  contestOverrides.allowed_languages = ['c99'];
  await act(async () => {
    await client.invalidateQueries({
      queryKey: ['operator', 'dashboard', 'contest'],
    });
  });
  await flush();
  assert.equal(
    container.querySelector('input[name="allowed_languages"][value="c99"]')
      .checked,
    true,
  );
  await click(button('변경사항 저장'));
  assert.deepEqual(
    settingsChanges.map(({ body }) => body),
    [{ title: '수정한 대회명' }],
  );
});

test('contest settings edit organizer and sponsor without changing the host', async () => {
  contestOverrides = {
    organizer_name: '기존 주관 기관',
    sponsor_name: '기존 후원 기관',
  };
  await render(SettingsPage, 'settings');
  assert.equal(inputByLabel('주최 기관').value, 'ZOJ');
  assert.equal(inputByLabel('주관 기관').value, '기존 주관 기관');
  assert.equal(inputByLabel('후원 기관').value, '기존 후원 기관');
  await input(inputByLabel('주관 기관'), '새 주관 기관');
  await input(inputByLabel('후원 기관'), '');
  await click(button('변경사항 저장'));
  assert.deepEqual(
    settingsChanges.map(({ body }) => body),
    [{ organizer_name: '새 주관 기관', sponsor_name: '' }],
  );
});

test('legacy contest settings preserve manual release and save the chosen resolver mode', async () => {
  await render(SettingsPage, 'settings');
  const choices = container.querySelectorAll(
    'input[name="scoreboard_release_mode"]',
  );
  assert.equal(choices.length, 4);
  assert.equal([...choices].find((input) => input.checked).value, 'manual');
  await click(container.querySelector('input[value="resolver"]'));
  await click(button('변경사항 저장'));
  assert.equal(settingsChanges.length, 1);
  assert.equal(settingsChanges[0].body.scoreboard_release_mode, 'resolver');
  assert.ok(window.localStorage.getItem('zoj.scoreboard.updated.contest'));
  assert.match(
    container.textContent,
    /열람 범위가 비공개이면 참가자는 볼 수 없습니다/,
  );
});

test('new contests and an unselected release choice default to resolver', () => {
  const { emptyContest } = source('domains/contestAdministration/logic.ts');
  const { scoreboardReleaseOption } = source(
    'domains/submissionScoreboard/releaseModes.ts',
  );
  assert.equal(emptyContest().scoreboard_release_mode, 'resolver');
  assert.equal(scoreboardReleaseOption().value, 'resolver');
});

test('contest settings offer and save operator-triggered bulk release', async () => {
  await render(SettingsPage, 'settings');
  const input = container.querySelector('input[value="manual_all"]');
  assert.ok(input);
  assert.match(input.closest('label').textContent, /전체 공개 버튼/);
  await click(input);
  await click(button('변경사항 저장'));
  assert.equal(settingsChanges[0].body.scoreboard_release_mode, 'manual_all');
});

for (const mode of ['manual', 'manual_all', 'immediate', 'resolver'])
  test(`new defaults preserve the saved ${mode} mode in contest settings`, async () => {
    contestOverrides = { scoreboard_release_mode: mode };
    await render(SettingsPage, 'settings');
    assert.equal(
      container.querySelector('input[name="scoreboard_release_mode"]:checked')
        .value,
      mode,
    );
    assert.equal(settingsChanges.length, 0);
  });

test('submission settings persist frozen counts separately from release mode', async () => {
  await render(SettingsPage, 'settings');
  const label = [...container.querySelectorAll('label')].find((item) =>
    item.textContent.includes('프리즈 이후 제출 횟수 표시'),
  );
  assert.ok(label);
  const input = label.querySelector('input[type="checkbox"]');
  assert.equal(input.checked, false);
  await click(input);
  await click(button('변경사항 저장'));
  assert.equal(settingsChanges.length, 1);
  assert.deepEqual(settingsChanges[0].body, {
    freeze_submission_count_visible: true,
  });
});

test('new contests show frozen submission counts by default', () => {
  const { emptyContest } = source('domains/contestAdministration/logic.ts');
  assert.equal(emptyContest().freeze_submission_count_visible, true);
});

for (const visible of [false, true]) {
  test(`saved frozen-count visibility ${visible} survives an unrelated settings save`, async () => {
    contestOverrides = { freeze_submission_count_visible: visible };
    await render(SettingsPage, 'settings');
    const label = [...container.querySelectorAll('label')].find((item) =>
      item.textContent.includes('프리즈 이후 제출 횟수 표시'),
    );
    assert.equal(label.querySelector('input').checked, visible);
    await input(inputByLabel('대회명'), '기존 공개 설정 유지');
    await click(button('변경사항 저장'));
    assert.deepEqual(settingsChanges[0].body, { title: '기존 공개 설정 유지' });
    assert.equal(contestOverrides.freeze_submission_count_visible, visible);
  });
}

test('a started release disables mode selection but preserves the saved mode', async () => {
  contestOverrides = {
    scoreboard_release_mode: 'resolver',
    scoreboard_release_locked: true,
  };
  await render(SettingsPage, 'settings');
  const selected = container.querySelector('input[value="resolver"]');
  assert.equal(selected.checked, true);
  assert.equal(selected.closest('fieldset').disabled, true);
  assert.match(container.textContent, /공개 방식을 변경할 수 없습니다/);
});

test('staff manager sees staff controls only and cannot assign or edit masters', async () => {
  setActor(['contest.view', 'contest.staff.manage']);
  await render();
  assert.equal(button('변경사항 저장'), undefined);
  assert.equal(button('유형 추가'), undefined);
  assert.ok(button('운영자 추가'));
  assert.ok(reads > 0);
  assert.equal(role('대회 마스터'), undefined);
  assert.ok(role('참가자 미리보기'));
  assert.equal(
    operatorCard('assigned@example.test').querySelector('button'),
    null,
  );
  assert.equal(
    operatorCard('master@example.test').querySelector('button'),
    null,
  );
  assert.ok(
    button('이름·이메일·권한 수정', operatorCard('reviewer@example.test')),
  );
});

test('changing an operator email confirms a scoped account replacement', async () => {
  await render();
  assert.ok(button('이름 수정', operatorCard('assigned@example.test')));
  assert.equal(
    button('제거', operatorCard('assigned@example.test')),
    undefined,
  );
  await click(
    button('이름·이메일·권한 수정', operatorCard('reviewer@example.test')),
  );
  assert.equal(inputByLabel('이메일 (필수)').disabled, false);
  await input(inputByLabel('이메일 (필수)'), 'new-reviewer@example.test');
  assert.equal(role('검수진').checked, true);
  assert.equal(role('문제 확인').checked, true);
  assert.equal(role('문제 확인').disabled, true);
  await input(inputByLabel('이름 (필수)'), '  출제 검수자  ');
  await click(role('출제진'));
  await click(button('변경사항 저장'));
  assert.deepEqual(replacements, []);
  assert.match(
    document.body.textContent,
    /다른 대회의 권한과 로그인 정보, 기존 작성 기록은 옮기지 않습니다/,
  );
  await click(button('권한 옮기기', document.body));
  assert.deepEqual(replacements, [
    {
      contestId: 'contest',
      email: 'reviewer@example.test',
      token: 'staff-token',
      body: {
        display_name: '출제 검수자',
        email: 'new-reviewer@example.test',
        roles: ['problem_reviewer', 'problems_viewer', 'problem_author'],
      },
    },
  ]);
  assert.deepEqual(removals, []);
  assert.deepEqual(updates, []);
  assert.equal(sessionClears, 0);
  assert.ok(operatorCard('new-reviewer@example.test'));
  assert.match(
    container.textContent,
    /기존 계정의 로그인 정보와 작성 기록은 유지됩니다/,
  );
  assert.match(
    operatorCard('new-reviewer@example.test').textContent,
    /Existing account/,
  );
});

test('operator update API encodes the old address and sends the new address in the PATCH body', async () => {
  const body = {
    email: 'new@example.test',
    display_name: '운영자',
    roles: ['problem_reviewer'],
  };
  await updateContestOperator(
    'contest',
    'old+review@example.test',
    'token',
    body,
  );
  assert.deepEqual(apiCalls, [
    {
      url: '/operator/contests/contest/operators/old%2Breview%40example.test',
      token: 'token',
      init: { method: 'PATCH', body: JSON.stringify(body) },
    },
  ]);
});

test('operator replacement API scopes the account change to the contest', async () => {
  const body = {
    email: 'existing@example.test',
    display_name: 'Existing',
    roles: ['problem_reviewer'],
  };
  await replaceContestOperatorAccount(
    'contest',
    'old+review@example.test',
    'token',
    body,
  );
  assert.deepEqual(apiCalls, [
    {
      url: '/operator/contests/contest/operators/old%2Breview%40example.test/account:replace',
      token: 'token',
      init: { method: 'POST', body: JSON.stringify(body) },
    },
  ]);
});

test('canceling account replacement leaves the assignment and input intact', async () => {
  await render();
  await click(
    button('이름·이메일·권한 수정', operatorCard('reviewer@example.test')),
  );
  await input(inputByLabel('이메일 (필수)'), 'existing@example.test');
  await click(button('변경사항 저장'));
  await click(button('취소', document.body));
  assert.deepEqual(replacements, []);
  assert.ok(operatorCard('reviewer@example.test'));
  assert.equal(inputByLabel('이메일 (필수)').value, 'existing@example.test');
});

test('self replacement keeps login and private data while dropping only this contest access', async () => {
  operators = [staff('actor@example.test', ['master'])];
  await render();
  client.setQueryData(['private-old-account'], 'old account data');
  await click(
    button('이름·이메일·권한 수정', operatorCard('actor@example.test')),
  );
  await input(inputByLabel('이메일 (필수)'), 'new-actor@example.test');
  await click(button('변경사항 저장'));
  await click(button('권한 옮기기', document.body));
  assert.equal(sessionClears, 0);
  assert.equal(
    client.getQueryData(['private-old-account']),
    'old account data',
  );
  assert.equal(currentLocation.pathname, '/contests');
  assert.equal(session.account.email, 'actor@example.test');
  assert.equal(session.operatorSession.staff.contest_scopes.contest, undefined);
});

test('same normalized self email keeps the session while updating the name', async () => {
  operators = [staff('actor@example.test', ['master'])];
  await render();
  await click(
    button('이름·이메일·권한 수정', operatorCard('actor@example.test')),
  );
  await input(inputByLabel('이메일 (필수)'), 'Actor@Example.test');
  await input(inputByLabel('이름 (필수)'), '수정된 이름');
  await click(button('변경사항 저장'));
  assert.equal(sessionClears, 0);
  assert.equal(
    currentLocation.pathname,
    '/operator/contests/contest/operators',
  );
});

for (const [status, code, message] of [
  [409, 'operator_account_already_assigned', '이미 이 대회의 운영자입니다'],
  [422, 'operator_account_participant', '같은 대회에 참가 중인 계정'],
  [409, 'operator_account_changed', '상태가 변경되었습니다'],
]) {
  test(`failed email edit (${code}) preserves the form and current session`, async () => {
    updateError = new ApiClientError(status, code, message);
    await render();
    await click(
      button('이름·이메일·권한 수정', operatorCard('reviewer@example.test')),
    );
    await input(inputByLabel('이메일 (필수)'), 'blocked@example.test');
    await click(button('변경사항 저장'));
    await click(button('권한 옮기기', document.body));
    assert.equal(sessionClears, 0);
    assert.equal(inputByLabel('이메일 (필수)').value, 'blocked@example.test');
    assert.equal(inputByLabel('이름 (필수)').value, 'reviewer');
    assert.match(container.textContent, new RegExp(message));
    assert.ok(operatorCard('reviewer@example.test'));
  });
}

for (const [label, scope, page, suffix] of [
  [
    'staff manager cannot open settings',
    'contest.staff.manage',
    SettingsPage,
    'settings',
  ],
  [
    'settings manager cannot open operators',
    'contest.settings.manage',
    OperatorsPage,
    'operators',
  ],
  [
    'review-only staff cannot open settings',
    'contest.problem.review',
    SettingsPage,
    'settings',
  ],
  [
    'review-only staff cannot open operators',
    'contest.problem.review',
    OperatorsPage,
    'operators',
  ],
  [
    'participant preview cannot open settings',
    'contest.participant.preview',
    SettingsPage,
    'settings',
  ],
  [
    'participant preview cannot open operators',
    'contest.participant.preview',
    OperatorsPage,
    'operators',
  ],
]) {
  test(`${label} or fetch operator accounts by direct URL`, async () => {
    setActor(
      scope === 'contest.participant.preview'
        ? [scope]
        : ['contest.view', scope],
    );
    await render(page, suffix);
    assert.equal(button('운영자 추가'), undefined);
    assert.equal(button('변경사항 저장'), undefined);
    assert.equal(reads, 0);
  });
}

async function selectOwner(email) {
  const select = container.querySelector('select');
  await act(async () => {
    select.value = email;
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  await flush();
}

test('read-only service staff can inspect operators without opening mutation controls', async () => {
  setActor(['contest.view', 'contest.staff.view']);
  await render(OperatorsPage, 'operators');
  assert.ok(reads > 0);
  assert.equal(button('운영자 추가'), undefined);
  assert.equal(button('이름·이메일·권한 수정'), undefined);
  assert.equal(button('제거'), undefined);
  assert.deepEqual(creates, []);
  assert.deepEqual(updates, []);
  assert.deepEqual(removals, []);
});

test('settings view permission shows disabled values without save or notice-edit controls', async () => {
  setActor(['contest.view', 'contest.settings.view']);
  await render(SettingsPage, 'settings');
  assert.equal(button('변경사항 저장'), undefined);
  assert.ok(container.querySelector('fieldset[disabled]'));
  assert.ok(container.querySelector('form input'));
  assert.deepEqual(settingsChanges, []);
});
function ownerSetup() {
  setActor(['contest.*', 'contest.owner']);
  operators = [
    staff('actor@example.test', ['owner'], true),
    staff('reviewer@example.test', ['problem_reviewer']),
  ];
  session.operatorSession.staff = operators[0];
  session.operatorContests = [
    {
      contest: { contest_id: 'contest' },
      scopes: ['contest.*', 'contest.owner'],
    },
  ];
}

test('owner delegation requires reviewing the named recipient and updates the former owner session immediately', async () => {
  ownerSetup();
  await render();
  assert.equal(role('대회 총괄'), undefined);
  assert.ok(button('이름 수정', operatorCard('actor@example.test')));
  assert.equal(button('제거', operatorCard('actor@example.test')), undefined);
  assert.equal(button('위임 내용 확인').disabled, true);
  await selectOwner('reviewer@example.test');
  assert.equal(transfers.length, 0);
  await click(button('위임 내용 확인'));
  assert.match(
    container.querySelector('[aria-label="총괄 위임 확인"]').textContent,
    /reviewer@example.test/,
  );
  await click(button('취소'));
  assert.equal(transfers.length, 0);
  await click(button('위임 내용 확인'));
  await click(button('총괄 위임 확정'));
  assert.deepEqual(transfers, [
    {
      contestId: 'contest',
      token: 'staff-token',
      email: 'reviewer@example.test',
    },
  ]);
  assert.equal(button('총괄 위임 확정'), undefined);
  assert.match(
    operatorCard('reviewer@example.test').textContent,
    /reviewer \/ 총괄/,
  );
  assert.match(
    operatorCard('actor@example.test').textContent,
    /actor \/ 마스터/,
  );
  assert.deepEqual(session.operatorSession.staff.contest_roles.contest, [
    'master',
  ]);
  assert.deepEqual(session.operatorSession.staff.protected_master_contests, []);
  assert.deepEqual(session.operatorContests[0].scopes, ['contest.*']);
});

test('ordinary masters can see the owner but have no delegation control', async () => {
  operators = [
    staff('owner@example.test', ['owner'], true),
    staff('actor@example.test', ['master']),
  ];
  await render();
  assert.match(container.textContent, /owner \/ 총괄/);
  assert.equal(container.querySelector('select'), null);
  assert.equal(button('위임 내용 확인'), undefined);
});

function serviceMasterSetup() {
  session.operatorSession.staff.is_service_master = true;
  session.operatorSession.staff.contest_scopes = {};
  session.operatorSession.staff.contest_roles = {};
  session.operatorSession.staff.protected_master_contests = [];
  operators = [
    staff('owner@example.test', ['owner'], true),
    staff('reviewer@example.test', ['problem_reviewer']),
    {
      ...staff('global@example.test', ['master']),
      is_service_master: true,
    },
  ];
}

test('service master reviews and changes the owner without acquiring or losing contest roles', async () => {
  serviceMasterSetup();
  const beforeSession = JSON.parse(JSON.stringify(session));
  const invalidations = [];
  const invalidate = client.invalidateQueries.bind(client);
  client.invalidateQueries = (options) => {
    invalidations.push(options.queryKey);
    return invalidate(options);
  };
  await render();
  assert.ok(button('변경 내용 확인'));
  assert.equal(button('변경 내용 확인').disabled, true);
  assert.deepEqual(
    [...container.querySelector('select').options].map(
      (option) => option.value,
    ),
    ['', 'reviewer@example.test'],
  );
  await selectOwner('reviewer@example.test');
  assert.equal(transfers.length, 0);
  await click(button('변경 내용 확인'));
  const confirmation = container.querySelector('[aria-label="총괄 변경 확인"]');
  assert.match(confirmation.textContent, /reviewer@example.test/);
  assert.match(confirmation.textContent, /owner@example.test/);
  assert.match(confirmation.textContent, /대회 마스터로 남습니다/);
  await click(button('취소'));
  assert.equal(transfers.length, 0);
  await click(button('변경 내용 확인'));
  await click(button('총괄 변경 확정'));
  assert.deepEqual(transfers, [
    {
      contestId: 'contest',
      token: 'staff-token',
      email: 'reviewer@example.test',
    },
  ]);
  assert.match(
    operatorCard('reviewer@example.test').textContent,
    /reviewer \/ 총괄/,
  );
  assert.match(
    operatorCard('owner@example.test').textContent,
    /owner \/ 마스터/,
  );
  assert.deepEqual(session, beforeSession);
  assert.ok(invalidations.some((key) => key.join('.') === 'operator'));
  assert.ok(invalidations.some((key) => key.join('.') === 'admin.contests'));
  assert.ok(invalidations.some((key) => key.join('.') === 'admin.dashboard'));
  assert.equal(container.querySelector('select').value, '');
  assert.equal(container.querySelector('[aria-label="총괄 변경 확인"]'), null);
});

test('service master session stays global when the transfer response includes their former owner account', async () => {
  serviceMasterSetup();
  session.account.email = 'owner@example.test';
  session.operatorSession.staff.email = 'owner@example.test';
  session.operatorSession.staff.contest_scopes = { unrelated: ['contest.*'] };
  session.operatorSession.staff.contest_roles = { unrelated: ['master'] };
  const beforeSession = JSON.parse(JSON.stringify(session));
  await render();
  await selectOwner('reviewer@example.test');
  await click(button('변경 내용 확인'));
  await click(button('총괄 변경 확정'));
  assert.equal(transfers.length, 1);
  assert.deepEqual(session, beforeSession);
  assert.match(
    operatorCard('owner@example.test').textContent,
    /owner \/ 마스터/,
  );
});

test('pending service master owner change blocks repeated submission and preserves failed selection', async () => {
  serviceMasterSetup();
  let complete;
  transferWait = new Promise((resolve) => {
    complete = resolve;
  });
  transferError = new ApiClientError(
    409,
    'conflict',
    '총괄이 변경되었습니다. 다시 확인하세요.',
  );
  await render();
  await selectOwner('reviewer@example.test');
  await click(button('변경 내용 확인'));
  await click(button('총괄 변경 확정'));
  assert.equal(button('변경 중…').disabled, true);
  assert.equal(button('취소').disabled, true);
  assert.equal(container.querySelector('select').disabled, true);
  await click(button('변경 중…'));
  assert.equal(transfers.length, 1);
  await act(async () => complete());
  await flush();
  assert.equal(
    container.querySelector('select').value,
    'reviewer@example.test',
  );
  assert.ok(button('총괄 변경 확정'));
  assert.match(
    container.querySelector('[role="alert"]').textContent,
    /현재 상태와 충돌/,
  );
  assert.match(operatorCard('owner@example.test').textContent, /owner \/ 총괄/);
  assert.equal(session.operatorSession.staff.is_service_master, true);
});

test('owner and contest changes discard a reviewed recipient even if the original owner returns', async () => {
  const Panel = source('components/operator/ContestOwnerPanel.tsx').default;
  const original = [
    staff('owner@example.test', ['owner']),
    staff('next@example.test', ['master']),
  ];
  let props = {
    contestId: 'contest',
    actorEmail: 'global@example.test',
    isServiceMaster: true,
    operators: original,
    loading: false,
    busy: false,
    error: null,
    onTransfer: (email) => transfers.push(email),
  };
  const renderPanel = async () => {
    await act(async () => root.render(h(Panel, props)));
    await flush();
  };
  await renderPanel();
  await selectOwner('next@example.test');
  await click(button('변경 내용 확인'));
  assert.ok(button('총괄 변경 확정'));
  props = {
    ...props,
    operators: [staff('other@example.test', ['owner']), original[1]],
  };
  await renderPanel();
  assert.equal(container.querySelector('select').value, '');
  assert.equal(button('총괄 변경 확정'), undefined);
  props = { ...props, operators: original };
  await renderPanel();
  assert.equal(container.querySelector('select').value, '');
  await selectOwner('next@example.test');
  await click(button('변경 내용 확인'));
  props = {
    ...props,
    contestId: 'other',
    operators: original.map((item) => ({
      ...item,
      contest_roles: { other: item.contest_roles.contest },
      contest_scopes: { other: item.contest_scopes.contest },
    })),
  };
  await renderPanel();
  assert.equal(container.querySelector('select').value, '');
  assert.equal(button('총괄 변경 확정'), undefined);
  assert.equal(transfers.length, 0);
});

test('owner can edit their name while email and role stay fixed and the current session updates immediately', async () => {
  ownerSetup();
  await render();
  await click(button('이름 수정', operatorCard('actor@example.test')));
  assert.match(container.textContent, /총괄 이름 수정/);
  assert.equal(inputByLabel('이메일 (필수)').disabled, true);
  assert.equal(role('대회 마스터'), undefined);
  assert.equal(role('검수진'), undefined);
  assert.match(container.textContent, /대회 총괄 · 권한 유지/);
  await input(inputByLabel('이름 (필수)'), '  손동열  ');
  await click(button('변경사항 저장'));
  assert.deepEqual(updates, [
    {
      contestId: 'contest',
      email: 'actor@example.test',
      token: 'staff-token',
      body: {
        email: 'actor@example.test',
        display_name: '손동열',
        roles: ['master'],
      },
    },
  ]);
  assert.equal(sessionClears, 0);
  assert.equal(session.account.display_name, '손동열');
  assert.equal(session.operatorSession.staff.display_name, '손동열');
  assert.deepEqual(session.operatorSession.staff.contest_roles.contest, [
    'owner',
  ]);
  assert.deepEqual(session.operatorSession.staff.contest_scopes.contest, [
    'contest.*',
    'contest.owner',
  ]);
  assert.deepEqual(session.operatorSession.staff.protected_master_contests, [
    'contest',
  ]);
  assert.match(
    operatorCard('actor@example.test').textContent,
    /손동열 \/ 총괄/,
  );
  assert.equal(button('제거', operatorCard('actor@example.test')), undefined);
  assert.deepEqual(transfers, []);
  assert.deepEqual(removals, []);
});

test('master can edit the owner name without gaining delegation controls or changing their own name', async () => {
  operators = [
    staff('owner@example.test', ['owner'], true),
    staff('actor@example.test', ['master']),
  ];
  await render();
  await click(button('이름 수정', operatorCard('owner@example.test')));
  await input(inputByLabel('이름 (필수)'), '새 총괄');
  await click(button('변경사항 저장'));
  assert.match(
    operatorCard('owner@example.test').textContent,
    /새 총괄 \/ 총괄/,
  );
  assert.equal(session.account.display_name, '운영자');
  assert.equal(button('위임 내용 확인'), undefined);
});

test('staff managers cannot edit the owner name', async () => {
  setActor(['contest.view', 'contest.staff.manage']);
  operators = [staff('owner@example.test', ['owner'], true)];
  await render();
  assert.equal(
    operatorCard('owner@example.test').querySelector('button'),
    null,
  );
});

test('failed owner name edit preserves the form and the existing session name', async () => {
  ownerSetup();
  updateError = new ApiClientError(
    403,
    'permission_denied',
    'Permission denied',
  );
  await render();
  await click(button('이름 수정', operatorCard('actor@example.test')));
  await input(inputByLabel('이름 (필수)'), '바꿀 이름');
  await click(button('변경사항 저장'));
  assert.equal(inputByLabel('이름 (필수)').value, '바꿀 이름');
  assert.equal(inputByLabel('이메일 (필수)').disabled, true);
  assert.equal(session.operatorSession.staff.display_name, 'actor');
  assert.equal(sessionClears, 0);
});

test('failed owner transfer preserves the selected recipient and current owner', async () => {
  ownerSetup();
  transferError = new ApiClientError(
    403,
    'contest_owner_transfer_denied',
    '현재 대회 총괄만 위임할 수 있습니다.',
  );
  await render();
  await selectOwner('reviewer@example.test');
  await click(button('위임 내용 확인'));
  await click(button('총괄 위임 확정'));
  assert.match(
    container.querySelector('[role="alert"]').textContent,
    /현재 대회 총괄만/,
  );
  assert.equal(
    container.querySelector('select').value,
    'reviewer@example.test',
  );
  assert.deepEqual(session.operatorSession.staff.contest_roles.contest, [
    'owner',
  ]);
});

test('contest visibility stays separate from lifecycle and restricts anonymous resource choices after ending', async () => {
  contestOverrides = {
    visibility: 'public',
    visibility_after_end: 'public',
    ...Object.fromEntries(
      [
        'problem',
        'scoreboard',
        'submission',
        'board',
        'notice',
        'editorial',
      ].map((key) => [key + '_access_after_end', 'public']),
    ),
  };
  await render(SettingsPage, 'settings');
  const before = container.querySelector(
    'input[name="visibility"][value="private"]',
  );
  const after = container.querySelector(
    'input[name="visibility_after_end"][value="private"]',
  );
  const status = [...container.querySelectorAll('label')]
    .find((el) => el.textContent.trim().startsWith('상태'))
    .querySelector('select');
  await click(before);
  assert.equal(status.value, 'draft');
  assert.ok(
    container.querySelector('.zoj-settings-access option[value="public"]'),
  );
  await click(after);
  assert.equal(
    container.querySelector('.zoj-settings-access option[value="public"]'),
    null,
  );
  const resources = [
    ...container.querySelectorAll('.zoj-settings-access select'),
  ];
  assert.equal(resources.length, 6);
  assert.ok(resources.every((select) => select.value === 'participants'));
  await click(button('변경사항 저장'));
  assert.equal(settingsChanges.at(-1).body.visibility, 'private');
  assert.equal(settingsChanges.at(-1).body.visibility_after_end, 'private');
  assert.equal('status' in settingsChanges.at(-1).body, false);
  assert.ok(
    [
      'problem',
      'scoreboard',
      'submission',
      'board',
      'notice',
      'editorial',
    ].every(
      (key) =>
        settingsChanges.at(-1).body[key + '_access_after_end'] ===
        'participants',
    ),
  );
  await click(
    container.querySelector(
      'input[name="visibility_after_end"][value="public"]',
    ),
  );
  assert.ok(
    container.querySelector('.zoj-settings-access option[value="public"]'),
  );
  assert.ok(
    [...container.querySelectorAll('.zoj-settings-access select')].every(
      (select) => select.value === 'participants',
    ),
  );
});

test('visibility can change during a running contest while its lifecycle remains locked', async () => {
  contestOverrides = { status: 'running' };
  await render(SettingsPage, 'settings');
  const status = [...container.querySelectorAll('label')]
    .find((el) => el.textContent.trim().startsWith('상태'))
    .querySelector('select');
  assert.equal(status.disabled, true);
  await click(
    container.querySelector('input[name="visibility"][value="private"]'),
  );
  await click(button('변경사항 저장'));
  assert.equal(settingsChanges.at(-1).body.visibility, 'private');
  assert.equal('status' in settingsChanges.at(-1).body, false);
});

test('saving one field sends only that field and leaves untouched schedules intact', async () => {
  contestOverrides = { status: 'open', start_at: '2026-10-01T01:00:37Z' };
  await render(SettingsPage, 'settings');
  assert.equal(button('변경사항 저장').disabled, true);
  assert.equal(
    container.querySelectorAll('.operator-settings-section[open]').length,
    1,
  );
  await input(inputByLabel('대회명'), '제목만 변경');
  await click(button('변경사항 저장'));
  assert.deepEqual(settingsChanges.at(-1).body, { title: '제목만 변경' });
  assert.equal(contestOverrides.start_at, '2026-10-01T01:00:37Z');
});

for (const [label, field] of [
  ['시작', 'start_at'],
  ['프리즈', 'freeze_at'],
  ['종료', 'end_at'],
]) {
  test(`an incomplete ${field} draft survives rendering and blocks all settings writes`, async () => {
    contestOverrides = {
      status: 'scheduled',
      start_at: '2099-11-13T00:00:00Z',
      freeze_at: '2099-11-14T03:00:00Z',
      end_at: '2099-11-14T06:00:00Z',
    };
    await render(SettingsPage, 'settings');
    const date = container.querySelectorAll('input[type="datetime-local"]')[
      ['start_at', 'freeze_at', 'end_at'].indexOf(field)
    ];
    await input(date, '');
    assert.equal(date.isConnected, true);
    assert.equal(date.value, '');
    assert.equal(button('변경사항 저장').disabled, false);
    await input(inputByLabel('대회명'), '일정을 입력하는 중');
    await click(button('변경사항 저장'));
    assert.equal(settingsChanges.length, 0);
    assert.match(
      container.querySelector('.operator-settings-savebar').textContent,
      new RegExp(`${label} 날짜와 시간을 끝까지 입력`),
    );
    await input(date, '2099-11-14T00:00');
    await click(button('변경사항 저장'));
    assert.equal(settingsChanges.length, 1);
    assert.equal(
      settingsChanges[0].body[field],
      new Date('2099-11-14T00:00').toISOString(),
    );
    assert.equal(settingsChanges[0].body.title, '일정을 입력하는 중');
  });
}

test('live public scoreboard defaults off and saves independently from archive visibility', async () => {
  await render(SettingsPage, 'settings');
  const label = [...container.querySelectorAll('label')].find((item) =>
    item.textContent.includes('미참가자에게 스코어보드 공개'),
  );
  assert.ok(label);
  assert.match(
    label.textContent,
    /로그인 여부와 관계없이 대회에 참가하지 않은 사람도/,
  );
  const input = label.querySelector('input[type="checkbox"]');
  assert.equal(input.checked, false);
  assert.equal(input.disabled, false);
  await click(input);
  assert.match(
    label.closest('details').querySelector('summary').textContent,
    /미참가자도 열람 가능/,
  );
  await click(button('변경사항 저장'));
  assert.deepEqual(settingsChanges[0].body, {
    scoreboard_public_during_contest: true,
  });
});
test('running public access does not overwrite the private archive setting on an unrelated save', async () => {
  contestOverrides = {
    status: 'running',
    start_at: new Date(Date.now() - 3600000).toISOString(),
    end_at: new Date(Date.now() + 3600000).toISOString(),
    scoreboard_public_during_contest: true,
    scoreboard_access_after_end: 'private',
  };
  await render(SettingsPage, 'settings');
  const label = [...container.querySelectorAll('label')].find((item) =>
    item.textContent.includes('미참가자에게 스코어보드 공개'),
  );
  assert.equal(label.querySelector('input').checked, true);
  await click(label.querySelector('input'));
  await click(button('변경사항 저장'));
  assert.deepEqual(settingsChanges[0].body, {
    scoreboard_public_during_contest: false,
  });
});

test('private visibility disables live public scoreboard and preserves the saved preference', async () => {
  contestOverrides = {
    visibility: 'private',
    scoreboard_public_during_contest: true,
  };
  await render(SettingsPage, 'settings');
  const label = [...container.querySelectorAll('label')].find((item) =>
    item.textContent.includes('미참가자에게 스코어보드 공개'),
  );
  const input = label.querySelector('input[type="checkbox"]');
  const summary = label.closest('details').querySelector('summary');
  assert.equal(input.disabled, true);
  assert.equal(input.checked, false);
  assert.match(summary.textContent, /비공개 대회 · 사용 불가/);
  assert.match(label.textContent, /공개로 바꾸면 이 설정을 사용할 수 있습니다/);

  await click(
    container.querySelector('input[name="visibility"][value="public"]'),
  );
  assert.equal(input.disabled, false);
  assert.equal(input.checked, true);

  await click(
    container.querySelector('input[name="visibility"][value="private"]'),
  );
  assert.equal(input.disabled, true);
  assert.equal(input.checked, false);
  assert.equal(button('변경사항 저장').disabled, true);
});

test('prestart participation totals default visible and the hide option saves independently', async () => {
  await render(SettingsPage, 'settings');
  const label = [...container.querySelectorAll('label')].find((item) =>
    item.textContent.includes('대회 시작 전 참가팀 수·참가인원 숨기기'),
  );
  assert.ok(label);
  const input = label.querySelector('input[type="checkbox"]');
  assert.equal(input.checked, false);
  await click(input);
  await click(button('변경사항 저장'));
  assert.deepEqual(settingsChanges[0].body, {
    hide_participation_counts_before_start: true,
  });
});

function setGlobalActor(grants) {
  setActor([]);
  session.operatorSession.staff.service_permissions = grants;
  session.operatorSession.staff.contest_roles = {};
}

test('global read-only access reads staff without write controls', async () => {
  setGlobalActor(['contest.admin.view']);
  await render();
  assert.ok(reads > 0);
  assert.equal(button('운영자 추가'), undefined);
  assert.equal(button('이름·이메일·권한 수정'), undefined);
  assert.equal(button('제거'), undefined);
  assert.deepEqual(creates, []);
  assert.deepEqual(updates, []);
  assert.deepEqual(removals, []);
  assert.deepEqual(settingsChanges, []);
});

test('global editor operates staff without master promotion or delegating absent log access', async () => {
  setGlobalActor(['contest.update']);
  await render();
  assert.ok(button('운영자 추가'));
  assert.ok(
    button('이름·이메일·권한 수정', operatorCard('reviewer@example.test')),
  );
  assert.equal(
    operatorCard('master@example.test').querySelector('button'),
    null,
  );
  assert.equal(
    operatorCard('assigned@example.test').querySelector('button'),
    null,
  );
  assert.equal(role('대회 마스터'), undefined);
  assert.equal(role('대회 운영진 · 운영로그 보기').disabled, true);
  assert.equal(role('대회 운영진 · 참가자 관리').disabled, true);
  assert.equal(role('출제진').disabled, false);
});

for (const grant of ['contest.admin.view', 'contest.update']) {
  test(`global ${grant} applies settings write access independently of local scopes`, async () => {
    setGlobalActor([grant]);
    await render(SettingsPage, 'settings');
    assert.equal(Boolean(button('변경사항 저장')), grant === 'contest.update');
    if (grant !== 'contest.update')
      assert.ok(container.querySelector('fieldset[disabled]'));
    assert.deepEqual(settingsChanges, []);
  });
}
