const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const ts = require('typescript');

function loadSource(relative) {
  const file = path.resolve(__dirname, '../src', relative);
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  });
  const api = {};
  new Function('exports', 'require', outputText)(api, createRequire(file));
  return api;
}

const { translateGuide } = loadSource('guideLocale.ts');
const { supportSections } = loadSource('data/supportGuideContent.ts');

test('every contest FAQ question and answer has all three translations', () => {
  const faq = supportSections.find(({ id }) => id === 'help');
  assert.ok(faq.groups.length >= 9);
  for (const { title, items } of faq.groups) {
    for (const label of [title, ...items]) {
      for (const lang of ['en', 'ja', 'zh-CN']) {
        const translated = translateGuide(label, lang);
        assert.ok(translated?.trim(), label);
        assert.doesNotMatch(translated, /[가-힣]/, label);
      }
      assert.equal(translateGuide(label, 'ko'), undefined);
    }
  }
});

test('judge guide preserves clock, workload and language adjustment values', () => {
  for (const language of ['en', 'ja', 'zh-CN']) {
    const t = (s) => translateGuide(s, language);
    assert.equal(t('23시 56분 59초'), '23:56:59');
    assert.equal(t('0시 3분 9초'), '00:03:09');
    assert.match(t('기본 시간 × 3 + 2초'), /× 3 \+ 2 (s|秒)$/);
    assert.match(t('기본 메모리 × 2 + 32 MiB'), /× 2 \+ 32 MiB$/);
    assert.match(t('12,345회 반복'), /^12,345 /);
    assert.doesNotMatch(t('0.736초 · 0.704초 · 0.697초'), /[가-힣]/);
    assert.equal(t('내가 만든 대회'), undefined);
  }
});

test('shared guide translations are complete and fall back to common labels', () => {
  for (const [ko, values] of Object.entries(
    require('../src/guideMessages.json'),
  )) {
    assert.equal(values.length, 3, ko);
    for (const value of values) {
      assert.ok(value.trim(), ko);
      assert.doesNotMatch(value, /[가-힣]/, ko);
    }
  }
  assert.equal(translateGuide('홈', 'en'), undefined);
});

test('current and archived benchmark captions use the selected language', () => {
  const keys = Object.keys(require('../src/guideMessages.json'));
  for (const [start, note] of [
    ['현재 카탈로그의', '언어·작업별 반복 횟수'],
    ['2026-12-04 이전 실행 환경의', '언어·작업별로 약 1.2초'],
  ]) {
    const label = [start, note]
      .map((part) => keys.find((key) => key.startsWith(part)))
      .join(' ');
    for (const language of ['en', 'ja', 'zh-CN']) {
      assert.doesNotMatch(translateGuide(label, language), /[가-힣]/);
    }
  }
});

const { translateContest } = loadSource('contestLocale.ts');

test('contest dates and durations preserve KST values in every locale', () => {
  for (const language of ['en', 'ja', 'zh-CN']) {
    const date = translateContest('2027년 1월 10일 일 22:00', language);
    assert.match(date, /2027.*22:00/);
    for (const label of [
      '12일 19시간 49분 남음',
      '남은 시간 308h 48m',
      '등록된 운영자 · 12명',
      '1개 유형 · Open',
      '대회 설정과 참가자 공개 범위',
    ]) {
      const value = translateContest(label, language);
      assert.ok(value, label);
      assert.doesNotMatch(value, /[가-힣]/);
    }
    assert.ok(
      translateContest('한글 제목 개요 화면', language).startsWith(
        '한글 제목 ',
      ),
    );
    assert.equal(translateContest('한글 제목', language), undefined);
    assert.equal(translateContest('제출', 'ko'), undefined);
  }
});
