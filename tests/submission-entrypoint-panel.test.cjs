const { test, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<body></body>', {
  url: 'https://zoj.kr/contests/synthetic/problems/a',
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
const { act, createElement: h } = React;
const { createRoot } = require('react-dom/client');
const cache = new Map();
const nativeFetch = global.fetch;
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
    if (id.endsWith('?raw')) {
      const relativeAsset = id.replace(/^@\//, '').replace(/\?raw$/, '');
      return fs.readFileSync(
        path.resolve(__dirname, '../src', relativeAsset),
        'utf8',
      );
    }
    if (id === '@/shared/ui/CodeEditor')
      return {
        __esModule: true,
        default: ({ value, onChange, disabled }) =>
          h('textarea', {
            value,
            disabled,
            onChange: (event) => onChange(event.target.value),
            'aria-label': '제출 코드',
          }),
      };
    if (id.startsWith('@/') || id.startsWith('.')) {
      const base = id.startsWith('@/')
        ? path.resolve(__dirname, '../src', id.slice(2))
        : path.resolve(path.dirname(filename), id);
      const target = [base, base + '.ts', base + '.tsx'].find((file) =>
        fs.existsSync(file),
      );
      assert.ok(target, `Cannot resolve ${id}`);
      return source(path.relative(path.resolve(__dirname, '../src'), target));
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
        esModuleInterop: true,
      },
    }).outputText,
    filename,
  );
  return loaded.exports;
}
const validJava =
  'public class Main { public static void main(String[] args) { System.out.println(1); } }';
const validKotlin = 'fun main() { println(1) }';
const warningJava =
  'public class Different { public static void main(String[] args) {} }';
let root, host, props, submissions, requests, sourceChanges, languageChanges;
async function render(next = {}) {
  props = { ...props, ...next };
  const Panel = source(
    'components/contest/problem/ProblemSubmitPanel.tsx',
  ).default;
  await act(() => root.render(h(Panel, props)));
}
function button(text) {
  return [...document.querySelectorAll('button')].find(
    (item) =>
      item.textContent.trim() === text ||
      item.getAttribute('aria-label') === text,
  );
}
async function click(text) {
  const target = button(text);
  assert.ok(target, `Missing button: ${text}`);
  await act(() => target.click());
}
beforeEach(() => {
  document.body.innerHTML = '<main></main>';
  host = document.querySelector('main');
  root = createRoot(host);
  submissions = [];
  requests = [];
  sourceChanges = [];
  languageChanges = [];
  global.fetch = (...args) => {
    requests.push(args);
    throw new Error('The pre-submit check must never call APIs');
  };
  props = {
    language: 'java8',
    sourceCode: validJava,
    submissionContextKey: 'contest:problem-a:participant',
    problemCode: 'A',
    problemTitle: '가상 문제',
    isSubmitting: false,
    message: '',
    messageStatus: 'idle',
    canSubmit: true,
    onLanguageChange: (language) => languageChanges.push(language),
    onSourceCodeChange: (code) => sourceChanges.push(code),
    onSubmit: () =>
      submissions.push({
        language: props.language,
        sourceCode: props.sourceCode,
        context: props.submissionContextKey,
      }),
  };
});
afterEach(async () => {
  await act(() => root.unmount());
  assert.deepEqual(requests, []);
  assert.deepEqual(
    sourceChanges,
    [],
    'The guard must not rewrite submitted code',
  );
  assert.deepEqual(languageChanges, []);
});
after(() => {
  global.fetch = nativeFetch;
  dom.window.close();
});

test('contest side panel keeps the pin setting for submissions and mock judging', async () => {
  window.localStorage.removeItem('zoj.contest.pinSubmit.v1');
  await render({ layout: 'side' });
  const pin = button('상단 고정');
  assert.equal(pin.getAttribute('aria-checked'), 'true');
  const editor = host.querySelector('textarea');
  await click('상단 고정');
  assert.equal(pin.getAttribute('aria-checked'), 'false');
  assert.equal(host.querySelector('textarea'), editor);
  await render({ layout: 'standalone' });
  assert.equal(button('상단 고정'), undefined);
  await render({ layout: 'side', title: '모의채점' });
  assert.equal(button('상단 고정').getAttribute('aria-checked'), 'false');
  await click('상단 고정');
  assert.equal(button('상단 고정').getAttribute('aria-checked'), 'true');
  assert.deepEqual(submissions, []);
});

