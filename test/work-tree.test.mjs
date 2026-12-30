import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildWorkPrompt, filesAbout, keepWork, readWork, startApprovedWork } from '../src/do-work.mjs';
import { fileChange, workTree } from '../src/work-tree.mjs';
import { SONNET, project, review, write } from './helpers/work-project.mjs';

const reply = (r) => ({ code: 0, out: JSON.stringify(r), err: '' });

test('the tree is the exact folder: what is new, gone and changed, during the work, after it and once it is kept', async (t) => {
  const b = project(t, { files: { '.gitignore': 'secret.txt\nbuilt/\n', 'old.txt': 'old\n', 'tag.txt': '5\n' } }), run = review('Show euros');
  Object.assign(run, { workspacePath: b.repo });
  write(b.repo, 'secret.txt', 'mine'); fs.mkdirSync(path.join(b.repo, 'built')); write(b.repo, 'built/a.js', 'x');
  let during, before, fresh, other;
  const at = { run, repoPath: b.repo, runsDir: b.runsDir };
  const { done } = startApprovedWork({ run, repoPath: b.repo, worker: SONNET, runsDir: b.runsDir, doWork: async (_, { cwd }) => {
    write(cwd, 'tag.txt', '5\neuros\n'); write(cwd, 'label é.txt', 'EUR\n'); fs.rmSync(path.join(cwd, 'old.txt')); write(cwd, 'secret.txt', 'hidden');
    during = await workTree(at);
    before = await fileChange({ ...at, file: 'tag.txt' }); fresh = await fileChange({ ...at, file: 'label é.txt' });
    other = [await fileChange({ ...at, file: 'package.json' }), await fileChange({ ...at, file: 'secret.txt' }), await fileChange({ ...at, file: '../shop/secret.txt' })];
    return reply({ changed: 'Euros', files: { 'tag.txt': 'The price on the tag.', 'made/up.js': 'Nothing' } });
  } });
  const end = await done;
  const files = ['.gitignore', 'check.test.js', 'label é.txt', 'old.txt', 'package.json', 'price.txt', 'tag.txt'], marks = { 'label é.txt': 'new', 'old.txt': 'gone', 'tag.txt': 'changed' };
  assert.deepEqual([during.where, during.files, during.marks, during.total], ['copy', files, marks, 7]);
  assert.deepEqual(during.left, ['built/', 'secret.txt'], 'what Git is told to leave out is said, and is not in the tree');
  assert.deepEqual(before.lines.map((l) => l.kind + ' ' + l.text), ['same 5', 'added euros']);
  assert.deepEqual([fresh.state, fresh.lines[0].text], ['new', 'EUR']);
  assert.deepEqual(other, [null, null, null], 'only a file this work changed can be looked into');
  assert.deepEqual(end.details.about, { 'tag.txt': 'The price on the tag' });

  const after = await workTree(at);
  assert.deepEqual([after.where, after.files, after.marks], ['copy', files, marks]);
  await keepWork({ runId: run.runId, repoPath: b.repo, runsDir: b.runsDir });
  assert.ok(readWork(run.runId, { runsDir: b.runsDir }).kept);
  const kept = await workTree(at);
  assert.deepEqual([kept.where, kept.files, kept.marks], ['project', files, marks]);
  assert.equal((await fileChange({ ...at, file: 'tag.txt' })).added, 1);
});

test('what a file is for comes only for files that really changed, and an earlier word stays', () => {
  assert.deepEqual(filesAbout({ 'a.js': '`The` start page.', 'x.js': 'Made up', 'c.js': 7 }, ['a.js', 'b.js', 'c.js'], { 'b.js': 'The colors' }), { 'a.js': 'The start page', 'b.js': 'The colors' });
  assert.deepEqual(filesAbout(['no'], ['a.js']), {});
  assert.match(buildWorkPrompt(review('Do it')), /In "files", name every file you changed by its exact path/);
});
