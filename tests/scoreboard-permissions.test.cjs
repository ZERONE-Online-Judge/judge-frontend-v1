const { test, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://judge.test/',
});
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { act } = React;
const { createRoot } = require('react-dom/client');
const { MemoryRouter, Routes, Route } = require('react-router-dom');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
const h = React.createElement;
let session,
  contest,
  reads,
  changes,
  release,
  rejectNext,
  viewReads,
  participantGate,
  wrongProjection,
  problemStatsOverride,
  availableDivisions,
  problemStatsByDivision,
  scoreboardRowsOverride,
  teamReads;
const division = { division_id: 'division', name: '일반부' };
const row = {
  rank: 1,
  team_id: 'team',
  team_name: '확인할 팀',
  solved: 1,
  penalty: 15,
  submission_count: 1,
  problem_scores: [
    {
      problem_id: 'problem',
      problem_code: 'A',
      attempts: 1,
      wrong_attempts: 0,
      solved: true,
      penalty: 15,
      best_status: 'accepted',
    },
  ],
};
dom.window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
dom.window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const mocks = {
  '@/shared/api/client': {
    API_BASE_URL: '/api',
    apiRequest: async (path, token) => {
      teamReads.push({ path, token });
      assert.equal(path, '/operator/contests/contest/participants/team-other');
      return {
        participant_team_id: 'team-other',
        team_name: row.team_name,
        contest_id: 'contest',
        division_id: division.division_id,
        division,
        status: 'active',
        created_at: '2020-01-01T00:00:00Z',
        members: [
          { name: '확인할 팀장', email: 'leader@example.test', role: 'leader' },
        ],
      };
    },
  },
  '@/domains/presentationAccess/api': {
    getPresentationAccount: async () => null,
    issuePresentationAccount: async () => ({
      email: 'abcd2345@score.zoj.kr',
      active: true,
      expires_at: '2099-01-01T00:00:00Z',
    }),
    revokePresentationAccount: async () => ({ revoked: true }),
  },
  '@/utils/Icons': { SvgIcon: () => null },
  '@/domains/identityAccess/queryIdentity': {
    tokenQueryIdentity: (token) => 'identity:' + token,
  },
  '@/domains/identityAccess/sessionStore': {
    useSessionStore: (selector) => selector({ generalSession: session }),
  },
  '@/domains/contestAdministration/api': {
    getOperatorContestDashboard: async () => {
      reads.dashboard += 1;
      return { contest, divisions: availableDivisions };
    },
    updateContestSettings: async (contestId, token, body) => {
      changes.push({ kind: 'settings', contestId, token, body });
      contest = { ...contest, ...body };
      return contest;
    },
  },
  '@/domains/problemManagement/api': {
    getOperatorProblems: async () => {
      reads.problems += 1;
      return [
        {
          problem_id: 'problem',
          division_id: 'division',
          problem_code: 'A',
          title: '두 수의 합',
        },
      ];
    },
  },
  '@/domains/serviceCommunication/api': {
    listOperatorContestNotices: async () => [],
    listOperatorContestQuestions: async () => [],
  },
  '@/domains/submissionScoreboard/api': {
    getOperatorDivisionScoreboard: async (
      _contestId,
      _divisionId,
      _token,
      view,
    ) => {
      reads.scoreboard += 1;
      viewReads.push(view);
      if (view === 'participant' && participantGate) await participantGate;
      const live =
        (view !== 'participant' || wrongProjection) &&
        session.operatorSession.staff.contest_scopes.contest.includes(
          'contest.scoreboard.view',
        );
      return {
        rows: scoreboardRowsOverride ?? [
          { ...row, team_name: live ? row.team_name : '참가자 표시 팀' },
        ],
        operator_live_view: live,
        frozen_public_view: true,
        problem_stats: live
          ? (problemStatsByDivision?.[_divisionId] ??
            problemStatsOverride ?? [
              {
                problem_id: 'problem',
                problem_code: 'A',
                total_submissions: 1,
                accepted_submissions: 1,
                accepted_team_count: 1,
                attempted_team_count: 1,
                total_team_count: 1,
                acceptance_rate: 100,
                team_acceptance_rate: 100,
              },
            ])
          : [],
      };
    },
    getScoreboardRelease: async () => {
      reads.release += 1;
      return release;
    },
    updateScoreboardRelease: async (contestId, divisionId, token, body) => {
      changes.push({ kind: 'release', contestId, divisionId, token, body });
      if (release.strategy === 'manual_all') {
        release = {
          ...release,
          revision: release.revision + 1,
          mode: body.action === 'undo' ? 'not_started' : 'all',
          revealed_count: body.action === 'undo' ? 0 : release.total_count,
          undo: body.action === 'undo' ? null : { action: 'all' },
        };
        return release;
      }
      if (release.strategy === 'immediate') {
        release = {
          ...release,
          revision: release.revision + 1,
          mode: body.action === 'undo' ? 'partial' : 'all',
          undo: body.action === 'undo' ? null : { action: 'all' },
        };
        return release;
      }
      if (release.strategy === 'resolver') {
        if (body.action === 'next' && rejectNext) {
          release = { ...release, resolver: { ...release.resolver, step: 1 } };
          throw new Error('another operator advanced');
        }
        const step = body.action === 'next' ? release.resolver.step + 1 : 0;
        const remaining = Math.max(0, release.resolver.total_steps - step);
        release = {
          ...release,
          mode: body.action === 'next' && remaining === 0 ? 'all' : 'partial',
          resolver: {
            ...release.resolver,
            step,
            pending_count: remaining,
            last_event:
              body.action === 'next'
                ? {
                    team_id: 'team',
                    team_name: '확인할 팀',
                    problem_code: 'A',
                    status: 'accepted',
                    from_rank: 2,
                    to_rank: 1,
                  }
                : null,
          },
        };
        return release;
      }
      release = {
        ...release,
        mode: 'partial',
        ranks: [{ rank: 1, team_count: 1, revealed: body.action === 'rank' }],
        revealed_count: body.action === 'rank' ? 1 : 0,
      };
      return release;
    },
  },
};
const cache = new Map();
function source(relative) {
  const filename = path.resolve(__dirname, '../src', relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const native = loaded.require.bind(loaded);
  loaded.require = (id) => {
    if (id.endsWith('.css')) return {};
    if (mocks[id]) return mocks[id];
    if (id.startsWith('.')) {
      const resolved = ['.ts', '.tsx']
        .map((ext) => path.resolve(path.dirname(filename), id + ext))
        .find((file) => fs.existsSync(file));
      if (resolved)
        return source(
          path.relative(path.resolve(__dirname, '../src'), resolved),
        );
    }
    if (!id.startsWith('@/')) return native(id);
    return source(
      ['.ts', '.tsx']
        .map((ext) => id.slice(2) + ext)
        .find((file) => fs.existsSync(path.resolve(__dirname, '../src', file))),
    );
  };
  cache.set(filename, loaded);
  loaded._compile(
    ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    filename,
  );
  return loaded.exports;
}
const Page = source('pages/operator/OperatorScoreboardPage.tsx').default;
let root, container, client;
beforeEach(() => {
  session = {
    account: { email: 'staff@test' },
    operatorContests: [],
    operatorSession: {
      accessToken: 'token',
      staff: {
        email: 'staff@test',
        is_service_master: false,
        contest_scopes: { contest: ['contest.scoreboard.view'] },
      },
    },
  };
  contest = {
    contest_id: 'contest',
    title: '권한 대회',
    status: 'running',
    start_at: '2020-01-01T00:00:00Z',
    end_at: '2099-01-01T00:00:00Z',
    freeze_at: '2020-01-01T01:00:00Z',
    scoreboard_freeze_mode: 'auto',
  };
  reads = { dashboard: 0, problems: 0, scoreboard: 0, release: 0 };
  changes = [];
  rejectNext = false;
  viewReads = [];
  participantGate = null;
  wrongProjection = false;
  problemStatsOverride = null;
  availableDivisions = [division];
  problemStatsByDivision = null;
  scoreboardRowsOverride = null;
  teamReads = [];
  release = {
    mode: 'not_started',
    ranks: [],
    revealed_count: 0,
    total_count: 1,
  };
  document.body.innerHTML = '';
  window.localStorage.clear();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
});
afterEach(async () => {
  await act(async () => root.unmount());
  client.clear();
});
after(() => dom.window.close());
async function render() {
  await act(async () =>
    root.render(
      h(
        QueryClientProvider,
        { client },
        h(
          MemoryRouter,
          { initialEntries: ['/operator/contests/contest/scoreboard'] },
          h(
            Routes,
            null,
            h(Route, {
              path: '/operator/contests/:contestId/scoreboard',
              element: h(Page),
            }),
          ),
        ),
      ),
    ),
  );
  await flush();
  // Dashboard data enables dependent scoreboard/release queries. Wait for
  // their notifications too, rather than assuming one timer renders them all.
  let settled = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const idle = client.isFetching() === 0;
    if (settled && idle) return;
    settled = idle;
    await flush();
  }
  assert.fail('Initial scoreboard queries did not settle');
}
async function flush() {
  await act(
    async () => new Promise((resolve) => global.setTimeout(resolve, 20)),
  );
}
function button(text) {
  return [...container.querySelectorAll('button')].find(
    (item) => item.textContent.trim() === text,
  );
}
async function click(element) {
  assert.ok(element);
  await act(async () => element.click());
  await flush();
}
function manage() {
  session.operatorSession.staff.contest_scopes.contest.push(
    'contest.scoreboard.manage',
  );
}