test('valid Java keeps naming guidance and submits exact bytes without a modal', async () => {
  const code = validJava.replaceAll(' ', ' \r\n');
  await render({ sourceCode: code });
  assert.match(
    host.textContent,
    /클래스 이름은 Main, 메인 메서드 이름은 main으로 해주세요\./,
  );
  assert.doesNotMatch(host.textContent, /저장합니다|제출 전에 안내/);
  await click('제출하기');
  assert.equal(document.querySelector('dialog'), null);
  assert.deepEqual(submissions, [
    {
      language: 'java8',
      sourceCode: code,
      context: props.submissionContextKey,
    },
  ]);
});

test('valid Kotlin including a packaged object main submits directly with naming guidance', async () => {
  for (const code of [
    validKotlin,
    'package example\nobject Solution { @JvmStatic fun main(args: Array<String>) {} }',
  ]) {
    await render({ language: 'kotlin', sourceCode: code });
    assert.match(host.textContent, /메인 함수 이름은 main으로 해주세요\./);
    assert.doesNotMatch(host.textContent, /JAR|저장합니다|제출 전에 안내/);
    await click('제출하기');
    assert.equal(document.querySelector('dialog'), null);
    assert.equal(submissions.at(-1).sourceCode, code);
  }
  assert.equal(submissions.length, 2);
});

test('Kotlin warnings can be cancelled without submitting', async () => {
  await render({
    language: 'kotlin',
    sourceCode: 'class Main { fun main() {} }',
  });
  await click('제출하기');
  assert.match(
    document.querySelector('dialog').textContent,
    /Kotlin 제출 전 확인/,
  );
  assert.equal(submissions.length, 0);
  await click('코드 수정');
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(submissions.length, 0);
});

test('warning findings allow an explicit override and preserve the exact source bytes', async () => {
  const code =
    'public class Different {\r\n  public static void main(String[] args) {}\r\n}\r\n';
  await render({ sourceCode: code });
  await click('제출하기');
  assert.match(
    document.querySelector('dialog').textContent,
    /Main.java와 클래스 이름/,
  );
  assert.match(document.querySelector('dialog').textContent, /그대로 제출/);
  assert.equal(submissions.length, 0);
  const dialog = document.querySelector('dialog');
  assert.equal(dialog.querySelectorAll('li').length, 1);
  assert.doesNotMatch(
    dialog.textContent,
    /실행 방식|기본 실행 형식을 확인|확인이 필요한 항목/,
  );
  assert.match(dialog.textContent, /소스 형식만 확인/);
  await click('그대로 제출');
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].sourceCode, code);
});

test('C++ submits directly and never shows JVM filename or confirmation', async () => {
  const code = '#include <iostream>\nint main() { return 0; }';
  await render({ language: 'cpp17', sourceCode: code });
  await click('제출하기');
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].sourceCode, code);
  assert.doesNotMatch(host.textContent, /Main\.java|Main\.kt/);
});

test('incorrect C++ standard header case needs confirmation and preserves the exact code', async () => {
  const code = '#include <String>\r\n#include <Vector>\r\nint main() {}\r\n';
  await render({ language: 'cpp17', sourceCode: code });
  await click('제출하기');
  const dialog = document.querySelector('dialog');
  assert.ok(dialog);
  assert.match(dialog.textContent, /C\+\+ 제출 전 확인/);
  assert.match(dialog.textContent, /헤더 이름의 대소문자/);
  assert.match(dialog.textContent, /리눅스/);
  assert.match(dialog.textContent, /1행.*<String>.*→.*<string>/s);
  assert.match(dialog.textContent, /2행.*<Vector>.*→.*<vector>/s);
  assert.doesNotMatch(dialog.textContent, /Main\.java|기본 제출 예시/);
  assert.equal(submissions.length, 0);
  await click('그대로 제출');
  assert.equal(document.querySelector('dialog'), null);
  assert.deepEqual(submissions, [
    {
      language: 'cpp17',
      sourceCode: code,
      context: props.submissionContextKey,
    },
  ]);
});

test('C header warnings can be dismissed, corrected, and then submitted without another modal', async () => {
  await render({
    language: 'c99',
    sourceCode: '#include <STDIO.H>\nint main(void) {}',
  });
  await click('제출하기');
  assert.match(document.querySelector('dialog').textContent, /C 제출 전 확인/);
  assert.match(
    document.querySelector('dialog').textContent,
    /<STDIO\.H>.*<stdio\.h>/s,
  );
  await click('코드 수정');
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(submissions.length, 0);
  const code = '#include <stdio.h>\nint main(void) {}';
  await render({ sourceCode: code });
  await click('제출하기');
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(submissions[0].sourceCode, code);
});

