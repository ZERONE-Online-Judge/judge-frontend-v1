const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const catalog = require('../src/shared/judgeCatalog.ts');
function source(relative) {
  const file = path.resolve(__dirname, '../src', relative);
  const loaded = new Module(file, module);
  loaded.filename = file;
  loaded.paths = Module._nodeModulePaths(path.dirname(file));
  loaded._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    file,
  );
  return loaded.exports;
}
const preferences = source(
  'domains/submissionScoreboard/languagePreference.ts',
);
const rejudging = source('domains/submissionScoreboard/rejudging.ts');

test('all 22 active options respect exact contest and problem intersections', () => {
  assert.equal(catalog.ACTIVE_LANGUAGE_IDS.length, 22);
  assert.deepEqual(preferences.judgeLanguages, [
    ...catalog.ACTIVE_LANGUAGE_IDS,
  ]);
  for (const language of catalog.ACTIVE_LANGUAGE_IDS) {
    assert.equal(preferences.isJudgeLanguage(language), true);
    assert.deepEqual(
      preferences.effectiveJudgeLanguages([language], [language]),
      [language],
    );
    assert.deepEqual(preferences.effectiveJudgeLanguages([], [language]), []);
  }
  assert.deepEqual(
    preferences.effectiveJudgeLanguages(['python311'], ['python313']),
    [],
  );
  assert.deepEqual(
    preferences.effectiveJudgeLanguages(['python313'], ['python313']),
    ['python313'],
  );
  assert.deepEqual(preferences.effectiveJudgeLanguages(['c11'], ['c17']), []);
});

test('historical submissions cannot reach retry or rejudge eligibility', () => {
  for (const status of ['accepted', 'system_error', 'runtime_error']) {
    const record = {
      submission_id: 'record',
      language: 'cpp17',
      status,
      submission_kind: 'participant',
    };
    assert.equal(
      rejudging.canRejudgeSubmission({
        ...record,
        legacy_language: true,
        rejudge_allowed: false,
      }),
      false,
    );
    assert.equal(
      rejudging.canRejudgeSubmission({
        ...record,
        legacy_language: false,
        rejudge_allowed: false,
      }),
      false,
    );
    assert.equal(
      rejudging.canRejudgeSubmission({
        ...record,
        legacy_language: false,
        rejudge_allowed: true,
      }),
      true,
    );
    assert.equal(
      rejudging.canRejudgeSubmission({
        ...record,
        legacy_language: false,
        rejudge_allowed: true,
        rejudging_progress: {},
      }),
      false,
    );
  }
  assert.equal(
    rejudging.canRejudgeSubmission({
      status: 'judging',
      rejudge_allowed: true,
    }),
    false,
  );
});

test('source aliases retain selected versions and default consistently', () => {
  for (const suffix of ['.cpp', '.cc', '.cxx', '.c++']) {
    assert.equal(catalog.inferSourceLanguage('main' + suffix), 'cpp17');
    assert.equal(
      catalog.inferSourceLanguage('main' + suffix, 'cpp23'),
      'cpp23',
    );
  }
  assert.equal(catalog.inferSourceLanguage('Main.java'), 'java21');
  assert.equal(catalog.inferSourceLanguage('Main.java', 'java25'), 'java25');
  assert.equal(catalog.inferSourceLanguage('solution.c'), 'c11');
  assert.equal(
    catalog.inferSourceLanguage('solution.py', 'python314'),
    'python314',
  );
});

test('viewed source never silently switches to another permitted language', () => {
  assert.deepEqual(
    preferences.submissionSourceLanguage(
      'python313',
      undefined,
      ['python311'],
      'python311',
    ),
    {
      language: 'python313',
      requiresSelection: true,
      editorLanguage: 'python313',
    },
  );
  assert.deepEqual(
    preferences.submissionSourceLanguage(
      'python3',
      undefined,
      ['cpp17'],
      'cpp17',
    ),
    { language: 'cpp17', requiresSelection: true, editorLanguage: 'python3' },
  );
  assert.deepEqual(
    preferences.submissionSourceLanguage(
      'python3',
      'cpp17',
      ['cpp17'],
      'java21',
    ),
    { language: 'cpp17', requiresSelection: false, editorLanguage: 'cpp17' },
  );
  assert.equal(
    preferences.submissionSourceLanguage(
      'java21',
      undefined,
      ['java21'],
      'cpp17',
    ).requiresSelection,
    false,
  );
  assert.equal(
    preferences.submissionSourceLanguage(
      'python313',
      'cpp17',
      ['python311'],
      'python311',
    ).requiresSelection,
    true,
  );
});

test('historical labels use the original option ID with a compact suffix', () => {
  for (const language of catalog.ACTIVE_LANGUAGE_IDS) {
    assert.equal(catalog.languageLabel(language, true), language + '(이전)');
    assert.equal(
      catalog.languageLabel(language),
      catalog.languageProfile(language).label,
    );
  }
  assert.equal(catalog.languageLabel('python3', true), 'python3(이전)');
});