test('scoreboard viewers see results and presentation without problem or management requests', async () => {
  await render();
  assert.match(container.textContent, /확인할 팀/);
  assert.match(container.textContent, /문제별 제출 통계/);
  assert.match(container.textContent, /표시 모드: 오토/);
  assert.ok(button('프레젠테이션 팝업'));
  for (const label of ['오토', '라이브', '프리즈', '개별 순위 공개 시작'])
    assert.equal(button(label), undefined);
  assert.ok(reads.dashboard > 0 && reads.scoreboard > 0);
  assert.equal(reads.problems, 0);
  assert.equal(reads.release, 0);
  assert.deepEqual(changes, []);
});

test('opening a revealed team with roster access lazily reads the exact team ID', async () => {
  session.operatorSession.staff.contest_scopes.contest.push(
    'contest.participant.view',
  );
  scoreboardRowsOverride = [
    row,
    { ...row, rank: 2, team_id: 'team-other' },
    {
      ...row,
      rank: 3,
      team_id: 'team-hidden',
      team_name: '미공개 팀',
      is_revealed: false,
    },
    { ...row, rank: 4, team_id: undefined, team_name: '이전 기록 팀' },
  ];
  await render();
  assert.deepEqual(teamReads, []);
  assert.equal(document.querySelector('dialog'), null);
  assert.equal(button('미공개 팀'), undefined);
  assert.match(container.textContent, /이전 기록 팀/);
  assert.equal(button('이전 기록 팀'), undefined);

  const teamButtons = [...container.querySelectorAll('.zoj-score-team button')];
  assert.deepEqual(
    teamButtons.map((teamButton) => teamButton.textContent),
    [row.team_name, row.team_name],
  );
  await click(teamButtons[1]);

  const dialog = document.querySelector('dialog');
  assert.equal(dialog.querySelector('h2').textContent, row.team_name);
  assert.match(dialog.textContent, /순위2위/);
  assert.match(dialog.textContent, /일반부/);
  assert.match(dialog.textContent, /확인할 팀장/);
  assert.match(dialog.textContent, /leader@example\.test/);
  assert.doesNotMatch(dialog.textContent, /팀\/팀원 편집/);
  assert.deepEqual(teamReads, [
    {
      path: '/operator/contests/contest/participants/team-other',
      token: 'token',
    },
  ]);

  await click(dialog.querySelector('[aria-label="닫기"]'));
  assert.equal(document.querySelector('dialog'), null);
});

