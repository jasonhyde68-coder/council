import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  detectChildGitRepos,
  resumeWorkspaceTask,
  startWorkspaceTask,
} from '../src/workspace.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

function initGitRepo(dir, name) {
  const repo = path.join(dir, name);
  fs.mkdirSync(repo, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: repo, windowsHide: true });
  execFileSync('git', ['config', 'user.email', 'test@council.local'], { cwd: repo, windowsHide: true });
  execFileSync('git', ['config', 'user.name', 'Council Test'], { cwd: repo, windowsHide: true });
  fs.writeFileSync(path.join(repo, 'README.md'), `# ${name}\n`);
  execFileSync('git', ['add', 'README.md'], { cwd: repo, windowsHide: true });
  execFileSync('git', ['commit', '-q', '-m', 'init'], { cwd: repo, windowsHide: true });
  return repo;
}

test('separates save task only, create branch, and create isolated worktree with real Git verification', (t) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'council-track-modes-'));
  const home = path.join(base, 'home');
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));

  // 1. Save task only: zero Git branch changes
  const repoTask = initGitRepo(base, 'repo-task');
  const origBranch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: repoTask, encoding: 'utf8' }).trim();
  const taskOnly = startWorkspaceTask({
    repoPath: repoTask,
    objective: 'Audit login timeout',
    trackingMode: 'task',
    sessionId: 'sess-task-only',
    councilHome: home,
  });
  assert.equal(taskOnly.task.trackingMode, 'task');
  assert.equal(taskOnly.task.branchStatus.requested, false);
  assert.equal(taskOnly.task.branchStatus.created, false);
  assert.equal(
    execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: repoTask, encoding: 'utf8' }).trim(),
    origBranch
  );

  // 2. Create branch: switches and verifies HEAD === branchName
  const repoBranch = initGitRepo(base, 'repo-branch');
  const branched = startWorkspaceTask({
    repoPath: repoBranch,
    objective: 'Fix cache race',
    trackingMode: 'branch',
    sessionId: 'sess-branch',
    councilHome: home,
  });
  assert.equal(branched.task.trackingMode, 'branch');
  assert.equal(branched.task.branchStatus.created, true);
  assert.equal(branched.task.branchStatus.verified, true);
  assert.match(branched.task.branchStatus.branchName, /^council\/fix-cache-race-/);
  assert.equal(
    execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: repoBranch, encoding: 'utf8' }).trim(),
    branched.task.branchStatus.branchName
  );

  // 3. Create isolated worktree: main checkout stays untouched, worktree folder exists on verified branch
  const repoWt = initGitRepo(base, 'repo-wt');
  const wtOrigBranch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: repoWt, encoding: 'utf8' }).trim();
  const wt = startWorkspaceTask({
    repoPath: repoWt,
    objective: 'Isolate billing refactor',
    trackingMode: 'worktree',
    sessionId: 'sess-wt',
    councilHome: home,
  });
  assert.equal(wt.task.trackingMode, 'worktree');
  assert.equal(wt.task.branchStatus.worktreeCreated, true);
  assert.equal(wt.task.branchStatus.verified, true);
  assert.ok(fs.existsSync(wt.task.worktreePath));
  assert.equal(
    execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: repoWt, encoding: 'utf8' }).trim(),
    wtOrigBranch,
    'Original repo checkout must remain untouched when creating an isolated worktree'
  );
  assert.equal(
    execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: wt.task.worktreePath, encoding: 'utf8' }).trim(),
    wt.task.branchStatus.branchName
  );
});

test('parent directory with multiple repos exposes childRepos picker and never falsely claims a branch', (t) => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'council-multi-repo-'));
  const home = path.join(parent, '.home');
  t.after(() => fs.rmSync(parent, { recursive: true, force: true }));

  initGitRepo(parent, 'alpha');
  initGitRepo(parent, 'beta');

  const found = detectChildGitRepos(parent);
  assert.deepEqual(found.map((r) => r.name), ['alpha', 'beta']);

  const res = startWorkspaceTask({
    repoPath: parent,
    objective: 'Track across parent directory',
    trackingMode: 'branch',
    sessionId: 'sess-parent',
    councilHome: home,
  });
  assert.equal(res.task.branchStatus.requested, true);
  assert.equal(res.task.branchStatus.created, false);
  assert.equal(res.task.branchStatus.verified, false);
  assert.deepEqual(res.task.branchStatus.childRepos.map((r) => r.name), ['alpha', 'beta']);
});

test('UI Track work dialog separates modes, shows status strip, and has zero silent clipboard fallback', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));
  assert.match(html, /id="trackingStatusStrip"/);
  assert.match(html, /id="trackSessionBtn"[^>]*>Track work<\/button>/);
  assert.match(script, /Save task only/);
  assert.match(script, /Create branch/);
  assert.match(script, /Create isolated worktree/);

  const trackHandler = script.slice(
    script.indexOf("document.getElementById('trackSessionBtn').onclick"),
    script.indexOf('function shellQuoteSingle(')
  );
  assert.ok(!trackHandler.includes('clipboard'), 'Track work handler must never silently fall back to clipboard');
});