test('custom quoted headers and fake directives never require confirmation', async () => {
  const code =
    '#include "String"\n#include <MyLibrary.h>\n// #include <String>\nconst char* s = R"(#include <Vector>)";\nint main() {}';
  await render({ language: 'cpp17', sourceCode: code });
  await click('제출하기');
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(submissions[0].sourceCode, code);
});

test('a changed C++ source or problem cannot reuse the previous header confirmation', async () => {
  const code = '#include <String>\nint main() {}';
  await render({ language: 'cpp17', sourceCode: code });
  await click('제출하기');
  assert.ok(document.querySelector('dialog'));
  await render({ sourceCode: code + '\n// changed' });
  assert.equal(document.querySelector('dialog'), null);
  await render({ sourceCode: code });
  assert.equal(document.querySelector('dialog'), null);
  await click('제출하기');
  assert.ok(document.querySelector('dialog'));
  await render({ submissionContextKey: 'another-problem' });
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(submissions.length, 0);
});

test('double header confirmation clicks create just one submission', async () => {
  await render({
    language: 'cpp17',
    sourceCode: '#include <String>\nint main() {}',
  });
  await click('제출하기');
  const confirm = button('그대로 제출');
  await act(() => {
    confirm.click();
    confirm.click();
  });
  assert.equal(submissions.length, 1);
  assert.equal(document.querySelector('dialog'), null);
});

test('cancel with Escape restores the submit control without creating a request', async () => {
  await render({ sourceCode: warningJava });
  button('제출하기').focus();
  await click('제출하기');
  await act(() =>
    document
      .querySelector('dialog')
      .dispatchEvent(new window.Event('cancel', { cancelable: true })),
  );
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(submissions.length, 0);
  assert.equal(document.activeElement, button('제출하기'));
});

for (const [name, change] of [
  ['source', { sourceCode: warningJava + '\n// changed' }],
  ['language', { language: 'kotlin', sourceCode: validKotlin }],
  ['problem', { submissionContextKey: 'contest:problem-b:participant' }],
  ['mode', { submissionContextKey: 'contest:problem-a:preview' }],
  ['allowed languages', { allowedLanguages: ['java8'] }],
  ['permission', { canSubmit: false }],
  ['pending', { isSubmitting: true }],
])
  test(`${name} changes permanently discard a checked snapshot`, async () => {
    await render({ sourceCode: warningJava });
    const original = { ...props };
    await click('제출하기');
    assert.ok(document.querySelector('dialog'));
    await render(change);
    assert.equal(document.querySelector('dialog'), null);
    assert.equal(submissions.length, 0);
    await render(original);
    assert.equal(
      document.querySelector('dialog'),
      null,
      'Restoring old values must not revive old confirmation',
    );
    await click('제출하기');
    assert.ok(document.querySelector('dialog'));
    assert.equal(submissions.length, 0);
  });

test('blank code, pending state, denied permission and disallowed languages cannot submit or open confirmation', async () => {
  for (const patch of [
    { sourceCode: ' \n ' },
    { isSubmitting: true },
    { canSubmit: false },
    { allowedLanguages: ['cpp17'] },
  ]) {
    await render({
      sourceCode: validJava,
      isSubmitting: false,
      canSubmit: true,
      allowedLanguages: undefined,
      ...patch,
    });
    assert.equal(
      button('제출하기')?.disabled ?? button('제출 중')?.disabled,
      true,
    );
    const target = button('제출하기') || button('제출 중');
    await act(() => target.click());
    assert.equal(submissions.length, 0);
    assert.equal(document.querySelector('dialog'), null);
  }
});

test('contest and problem language settings combine without aliasing independent Python runtimes', () => {
  const { effectiveJudgeLanguages, judgeLanguages } = source(
    'domains/submissionScoreboard/languagePreference.ts',
  );
  assert.deepEqual(effectiveJudgeLanguages(), judgeLanguages);
  assert.deepEqual(effectiveJudgeLanguages(null, ['java8']), ['java8']);
  assert.deepEqual(effectiveJudgeLanguages(['c99'], undefined), ['c99']);
  assert.deepEqual(
    effectiveJudgeLanguages(['cpp17', 'python311'], ['python313', 'java8']),
    [],
  );
  assert.deepEqual(effectiveJudgeLanguages(['cpp17'], ['java8']), []);
  assert.deepEqual(effectiveJudgeLanguages([], ['cpp17']), []);
});

