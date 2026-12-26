import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  linkIdeaArtifact,
  loadShiplist,
  recordIdeaCheckIn,
  upsertShiplistItem,
} from '../src/shiplist.mjs';
import { sortWork } from '../src/left-to-do.mjs';
import { HOW_TO } from '../src/how-to.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

function makeTmpHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'council-idea-path-'));
}

test('upsertShiplistItem preserves existing stage when stage is omitted', () => {
  const home = makeTmpHome();
  const repo = path.join(home, 'repo');
  fs.mkdirSync(repo, { recursive: true });
  try {
    const created = upsertShiplistItem({
      repoPath: repo,
      title: 'Plain summaries',
      originalIntent: 'People should not have to read jargon.',
      stage: 'authorized',
      councilHome: home,
    });
    assert.equal(created.stage, 'authorized');

    // Updating without passing stage must NOT reset stage to "observed"
    const updated = upsertShiplistItem({
      repoPath: repo,
      id: created.id,
      nextAction: 'Review diff',
      councilHome: home,
    });
    assert.equal(updated.stage, 'authorized');
    assert.equal(updated.nextAction, 'Review diff');
    assert.equal(updated.originalIntent, 'People should not have to read jargon.');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('full idea path: Lead chat -> Council answer -> approved -> kept -> Not quite -> back to Lead without losing first words', () => {
  const home = makeTmpHome();
  const repo = path.join(home, 'repo');
  fs.mkdirSync(repo, { recursive: true });
  try {
    // 1. First thought (Spark)
    const goal = upsertShiplistItem({
      repoPath: repo,
      title: 'Plain answers',
      originalIntent: 'People should not have to read jargon to know what Council decided.',
      councilHome: home,
    });
    assert.equal(goal.stage, 'observed');

    // 2. Shaped in Lead chat + revised wording (originalIntent stays immutable)
    const shaped = linkIdeaArtifact({
      repoPath: repo,
      goalId: goal.id,
      chatId: 'chat-1',
      revision: 'Add Guided mode with plain words and one clear next step.',
      councilHome: home,
    });
    assert.equal(shaped.originalIntent, 'People should not have to read jargon to know what Council decided.');
    assert.equal(shaped.revisions.length, 1);
    assert.deepEqual(shaped.chatIds, ['chat-1']);

    // 3. Challenged by Council
    const challenged = linkIdeaArtifact({
      repoPath: repo,
      goalId: goal.id,
      runId: 'run-1',
      stage: 'proposed',
      nextAction: 'Implement Guided mode toggle',
      councilHome: home,
    });
    assert.equal(challenged.stage, 'proposed');
    assert.deepEqual(challenged.runIds, ['run-1']);

    // 4. Approved & Kept (performed)
    linkIdeaArtifact({ repoPath: repo, goalId: goal.id, stage: 'authorized', councilHome: home });
    const kept = linkIdeaArtifact({
      repoPath: repo,
      goalId: goal.id,
      stage: 'performed',
      work: { runId: 'run-1', branch: 'council/guided', commit: 'abc1234', keptAt: '2026-12-26T10:00:00.000Z' },
      note: 'Kept Guided mode changes',
      councilHome: home,
    });
    assert.equal(kept.stage, 'performed');
    assert.equal(kept.work.branch, 'council/guided');

    // 5. left-to-do exposes kept goal in checkIns (separate from waiting, which hides performed goals)
    const sorted = sortWork({ goals: loadShiplist(repo, home).items });
    assert.equal(sorted.waiting.filter((w) => w.goalId === goal.id).length, 0);
    assert.equal(sorted.checkIns.length, 1);
    assert.equal(sorted.checkIns[0].goalId, goal.id);

    // 6. User answers "Not quite" -> returns to observed cleanly in stageHistory, keeps originalIntent & links
    const refined = recordIdeaCheckIn({
      repoPath: repo,
      goalId: goal.id,
      answer: 'not_quite',
      note: 'Answers still cut off on phone',
      councilHome: home,
    });
    assert.equal(refined.stage, 'observed');
    assert.equal(refined.originalIntent, 'People should not have to read jargon to know what Council decided.');
    assert.equal(refined.revisions.length, 2);
    assert.equal(refined.revisions[1].text, 'Answers still cut off on phone');
    assert.ok(refined.stageHistory.some((h) => h.stage === 'performed'));
    assert.equal(refined.stageHistory.at(-1).stage, 'observed');
    assert.deepEqual(refined.chatIds, ['chat-1']);
    assert.deepEqual(refined.runIds, ['run-1']);

    // Once answered, checkIn no longer re-appears
    const afterSort = sortWork({ goals: loadShiplist(repo, home).items });
    assert.equal(afterSort.checkIns.length, 0);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('verified check-in records user own words as evidence (never claims Council proved it), and dismissed check-in never asks again', () => {
  const home = makeTmpHome();
  const repo = path.join(home, 'repo');
  fs.mkdirSync(repo, { recursive: true });
  try {
    const g1 = upsertShiplistItem({ repoPath: repo, title: 'Ship A', originalIntent: 'Make A fast', stage: 'performed', councilHome: home });
    const g2 = upsertShiplistItem({ repoPath: repo, title: 'Ship B', originalIntent: 'Make B clear', stage: 'performed', councilHome: home });

    const yes = recordIdeaCheckIn({ repoPath: repo, goalId: g1.id, answer: 'yes', note: 'Users finished in 30s', councilHome: home });
    assert.equal(yes.stage, 'verified');
    assert.ok(yes.evidence.some((e) => e.includes('User confirmed') && e.includes('Users finished in 30s')));
    assert.ok(!yes.evidence.some((e) => /council proved/i.test(e)));

    recordIdeaCheckIn({ repoPath: repo, goalId: g2.id, dismissed: true, councilHome: home });
    const sorted = sortWork({ goals: loadShiplist(repo, home).items });
    assert.equal(sorted.checkIns.length, 0, 'dismissed check-in is never asked again');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('how-to explains following an idea from first thought to real use', () => {
  const entry = HOW_TO.find((h) => h.id === 'idea_path');
  assert.ok(entry, 'HOW_TO includes idea_path');
  assert.match(entry.say.join(' '), /first words/i);
});

test('one-screen Idea page renders first words, stage strip, linked trail, and forwards goal_id', () => {
  const html = renderInteractiveFlightCard({ detailLevel: 'plain', snapshot: { repoName: 'council', branch: 'main', repoPath: process.cwd() } }, {}, []);
  assert.ok(html.includes('function openIdeaPath('));
  assert.ok(html.includes('function renderIdeaPage('));
  assert.ok(html.includes("ideaView.id = 'viewIdea'"));
  assert.ok(html.includes('goal_id: state.activeGoalId || undefined'));
  assert.ok(html.includes('isGuided() && state.left?.checkIns?.length'), 'Later check-in prompt is Guided-only');
  assert.ok(html.includes('asked_at: new Date().toISOString()'), 'Ignoring a shown check-in marks asked_at so it is never asked again');
});
