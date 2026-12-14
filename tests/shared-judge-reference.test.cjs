const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
test('original public guide sections and styles remain in use', () => {
  const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
  const entry = read('src/components/public/JudgeParticipantExperience.tsx');
  for (const name of [
    'JudgeLanguageReference',
    'JudgeSubmissionJourney',
    'JudgeTimeReference',
    'JudgeMemoryReference',
    'JudgeVerdictReference',
  ])
    assert.match(entry, new RegExp(name));
  assert.match(entry, /@zoj\/judge-guide-ui/);
  assert.match(entry, /@zoj\/judge-guide-ui\/styles\.css/);
  assert.doesNotMatch(entry, /zoj-judge-reference/);
  assert.doesNotMatch(
    read('index.html'),
    /zoj-shared\/v12\/zoj-judge-reference/,
  );
  const hashes = {
    'src/components/public/JudgeParticipantExperience.css':
      'c28f759104bceb7f488f20a1df5696e6ec315235a8194ac8a5ca241cc24d2778',
    'src/pages/operator/OperatorGuidePage.css':
      '4d21ea7f3bab1099af9fdb6a845c3e32347b4e8286778dee7c7f63e6b08ff219',
  };
  for (const [file, expected] of Object.entries(hashes))
    assert.equal(
      crypto.createHash('sha256').update(read(file)).digest('hex'),
      expected,
      file,
    );
});

test('the execution reference includes verified host, VM and testcase scopes', () => {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const { JSDOM } = require('jsdom');
  const { JudgeTimeReference } = require('@zoj/judge-guide-ui');
  const doc = new JSDOM(
    renderToStaticMarkup(React.createElement(JudgeTimeReference)),
  ).window.document;
  const time = doc.querySelector('#judge-performance');
  const specs = time.querySelector('[data-zoj-judge-section="hardware"]');
  assert.ok(specs, 'hardware stays beside the original execution controls');
  assert.match(specs.textContent, /Intel Xeon E5-2698 v4 × 2.*40코어 중 채점 전용 32코어/);
  assert.match(specs.textContent, /채점 전용 CPU.*2\.2GHz.*부스트 해제/);
  assert.match(specs.textContent, /8대.*8vCPU.*14GiB/);
  assert.equal(specs.querySelectorAll('dl > div').length, 2);
  assert.doesNotMatch(specs.textContent, /256GiB|8GiB|호스트 전체|실측 부모/);
  assert.equal(time.querySelectorAll('.judge-time-profile').length, 6);
  assert.ok(time.querySelector('.judge-time-calculator'));
});