test('submission offers only the intersection and preserves code if it becomes empty', async () => {
  const { effectiveJudgeLanguages } = source(
    'domains/submissionScoreboard/languagePreference.ts',
  );
  const code = 'print(1)\n';
  const problemLanguages = ['python311', 'java8'];
  await render({
    allowedLanguages: effectiveJudgeLanguages(
      ['cpp17', 'python311'],
      problemLanguages,
    ),
    language: 'python311',
    sourceCode: code,
  });
  let selector = host.querySelector('select[aria-label="제출 언어"]');
  assert.deepEqual(
    [...selector.options].map((option) => option.value),
    ['python311'],
  );
  await click('제출하기');
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].sourceCode, code);

  await render({
    allowedLanguages: effectiveJudgeLanguages(['cpp17'], problemLanguages),
  });
  selector = host.querySelector('select[aria-label="제출 언어"]');
  assert.equal(selector.disabled, true);
  assert.equal(button('제출하기').disabled, true);
  assert.equal(host.querySelector('textarea').disabled, true);
  assert.equal(host.querySelector('textarea').value, code);
  assert.match(host.textContent, /공통으로 허용한 제출 언어가 없습니다/);
  await click('제출하기');
  assert.equal(submissions.length, 1);
});

test('double confirmation clicks can create only one submission', async () => {
  await render({ sourceCode: warningJava });
  await click('제출하기');
  const confirm = button('그대로 제출');
  await act(() => {
    confirm.click();
    confirm.click();
  });
  assert.equal(submissions.length, 1);
  assert.equal(document.querySelector('dialog'), null);
});

test('valid JVM direct submissions prevent same-batch duplicates but allow an immediate explicit retry', async () => {
  await render();
  const submit = button('제출하기');
  await act(() => {
    submit.click();
    submit.click();
  });
  assert.equal(submissions.length, 1);
  assert.equal(document.querySelector('dialog'), null);
  await click('제출하기');
  assert.equal(
    submissions.length,
    2,
    'A completed failure must not impose an artificial retry delay',
  );
});

