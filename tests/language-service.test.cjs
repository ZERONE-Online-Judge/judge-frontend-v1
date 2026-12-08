const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const { languageServicePrincipal } = require('@zoj/code-editor');
function load(enabled, modules) {
  const source = fs
    .readFileSync(path.join(root, 'src/shared/lib/languageService.ts'), 'utf8')
    .replaceAll(
      'import.meta.env.VITE_LSP_ENABLED',
      JSON.stringify(enabled ? 'true' : 'false'),
    );
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(
    output,
    {
      module,
      exports: module.exports,
      require: (name) => {
        if (!(name in modules)) throw new Error('Unexpected module ' + name);
        return modules[name];
      },
    },
    { filename: 'languageService.js' },
  );
  return module.exports;
}
const profile = { id: 'cpp17', sourceName: 'Main.cc', monacoLanguage: 'cpp' };

const policySource = fs.readFileSync(
  path.join(root, 'src/domains/contestAdministration/editorTools.ts'),
  'utf8',
);
const policyModule = { exports: {} };
vm.runInNewContext(
  ts.transpileModule(policySource, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
  { module: policyModule, exports: policyModule.exports },
);
const { contestEditorTools } = policyModule.exports;
function setup(enabled = true) {
  const requests = [];
  const api = load(enabled, {
    '@zoj/code-editor': { languageServicePrincipal },
    '@/domains/contestAdministration/editorTools': { contestEditorTools },
    '@/shared/api/client': {
      apiRequest: async (...args) => {
        requests.push(args);
        return { ticket: 'ephemeral' };
      },
    },
    '@/shared/judgeCatalog': {
      languageProfile: (id) => (id === 'cpp17' ? profile : undefined),
    },
  });
  const input = {
    contestId: 'contest/id',
    problemId: 'problem/id',
    draftKey: 'problem:one',
    profileId: 'cpp17',
    accountId: 'account-one',
    credential: 'secret-credential',
    getToken: async () => 'fresh-credential',
    enabled: true,
  };
  return { requests, api, input };
}
test('language service is disabled by default and does not authorize anonymous or readonly contexts', () => {
  for (const enabled of [false, true]) {
    const { api, requests, input } = setup(enabled);
    assert.equal(
      api.contestLanguageService({ ...input, enabled: false }),
      undefined,
    );
    assert.equal(
      api.contestLanguageService({
        ...input,
        accountId: undefined,
        credential: undefined,
      }),
      undefined,
    );
    if (!enabled) assert.equal(api.contestLanguageService(input), undefined);
    assert.equal(requests.length, 0);
  }
});
test('ticket minting uses existing contest auth, exact profile and no source bytes', async () => {
  const { api, requests, input } = setup();
  const service = api.contestLanguageService(input);
  const controller = new global.AbortController();
  await service.createSession({
    profileId: 'cpp17',
    sessionId: 'b'.repeat(32),
    signal: controller.signal,
  });
  assert.equal(service.identity, 'account:account-one');
  assert.equal(service.sourceName, 'Main.cc');
  assert.equal(service.languageId, 'cpp');
  assert.equal(
    requests[0][0],
    '/contests/contest%2Fid/problems/problem%2Fid/language-service/session',
  );
  assert.equal(requests[0][1], 'fresh-credential');
  assert.equal(requests[0][2].signal, controller.signal);
  assert.deepEqual(JSON.parse(requests[0][2].body), {
    profileId: 'cpp17',
    sessionId: 'b'.repeat(32),
  });
  assert.equal(JSON.stringify(requests[0][2]).includes('source_code'), false);
});
test('legacy participant identities are opaque and separate exact credentials', () => {
  const { api, input } = setup();
  const first = api.contestLanguageService({ ...input, accountId: undefined });
  const second = api.contestLanguageService({
    ...input,
    accountId: undefined,
    credential: 'other-credential',
  });
  assert.notEqual(first.identity, second.identity);
  assert.equal(first.identity.includes('secret'), false);
});

test('contest assistance flags are independent for every combination', () => {
  const { api, input, requests } = setup();
  for (const lsp_enabled of [false, true])
    for (const basic_io_template_enabled of [false, true])
      for (const fast_io_template_enabled of [false, true]) {
        const editorTools = {
          lsp_enabled,
          basic_io_template_enabled,
          fast_io_template_enabled,
        };
        const policy = contestEditorTools(editorTools);
        assert.equal(policy.lspEnabled, lsp_enabled);
        assert.deepEqual(Array.from(policy.templateKinds), [
          ...(basic_io_template_enabled ? ['basic'] : []),
          ...(fast_io_template_enabled ? ['fast'] : []),
        ]);
        assert.equal(
          Boolean(api.contestLanguageService({ ...input, editorTools })),
          lsp_enabled,
        );
      }
  assert.deepEqual(Array.from(contestEditorTools().templateKinds), [
    'basic',
    'fast',
  ]);
  assert.equal(contestEditorTools().lspEnabled, true);
  assert.equal(requests.length, 0);
});
