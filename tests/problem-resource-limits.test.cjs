const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

// Execute the actual form normalizer so this catches a base bound accidentally
// reused for explicit language limits (or a preview clamping authored values).
const file = path.join(
  __dirname,
  '../src/pages/operator/OperatorProblemsPage.tsx',
);
const source = ts.createSourceFile(
  file,
  fs.readFileSync(file, 'utf8'),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
const names = new Set([
  'BASE_LIMIT_BOUNDARIES',
  'LANGUAGE_LIMIT_BOUNDARIES',
  'LANGUAGE_LABELS',
  'clampInteger',
  'normalizeLimitValue',
  'normalizeOptionalLimitValue',
  'normalizeProblemLimitForm',
]);
const declarations = source.statements
  .filter((node) => {
    if (ts.isFunctionDeclaration(node)) return names.has(node.name?.text);
    return (
      ts.isVariableStatement(node) &&
      node.declarationList.declarations.some((item) =>
        names.has(item.name.getText(source)),
      )
    );
  })
  .map((node) => node.getText(source));
const context = {
  judgeLanguages: ['cpp17'],
  ACTIVE_LANGUAGES: require('../src/shared/judgeCatalog.ts').ACTIVE_LANGUAGES,
  result: null,
};
vm.runInNewContext(
  ts.transpileModule(
    declarations.join('\n') + '\nresult = normalizeProblemLimitForm;',
    {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    },
  ).outputText,
  context,
);
const normalize = context.result;

test('Editor base boundaries survive while explicit language bounds stay unchanged', () => {
  const result = normalize({
    timeLimitMs: '15000',
    memoryLimitMb: '4',
    languageResourceLimits: {
      cpp17: { timeLimitMs: '15000', memoryLimitMb: '4' },
    },
  });
  assert.equal(result.form.timeLimitMs, '15000');
  assert.equal(result.form.memoryLimitMb, '4');
  assert.equal(result.form.languageResourceLimits.cpp17.timeLimitMs, '10000');
  assert.equal(result.form.languageResourceLimits.cpp17.memoryLimitMb, '16');
  assert.equal(result.messages.length, 2);
});

test('Existing 100ms and non-50ms package values remain editable', () => {
  for (const timeLimitMs of ['100', '1234']) {
    const result = normalize({
      timeLimitMs,
      memoryLimitMb: '16',
      languageResourceLimits: {},
    });
    assert.equal(result.form.timeLimitMs, timeLimitMs);
    assert.equal(result.messages.length, 0);
  }
});

test('Out-of-range base values clamp to the import bounds', () => {
  const result = normalize({
    timeLimitMs: '15001',
    memoryLimitMb: '3',
    languageResourceLimits: {},
  });
  assert.equal(result.form.timeLimitMs, '15000');
  assert.equal(result.form.memoryLimitMb, '4');
  assert.equal(result.messages.length, 2);
});