test('a legacy source waits for an explicit allowed language without rewriting the code', async () => {
  const original = 'print("original code")';
  await render({
    language: 'cpp17',
    allowedLanguages: ['cpp17'],
    sourceCode: original,
    languageSelectionRequired: true,
    editorLanguage: 'python3',
  });
  const select = host.querySelector('select[aria-label="제출 언어"]');
  assert.equal(select.value, '');
  assert.equal(button('제출하기').disabled, true);
  assert.equal(host.querySelector('textarea').value, original);
  assert.equal(host.querySelector('textarea').disabled, true);
  await click('제출하기');
  assert.deepEqual(submissions, []);
  await act(() => {
    select.value = 'cpp17';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  assert.deepEqual(languageChanges, ['cpp17']);
  languageChanges.length = 0;
  await render({
    language: 'cpp17',
    allowedLanguages: ['cpp17'],
    sourceCode: original,
    languageSelectionRequired: false,
    editorLanguage: 'cpp17',
  });
  assert.equal(button('제출하기').disabled, false);
  assert.equal(host.querySelector('textarea').value, original);
});

test('entrypoint and library findings both require confirmation of the same exact snapshot', async () => {
  const code =
    'import java.Util.Scanner;\r\npublic class Different { public static void main(String[] args){} }\r\n';
  await render({ language: 'java21', sourceCode: code });
  await click('제출하기');
  assert.match(
    document.querySelector('dialog').textContent,
    /Main.java와 클래스 이름/,
  );
  assert.equal(submissions.length, 0);
  await click('그대로 제출');
  assert.match(
    document.querySelector('dialog').textContent,
    /표준 라이브러리 이름/,
  );
  assert.match(
    document.querySelector('dialog').textContent,
    /java.Util.Scanner.*java.util.Scanner/,
  );
  assert.equal(submissions.length, 0);
  const confirm = button('그대로 제출');
  await act(() => {
    confirm.click();
    confirm.click();
  });
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].sourceCode, code);
});
test('editing after entry confirmation invalidates library continuation permanently', async () => {
  const code = 'import java.Util.Scanner;\npublic class Wrong {}';
  await render({ language: 'java21', sourceCode: code });
  await click('제출하기');
  await click('그대로 제출');
  assert.ok(document.querySelector('dialog'));
  await render({ sourceCode: code + '\n// edit' });
  assert.equal(document.querySelector('dialog'), null);
  await render({ sourceCode: code });
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(submissions.length, 0);
});
test('every relevant compiled family uses the existing soft confirmation without changing code', async () => {
  for (const [language, code, label] of [
    ['csharp', 'class Program { void Solve(){} }', 'C#'],
    ['go', 'package wrong\nfunc main(){}', 'Go'],
    ['rust2024', 'fn helper(){}', 'Rust'],
    ['c17', 'void helper(void){}', 'C'],
  ]) {
    await render({ language, sourceCode: code });
    await click('제출하기');
    assert.match(
      document.querySelector('dialog').textContent,
      new RegExp(label.replace('#', '\\#') + ' 제출 전 확인'),
    );
    await click('그대로 제출');
    assert.equal(submissions.at(-1).sourceCode, code);
  }
});
test('Python/Node/TypeScript run top-level code but still confirm known stdlib spelling', async () => {
  for (const [language, code] of [
    ['python314', 'import Sys\nprint(42)'],
    ['javascript', "require('FS'); console.log(42)"],
    ['typescript', "import fs from 'FS'; console.log(42)"],
  ]) {
    await render({ language, sourceCode: code });
    await click('제출하기');
    assert.match(
      document.querySelector('dialog').textContent,
      /표준 라이브러리 이름/,
    );
    assert.doesNotMatch(
      document.querySelector('dialog').textContent,
      /Main\.(java|kt|py|js|ts)/,
    );
    await click('그대로 제출');
    assert.equal(submissions.at(-1).sourceCode, code);
  }
});
test('server all-22 language response renders all choices while explicit subsets remain exact', async () => {
  const ids = require('../src/shared/judgeCatalog.ts').ACTIVE_LANGUAGE_IDS;
  await render({
    allowedLanguages: [...ids],
    language: 'java25',
    sourceCode: 'void main(){}',
  });
  assert.deepEqual(
    [...host.querySelector('select[aria-label="제출 언어"]').options].map(
      (o) => o.value,
    ),
    [...ids],
  );
  assert.match(host.textContent, /최상위 void main/);
  await click('제출하기');
  assert.equal(document.querySelector('dialog'), null);
  await render({
    allowedLanguages: ['python314', 'kotlin24'],
    language: 'python314',
    sourceCode: 'print(42)',
  });
  assert.deepEqual(
    [...host.querySelector('select[aria-label="제출 언어"]').options].map(
      (o) => o.value,
    ),
    ids.filter((id) => ['python314', 'kotlin24'].includes(id)),
  );
});

test('submitting a passed example still requires the Java entry point confirmation', async () => {
  const code =
    'public class Different { public static void main(String[] args) {} }';
  await render({
    language: 'java8',
    sourceCode: code,
    sampleRunner: {
      start: async () => ({
        token: 'test',
        examples: [{ input: '', output: 'ok' }],
      }),
      read: async () => ({
        status: 'accepted',
        done: true,
        cases: [{ index: 1, status: 'accepted', output: 'ok\n' }],
      }),
    },
  });
  await act(async () => button('테스트하기').click());
  const submit = document.querySelector('.zoj-sample-submit');
  assert.equal(submit.textContent, '제출하기');
  await act(async () => submit.click());
  assert.equal(document.querySelector('.zoj-sample'), null);
  assert.equal(submissions.length, 0);
  assert.match(document.querySelector('dialog').textContent, /Main.java/);
  await click('그대로 제출');
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].sourceCode, code);
});

test('only the primary contest action uses a filled button', async () => {
  host.classList.add('zoj-participant');
  const style = document.createElement('style');
  // jsdom does not resolve custom properties in background shorthands.
  style.textContent = fs
    .readFileSync(
      path.resolve(__dirname, '../src/components/contest/ContestWorkspace.css'),
      'utf8',
    )
    .replaceAll('var(--zt-primary, var(--zoj-accent))', '#4f46e5');
  document.head.append(style);
  try {
    for (const submitLabel of ['제출하기', '모의채점 실행']) {
      await render({ submitLabel, sampleRunner: {} });
      const background = (label) =>
        window.getComputedStyle(button(label)).backgroundColor;
      assert.equal(background(submitLabel), 'rgb(79, 70, 229)');
      assert.notEqual(background('테스트하기'), background(submitLabel));
    }
  } finally {
    style.remove();
  }
});