test('scoreboard viewers without roster access open the summary without requesting private details', async () => {
  contest.scoring_mode = 'ioi';
  scoreboardRowsOverride = [
    { ...row, rank_is_final: false, total_score: 42.5 },
  ];
  await render();
  await click(button(row.team_name));

  const dialog = document.querySelector('dialog');
  assert.match(dialog.textContent, /프리즈 순위1위/);
  assert.match(dialog.textContent, /총점42\.5점/);
  assert.match(dialog.textContent, /제출 횟수1회/);
  assert.match(dialog.textContent, /참가팀 조회 권한/);
  assert.deepEqual(teamReads, []);
});

test('scoreboard viewers cannot begin or advance rank release after the contest ends', async () => {
  contest.status = 'ended';
  await render();
  assert.match(container.textContent, /확인할 팀/);
  assert.equal(button('개별 순위 공개 시작'), undefined);
  assert.equal(button('이 유형 전체 공개'), undefined);
  assert.equal(reads.release, 0);
  assert.deepEqual(changes, []);
});

test('scoreboard managers can change freeze mode without contest settings or problem permission', async () => {
  manage();
  await render();
  await click(button('프리즈'));
  assert.deepEqual(changes, []);
  assert.match(
    document.querySelector('dialog').textContent,
    /참가자 스코어보드와 모든 프레젠테이션/,
  );
  await click(
    [...document.querySelectorAll('button')].find(
      (b) => b.textContent === '내용 확인',
    ),
  );
  assert.deepEqual(changes, []);
  assert.match(
    document.querySelector('dialog').textContent,
    /정말 실행하시겠습니까/,
  );
  await click(
    [...document.querySelectorAll('button')].find(
      (b) => b.textContent === '프리즈로 전환',
    ),
  );
  assert.deepEqual(changes, [
    {
      kind: 'settings',
      contestId: 'contest',
      token: 'token',
      body: { scoreboard_freeze_mode: 'frozen' },
    },
  ]);
  assert.equal(reads.problems, 0);
});

test('scoreboard managers can start and advance rank release', async () => {
  manage();
  contest.status = 'ended';
  await render();
  await flush();
  await click(button('개별 순위 공개 시작'));
  await click(button('1위 공개'));
  assert.deepEqual(
    changes.map((change) => change.body),
    [{ action: 'start' }, { action: 'rank', rank: 1 }],
  );
  assert.equal(reads.problems, 0);
});

