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
    'Verdicts',
  ])
    assert.match(entry, new RegExp(name));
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