test('CLI and standalone thread session/workstream IDs, isolate 2 switching clients and 8 interleaved clients across restart, hold ambiguous writes unassigned, and preserve legacy records', async (t) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'council-8clients-'));
  const home = path.join(base, 'home');
  const legacyHome = path.join(base, 'legacy-home');
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));

  const repo = initGitRepo(base, 'workspace');
  const cliPath = path.resolve(import.meta.dirname, '..', 'src', 'cli.mjs');

  // 1. Legacy single-session record without sessionId still resumes cleanly
  const legacyStart = startWorkspaceTask({
    repoPath: repo,
    objective: 'Legacy single-session task',
    trackingMode: 'task',
    councilHome: legacyHome,
  });
  const legacyResumed = resumeWorkspaceTask({ repoPath: repo, councilHome: legacyHome });
  assert.equal(legacyResumed.task?.taskId, legacyStart.task.taskId);
  assert.equal(legacyResumed.ambiguousOwnership, undefined);

  // 2. CLI threads --session-id through start and resume
  const cliEnv = { ...process.env, COUNCIL_HOME: home, COUNCIL_ALLOWED_WORKSPACES: repo };
  const cliStartOut = JSON.parse(
    execFileSync(
      process.execPath,
      [cliPath, 'start', 'CLI session objective', '--repo', repo, '--session-id', 'cli-sess-1', '--json'],
      { env: cliEnv, encoding: 'utf8', windowsHide: true }
    )
  );
  assert.ok(cliStartOut.workstreamId);
  const cliResumeOut = JSON.parse(
    execFileSync(
      process.execPath,
      [cliPath, 'resume', '--repo', repo, '--session-id', 'cli-sess-1', '--json'],
      { env: cliEnv, encoding: 'utf8', windowsHide: true }
    )
  );
  assert.equal(cliResumeOut.workstreamId, cliStartOut.workstreamId);

  // 3. Two clients switching objectives on standalone server stay isolated
  const app1 = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: home });
  const call1 = async (name, args = {}) =>
    (await fetch(app1.url + '/api/tool', {
      method: 'POST',
      headers: { 'x-council-token': app1.sessionToken },
      body: JSON.stringify({ name, arguments: { repo_path: repo, ...args } }),
    })).json();

  const ids = {};
  try {
    for (const [sess, obj] of [
      ['client-a', 'Client A objective 1'],
      ['client-b', 'Client B objective 1'],
      ['client-a', 'Client A objective 2'],
      ['client-b', 'Client B objective 2'],
    ]) {
      const r = await call1('council_start', { objective: obj, session_id: sess, tracking_mode: 'task' });
      assert.equal(r.ok, true);
      ids[sess] = { taskId: r.result.structuredContent.taskId, obj };
    }
    const checkA = await call1('council_workspace_view', { session_id: 'client-a' });
    const checkB = await call1('council_workspace_view', { session_id: 'client-b' });
    assert.equal(checkA.result.structuredContent.taskId, ids['client-a'].taskId);
    assert.equal(checkA.result.structuredContent.savedObjective, 'Client A objective 2');
    assert.equal(checkB.result.structuredContent.taskId, ids['client-b'].taskId);
    assert.equal(checkB.result.structuredContent.savedObjective, 'Client B objective 2');

    // 4. Eight interleaved clients across restart
    for (let i = 1; i <= 8; i++) {
      const sess = `interleaved-${i}`;
      const obj = `Interleaved objective ${i}`;
      const r = await call1('council_start', { objective: obj, session_id: sess, tracking_mode: 'task' });
      assert.equal(r.ok, true);
      ids[sess] = { taskId: r.result.structuredContent.taskId, obj };
    }
  } finally {
    app1.server.close();
  }

  // Simulate server restart: brand-new standalone server instance reading the same councilHome
  const app2 = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: home });
  const call2 = async (name, args = {}) =>
    (await fetch(app2.url + '/api/tool', {
      method: 'POST',
      headers: { 'x-council-token': app2.sessionToken },
      body: JSON.stringify({ name, arguments: { repo_path: repo, ...args } }),
    })).json();
  try {
    for (let i = 8; i >= 1; i--) {
      const sess = `interleaved-${i}`;
      const view = await call2('council_workspace_view', { session_id: sess });
      assert.equal(view.result.structuredContent.taskId, ids[sess].taskId);
      assert.equal(view.result.structuredContent.savedObjective, ids[sess].obj);
    }

    // 5. Ambiguous caller (no session_id and no workstream_id when multiple sessions exist) is held unassigned
    const ambiguous = await call2('council_workspace_view', {});
    assert.equal(ambiguous.result.structuredContent.taskId, null);
    assert.equal(ambiguous.result.structuredContent.ambiguousOwnership, true);
  } finally {
    app2.server.close();
  }
});
