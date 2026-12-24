import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  captureIdea,
  loadIdeasInbox,
  loadShiplist,
  searchWorkspaceMemory,
  updateIdeaStatus,
  upsertShiplistItem,
  whereWereWe,
} from '../src/shiplist.mjs';
import { startWorkspaceTask } from '../src/workspace.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';

function initGitRepo(dir, name) {
  const repo = path.join(dir, name);
  fs.mkdirSync(repo, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: repo, windowsHide: true });
  execFileSync('git', ['config', 'user.email', 'test@council.local'], { cwd: repo, windowsHide: true });
  execFileSync('git', ['config', 'user.name', 'Council Test'], { cwd: repo, windowsHide: true });
  fs.writeFileSync(path.join(repo, 'index.js'), `export const app = '${name}';\n`);
  execFileSync('git', ['add', 'index.js'], { cwd: repo, windowsHide: true });
  execFileSync('git', ['commit', '-q', '-m', 'init'], { cwd: repo, windowsHide: true });
  return repo;
}

test('Synthetic replay: "Find Robert\'s Rules of Order" preserves intent, isolates workspaces, captures ideas without permission, and restores cleanly', async (t) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'council-roberts-rules-'));
  const home = path.join(base, 'home');
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));

  const stomelRepo = initGitRepo(base, 'STOMEL');
  const councilRepo = initGitRepo(base, 'council');

  // 1. Start original objective in council under an unrelated session title ("Find Robert's Rules of Order")
  const councilTask = startWorkspaceTask({
    repoPath: councilRepo,
    sessionId: 'sess-founder-main',
    objective: 'Finish standalone Council UX and make it resumable from the skill',
    taskConstraints: ['No paid inference without approval.', 'Preserve ongoing edits.'],
    trackingMode: 'task',
    councilHome: home,
  });

  const uxItem = upsertShiplistItem({
    repoPath: councilRepo,
    id: 'ux-result-visibility',
    title: 'Show completed review in place',
    originalIntent: 'Finish standalone Council UX and make it resumable from the skill',
    acceptanceCriteria: ['Answer replaces progress in place', 'Reload restores active review'],
    constraints: ['No paid inference without approval.'],
    owner: 'council-core',
    stage: 'performed',
    evidence: ['test/review-flow.test.mjs: 3/3 pass'],
    nextAction: 'Run live browser reload check',
    sessionTitle: "Find Robert's Rules of Order",
    aliases: ['football title decision', 'council UX deliberation'],
    councilHome: home,
  });

  // Only evidence closes an item: verifying without evidence fails closed
  assert.throws(
    () =>
      upsertShiplistItem({
        repoPath: councilRepo,
        id: 'unverified-item',
        title: 'Unproven item',
        originalIntent: 'Prove evidence gate',
        stage: 'verified',
        evidence: [],
        councilHome: home,
      }),
    /without recorded evidence/i
  );

  // Original intent cannot be silently overwritten without allowIntentChange
  const updatedUx = upsertShiplistItem({
    repoPath: councilRepo,
    id: uxItem.id,
    originalIntent: 'Completely different hijacked objective',
    stage: 'verified',
    evidence: ['live browser reload check: 6/6 pass'],
    councilHome: home,
  });
  assert.equal(updatedUx.originalIntent, 'Finish standalone Council UX and make it resumable from the skill');
  assert.equal(updatedUx.stage, 'verified');

  // Add an open follow-on item so "where were we?" has a clear next action
  upsertShiplistItem({
    repoPath: councilRepo,
    id: 'ux-deliberation-next',
    title: 'Wire Guided and Developer views',
    originalIntent: 'Render one canonical review in Guided and Developer modes',
    stage: 'proposed',
    nextAction: 'Approve Guided/Developer view wiring',
    sessionTitle: "Find Robert's Rules of Order",
    councilHome: home,
  });

  // 2. Interrupt a pending review with a new idea (prompt library / mobile companion)
  const idea = captureIdea({
    repoPath: councilRepo,
    title: 'Personal Prompt Library & Mobile Companion',
    sourcePassage: 'Save winning prompts and direct Council from my phone without info overload',
    rationale: 'Reuse proven prompts and approve next actions on the go',
    relatedObjectiveId: uxItem.id,
    councilHome: home,
  });
  assert.equal(idea.status, 'open');
  assert.equal(idea.grantsPermission, false, 'Capturing an idea must never grant execution permission');

  // Reversible idea lifecycle: defer -> restore -> promote (still never grants permission)
  const deferred = updateIdeaStatus({ repoPath: councilRepo, ideaId: idea.id, action: 'defer', note: 'Keep for after', councilHome: home });
  assert.equal(deferred.status, 'deferred');
  const restored = updateIdeaStatus({ repoPath: councilRepo, ideaId: idea.id, action: 'restore', councilHome: home });
  assert.equal(restored.status, 'open');
  assert.equal(restored.grantsPermission, false);

  // 3. Switch environments to STOMEL with its own separate objective & restriction
  const stomelTask = startWorkspaceTask({
    repoPath: stomelRepo,
    sessionId: 'sess-founder-stomel',
    objective: 'Audit STOMEL parent deployment boundary',
    taskConstraints: ['Read only in STOMEL.'],
    trackingMode: 'task',
    councilHome: home,
  });
  assert.notEqual(stomelTask.task.taskId, councilTask.task.taskId);

  // Confirm STOMEL shiplist/ideas do NOT contain council's items (zero cross-workspace leakage)
  assert.equal(loadShiplist(stomelRepo, home).items.length, 0);
  assert.equal(loadIdeasInbox(stomelRepo, home).ideas.length, 0);

  // Simulate an outside edit in council while away (to verify "changes since leaving" detection)
  fs.writeFileSync(path.join(councilRepo, 'index.js'), "export const app = 'council-updated';\n");

  // 4. Switch back to council via standalone web app, run "where were we?" and search buried decision
  const app = await startStandaloneWebApp({
    port: 0,
    allowedWorkspaces: [stomelRepo, councilRepo],
    councilHome: home,
  });
  const call = async (name, args = {}) =>
    (await fetch(app.url + '/api/tool', {
      method: 'POST',
      headers: { 'x-council-token': app.sessionToken },
      body: JSON.stringify({ name, arguments: args }),
    })).json();

  try {
    const resumeRes = await call('council_where_were_we', {
      repo_path: councilRepo,
      session_id: 'sess-founder-main',
    });
    assert.equal(resumeRes.ok, true);
    const restoredState = resumeRes.result.structuredContent;

    // Objective, ownership, changes since leaving, captured ideas, and single next action restored
    assert.equal(restoredState.objective, 'Finish standalone Council UX and make it resumable from the skill');
    assert.equal(restoredState.workstreamId, councilTask.task.taskId);
    assert.equal(restoredState.capturedIdeasCount, 1);
    assert.equal(restoredState.nextAction, 'Approve Guided/Developer view wiring');
    assert.ok(restoredState.changesSinceLeaving.some((c) => /Working tree changed/i.test(c)));
    assert.equal(typeof restoredState.resumeDurationMs, 'number');

    // Search for the decision buried under the unrelated title ("Find Robert's Rules of Order" / "football title")
    const searchTitle = await call('council_search', { repo_path: councilRepo, query: "Robert's Rules" });
    assert.equal(searchTitle.ok, true);
    assert.ok(searchTitle.result.structuredContent.matches.some((m) => m.id === 'ux-result-visibility'));

    const searchAlias = await call('council_search', { repo_path: councilRepo, query: 'football title' });
    assert.ok(searchAlias.result.structuredContent.matches.some((m) => m.id === 'ux-result-visibility'));

    const searchIdea = await call('council_search', { repo_path: councilRepo, query: 'Prompt Library' });
    assert.ok(searchIdea.result.structuredContent.matches.some((m) => m.kind === 'idea' && m.id === idea.id));

    // Confirm searching STOMEL does NOT leak council's buried decision
    const crossSearch = await call('council_search', { repo_path: stomelRepo, query: "Robert's Rules" });
    assert.equal(crossSearch.result.structuredContent.matches.length, 0);
  } finally {
    app.server.close();
  }
});