test('started staff without live permission see the participant board without controls', async () => {
  session.operatorSession.staff.contest_scopes.contest = [
    'contest.participant.view',
  ];
  await render();
  assert.ok(reads.dashboard > 0);
  assert.ok(reads.scoreboard > 0);
  assert.match(container.textContent, /참가자 표시 팀/);
  assert.match(container.textContent, /프리즈가 적용된 참가자 순위표/);
  assert.equal(
    container.querySelector('table tbody tr td:last-child button'),
    null,
  );
  assert.doesNotMatch(
    container.textContent,
    /최신 성적을 보여주는 운영자 내부 순위/,
  );
  assert.equal(button('프레젠테이션 팝업'), undefined);
  assert.equal(reads.release, 0);
  assert.deepEqual(changes, []);
});

for (const status of ['draft', 'schedule_tbd', 'open'])
  test(`basic staff wait for start in ${status}`, async () => {
    session.operatorSession.staff.contest_scopes.contest = ['contest.view'];
    contest.status = status;
    await render();
    assert.equal(reads.scoreboard, 0);
    assert.match(
      container.textContent,
      /대회 시작 후 참가자와 같은 스코어보드/,
    );
  });

test('revoking live permission cannot reuse the cached internal board', async () => {
  await render();
  assert.match(container.textContent, /확인할 팀/);
  await click(container.querySelector('table tbody tr td:last-child button'));
  assert.ok(document.querySelector('dialog'));
  session.operatorSession.staff.contest_scopes.contest = ['contest.view'];
  await render();
  assert.equal(document.querySelector('dialog'), null);
  assert.match(container.textContent, /참가자 표시 팀/);
  assert.doesNotMatch(container.textContent, /확인할 팀/);
  assert.equal(button('프레젠테이션 팝업'), undefined);
});

test('viewers can open the release practice guide before and after end without management requests', async () => {
  contest.scoreboard_release_mode = 'resolver';
  await render();
  const summary = container.querySelector(
    '[aria-label="종료 후 순위 공개 방식"]',
  );
  assert.match(summary.textContent, /결과 순차 공개 \(리졸버\)/);
  assert.match(summary.textContent, /대회가 종료되면/);
  assert.equal(summary.querySelector('[aria-label="공개 진행 순서"]'), null);
  const practiceLink = summary.querySelector('a');
  assert.match(practiceLink.textContent, /미리 체험해보기/);
  assert.equal(
    practiceLink.getAttribute('href'),
    '/operator/contests/contest/guide?section=scoreboard&article=scoreboard-practice#guide-scoreboard-practice',
  );
  contest = { ...contest, status: 'ended' };
  await act(async () =>
    client.invalidateQueries({ queryKey: ['operator', 'dashboard'] }),
  );
  await flush();
  assert.match(summary.textContent, /관리 권한이 있는 운영자/);
  assert.equal(summary.querySelector('a'), practiceLink);
  assert.equal(button('결과 순차 공개 시작'), undefined);
  assert.equal(reads.release, 0);
});

test('immediate release can undo automatic publication and explicitly resume it', async () => {
  manage();
  contest.status = 'ended';
  contest.scoreboard_release_mode = 'immediate';
  release = {
    ...release,
    strategy: 'immediate',
    mode: 'all',
    revision: 0,
    undo: { action: 'automatic' },
  };
  await render();
  assert.match(container.textContent, /종료 즉시 전체 공개/);
  assert.match(container.textContent, /남은 채점과 재채점 결과/);
  assert.equal(button('개별 순위 공개 시작'), undefined);
  assert.equal(button('결과 순차 공개 시작'), undefined);
  assert.equal(button('이 유형 전체 공개'), undefined);
  assert.ok(reads.release > 0);
  assert.deepEqual(changes, []);
  await click(button('되돌리기'));
  assert.match(
    document.querySelector('dialog').textContent,
    /다시 전체 공개할 때까지 유지/,
  );
  await act(async () =>
    [...document.querySelectorAll('dialog button')]
      .find((b) => b.textContent === '되돌리기')
      .click(),
  );
  await flush();
  assert.deepEqual(changes[0].body, { action: 'undo', expected_revision: 0 });
  assert.match(container.textContent, /프리즈 표 유지 중/);
  assert.equal(button('되돌리기').disabled, true);
  await click(button('다시 전체 공개'));
  await act(async () =>
    [...document.querySelectorAll('dialog button')]
      .find((b) => b.textContent === '공개')
      .click(),
  );
  await flush();
  assert.deepEqual(changes[1].body, { action: 'all', expected_revision: 1 });
  assert.match(container.textContent, /전체 성적 공개 중/);
  assert.equal(button('되돌리기').disabled, false);
});

