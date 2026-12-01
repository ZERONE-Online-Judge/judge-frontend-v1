/* global Blob, Response */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

test('signed uploads use the server digest without buffering the file in the browser', async () => {
  const digest = 'a'.repeat(64);
  const legacyDigest = 'b'.repeat(64);
  const file = new Blob(['sample']);
  const url = 'https://contest.test/upload';
  let returnedDigest = digest;
  let localHashCount = 0;
  const api = {};
  const source = fs.readFileSync(
    path.resolve(__dirname, '../src/domains/problemManagement/api.ts'),
    'utf8',
  );
  vm.runInNewContext(
    ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
    {
      exports: api,
      require: (id) =>
        id === '@/shared/lib/files'
          ? {
              sha256Hex: (blob) => {
                assert.equal(blob, file);
                localHashCount++;
                return legacyDigest;
              },
            }
          : {},
      fetch: async (target, options) => {
        assert.equal(target, url);
        assert.equal(options.body, file);
        return new Response(null, {
          status: 204,
          headers: returnedDigest ? { 'X-Content-SHA256': returnedDigest } : {},
        });
      },
    },
  );
  const signedUpload = { upload_url: url, content_type: 'text/plain' };
  assert.equal(await api.uploadToPresignedUrl(file, signedUpload), digest);
  assert.equal(localHashCount, 0);

  returnedDigest = null;
  assert.equal(await api.uploadToPresignedUrl(file, signedUpload), legacyDigest);
  assert.equal(localHashCount, 1);
});
