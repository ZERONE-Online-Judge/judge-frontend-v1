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
let resized, reducedMotion, headerHeight, headerResize, disconnected;
window.matchMedia = (query) => ({
  matches: query === '(prefers-reduced-motion: reduce)' && reducedMotion,
  addEventListener: (_type, fn) => {
    resized = fn;
  },
  removeEventListener: (_type, fn) => {
    if (resized === fn) resized = null;
  },
});
const React = require('react');
const { act } = React;
const { createRoot } = require('react-dom/client');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
const {
  Link,
  MemoryRouter,
  useLocation,
  useNavigate,
} = require('react-router-dom');
const h = React.createElement;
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
    if (id.endsWith('.png')) return { __esModule: true, default: '/logo.png' };
    if (id === '@/components/layout/HeaderAuthControls') {
      return {
        __esModule: true,
        default: ({ loginTo }) => h(Link, { to: loginTo }, '로그인'),
      };
    }
    if (id === '@/domains/contestAdministration/api')
      return {
        getOperatorContestDashboard: () =>
          assert.fail('Header must reuse the dashboard query'),
        getPublicContest: () =>
          assert.fail('Header must reuse the public contest query'),
      };
    if (id === '@/domains/teamParticipation/api')
      return {
        getParticipantPreview: () =>
          assert.fail('Header must reuse the preview query'),
      };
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
const HeaderShell = source('components/layout/HeaderShell.tsx').default;
const navItems = [
  { key: 'notices', label: '공지사항', to: '/notices' },
  { key: 'contests', label: '대회 목록', to: '/contests', end: true },
];
let root, navigate, currentPath;
function Observer() {
  currentPath = useLocation().pathname;
  navigate = useNavigate();
  return null;
}
beforeEach(async () => {
  reducedMotion = false;
  headerHeight = 65;
  disconnected = false;
  dom.window.HTMLElement.prototype.getBoundingClientRect = function () {
    return {
      height: this.classList.contains('site-header') ? headerHeight : 0,
    };
  };
  global.ResizeObserver = class {
    constructor(callback) {
      headerResize = callback;
    }
    observe() {}
    disconnect() {
      disconnected = true;
    }
  };
  document.body.innerHTML = '<main></main>';
  root = createRoot(document.querySelector('main'));
  await act(() =>
    root.render(
      h(
        MemoryRouter,
        { initialEntries: ['/notices'] },
        h(Observer),
        h(HeaderShell, {
          ariaLabel: 'Main navigation',
          navItems,
          actions: h('button', null, '내 정보'),
        }),
      ),
    ),
  );
});
afterEach(async () => {
  await act(() => root.unmount());
  delete global.ResizeObserver;
});
after(() => dom.window.close());
async function click(el) {
  assert.ok(el);
  await act(() => el.click());
}
function menuButton() {
  return document.querySelector('[aria-label="메뉴 열기"]');
}

test('folded menu preserves destinations, selected page and account controls', async () => {
  assert.equal(document.querySelector('dialog'), null);
  menuButton().focus();
  await click(menuButton());
  assert.equal(menuButton().getAttribute('aria-expanded'), 'true');
  const nav = document.querySelector('.site-mobile-nav');
  assert.equal(
    nav.querySelector('[aria-current="page"]').textContent,
    '공지사항',
  );
  assert.equal(
    nav.querySelector('a[href="/contests"]').textContent,
    '대회 목록',
  );
  assert.equal(
    document.querySelector('.site-header-actions').textContent,
    '내 정보',
  );
  await click(document.querySelector('[aria-label="메뉴 닫기"]'));
  assert.equal(
    document.querySelector('.site-menu-drawer').dataset.state,
    'closing',
  );
  assert.equal(document.body.style.overflow, 'hidden');
  await finishClosing();
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(document.activeElement, menuButton());
});

test('choosing a mobile link closes the menu and back does not reopen it', async () => {
  await click(menuButton());
  await click(document.querySelector('.site-mobile-nav a[href="/contests"]'));
  assert.equal(currentPath, '/contests');
  assert.equal(document.querySelector('dialog'), null);
  await act(() => navigate(-1));
  assert.equal(currentPath, '/notices');
  assert.equal(document.querySelector('dialog'), null);
  await click(menuButton());
  const logo = document.querySelector('.site-menu-drawer .zoj-header__home');
  assert.equal(logo.getAttribute('href'), 'https://zoj.kr/');
  logo.addEventListener('click', (event) => event.preventDefault());
  await click(logo.querySelector('img'));
  assert.equal(document.querySelector('dialog'), null);
});