test('operator bulk release waits for an explicit confirmed click and undo restores the wait', async () => {
  manage();
  contest.status = 'ended';
  contest.scoreboard_release_mode = 'manual_all';
  release = { ...release, strategy: 'manual_all', revision: 0, undo: null };
  await render();
  assert.match(container.textContent, /운영진 일괄 공개/);
  assert.match(container.textContent, /공개 대기/);
  assert.match(container.textContent, /전체 공개 버튼을 누를 때까지/);
  assert.equal(button('개별 순위 공개 시작'), undefined);
  assert.equal(button('결과 순차 공개 시작'), undefined);
  assert.equal(button('다음 문제 공개'), undefined);
  assert.equal(button('1위 공개'), undefined);
  assert.equal(button('되돌리기').disabled, true);
  assert.deepEqual(changes, []);

  await click(button('이 유형 전체 공개'));
  assert.match(
    document.querySelector('dialog').textContent,
    /남은 채점과 재채점/,
  );
  await act(async () =>
    [...document.querySelectorAll('dialog button')]
      .find((b) => b.textContent === '취소')
      .click(),
  );
  await flush();
  assert.deepEqual(changes, []);
  assert.equal(release.mode, 'not_started');

  async function confirm(label) {
    await act(async () =>
      [...document.querySelectorAll('dialog button')]
        .find((b) => b.textContent === label)
        .click(),
    );
    await flush();
  }
  await click(button('이 유형 전체 공개'));
  await confirm('공개');
  assert.deepEqual(changes[0].body, { action: 'all', expected_revision: 0 });
  assert.equal(release.mode, 'all');
  assert.match(container.textContent, /전체 성적 공개 중/);
  assert.match(container.textContent, /결과 공개 완료/);
  assert.match(container.textContent, /남은 채점과 재채점 결과/);
  assert.equal(button('이 유형 전체 공개'), undefined);

  await click(button('되돌리기'));
  await confirm('되돌리기');
  assert.deepEqual(changes[1].body, { action: 'undo', expected_revision: 1 });
  assert.equal(release.mode, 'not_started');
  assert.match(container.textContent, /공개 대기/);
  assert.ok(button('이 유형 전체 공개'));
  assert.equal(button('되돌리기').disabled, true);

  await click(button('이 유형 전체 공개'));
  await confirm('공개');
  assert.deepEqual(changes[2].body, { action: 'all', expected_revision: 2 });
  assert.equal(changes.length, 3);
});

test('bulk release has no publish controls or release requests before the contest ends', async () => {
  manage();
  contest.scoreboard_release_mode = 'manual_all';
  release = { ...release, strategy: 'manual_all', revision: 0, undo: null };
  await render();
  assert.match(container.textContent, /종료 후에도 자동 공개되지 않습니다/);
  assert.equal(button('이 유형 전체 공개'), undefined);
  assert.equal(reads.release, 0);
  assert.deepEqual(changes, []);
});

test('bulk release viewers see the policy without management controls or release requests', async () => {
  contest.status = 'ended';
  contest.scoreboard_release_mode = 'manual_all';
  await render();
  assert.match(container.textContent, /운영진 일괄 공개/);
  assert.equal(button('이 유형 전체 공개'), undefined);
  assert.equal(reads.release, 0);
  assert.deepEqual(changes, []);
});

test('bulk release disables the single publish action while a request is pending', async () => {
  const View = source('components/operator/ScoreboardReleaseView.tsx').default;
  await act(async () =>
    root.render(
      h(View, {
        release: {
          ...release,
          strategy: 'manual_all',
          revision: 0,
          undo: null,
        },
        strategy: 'manual_all',
        divisionName: division.name,
        pending: true,
        pendingAction: 'all',
        publish: (action) => changes.push(action),
      }),
    ),
  );
  assert.equal(button('공개 중…').disabled, true);
  await click(button('공개 중…'));
  assert.deepEqual(changes, []);
  assert.equal(document.querySelector('dialog'), null);
});

test('resolver shows progress and the last outcome until all results are public', async () => {
  manage();
  contest.status = 'ended';
  contest.scoreboard_release_mode = 'resolver';
  release.strategy = 'resolver';
  release.resolver = {
    step: 0,
    total_steps: 2,
    pending_count: 2,
    last_event: null,
  };
  await render();
  await click(button('결과 순차 공개 시작'));
  assert.equal(button('1위 공개'), undefined);
  await click(button('다음 문제 공개'));
  assert.deepEqual(
    changes.map((change) => change.body),
    [{ action: 'start' }, { action: 'next', expected_step: 0 }],
  );
  assert.match(container.textContent, /A번맞았습니다/);
  assert.match(container.textContent, /2위 → 1위/);
  const progress = container.querySelector('[role="progressbar"]');
  assert.equal(progress.getAttribute('aria-valuenow'), '50');
  assert.equal(progress.getAttribute('aria-valuemax'), '100');
  assert.equal(progress.getAttribute('aria-valuetext'), '1 / 2팀·문제 공개');
  await click(button('다음 문제 공개'));
  assert.deepEqual(changes[2].body, { action: 'next', expected_step: 1 });
  assert.doesNotMatch(container.textContent, /A번 맞았습니다|2위 → 1위/);
  assert.equal(container.querySelector('[role="progressbar"]'), null);
  assert.match(container.textContent, /결과 공개 완료/);
  assert.equal(button('다음 문제 공개'), undefined);
});

