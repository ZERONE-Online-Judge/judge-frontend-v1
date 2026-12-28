const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluate } = require('./sdy-merge.cjs');

function simulate(change = () => {}) {
  const repo = { full_name: 'ZERONE-Online-Judge/judge-frontend-v1' };
  const run = { head_sha: 'abc', head_branch: 'feat/sample' };
  const pr = { number: 7, user: { login: 'fgfg1025' }, state: 'open',
    base: { ref: 'main', sha: 'base', repo }, requested_reviewers: [],
    head: { ref: run.head_branch, sha: 'abc', repo }, changed_files: 1, mergeable_state: 'clean' };
  const state = { pr, run, files: [{ filename: 'src/index.ts' }],
    build: { ...run, conclusion: 'success', pull_requests: [{ number: 7, base: { sha: 'base' } }] },
    reviews: [{ user: { login: 'playlistSDY' }, state: 'APPROVED', commit_id: 'abc' }],
    check: { name: 'Frontend Build', app: { slug: 'github-actions' }, status: 'completed', conclusion: 'success' },
    status: { total_count: 0 }, fresh: structuredClone(pr) };
  change(state);
  const writes = [];
  let reads = 0;
  evaluate(run, (route, body, method) => {
    if (body) {
      writes.push([route, body, method]);
      return { merged: true, sha: 'merged' };
    }
    if (route.startsWith('pulls?')) return [{ number: 7 }];
    if (route === 'pulls/7') return reads++ ? state.fresh : pr;
    if (route.includes('/files?')) return state.files;
    if (route.includes('/runs?')) return { workflow_runs: [state.build] };
    if (route.startsWith('compare/')) return { behind_by: state.behind };
    if (route.includes('/reviews?')) return state.reviews;
    if (route.includes('/check-runs?')) return { total_count: 1, check_runs: [state.check] };
    if (route.endsWith('/status')) return state.status;
    if (route === 'commits/main') return { sha: 'merged' };
    throw Error(route);
  });
  return writes;
}

test('require current base when the workflow has no PR metadata', () => {
  assert.equal(simulate(s => { s.build.pull_requests = []; s.behind = 0; }).length, 2);
  assert.deepEqual(simulate(s => { s.build.pull_requests = []; s.behind = 1; }), []);
});
test('squash approved SHA and dispatch production build', () => {
  assert.deepEqual(simulate(), [
    ['pulls/7/merge', { sha: 'abc', merge_method: 'squash' }, 'PUT'],
    ['actions/workflows/frontend-ci-cd.yml/dispatches', { ref: 'main', inputs: { deploy: true } }, undefined],
  ]);
});
for (const [name, edit] of Object.entries({
  missing: s => { s.reviews = []; },
  stale: s => { s.reviews[0].commit_id = 'old'; },
  unrelated: s => { s.reviews[0].user.login = 'other'; },
})) {
  test('request SDY review when approval is ' + name, () => {
    assert.deepEqual(simulate(edit), [['pulls/7/requested_reviewers', { reviewers: ['playlistSDY'] }, undefined]]);
  });
}
for (const [name, edit] of Object.entries({
  draft: s => { s.pr.draft = true; },
  fork: s => { s.pr.head.repo = null; },
  author: s => { s.pr.user.login = 'other'; },
  branch: s => { s.run.head_branch = 'ci/settings'; },
  staleRun: s => { s.run.head_sha = 'other'; },
  protectedPath: s => { s.files[0].previous_filename = '.github/workflows/build.yml'; },
  incompleteFiles: s => { s.pr.changed_files = 101; },
  failedBuild: s => { s.build.conclusion = 'failure'; },
  staleBuild: s => { s.build.pull_requests[0].base.sha = 'old'; },
  rejected: s => { s.reviews[0].state = 'CHANGES_REQUESTED'; },
  dismissed: s => { s.reviews[0].state = 'DISMISSED'; },
  pending: s => { s.check.status = 'in_progress'; },
  failedStatus: s => { s.status = { total_count: 1, state: 'failure' }; },
  changedHead: s => { s.fresh.head.sha = 'new'; },
  changedBase: s => { s.fresh.base.sha = 'new'; },
  conflict: s => { s.fresh.mergeable_state = 'dirty'; },
})) test('no writes for ' + name, () => assert.deepEqual(simulate(edit), []));
