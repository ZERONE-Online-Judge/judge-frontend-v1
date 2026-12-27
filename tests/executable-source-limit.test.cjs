const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><div id="app"></div>', {
  url: 'https://contest.example.org/',
  pretendToBeVisual: true,
});
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { createRoot } = require('react-dom/client');
let editor,
  changes = [],
  restores = [],
  requests = [];
function FakeMonaco(props) {
  editor = props;
  React.useEffect(
    () =>
      props.onMount({
        updateOptions() {},
        getModel: () => ({
          getLineCount: () => (editor.value ?? '').split('\n').length,
        }),
        onDidChangeModel: () => ({ dispose() {} }),
        onDidChangeModelContent: () => ({ dispose() {} }),
        setValue: (value) => {
          restores.push(value);
          props.onChange(value);
        },
      }),
    [],
  );
  return React.createElement('div', { 'data-monaco': true });
}
const cache = new Map();
function load(relative) {
  const file = path.resolve(__dirname, '../src', relative);
  if (cache.has(file)) return cache.get(file).exports;
  const m = new Module(file, module);
  m.filename = file;
  m.paths = Module._nodeModulePaths(path.dirname(file));
  const native = m.require.bind(m);
  m.require = (id) => {
    if (id === '@/domains/identityAccess/sessionStore')
      return {
        useSessionStore: (selector) =>
          selector({ generalSession: { account: { account_id: 'me' } } }),
      };
    if (id === '@/shared/lib/loginRedirect')
      return { centralSsoOrigin: () => 'https://sso.example.org' };
    if (id.endsWith('/LocalMonacoEditor') || id === './LocalMonacoEditor')
      return { __esModule: true, default: FakeMonaco };
    if (id === '@/shared/api/client')
      return {
        API_BASE_URL: '/api',
        apiRequest: async (...args) => {
          requests.push(args);
          return {};
        },
      };
    if (id === '@/shared/lib/files')
      return { encodeStorageKey: (x) => x, sha256Hex: () => '' };
    if (id.endsWith('/problemCodeOrder'))
      return { sortProblemsByCode: (x) => x };
    if (!id.startsWith('@/') && !id.startsWith('.')) return native(id);
    const target = id.startsWith('@/')
      ? path.resolve(__dirname, '../src', id.slice(2))
      : path.resolve(path.dirname(file), id);
    const exact = [target, target + '.ts', target + '.tsx'].find((name) =>
      fs.existsSync(name),
    );
    if (!exact) throw new Error('Missing test import ' + id);
    return load(path.relative(path.resolve(__dirname, '../src'), exact));
  };
  cache.set(file, m);
  m._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    file,
  );
  return m.exports;
}
const limits = load('domains/submissionScoreboard/sourceLimits.ts');
const api = load('domains/submissionScoreboard/api.ts');
const assets = load('domains/problemManagement/api.ts');
const CodeEditor = load('shared/ui/CodeEditor.tsx').default;
const originalFetch = global.fetch;
after(() => {
  global.fetch = originalFetch;
  dom.window.close();
});

test('UTF-8 source limit accepts exactly1MiB and rejects byteN+1', () => {
  const cap = 1048576;
  assert.equal(limits.SUBMISSION_SOURCE_LIMIT, cap);
  for (const value of [
    'x'.repeat(cap),
    '가'.repeat(349525) + 'x',
    '🙂'.repeat(262144),
  ]) {
    assert.equal(limits.sourceBytes(value), cap);
    assert.equal(limits.checkSubmissionSource(value), null);
    assert.match(limits.checkSubmissionSource(value + 'x'), /UTF-8.*1 MiB/);
  }
});

test('all server submission entrypoints validate bytes before sending requests', async () => {
  requests = [];
  for (const fn of [
    api.createSubmission,
    api.createMockSubmission,
    api.createOperatorTestSubmission,
  ]) {
    await assert.rejects(
      fn('contest', 'problem', 'synthetic', {
        language: 'cpp17',
        source_code: '가'.repeat(349526),
      }),
      /UTF-8.*1 MiB/,
    );
  }
  assert.equal(requests.length, 0);
  await api.createSubmission('contest', 'problem', 'synthetic', {
    language: 'cpp17',
    source_code: 'x'.repeat(1048576),
  });
  assert.equal(requests.length, 1);
});

test('verification file read supports full1MiB UTF-8 and rejects extra bytes/NUL', async () => {
  let range;
  global.fetch = async (_url, options) => {
    range = options.headers.Range;
    return new global.Response('가'.repeat(349525) + 'x');
  };
  assert.equal(
    (await assets.getStorageObjectText('owned/source', 'synthetic')).length,
    349526,
  );
  assert.equal(range, 'bytes=0-1048576');
  global.fetch = async () => new global.Response('x'.repeat(1048577));
  await assert.rejects(
    assets.getStorageObjectText('owned/source', 'synthetic'),
    /UTF-8.*1 MiB/,
  );
  global.fetch = async () => new global.Response('x'.repeat(8192) + '\0');
  await assert.rejects(
    assets.getStorageObjectText('owned/source', 'synthetic'),
    /텍스트 소스/,
  );
});

test('Monaco validates resulting replacement, permits big selected paste, and restores oversized edit once', async () => {
  changes = [];
  restores = [];
  global.fetch = async (url) => {
    assert.equal(url.pathname, '/api/account/editor/theme');
    return {
      ok: true,
      json: async () => ({ data: { account_id: 'me', theme: 'monokai' } }),
    };
  };
  const value = 'x'.repeat(900000);
  const root = createRoot(document.getElementById('app'));
  function ControlledEditor() {
    const [text, setText] = React.useState(value);
    return React.createElement(CodeEditor, {
      value: text,
      language: 'cpp17',
      onChange: (next) => {
        changes.push(next);
        setText(next);
      },
    });
  }
  await React.act(async () => {
    root.render(React.createElement(ControlledEditor));
    await new Promise((resolve) => global.setTimeout(resolve, 0));
  });
  assert.ok(document.querySelector('[data-monaco]'));
  assert.equal(editor.theme, 'zoj-code-monokai');
  const paste = new window.Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(paste, 'clipboardData', {
    value: { getData: () => 'y'.repeat(900000) },
  });
  document.querySelector('[data-monaco]').dispatchEvent(paste);
  assert.equal(paste.defaultPrevented, false);
  await React.act(async () => editor.onChange('y'.repeat(900000)));
  assert.equal(changes.length, 1);
  assert.equal(changes[0].length, 900000);
  await React.act(async () => editor.onChange('🙂'.repeat(262144)));
  assert.equal(changes.length, 2);
  await React.act(async () => editor.onChange('🙂'.repeat(262144) + 'x'));
  assert.equal(changes.length, 2);
  assert.deepEqual(restores, ['🙂'.repeat(262144)]);
  assert.match(document.body.textContent, /UTF-8.*1 MiB/);
  await React.act(async () => root.unmount());
});

test('browser-direct executable512KiB gate remains separate', async () => {
  const { sourceFileText } = load('shared/lib/largeText.ts');
  await assert.rejects(
    sourceFileText({ size: 524289 }),
    /브라우저에서 직접 실행/,
  );
});