test('resolver conflict refreshes the current step before the next attempt', async () => {
  manage();
  contest.status = 'ended';
  contest.scoreboard_release_mode = 'resolver';
  release = {
    ...release,
    strategy: 'resolver',
    mode: 'partial',
    resolver: {
      step: 0,
      total_steps: 2,
      pending_count: 1,
      last_event: null,
    },
  };
  rejectNext = true;
  await render();
  const initialReads = reads.release;
  await click(button('다음 문제 공개'));
  assert.ok(reads.release > initialReads);
  assert.ok(container.querySelector('[role="alert"]'));
  rejectNext = false;
  await click(button('다음 문제 공개'));
  assert.equal(changes[1].body.expected_step, 1);
});

test('live freeze override warns managers preparing a gradual presentation', async () => {
  manage();
  contest.scoreboard_release_mode = 'resolver';
  contest.scoreboard_freeze_mode = 'live';
  await render();
  assert.match(container.textContent, /프리즈 이후 성적도 이미 공개됩니다/);
});

test('manual release explains that live scores remain visible until reveal starts after end', async () => {
  contest.status = 'ended';
  contest.scoreboard_freeze_mode = 'live';
  contest.scoreboard_release_mode = 'manual';
  await render();
  assert.match(
    container.textContent,
    /공개 시작 전까지 프리즈 없이 최신 성적이 표시/,
  );
  assert.equal(button('개별 순위 공개 시작'), undefined);
});

test('reaching the scheduled end reveals presentation controls without a page refresh', async () => {
  manage();
  contest.end_at = new Date(Date.now() + 250).toISOString();
  const originalHidden = Object.getOwnPropertyDescriptor(document, 'hidden');
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    value: false,
  });
  try {
    await render();
    assert.equal(button('개별 순위 공개 시작'), undefined);
    await act(
      async () => new Promise((resolve) => global.setTimeout(resolve, 1050)),
    );
    await flush();
    assert.ok(button('개별 순위 공개 시작'));
  } finally {
    if (originalHidden)
      Object.defineProperty(document, 'hidden', originalHidden);
    else delete document.hidden;
  }
});

test('cancelling either freeze confirmation never changes the public mode', async () => {
  manage();
  await render();
  await click(button('라이브'));
  assert.match(
    document.querySelector('dialog').textContent,
    /최신 채점 결과와 순위를 즉시 공개/,
  );
  await click(
    [...document.querySelectorAll('button')].find(
      (b) => b.textContent === '취소',
    ),
  );
  assert.deepEqual(changes, []);
  await click(button('라이브'));
  await click(
    [...document.querySelectorAll('button')].find(
      (b) => b.textContent === '내용 확인',
    ),
  );
  await click(
    [...document.querySelectorAll('button')].find(
      (b) => b.textContent === '취소',
    ),
  );
  assert.deepEqual(changes, []);
  assert.equal(button('오토').disabled, true);
});

test('only scoreboard managers see the temporary presentation account card', async () => {
  await render();
  assert.equal(button('전용 계정 만들기'), undefined);
  manage();
  await render();
  assert.ok(button('전용 계정 만들기'));
});

test('operators toggle the participant projection without changing contest settings', async () => {
  manage();
  await render();
  assert.match(container.textContent, /확인할 팀/);
  assert.equal(button('운영자 기준').getAttribute('aria-pressed'), 'true');
  await click(button('참가자 기준'));
  assert.equal(button('참가자 기준').getAttribute('aria-pressed'), 'true');
  assert.equal(viewReads.at(-1), 'participant');
  assert.match(container.textContent, /참가자 표시 팀/);
  assert.doesNotMatch(container.textContent, /확인할 팀/);
  assert.match(container.textContent, /프리즈가 적용된 참가자 순위표/);
  assert.equal(
    container.querySelector('table tbody tr td:last-child button'),
    null,
  );
  assert.equal(button('프레젠테이션 팝업'), undefined);
  assert.equal(button('오토'), undefined);
  assert.equal(button('라이브'), undefined);
  assert.equal(button('프리즈'), undefined);
  assert.deepEqual(changes, []);
  await click(button('운영자 기준'));
  assert.match(container.textContent, /확인할 팀/);
  assert.doesNotMatch(container.textContent, /참가자 표시 팀/);
  assert.ok(button('프레젠테이션 팝업'));
});

test('participant loading never displays cached internal results or an old penalty dialog', async () => {
  await render();
  assert.ok(problemStatsRegion());
  await click(container.querySelector('table tbody tr td:last-child button'));
  assert.ok(document.querySelector('dialog'));
  let finish;
  participantGate = new Promise((resolve) => {
    finish = resolve;
  });
  await click(button('참가자 기준'));
  assert.equal(document.querySelector('dialog'), null);
  assert.doesNotMatch(container.textContent, /확인할 팀/);
  assert.equal(problemStatsRegion(), null);
  await act(async () => finish());
  await flush();
  assert.match(container.textContent, /참가자 표시 팀/);
});

