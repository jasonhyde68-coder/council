import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { discardWork, keepWork, readWork } from '../src/do-work.mjs';
import { addLabel, git, project, write } from './helpers/work-project.mjs';

const UNTESTED = { 'package.json': '{}' }; // skips running the project's tests where they don't matter

/** What must not move when Council says no: the branch, its last commit, and every file. */
const snapshot = (repo) => [git(repo, 'rev-parse', 'HEAD'), git(repo, 'status', '--porcelain'), fs.readFileSync(path.join(repo, 'price.txt'), 'utf8')].join('|');

test('Keep it adds the work to the project, leaves unsaved files alone and clears the copy', async (t) => {
  const { repo, start, choice, copies } = project(t);
  await start(addLabel).done;
  write(repo, 'draft.txt', 'my unsaved idea');
  write(repo, 'price.txt', '5 ');
  const kept = await keepWork(choice);
  assert.equal(fs.readFileSync(path.join(repo, 'label.txt'), 'utf8'), 'EUR');
  assert.equal(fs.readFileSync(path.join(repo, 'draft.txt'), 'utf8'), 'my unsaved idea');
  assert.equal(fs.readFileSync(path.join(repo, 'price.txt'), 'utf8'), '5 ');
  assert.equal(git(repo, 'branch', '--show-current'), 'main');
  assert.equal(kept.summary.decide, "Nothing. It's in your project now.");
  assert.equal(kept.summary.proof, "Your project's own tests all pass.");
  assert.equal(copies(), 1);
  assert.equal(git(repo, 'branch', '--list', 'council/*'), '');

  const at = git(repo, 'rev-parse', 'HEAD');
  assert.deepEqual(await keepWork(choice), kept, 'a second click changes nothing');
  await assert.rejects(discardWork(choice), /already in your project/);
  assert.equal(git(repo, 'rev-parse', 'HEAD'), at);
});

test('finished work can be saved and kept on a computer where Git has no name yet', async (t) => {
  const { repo, start, choice, runsDir } = project(t, { files: UNTESTED });
  git(repo, 'config', '--unset', 'user.name');
  git(repo, 'config', '--unset', 'user.email');
  const nameless = path.join(runsDir, '..', 'gitconfig');
  fs.writeFileSync(nameless, '[user]\n\tuseConfigOnly = true\n');
  const before = {};
  for (const [k, v] of Object.entries({ GIT_CONFIG_GLOBAL: nameless, GIT_CONFIG_NOSYSTEM: '1' })) { before[k] = process.env[k]; process.env[k] = v; }
  t.after(() => { for (const [k, v] of Object.entries(before)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } });
  assert.throws(() => git(repo, 'var', 'GIT_AUTHOR_IDENT'), 'this really is a computer without a name');

  const work = await start(addLabel).done;
  assert.deepEqual([work.status, work.canRetry], ['done', false]);
  // A second commit in the project makes Git join the two, which needs a name as well
  git(repo, '-c', 'user.name=Me', '-c', 'user.email=me@here', 'commit', '-q', '--allow-empty', '-m', 'mine');
  await keepWork(choice);
  assert.equal(fs.readFileSync(path.join(repo, 'label.txt'), 'utf8'), 'EUR');
  assert.equal(git(repo, 'log', '-1', '--format=%an'), 'Council');
  assert.throws(() => git(repo, 'config', 'user.name'), 'Council never sets a name for you');
  assert.equal(fs.readFileSync(nameless, 'utf8'), '[user]\n\tuseConfigOnly = true\n');
});

test('when the project moved on, Keep it says the tests have not seen the mix', async (t) => {
  const { repo, start, choice } = project(t);
  await start((cwd) => { addLabel(cwd); return { changed: 'Euros.', decide: 'Ask the bank about fees.' }; }).done;
  write(repo, 'other.txt', 'new');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'other work');
  const kept = await keepWork(choice);
  assert.ok(fs.existsSync(path.join(repo, 'label.txt')) && fs.existsSync(path.join(repo, 'other.txt')));
  assert.match(kept.summary.proof, /all pass\. Your project has changed since then, so run them once more\.$/);
  assert.equal(kept.summary.decide, "It's in your project now. Still open: Ask the bank about fees.", 'a warning is not lost by keeping the work');
});

