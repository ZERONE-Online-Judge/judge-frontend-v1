const { execFileSync } = require('node:child_process');
const fs = require('node:fs');

const repo = 'ZERONE-Online-Judge/judge-frontend-v1';
const reviewer = 'playlistSDY';
const workflow = 'actions/workflows/frontend-ci-cd.yml';

function api(route, body, method = 'POST') {
  const args = ['api', 'repos/' + repo + '/' + route];
  if (body) args.push('-X', method, '--input', '-');
  const out = execFileSync('gh', args, {
    input: JSON.stringify(body), encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
  });
  return out ? JSON.parse(out) : null;
}

function eligible(pr, branch, sha) {
  return pr.state === 'open' && !pr.draft && !pr.auto_merge &&
    pr.user.login === 'fgfg1025' && pr.base.ref === 'main' &&
    pr.base.repo.full_name === repo && pr.head.repo?.full_name === repo &&
    pr.head.ref === branch && pr.head.sha === sha;
}

function reviewState(reviews, sha) {
  const last = new Map();
  for (const r of reviews) {
    if (['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(r.state)) {
      last.set(r.user.login, r);
    }
  }
  const decision = last.get(reviewer);
  if ([...last.values()].some(r => r.state === 'CHANGES_REQUESTED')) return 'blocked';
  if (decision?.state === 'DISMISSED') return 'blocked';
  return decision?.state === 'APPROVED' && decision.commit_id === sha ? 'approved' : 'waiting';
}

function evaluate(run, request = api) {
  const linked = run.pull_requests?.length === 1 ? run.pull_requests[0] : null;
  const branch = linked?.head.ref || run.head_branch;
  if (!/^(feat|feature|fix)\/[a-z0-9][a-z0-9_/-]*$/.test(branch)) return;
  const prs = request('pulls?state=open&base=main&head=' + encodeURIComponent('ZERONE-Online-Judge:' + branch));
  if (prs.length !== 1) return;
  const pr = request('pulls/' + prs[0].number);
  const sha = pr.head.sha;
  if (!eligible(pr, branch, sha)) return;
  if (run.head_sha !== sha && !run.pull_requests?.some(p =>
    p.number === pr.number && p.head.sha === sha)) return;

  const route = 'pulls/' + pr.number;
  const files = request(route + '/files?per_page=100');
  if (files.length !== pr.changed_files ||
      !files.some(f => /^(src|public)\//.test(f.filename)) ||
      !files.every(f => [f.filename, f.previous_filename].filter(Boolean)
        .every(name => /^(src|public|tests)\//.test(name)))) return;

  const builds = request(workflow + '/runs?event=pull_request&head_sha=' + sha + '&per_page=100');
  const build = builds.workflow_runs.find(b => b.head_branch === branch && b.head_sha === sha);
  if (build?.conclusion !== 'success') return;
  if (build.pull_requests.length) {
    if (!build.pull_requests.some(p => p.number === pr.number && p.base.sha === pr.base.sha)) return;
  } else if (request('compare/' + pr.base.sha + '...' + sha + '?per_page=1').behind_by !== 0) {
    return;
  }
  function reviews() {
    const rows = request(route + '/reviews?per_page=100');
    return rows.length >= 100 ? 'blocked' : reviewState(rows, sha);
  }
  const state = reviews();
  if (state === 'waiting' && !pr.requested_reviewers.some(u => u.login === reviewer)) {
    request(route + '/requested_reviewers', { reviewers: [reviewer] });
    return;
  }
  if (state !== 'approved') return;
  const checks = request('commits/' + sha + '/check-runs?per_page=100');
  if (checks.total_count !== checks.check_runs.length ||
      !checks.check_runs.some(c => c.name === 'Frontend Build' &&
        c.app?.slug === 'github-actions' && c.conclusion === 'success') ||
      !checks.check_runs.every(c => c.status === 'completed' &&
        ['success', 'skipped', 'neutral'].includes(c.conclusion))) return;
  const statuses = request('commits/' + sha + '/status');
  if (statuses.total_count && statuses.state !== 'success') return;
  const fresh = request(route);
  if (!eligible(fresh, branch, sha) || fresh.base.sha !== pr.base.sha ||
      fresh.mergeable_state !== 'clean' || reviews() !== 'approved') return;
  const result = request(route + '/merge', { sha, merge_method: 'squash' }, 'PUT');
  if (!result.merged) throw Error('Merge failed');
  // A GITHUB_TOKEN push does not launch a second workflow. Dispatch explicitly.
  if (request('commits/main').sha !== result.sha) {
    throw Error('main advanced after merge. Verify the latest deployment manually.');
  }
  request(workflow + '/dispatches', { ref: 'main', inputs: { deploy: true } });
  console.log('Requested deployment of merged PR #' + pr.number);
}

module.exports = { evaluate };
if (require.main === module) {
  const event = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  evaluate(event.workflow_run);
}