test('participant selection waits before start but permits switching back to the operator board', async () => {
  contest.status = 'open';
  await render();
  const initialReads = reads.scoreboard;
  assert.match(container.textContent, /확인할 팀/);
  await click(button('참가자 기준'));
  assert.match(
    container.textContent,
    /대회 시작 전에는 참가자 스코어보드가 공개되지 않습니다/,
  );
  assert.equal(reads.scoreboard, initialReads);
  assert.equal(container.querySelector('table'), null);
  await click(button('운영자 기준'));
  assert.match(container.textContent, /확인할 팀/);
});

test('a participant request rejects an unexpected internal response rather than relabeling it', async () => {
  wrongProjection = true;
  await render();
  await click(button('참가자 기준'));
  assert.match(
    container.textContent,
    /참가자 기준 스코어보드를 확인하지 못했습니다/,
  );
  assert.doesNotMatch(container.textContent, /확인할 팀/);
});

test('basic staff have no toggle to request real standings', async () => {
  session.operatorSession.staff.contest_scopes.contest = ['contest.view'];
  await render();
  assert.equal(button('운영자 기준'), undefined);
  assert.equal(button('참가자 기준'), undefined);
  assert.deepEqual(viewReads, ['participant']);
  assert.match(container.textContent, /참가자 표시 팀/);
});

test('private post-contest access is identified as an operator preview', async () => {
  contest.status = 'ended';
  contest.scoreboard_access_after_end = 'private';
  await render();
  await click(button('참가자 기준'));
  assert.match(container.textContent, /종료 후 스코어보드는 참가자에게 비공개/);
  assert.match(container.textContent, /운영자용 미리보기/);
});

function problemStatsRegion() {
  return container.querySelector(
    '[aria-label="문제별 제출 통계, 좌우로 스크롤하여 확인"]',
  );
}

test('problem statistics distinguish submission, attempted-team and overall-team rates with explicit denominators', async () => {
  problemStatsOverride = [
    {
      problem_id: 'problem',
      problem_code: 'A',
      total_submissions: 10,
      accepted_submissions: 6,
      accepted_team_count: 2,
      attempted_team_count: 5,
      total_team_count: 10,
      acceptance_rate: 60,
      team_acceptance_rate: 40,
    },
  ];
  await render();
  const region = problemStatsRegion();
  assert.ok(region);
  const headers = [...region.querySelectorAll('thead th')].map((cell) =>
    cell.textContent.trim(),
  );
  assert.deepEqual(headers, [
    '문제',
    '제출 정답률',
    '시도 팀 정답률',
    '문제 정답률',
    '첫 정답 팀',
    '첫 정답 시간',
  ]);
  const cells = region.querySelectorAll('tbody td');
  assert.match(cells[1].textContent, /60%/);
  assert.match(cells[1].textContent, /정답 6 \/ 제출 10건/);
  assert.match(cells[2].textContent, /40%/);
  assert.match(cells[2].textContent, /정답 2 \/ 시도 5팀/);
  assert.equal(cells[3].querySelector('span').textContent, '20%');
  assert.match(cells[3].textContent, /풀이 성공 2 \/ 전체 10팀/);
  assert.match(container.textContent, /문제: 풀이 성공 팀 \/ 전체 팀/);
  assert.match(
    container.textContent,
    /팀은 선택한 유형 기준.*중복 집계하지 않습니다/,
  );
});

test('statistics distinguish no attempts from attempts with no accepted teams', async () => {
  problemStatsOverride = [
    {
      problem_id: 'problem',
      problem_code: 'A',
      total_submissions: 0,
      accepted_submissions: 0,
      accepted_team_count: 0,
      attempted_team_count: 0,
      total_team_count: 17,
      acceptance_rate: null,
      team_acceptance_rate: null,
    },
    {
      problem_id: 'other',
      problem_code: 'B',
      total_submissions: 8,
      accepted_submissions: 0,
      accepted_team_count: 0,
      attempted_team_count: 3,
      total_team_count: 17,
      acceptance_rate: 0,
      team_acceptance_rate: 0,
    },
  ];
  await render();
  const rows = problemStatsRegion().querySelectorAll('tbody tr');
  const empty = rows[0].querySelectorAll('td');
  assert.equal(empty[1].querySelector('span').textContent, '-');
  assert.match(empty[1].textContent, /제출 없음/);
  assert.equal(empty[2].querySelector('span').textContent, '-');
  assert.match(empty[2].textContent, /시도 없음/);
  assert.equal(empty[3].querySelector('span').textContent, '0%');
  assert.match(empty[3].textContent, /풀이 성공 0 \/ 전체 17팀/);
  const attempted = rows[1].querySelectorAll('td');
  assert.equal(attempted[2].querySelector('span').textContent, '0%');
  assert.match(attempted[2].textContent, /정답 0 \/ 시도 3팀/);
  assert.equal(attempted[3].querySelector('span').textContent, '0%');
  assert.match(attempted[3].textContent, /풀이 성공 0 \/ 전체 17팀/);
});