test('Keep it says no, and touches nothing, when the work does not fit', async (t) => {
  const { repo, start, choice, copies } = project(t, { files: UNTESTED });
  await start((cwd) => { addLabel(cwd); write(cwd, 'price.txt', ' 5\n'); }).done;
  const refuses = async (says, extra) => {
    const was = snapshot(repo);
    await assert.rejects(keepWork({ ...choice, ...extra }), says);
    assert.equal(snapshot(repo), was);
    assert.equal(copies(), 2, 'the work is still there');
  };
  const commit = (name, text) => { write(repo, name, text); git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', name); };

  await refuses(/marked read-only/, { constraints: ['Read only.'] });
  write(repo, 'price.txt', '5   \n');
  await refuses(/haven't committed yet/);
  git(repo, 'checkout', '-q', 'price.txt');
  write(repo, 'label.txt', 'mine');
  await refuses(/haven't committed yet/);
  assert.equal(fs.readFileSync(path.join(repo, 'label.txt'), 'utf8'), 'mine');
  fs.rmSync(path.join(repo, 'label.txt'));
  git(repo, 'switch', '-q', '-c', 'side');
  await refuses(/different branch now\. Keep it works again on "main"/);
  commit('side.txt', 'x');
  git(repo, 'switch', '-q', 'main');
  commit('main.txt', 'y');
  git(repo, 'merge', '-q', '--no-commit', 'side');
  await refuses(/middle of another merge/);
  assert.ok(git(repo, 'rev-parse', '--verify', 'MERGE_HEAD'), "the owner's own merge is not cancelled");
  git(repo, 'merge', '--abort');
  commit('price.txt', '5  \n');
  await refuses(/no longer fits/);
});

test('Discard removes every copy made for the work, and the step can be approved again', async (t) => {
  const { repo, runsDir, start, choice, copies } = project(t);
  await start((cwd) => write(cwd, 'price.txt', '6')).done;
  const second = await start((cwd) => write(cwd, 'price.txt', '7')).done;
  write(second.details.folder, 'extra.txt', 'left by a test');
  write(repo, 'draft.txt', 'my unsaved idea');
  const was = snapshot(repo);
  assert.equal(copies(), 3);
  await assert.rejects(keepWork(choice), /no finished work to keep/, 'broken work cannot be kept');
  assert.equal(await discardWork(choice), null);
  assert.equal(copies(), 1);
  assert.equal(fs.existsSync(second.details.folder), false);
  assert.equal(git(repo, 'branch', '--list', 'council/*'), '');
  assert.equal(snapshot(repo), was);
  assert.equal(readWork(choice.runId, { runsDir }), null);
  assert.equal(await discardWork(choice), null, 'a second click is harmless');
  assert.match((await start(addLabel).done).summary.proof, /all pass/);
});

test('only copies Council made are ever removed, and edits in a copy survive Keep it', async (t) => {
  const { repo, runsDir, start, choice } = project(t, { files: UNTESTED });
  const end = await start(addLabel).done;
  write(end.details.folder, 'idea.txt', 'typed into the copy');
  const kept = await keepWork(choice);
  assert.equal(fs.readFileSync(path.join(end.details.folder, 'idea.txt'), 'utf8'), 'typed into the copy');
  assert.match(kept.details.reason, /holds changes that are not in your project/);

  const own = path.join(path.dirname(repo), 'my-own-copy');
  git(repo, 'worktree', 'add', '-q', '-b', 'mine', own);
  for (const folder of [own, repo, path.dirname(repo)]) {
    fs.writeFileSync(path.join(runsDir, choice.runId, 'work.json'), JSON.stringify({ status: 'done', copies: [{ folder, branch: 'mine' }] }));
    await assert.rejects(discardWork(choice), /couldn't be removed/);
    assert.ok(fs.existsSync(path.join(own, 'price.txt')) && fs.existsSync(path.join(repo, 'price.txt')));
  }
  assert.match(git(repo, 'branch', '--list', 'mine'), /mine/);
});
