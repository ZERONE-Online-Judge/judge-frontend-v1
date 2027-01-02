const { test, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<html><body></body></html>', {
  url: 'https://judge.test/',
  runScripts: 'outside-only',
});
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { act } = React;
const h = React.createElement;
const { createRoot } = require('react-dom/client');
const { MemoryRouter } = require('react-router-dom');
let session, publicQuery, operatorQuery, visible, options;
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
    if (id.endsWith('.png')) return { __esModule: true, default: 'logo.png' };
    if (id === '@tanstack/react-query')
      return {
        useQuery: (input) => {
          options.push(input);
          return input.queryKey[0] === 'public-contests'
            ? publicQuery
            : operatorQuery;
        },
      };
    if (id === '@/domains/contestAdministration/api')
      return { getPublicContests: async (token) => token };
    if (id === '@/domains/serviceCommunication/api')
      return { getPublicServiceNotices: async () => [] };
    if (id === '@/domains/identityAccess/sessionStore')
      return {
        useSessionStore: (selector) => selector({ generalSession: session }),
      };
    if (id === '@/domains/identityAccess/useRefreshGeneralSession')
      return { useRefreshGeneralSession: () => {} };
    if (id === '@/shared/hooks/useDocumentVisibility')
      return { __esModule: true, default: () => visible };
    if (id === '@/components/contest/ContestAccessDeniedModal')
      return {
        __esModule: true,
        default: () => h('div', { role: 'dialog' }, '접근 권한 없음'),
      };
    if (id === '@/utils/Icons') return { SvgIcon: () => null };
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
const Page = source('pages/public/ContestsPage.tsx').default;
const ContestIndex = source('routes/ContestIndex.tsx').default;
const Footer = source('components/layout/Footer.tsx').default;
function contest(id, start, end, status = 'open') {
  return {
    contest_id: id,
    title: id,
    organization_name: 'ZERONE',
    start_at: new Date(Date.now() + start).toISOString(),
    end_at: new Date(Date.now() + end).toISOString(),
    status,
  };
}
const day = 86400000;
let root, host;
beforeEach(() => {
  session = null;
  visible = true;
  options = [];
  publicQuery = {
    data: [
      contest('later', day * 3, day * 4),
      contest('running', -day, day),
      contest('soon', day, day * 2),
      contest('past', -day * 3, -day * 2, 'ended'),
    ],
    isLoading: false,
    isError: false,
  };
  operatorQuery = { data: undefined, isLoading: false, isError: false };
  document.body.innerHTML = '<main></main>';
  host = document.querySelector('main');
  root = createRoot(host);
});
afterEach(async () => act(async () => root.unmount()));
after(() => dom.window.close());
async function render(Component = Page, initialEntries = ['/']) {
  await act(async () =>
    root.render(h(MemoryRouter, { initialEntries }, h(Component))),
  );
}
async function clickButton(name) {
  const button = [...host.querySelectorAll('button')].find((el) =>
    el.textContent.startsWith(name),
  );
  assert.ok(button);
  await act(async () => button.click());
}
function titles() {
  return [...host.querySelectorAll('.directory-card h3')].map(
    (el) => el.textContent,
  );
}
test('contests group by current phase and upcoming events show nearest first', async () => {
  await render();
  assert.deepEqual(titles(), ['running', 'soon', 'later', 'past']);
  await clickButton('시작 예정');
  assert.deepEqual(titles(), ['soon', 'later']);
});
test('root replaces the history entry and preserves directory filters and hash', async () => {
  const { useLocation, useNavigationType, Routes, Route } = require('react-router-dom');
  function Destination() {
    const { pathname, search, hash } = useLocation();
    return useNavigationType() + ' ' + pathname + search + hash;
  }
  function Router() {
    return h(Routes, null,
      h(Route, { path: '/', element: h(ContestIndex) }),
      h(Route, { path: '/contests', element: h(Destination) }),
    );
  }
  await render(Router, ['/?phase=ended#results']);
  assert.equal(host.textContent, 'REPLACE /contests?phase=ended#results');
});
test('directory opens the requested phase from a direct link', async () => {
  await render(Page, ['/contests?phase=ended']);
  assert.deepEqual(titles(), ['past']);
});
test('anonymous mine filter explains sign in and does not show public contests as personal', async () => {
  await render();
  await clickButton('내 대회');
  assert.deepEqual(titles(), []);
  assert.match(host.querySelector('.directory-empty').textContent, /로그인/);
  assert.equal(
    host.querySelector('.directory-empty a').getAttribute('href'),
    '/login?moveTo=%2Fcontests%3Fview%3Dmine',
  );
});
test('mine includes preview assignments as operators and opens management', async () => {
  const hidden = contest('preview', day, day * 2, 'draft');
  session = {
    account: {},
    participantContests: [{ contest: publicQuery.data[1] }],
    operatorContests: [
      { contest: hidden, scopes: ['contest.participant.preview'] },
    ],
    operatorSession: null,
  };
  await render();
  await clickButton('내 대회');
  assert.deepEqual(titles(), ['running', 'preview']);
  const cards = [...host.querySelectorAll('.directory-card')];
  assert.equal(
    cards[1].querySelector('a').getAttribute('href'),
    '/operator/contests/preview',
  );
  assert.equal(
    cards[1]
      .querySelector('.directory-card-action-secondary')
      .getAttribute('href'),
    '/contests/preview/intro',
  );
  assert.match(cards[1].textContent, /운영/);
  assert.match(cards[1].textContent, /운영자만 공개/);
  assert.match(cards[1].textContent, /일정 준비 중/);
});
test('operator assignments lead to management and participants to contestant workspace', async () => {
  session = {
    account: {},
    participantContests: [{ contest: publicQuery.data[1] }],
    operatorContests: [
      { contest: publicQuery.data[0], scopes: ['contest.settings.manage'] },
    ],
    operatorSession: null,
  };
  await render();
  await clickButton('내 대회');
  assert.deepEqual(
    [...host.querySelectorAll('.directory-card a')].map((el) =>
      el.getAttribute('href'),
    ),
    ['/contests/running', '/operator/contests/later', '/contests/later/intro'],
  );
});
test('cards distinguish public, private participant access, and operator-only preparation', async () => {
  const publicContest = contest('public', -day, day);
  const privateContest = {
    ...contest('private', -day, day),
    visibility: 'private',
  };
  const operatorContest = contest('operators', day, day * 2, 'scheduled');
  publicQuery.data = [publicContest, privateContest];
  session = {
    account: {},
    participantContests: [{ contest: privateContest }],
    operatorContests: [{ contest: operatorContest, scopes: [] }],
  };
  await render();
  const tags = [...host.querySelectorAll('.directory-card')].map((card) => {
    const badges = card.querySelectorAll('.contest-visibility-tag');
    assert.equal(badges.length, 1);
    return [card.querySelector('h3').textContent, badges[0].textContent];
  });
  assert.deepEqual(Object.fromEntries(tags), {
    public: '공개 대회',
    private: '비공개 대회',
    operators: '운영자만 공개',
  });
});
test('failed loading stays distinct from empty state and invisible pages stop polling', async () => {
  visible = false;
  publicQuery = { data: undefined, isError: true, isLoading: false };
  await render();
  assert.match(
    host.querySelector('[role=alert]').textContent,
    /불러오지 못했어요/,
  );
  assert.equal(host.querySelector('.directory-empty'), null);
  assert.ok(options.every((item) => item.refetchInterval === false));
});
test('footer preserves team contacts, links to supported help tab, and honors reduced motion when returning to top', async () => {
  let scrolled;
  window.matchMedia = () => ({ matches: true });
  window.scrollTo = (options) => {
    scrolled = options;
  };
  window.eval(
    fs.readFileSync(
      path.resolve(__dirname, '../public/assets/zoj-shared/v15/zoj-navigation.js'),
      'utf8',
    ),
  );
  const footerModule = '/assets/zoj-shared/v13/zoj-site-footer.js';
  const footerSource = fs.readFileSync(
    path.resolve(__dirname, '../public' + footerModule),
    'utf8',
  );
  window.eval(
    footerSource.replaceAll(
      'import.meta.url',
      JSON.stringify(window.location.origin + footerModule),
    ),
  );
  await render(Footer);
  const footerElement = host.querySelector('zoj-site-footer');
  assert.equal(footerElement.getAttribute('product'), 'contest');
  const footer = footerElement.shadowRoot;
  const links = (root, selector) =>
    Array.from(root.querySelectorAll(selector), (a) => {
      const label = a.cloneNode(true);
      label.querySelector('.weekly-new')?.remove();
      return [label.textContent, a.href];
    });
  for (const product of ['home', 'editor', 'problems', 'contest']) {
    const header = document.createElement('zoj-site-nav');
    header.setAttribute('product', product);
    document.body.append(header);
    footerElement.setAttribute('product', product);
    assert.deepEqual(
      links(header, '.zs-global a').map(([, href]) => href),
      ['https://zoj.kr/', 'https://problems.zoj.kr/', 'https://contest.zoj.kr/', 'https://editor.zoj.kr/'],
    );
    assert.equal(footer.querySelector('.weekly-new'), null);
    const tabs = links(header, product === 'home' ? '.zs-global a' : '.zs-tabs a');
    assert.ok(tabs.length > 0);
    assert.deepEqual(links(footer, 'zoj-explore-links a'), tabs);
    if (product === 'contest') {
      assert.ok(
        tabs.every(([, href]) => !/\/support(?:\/guide)?\/?$/.test(href)),
      );
    }
    assert.ok(tabs.every(([, href]) => !/zoj\.kr\/(about|services)\//.test(href)));
    header.remove();
  }
  const services = footer.querySelector('.zoj-footer-service-links');
  const developer = services.querySelector(
    'a[href="https://developer.zoj.kr/"]',
  );
  assert.equal(developer.textContent, '디벨로퍼 센터');
  assert.equal(developer.previousElementSibling.textContent, '에디터');
  assert.equal(footer.querySelector('details').open, false);
  assert.equal(footer.querySelectorAll('details a[href^="mailto:"]').length, 4);
  for (const section of ['rules', 'help', 'contact']) {
    assert.ok(
      footer.querySelector(
        `a[href="https://contest.zoj.kr/support/${section}"]`,
      ),
    );
  }
  assert.ok(footer.querySelector('a[href="https://zoj.kr/notices/"]'));
  assert.match(footer.querySelector('button').textContent, /맨 위로/);
  footer.querySelector('button').click();
  assert.deepEqual({ ...scrolled }, { top: 0, behavior: 'auto' });
});

test('directory requests and caches are scoped to the authenticated account and reset on logout', async () => {
  session = {
    accessToken: 'member-a',
    account: {},
    participantContests: [],
    operatorContests: [],
  };
  await render();
  const first = options
    .filter((item) => item.queryKey[0] === 'public-contests')
    .at(-1);
  assert.equal(await first.queryFn(), 'member-a');
  session = { ...session, accessToken: 'member-b' };
  await render();
  const second = options
    .filter((item) => item.queryKey[0] === 'public-contests')
    .at(-1);
  assert.equal(await second.queryFn(), 'member-b');
  assert.notDeepEqual(first.queryKey, second.queryKey);
  session = null;
  await render();
  const anonymous = options
    .filter((item) => item.queryKey[0] === 'public-contests')
    .at(-1);
  assert.equal(await anonymous.queryFn(), undefined);
  assert.notDeepEqual(second.queryKey, anonymous.queryKey);
});

const { contestCountdownLabel, toContestCardData } = source(
  'domains/contestAdministration/presentation.ts',
);
test('card visibility follows the active phase including automatic start and end transitions', () => {
  const base = {
    ...contest('privacy', -day, day, 'scheduled'),
    visibility: 'private',
    visibility_after_end: 'public',
  };
  assert.equal(toContestCardData(base).visibility, 'private');
  assert.equal(
    toContestCardData({
      ...base,
      end_at: new Date(Date.now() - 1).toISOString(),
    }).visibility,
    'public',
  );
  assert.equal(
    toContestCardData({
      ...base,
      status: 'ended',
      visibility_after_end: 'private',
    }).visibility,
    'private',
  );
  assert.equal(
    toContestCardData({ ...base, status: 'draft' }).visibility,
    'operators',
  );
  assert.equal(
    toContestCardData({ ...base, status: 'schedule_tbd' }).visibility,
    'operators',
  );
});

const DirectoryCard = source(
  'components/ui/ContestDirectoryCardContent.tsx',
).default;
const cardResourceNames = [
  '문제집',
  '스코어보드',
  '채점현황',
  '공지사항',
  '게시판',
];
async function renderDirectoryCard(publicLabels, overrides = {}) {
  await act(async () =>
    root.render(
      h(DirectoryCard, {
        title: '공개 범위 확인 대회',
        organization: 'ZERONE',
        meta: {
          phase: 'ended',
          startAt: '2026-05-28T17:30:00+09:00',
          endAt: '2026-05-28T19:30:00+09:00',
          scheduleTbd: false,
        },
        participant: false,
        operator: false,
        visibility: 'public',
        publicLabels,
        ...overrides,
      }),
    ),
  );
}
function cardAccessRows() {
  const summary = host.querySelector('dl[aria-label="종료 후 자료 공개 범위"]');
  assert.ok(summary, 'ended cards explain both access levels');
  return [...summary.children].map((row) => [
    row.querySelector('dt').textContent,
    row.querySelector('dd').textContent,
  ]);
}

test('participant-only ended resources explicitly state that anonymous access is unavailable', async () => {
  await renderDirectoryCard(
    cardResourceNames.map((name) => `${name} 참가자 공개 유지`),
  );
  assert.deepEqual(cardAccessRows(), [
    ['비로그인 공개', '없음'],
    ['참가자 전용', cardResourceNames.join(' · ')],
  ]);
});

test('mixed ended resource access keeps public and participant-only lists separate', async () => {
  await renderDirectoryCard([
    '문제집 비로그인 공개',
    '스코어보드 참가자 공개 유지',
    '채점현황 참가자 공개 유지',
    '공지사항 비로그인 공개',
    '게시판 참가자 공개 유지',
  ]);
  assert.deepEqual(cardAccessRows(), [
    ['비로그인 공개', '문제집 · 공지사항'],
    ['참가자 전용', '스코어보드 · 채점현황 · 게시판'],
  ]);
});

test('ended cards with all resources private retain both explicit empty access rows', async () => {
  await renderDirectoryCard([]);
  assert.deepEqual(cardAccessRows(), [
    ['비로그인 공개', '없음'],
    ['참가자 전용', '없음'],
  ]);
});

test('all-public ended resources say no participant-only resources without denying participant access', async () => {
  await renderDirectoryCard(
    cardResourceNames.map((name) => `${name} 비로그인 공개`),
  );
  assert.deepEqual(cardAccessRows(), [
    ['비로그인 공개', cardResourceNames.join(' · ')],
    ['참가자 전용', '없음'],
  ]);
  assert.doesNotMatch(host.textContent, /참가자 공개\s*없음/);
});

test('private contests do not claim anonymous access for resources configured public', async () => {
  await renderDirectoryCard(
    [
      '문제집 비로그인 공개',
      '스코어보드 참가자 공개 유지',
      '공지사항 비로그인 공개',
    ],
    { visibility: 'private' },
  );
  assert.deepEqual(cardAccessRows(), [
    ['비로그인 공개', '없음'],
    ['참가자 전용', '문제집 · 스코어보드 · 공지사항'],
  ]);
  assert.equal(
    host.querySelector('.contest-visibility-tag').textContent,
    '비공개 대회',
  );
});

for (const [phase, scheduleTbd] of [
  ['running', false],
  ['upcoming', false],
  ['upcoming', true],
]) {
  test(`non-ended cards omit after-end access summary: ${phase}, schedule TBD ${scheduleTbd}`, async () => {
    await renderDirectoryCard(
      ['문제집 비로그인 공개', '게시판 참가자 공개 유지'],
      {
        meta: {
          phase,
          startAt: '2026-11-11T13:00:00+09:00',
          endAt: '2026-11-11T20:00:00+09:00',
          scheduleTbd,
        },
      },
    );
    assert.equal(
      host.querySelector('dl[aria-label="종료 후 자료 공개 범위"]'),
      null,
    );
    assert.doesNotMatch(host.textContent, /비로그인 공개|참가자 전용/);
  });
}

for (const [label, now, start, expected] of [
  [
    'same Korean date',
    '2026-10-24T00:01:00+09:00',
    '2026-10-24T23:59:00+09:00',
    'D-Day',
  ],
  [
    'one minute across midnight',
    '2026-10-24T23:59:00+09:00',
    '2026-10-25T00:00:00+09:00',
    'D-1',
  ],
  [
    'late start time does not add a day',
    '2026-10-24T00:01:00+09:00',
    '2026-11-11T23:59:00+09:00',
    'D-18',
  ],
  [
    'Korean date differs from UTC date',
    '2026-10-24T14:59:00Z',
    '2026-10-24T15:01:00Z',
    'D-1',
  ],
]) {
  test('D-day uses calendar dates: ' + label, () => {
    const original = Date.now;
    Date.now = () => Date.parse(now);
    try {
      assert.equal(
        contestCountdownLabel({
          status: 'open',
          start_at: start,
          end_at: '2026-11-12T20:00:00+09:00',
        }),
        expected,
      );
    } finally {
      Date.now = original;
    }
  });
}

test('only certified contests carry the mark beside the contest name', async () => {
  publicQuery.data.find((item) => item.contest_id === 'past').zoj_certified =
    true;
  await render();
  const marks = host.querySelectorAll('a[aria-label="ZOJ 인증 대회"]');
  assert.equal(marks.length, 1);
  assert.equal(marks[0].closest('h3').textContent, 'past');
  assert.ok(marks[0].querySelector('svg'));
  assert.equal(marks[0].getAttribute('href'), '/support/certification');
  assert.equal(marks[0].parentElement.closest('a,button'), null);
  assert.ok(
    marks[0]
      .closest('.directory-card')
      .querySelector('a[href="/contests/past"]'),
  );
});

test('operators see the certification link beside an ended contest in both views', async () => {
  const ended = publicQuery.data.find((item) => item.contest_id === 'past');
  session = {
    account: {},
    participantContests: [],
    operatorContests: [{ contest: { ...ended }, scopes: ['contest.*'] }],
    operatorSession: {
      accessToken: 'operator',
      staff: { is_service_master: false },
    },
  };
  ended.zoj_certified = true;
  await render();
  function checkCard() {
    const card = host
      .querySelector('.directory-card h3 a')
      ?.closest('.directory-card');
    assert.ok(card);
    assert.match(card.textContent, /운영/);
    assert.ok(card.querySelector('a[href="/operator/contests/past"]'));
    assert.ok(
      card.querySelector(
        'h3 a[href="/support/certification"][aria-label="ZOJ 인증 대회"]',
      ),
    );
  }
  checkCard();
  operatorQuery.data = [{ ...ended }];
  await clickButton('내 대회');
  checkCard();
});