test('support destinations belong to the main header in desktop and mobile navigation', async () => {
  const Header = source('components/layout/Header.tsx').default;
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  await act(() =>
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { key: 'support', initialEntries: ['/support/rules'] },
          h(Observer),
          h(Header),
        ),
      ),
    ),
  );
  const expected = [
    '/support/rules',
    '/support/certification',
    '/support/help',
    '/support/contact',
  ];
  const desktop = document.querySelector('.site-desktop-nav');
  assert.equal(desktop.querySelector('a[href="/support"]'), null);
  for (const href of expected)
    assert.ok(desktop.querySelector(`a[href="${href}"]`));
  assert.equal(
    desktop.querySelector('[aria-current="page"]').textContent,
    '대회 규칙',
  );
  await click(menuButton());
  const mobile = document.querySelector('.site-mobile-nav');
  assert.equal(mobile.querySelector('a[href="/support"]'), null);
  for (const href of expected)
    assert.ok(mobile.querySelector(`a[href="${href}"]`));
  assert.equal(
    mobile.querySelector('[aria-current="page"]').textContent,
    '대회 규칙',
  );
  await click(mobile.querySelector('a[href="/support/certification"]'));
  assert.equal(currentPath, '/support/certification');
  assert.equal(
    desktop.querySelector('[aria-current="page"]').textContent,
    'ZOJ 인증 대회',
  );
  await click(menuButton());
  await click(
    document.querySelector('.site-mobile-nav a[href="/support/help"]'),
  );
  assert.equal(currentPath, '/support/help');
  assert.equal(document.querySelector('dialog'), null);
  client.clear();
});

test('contest header keeps shared navigation above the animated contest status', async () => {
  const Header = source('components/layout/Header.tsx').default;
  const contestHome = '/contests/sample';
  const key = ['public-contest', 'sample', 'anonymous'];
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  const now = Date.now();
  const contest = {
    title: '2026 ZOAC',
    status: 'open',
    start_at: new Date(now + 3_600_000).toISOString(),
    end_at: new Date(now + 7_200_000).toISOString(),
  };
  client.setQueryData(key, { contest });

  await act(() =>
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { key: 'contest', initialEntries: [`${contestHome}/submissions`] },
          h(Observer),
          h(Header),
        ),
      ),
    ),
  );
  try {
    const siteNav = document.querySelector('.site-desktop-nav');
    const contestNav = document.querySelector('.site-contest-context');
    const shared = '.site-header-inner > zoj-site-nav[product="contest"]';
    assert.equal(document.querySelectorAll(shared).length, 1);
    assert.ok(
      document.querySelector('.site-contest-slot > .site-contest-context'),
    );
    assert.equal(contestNav.closest('.site-header-navigation'), null);
    assert.ok(document.querySelector('header.zoj-header.site-header--contest'));
    const home = contestNav.querySelector('a.site-contest-name');
    assert.equal(home.textContent, '2026 ZOAC');
    assert.equal(home.getAttribute('href'), contestHome);
    assert.ok(siteNav.hasAttribute('inert'));
    assert.ok(menuButton().hasAttribute('inert'));
    const login = document.querySelector(
      '.site-header-actions a[href^="/login?"]',
    );
    assert.ok(login);
    const redirect = new dom.window.URL(login.href).searchParams;
    assert.equal(redirect.get('contestId'), 'sample');
    assert.equal(redirect.get('moveTo'), contestHome);
    await act(() => new Promise((resolve) => window.setTimeout(resolve, 10)));
    assert.match(contestNav.textContent, /시작 전시작까지 /);

    await act(async () => {
      client.setQueryData(key, {
        contest: {
          ...contest,
          start_at: new Date(now - 3_600_000).toISOString(),
        },
      });
      await new Promise((resolve) => window.setTimeout(resolve, 10));
    });
    assert.match(contestNav.textContent, /진행 중종료까지 /);
    await act(async () => {
      client.setQueryData(key, { contest: { ...contest, status: 'ended' } });
      await new Promise((resolve) => window.setTimeout(resolve, 10));
    });
    assert.equal(
      contestNav.querySelector('.site-contest-phase').textContent,
      '종료',
    );
    assert.equal(contestNav.querySelector('[role="timer"]'), null);

    await click(home);
    assert.equal(currentPath, contestHome);
    const brand = document.querySelector('.zoj-header__brand');
    const logo = brand.querySelector('a[aria-label="ZOJ 홈"]');
    assert.equal(brand.querySelectorAll('a').length, 1);
    assert.equal(logo.getAttribute('href'), 'https://zoj.kr/');
    assert.equal(
      logo.querySelector('.zoj-header__wordmark').textContent,
      'ZOJ Contest',
    );
    await act(() => navigate('/'));
    assert.equal(document.querySelector('.site-contest-context'), null);
    assert.equal(document.querySelectorAll(shared).length, 1);
    assert.equal(document.querySelector('.site-contest-slot'), null);
    assert.strictEqual(document.querySelector('.site-desktop-nav'), siteNav);
    assert.equal(siteNav.hasAttribute('inert'), false);
    assert.equal(menuButton().hasAttribute('inert'), false);
    assert.equal(
      siteNav.querySelector('a[href="/contests"]').textContent,
      '대회 목록',
    );
    assert.equal(siteNav.querySelector('a[href="/"]'), null);
    assert.equal(
      document.querySelector('.zoj-header__description').textContent,
      '프로그래밍 대회',
    );
    assert.ok(
      document.querySelector(
        '.zoj-header__actions zoj-service-links[product="contest"]',
      ),
    );
  } finally {
    client.clear();
  }
});

