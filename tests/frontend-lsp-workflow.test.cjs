const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const process = require('node:process');
const { spawnSync } = require('node:child_process');

const workflow = fs.readFileSync(
  path.join(__dirname, '../.github/workflows/frontend-ci-cd.yml'),
  'utf8',
);
const roots = [];
afterEach(() => {
  for (const root of roots.splice(0))
    fs.rmSync(root, { recursive: true, force: true });
});

function resolveMode(value) {
  const source = workflow.match(
    /id: frontend_lsp\n[\s\S]*? {8}run: \|\n([\s\S]*?)(?=\n {6}- name:)/,
  )?.[1];
  assert.ok(source, 'the tested resolver must be the actual CI step');
  const script = source
    .split('\n')
    .map((line) => line.slice(10))
    .join('\n');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'zoj-ci-lsp-'));
  roots.push(root);
  const output = path.join(root, 'output');
  fs.writeFileSync(output, '');
  const result = spawnSync(
    'bash',
    ['-e', '-u', '-o', 'pipefail', '-c', script],
    {
      env: {
        ...process.env,
        FRONTEND_LSP_ENABLED: value,
        GITHUB_OUTPUT: output,
      },
      encoding: 'utf8',
      timeout: 3000,
    },
  );
  return { result, output: fs.readFileSync(output, 'utf8') };
}

for (const mode of ['false', 'true']) {
  test(`CI resolves literal ${mode} once and sends the same output to build and deployment`, () => {
    const { result, output } = resolveMode(mode);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(output, `enabled=${mode}\n`);
    assert.ok(
      workflow.includes(
        'frontend_lsp_enabled: ${{ steps.frontend_lsp.outputs.enabled }}',
      ),
    );
    assert.ok(
      workflow.includes(
        'VITE_LSP_ENABLED: ${{ steps.frontend_lsp.outputs.enabled }}',
      ),
    );
    assert.ok(
      workflow.includes(
        'VITE_LSP_ENABLED: ${{ needs.build.outputs.frontend_lsp_enabled }}',
      ),
    );
    assert.ok(
      workflow.includes(
        'bash deploy/deploy-static.sh --frontend-lsp-enabled "$VITE_LSP_ENABLED"',
      ),
    );
  });
}

test('an unset production CI variable preserves the activated language service', () => {
  const fallback = workflow.match(
    /FRONTEND_LSP_ENABLED: \$\{\{ vars\.VITE_LSP_ENABLED \|\| '(true|false)' \}\}/,
  )?.[1];
  assert.equal(fallback, 'true');
  const { result, output } = resolveMode(fallback);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(output, 'enabled=true\n');
  assert.match(
    fs.readFileSync(path.join(__dirname, '../.env.example'), 'utf8'),
    /^VITE_LSP_ENABLED=false$/m,
    'the production workflow default must not enable local development',
  );
});

for (const invalid of ['', 'TRUE', '1', 'true\nenabled=false']) {
  test(`invalid CI configuration cannot emit a deployable mode: ${JSON.stringify(invalid)}`, () => {
    const { result, output } = resolveMode(invalid);
    assert.notEqual(result.status, 0);
    assert.equal(output, '');
  });
}

test('deployment keeps the existing production gate, service lock and SSO origin', () => {
  assert.ok(workflow.includes("github.ref == 'refs/heads/main' &&"));
  assert.ok(
    workflow.includes(
      "(github.event_name == 'workflow_dispatch' && inputs.deploy)",
    ),
  );
  assert.ok(workflow.includes('environment: production'));
  assert.ok(workflow.includes('flock --wait 2400 9'));
  assert.ok(
    workflow.includes('VITE_ZOJ_SSO_ORIGIN: ${{ vars.VITE_ZOJ_SSO_ORIGIN }}'),
  );
});

test('CI runs the actual mode and publication regressions before its production build', () => {
  const verify = workflow.indexOf('- name: Verify deployment modes');
  assert.ok(verify >= 0 && verify < workflow.indexOf('- name: Build'));
  for (const file of [
    'frontend-lsp-workflow',
    'frontend-static-deploy',
    'frontend-version-build',
  ]) {
    assert.ok(workflow.includes(`tests/${file}.test.cjs`));
    assert.equal(workflow.split(`- "tests/${file}.test.cjs"`).length - 1, 2);
  }
});
