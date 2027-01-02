const { test, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');

const dom = new JSDOM('<html><body></body></html>', {
  url: 'https://zoj.test/support',
});
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { act } = React;
const h = React.createElement;
const { createRoot } = require('react-dom/client');
const { MemoryRouter, useLocation } = require('react-router-dom');
const cache = new Map();
let submitted = 0;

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
    if (id === '@/utils/Icons') return { SvgIcon: () => null };
    if (id === '@/components/common/PublicHero')
      return {
        __esModule: true,
        default: ({ children }) => h('header', null, children),
      };
    if (id === '@/components/common/PublicExperience')
      return {
        ExperienceArrow: () => null,
        ExperienceReveal: ({ children }) => h('div', null, children),
      };
    if (id === '@/shared/unsaved/useUnsavedForm')
      return {
        __esModule: true,
        default: () => ({ confirm: (action) => action(), formProps: {} }),
      };
    if (id === '@tanstack/react-query')
      return {
        useMutation: () => ({
          mutate: () => submitted++,
          isPending: false,
          isError: false,
          reset() {},
        }),
      };
    if (id === '@/domains/serviceCommunication/api') return {};
    const relative = id.startsWith('@/')
      ? id.slice(2)
      : id.startsWith('.')
        ? path.relative(
            path.resolve(__dirname, '../src'),
            path.resolve(path.dirname(filename), id),
          )
        : undefined;
    if (!relative) return native(id);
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

const Page = source('pages/public/SupportGuidePage.tsx').default;
function Fixture() {
  const location = useLocation();
  return h(
    React.Fragment,
    null,
    h('output', { id: 'location' }, location.pathname + location.search),
    h(Page),
  );
}
let host, root;
beforeEach(() => {
  submitted = 0;
  document.body.innerHTML = '<main></main>';
  host = document.querySelector('main');
  root = createRoot(host);
});
afterEach(async () => {
  assert.equal(
    submitted,
    0,
    'browsing support must never submit a contact inquiry',
  );
  await act(async () => root.unmount());
});
after(() => dom.window.close());
async function render(url) {
  await act(async () =>
    root.render(h(MemoryRouter, { initialEntries: [url] }, h(Fixture))),
  );
}

for (const url of [
  '/support',
  '/support/guide/',
  '/support?tab=guide',
  '/support?tab=invalid',
]) {
  test(`${url} no longer opens the participation guide`, async () => {
    await render(url);
    assert.ok(host.querySelector('iframe[src="/_zoj/errors/404"]'));
    assert.equal(host.querySelector('zoj-contact-form'), null);
  });
}

for (const [url, tab] of [
  ['/support/rules', 'rules'],
  ['/support/help', 'help'],
  ['/support?tab=help', 'help'],
  ['/support/rules?tab=privacy', 'rules'],
]) {
  test(`${url} opens the expected support content`, async () => {
    await render(url);
    assert.equal(
      host.querySelector('[role="region"]').id,
      `support-panel-${tab}`,
    );
    assert.equal(host.querySelector('[role="tablist"]'), null);
    assert.equal(host.querySelector('[role="tab"]'), null);
    assert.ok(host.querySelector(`#support-title-${tab}`));
  });
}

for (const url of ['/support/contact', '/support?tab=contact']) {
  test(`${url} opens the common inquiry form`, async () => {
    await render(url);
    assert.equal(host.querySelectorAll('zoj-contact-form').length, 1);
    assert.equal(host.querySelector('.support-contact-form'), null);
  });
}

test('legacy support links resolve to the header destination and preserve other parameters', async () => {
  await render('/support?tab=help&from=legacy#support-content');
  assert.equal(
    host.querySelector('#location').textContent,
    '/support/help?from=legacy',
  );
  assert.equal(host.querySelector('[role="region"]').id, 'support-panel-help');
  assert.equal(host.querySelectorAll('[role="tablist"]').length, 0);
});

test('contest rules show all participation policies in a single list', async () => {
  await render('/support/rules');
  assert.equal(
    host.querySelector('.contest-public-page-heading h1').textContent,
    '대회 규칙',
  );
  const rules = host.querySelector('#support-panel-rules dl');
  assert.equal(rules.querySelectorAll('dt').length, 3);
  assert.equal(rules.querySelectorAll('dd p').length, 6);
  assert.ok(host.querySelector('a[href="/support/contact"]'));
  assert.ok(host.querySelector('a[href="/support/certification"]'));
});

test('ranking rules live only in contest rules and preserve both scoring modes', async () => {
  await render('/support/rules');
  assert.ok(host.querySelector('#judge-scoreboard'));
  for (const mode of ['icpc', 'ioi']) {
    assert.ok(host.querySelector(`a[href="#judge-scoreboard-${mode}"]`));
  }
  assert.match(
    host.querySelector('#judge-scoreboard-icpc').textContent,
    /마지막으로 푼 시각/,
  );
  assert.match(
    host.querySelector('#judge-scoreboard-ioi').textContent,
    /총점이 높은 팀이 앞서고, 같으면 공동 순위/,
  );
});

test('help filters by answer content and restores the full list without leaving the page', async () => {
  await render('/support/help');
  assert.equal(host.querySelector('a[href="/support"]'), null);
  const field = host.querySelector('input[type="search"]');
  const total = host.querySelectorAll('details').length;
  const search = async (text) =>
    act(async () => {
      const { set } = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      );
      set.call(field, text);
      field.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
  await search('프리 즈');
  assert.equal(host.querySelectorAll('details').length, 1);
  assert.match(host.querySelector('summary').textContent, /스코어보드/);
  await search('nevermatchesanyquestion');
  assert.equal(host.querySelectorAll('details').length, 0);
  await act(async () => host.querySelector('.zh-help-empty button').click());
  assert.equal(host.querySelectorAll('details').length, total);
  assert.equal(field.value, '');
  assert.equal(host.querySelector('#location').textContent, '/support/help');
});

test('certification guide links criteria and deadlines to an opt-in application', async () => {
  await render('/support/certification');
  const article = host.querySelector('.cert-guide');
  assert.equal(article.querySelector('h1').textContent, 'ZOJ 인증 대회란?');
  assert.match(article.textContent, /시작 14일 전까지/);
  assert.match(article.textContent, /시작 7일 전까지/);
  assert.match(article.textContent, /외부 검수/);
  assert.match(article.textContent, /최종 승인 전까지/);
  assert.match(
    article.textContent,
    /운영자를 추가하거나 교체해도 인증과 개최 승인은 유지/,
  );
  assert.match(article.textContent, /대회 총괄은 대회 운영 경험도 1회 이상/);
  assert.equal(article.querySelectorAll('tbody tr').length, 4);
  assert.ok(article.querySelector('a[href="/support/host?certification=1"]'));
});

test('certification example follows the site language and theme and links to HEPC', async () => {
  await render('/support/certification');
  const example = host.querySelector('.cert-example');
  const image = example.querySelector('img');
  const mobile = example.querySelector('source');
  assert.match(image.alt, /2026 HEPC.*체크 마크/);
  assert.equal(
    example.querySelector('a').getAttribute('href'),
    '/contests/33c0009c-9219-4bb8-93ad-0b7dd092fe70',
  );
  assert.match(image.src, /hepc-2026-ko-light-wide\.png$/);
  const html = document.documentElement;
  try {
    for (const lang of ['ko', 'en', 'ja', 'zh-CN']) {
      for (const theme of ['light', 'dark']) {
        await act(async () => {
          html.lang = lang;
          html.dataset.zojTheme = theme;
        });
        const base = `/guides/certification/hepc-2026-${lang}-${theme}`;
        assert.equal(image.getAttribute('src'), base + '-wide.png');
        assert.equal(mobile.getAttribute('srcset'), base + '-narrow.png');
        for (const size of ['wide', 'narrow']) {
          assert.ok(
            fs.existsSync(
              path.join(__dirname, '../public', base + '-' + size + '.png'),
            ),
          );
        }
      }
    }
  } finally {
    await act(async () => {
      html.removeAttribute('lang');
      html.removeAttribute('data-zoj-theme');
    });
  }
});