test('operator header shows the authorized dashboard contest and returns to the operator home', async () => {
  const Header = source('components/layout/Header.tsx').default;
  const { useSessionStore } = source('domains/identityAccess/sessionStore.ts');
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  const operatorHome = '/operator/contests/sample';
  useSessionStore.setState({
    generalSession: {
      accessToken: 'general-token',
      account: { email: 'operator@example.test' },
      operatorContests: [],
      participantContests: [],
      operatorSession: {
        accessToken: 'staff-token',
        staff: { contest_scopes: { sample: ['contest.*'] } },
      },
    },
  });
  const { tokenQueryIdentity } = source(
    'domains/identityAccess/queryIdentity.ts',
  );
  const { contestQueryKeys } = source('domains/contestRuntime/queryKeys.ts');
  client.setQueryData(
    contestQueryKeys.operatorTabDashboard(
      'sample',
      tokenQueryIdentity('staff-token'),
    ),
    {
      contest: {
        title: '운영 중인 대회',
        start_at: new Date(Date.now() - 600_000).toISOString(),
        end_at: new Date(Date.now() + 600_000).toISOString(),
        status: 'running',
      },
    },
  );
  try {
    await act(() =>
      root.render(
        h(
          QueryClientProvider,
          { client },
          h(
            MemoryRouter,
            { key: 'operator', initialEntries: [`${operatorHome}/settings`] },
            h(Observer),
            h(Header),
          ),
        ),
      ),
    );
    const name = document.querySelector('.site-contest-name');
    assert.equal(name.textContent, '운영 중인 대회');
    assert.equal(name.getAttribute('href'), operatorHome);
    assert.ok(
      document.querySelector('.site-desktop-nav').hasAttribute('inert'),
    );
    await act(() => new Promise((resolve) => window.setTimeout(resolve, 10)));
    assert.match(
      document.querySelector('.site-contest-timing').textContent,
      /진행 중종료까지/,
    );
    await click(name);
    assert.equal(currentPath, operatorHome);
    await act(() => useSessionStore.setState({ generalSession: null }));
    assert.equal(document.querySelector('.site-contest-name'), null);
  } finally {
    await act(() => useSessionStore.setState({ generalSession: null }));
    client.clear();
  }
});

test('Escape animates dismissal before restoring page scrolling', async () => {
  await click(menuButton());
  assert.equal(document.body.style.overflow, 'hidden');
  await act(() =>
    document
      .querySelector('dialog')
      .dispatchEvent(new dom.window.Event('cancel', { cancelable: true })),
  );
  assert.equal(
    document.querySelector('.site-menu-drawer').dataset.state,
    'closing',
  );
  await finishClosing();
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(document.body.style.overflow, '');
});

test('returning to a desktop width closes the menu and removes resize listeners on unmount', async () => {
  await click(menuButton());
  await act(() => resized({ matches: true }));
  assert.equal(document.querySelector('dialog'), null);
  await act(() => root.render(null));
  assert.equal(resized, null);
});

async function finishClosing() {
  const event = new dom.window.Event('animationend', { bubbles: true });
  Object.defineProperty(event, 'animationName', {
    value: 'site-menu-slide-out',
  });
  await act(() =>
    document.querySelector('.site-menu-drawer').dispatchEvent(event),
  );
}

test('backdrop dismissal uses the exit animation and restores trigger focus', async () => {
  menuButton().focus();
  await click(menuButton());
  const backdrop = document.querySelector('.zoj-modal-backdrop');
  await act(() => {
    backdrop.dispatchEvent(
      new dom.window.Event('pointerdown', { bubbles: true }),
    );
    backdrop.click();
  });
  assert.equal(
    document.querySelector('.site-menu-drawer').dataset.state,
    'closing',
  );
  assert.equal(menuButton().getAttribute('aria-expanded'), 'false');
  await finishClosing();
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(document.activeElement, menuButton());
});

test('reduced motion dismisses immediately without waiting for animation', async () => {
  reducedMotion = true;
  await click(menuButton());
  await click(document.querySelector('[aria-label="메뉴 닫기"]'));
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(document.body.style.overflow, '');
});

test('interrupted animation still releases the modal and its scroll lock', async () => {
  await click(menuButton());
  await click(document.querySelector('[aria-label="메뉴 닫기"]'));
  assert.equal(
    document.querySelector('.site-menu-drawer').dataset.state,
    'closing',
  );
  await act(() => new Promise((resolve) => window.setTimeout(resolve, 300)));
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(document.body.style.overflow, '');
});

test('scroll clearance follows header resizing and is removed on unmount', async () => {
  const style = document.documentElement.style;
  assert.equal(style.getPropertyValue('--zoj-site-header-height'), '65px');
  headerHeight = 112.5;
  await act(() => headerResize());
  assert.equal(style.getPropertyValue('--zoj-site-header-height'), '113px');
  headerHeight = 69;
  await act(() => window.dispatchEvent(new window.Event('resize')));
  assert.equal(style.getPropertyValue('--zoj-site-header-height'), '69px');
  await act(() => root.render(null));
  assert.equal(style.getPropertyValue('--zoj-site-header-height'), '');
  assert.equal(disconnected, true);
});