test('missing historical team metrics are not inferred from all contest teams', async () => {
  problemStatsOverride = [
    {
      problem_id: 'problem',
      problem_code: 'A',
      total_submissions: 5,
      accepted_submissions: 4,
      accepted_team_count: 2,
      acceptance_rate: 80,
    },
  ];
  await render();
  const cells = problemStatsRegion().querySelectorAll('tbody td');
  assert.equal(cells[2].querySelector('span').textContent, '-');
  assert.match(cells[2].textContent, /집계 정보 없음/);
  assert.equal(cells[3].querySelector('span').textContent, '-');
  assert.match(cells[3].textContent, /풀이 성공 2팀 · 전체 팀 집계 없음/);
});

test('overall problem rates show no denominator when a division has no registered teams', async () => {
  problemStatsOverride = [
    {
      problem_id: 'problem',
      problem_code: 'A',
      total_submissions: 0,
      accepted_submissions: 0,
      accepted_team_count: 0,
      attempted_team_count: 0,
      total_team_count: 0,
      acceptance_rate: null,
      team_acceptance_rate: null,
    },
  ];
  await render();
  const cells = problemStatsRegion().querySelectorAll('tbody td');
  assert.equal(cells[3].querySelector('span').textContent, '-');
  assert.match(cells[3].textContent, /등록 팀 없음/);
  assert.doesNotMatch(cells[3].textContent, /0%|NaN|Infinity/);
});

test('a problem missing from aggregate results does not claim that its division has no teams', async () => {
  session.operatorSession.staff.contest_scopes.contest.push(
    'contest.problem.view',
  );
  problemStatsOverride = [
    {
      problem_id: 'other-problem',
      problem_code: 'B',
      total_submissions: 4,
      accepted_submissions: 2,
      accepted_team_count: 1,
      attempted_team_count: 2,
      total_team_count: 10,
      acceptance_rate: 50,
      team_acceptance_rate: 50,
    },
  ];
  await render();
  const cells = problemStatsRegion()
    .querySelector('tbody tr')
    .querySelectorAll('td');
  assert.match(cells[0].textContent, /A\. 두 수의 합/);
  assert.equal(cells[3].querySelector('span').textContent, '-');
  assert.match(cells[3].textContent, /전체 팀 집계 없음/);
  assert.doesNotMatch(cells[3].textContent, /등록 팀 없음|0%/);
});

test('overall problem rates use the selected division counts and round repeating percentages once', async () => {
  availableDivisions = [
    division,
    { division_id: 'other-division', name: '특별부' },
  ];
  const statistics = {
    problem_id: 'problem',
    problem_code: 'A',
    total_submissions: 10,
    accepted_submissions: 6,
    accepted_team_count: 2,
    attempted_team_count: 5,
    total_team_count: 10,
    acceptance_rate: 60,
    team_acceptance_rate: 40,
  };
  problemStatsByDivision = {
    division: [statistics],
    'other-division': [
      {
        ...statistics,
        accepted_team_count: 1,
        attempted_team_count: 2,
        total_team_count: 3,
        team_acceptance_rate: 50,
      },
    ],
  };
  await render();
  let cells = problemStatsRegion().querySelectorAll('tbody td');
  assert.equal(cells[2].querySelector('span').textContent, '40%');
  assert.equal(cells[3].querySelector('span').textContent, '20%');
  const divisionSelect = container.querySelector('select');
  assert.ok(divisionSelect);
  await act(async () => {
    divisionSelect.value = 'other-division';
    divisionSelect.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  await flush();
  cells = problemStatsRegion().querySelectorAll('tbody td');
  assert.equal(cells[2].querySelector('span').textContent, '50%');
  assert.equal(cells[3].querySelector('span').textContent, '33.3%');
  assert.match(cells[3].textContent, /풀이 성공 1 \/ 전체 3팀/);
  await act(async () => {
    divisionSelect.value = 'division';
    divisionSelect.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  await flush();
  cells = problemStatsRegion().querySelectorAll('tbody td');
  assert.equal(cells[3].querySelector('span').textContent, '20%');
  assert.match(cells[3].textContent, /풀이 성공 2 \/ 전체 10팀/);
  assert.deepEqual(changes, []);
});

test('a public projection without aggregate statistics does not fabricate zero-rate rows', async () => {
  session.operatorSession.staff.contest_scopes.contest.push(
    'contest.problem.view',
  );
  await render();
  assert.ok(problemStatsRegion());
  await click(button('참가자 기준'));
  assert.match(container.textContent, /참가자 표시 팀/);
  assert.equal(problemStatsRegion(), null);
  assert.doesNotMatch(container.textContent, /문제별 제출 통계/);
});
