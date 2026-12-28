import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { commitChanges, keepWork } from '../src/do-work.mjs';
import { folderFacts } from '../src/folder-facts.mjs';
import { git, project, write } from './helpers/work-project.mjs';

test('the folder says what Git says: where it stands, what waits on a copy, and what landed with its tests', async (t) => {
  const { repo, runsDir, start } = project(t);
  const { work, done } = start((cwd) => write(cwd, 'label.txt', 'EUR'));
  await done;
  // The list goes by the saved reviews, so this one needs to be saved too
  write(path.join(runsDir, work.runId), 'run.json', JSON.stringify({ runId: work.runId, createdAt: '2026-01-01', workspacePath: repo, question: 'Prices?', results: [{}], synthesis: { do_first: 'Show euros' } }));
  fs.mkdirSync(path.join(repo, 'draft'));
  write(repo, 'draft/a.txt', 'x');
  write(repo, 'draft/b.txt', 'x');

  const before = await folderFacts({ repoPath: repo, runsDir });
  assert.equal(before.hash, git(repo, 'rev-parse', '--short', 'HEAD'));
  assert.deepEqual([before.branch, before.changed, before.ahead], ['main', 2, null], 'every file counts, and without a place to push to nothing is said about it');
  assert.equal(before.waiting.length, 1);
  const [copy] = before.waiting;
  assert.deepEqual([copy.files.map((f) => f.file), copy.tests.state, copy.canKeep], [['label.txt'], 'passed', true]);
  assert.equal(git(repo, 'rev-parse', '--short=7', copy.branch), copy.hash, 'the branch and hash really are there');
  assert.ok(before.landed.every((v) => !v.council));

  // Someone commits in between, so keeping it makes a merge that the tests never ran on
  write(repo, 'other.txt', 'mine');
  git(repo, 'add', 'other.txt');
  git(repo, 'commit', '-qm', 'my own');
  const kept = await keepWork({ runId: work.runId, repoPath: repo, runsDir });
  const after = await folderFacts({ repoPath: repo, runsDir });
  assert.equal(after.waiting.length, 0);
  assert.equal(after.landed[0].hash, after.hash);
  assert.equal(after.landed[0].hash, kept.details.commit);
  assert.deepEqual([after.landed[0].council.runId, after.landed[0].council.tests], [work.runId, { state: 'passed', rewrote: false, same: false }]);
  assert.equal(after.landed[1].subject, 'my own');
  assert.equal(after.landed[1].council, undefined);
  assert.deepEqual(commitChanges({ repoPath: repo, hash: after.hash }).files.map((f) => f.file), ['label.txt'], 'a merge shows what it brought in');
});

test('a folder without Git says so, and nothing is made up', async (t) => {
  const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'council-plain-'));
  t.after(() => fs.rmSync(plain, { recursive: true, force: true }));
  assert.deepEqual(await folderFacts({ repoPath: plain, runsDir: path.join(plain, 'none') }), { git: false });
});
