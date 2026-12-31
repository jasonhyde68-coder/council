/** What Jason ran into on 31 December 2026: tests that ran out of time were called failing, and the finished page began with code. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { readWork, testWork, usualTestTime } from '../src/do-work.mjs';
import { MARKS_JS } from '../src/marks-page.mjs';
import { addLabel, project } from './helpers/work-project.mjs';

// Hangs for as long as SLOW_TESTS is set, and passes otherwise
const slow = { 'check.test.js': "if (process.env.SLOW_TESTS) setInterval(() => {}, 1000);\n" };

test('tests that run out of time are not called failing, and can be run again on the same work', async (t) => {
  const { repo, runsDir, start } = project(t, { files: slow });
  process.env.SLOW_TESTS = '1';
  t.after(() => delete process.env.SLOW_TESTS);
  const { work, done } = start(addLabel, { testTime: 1500 }), end = await done;
  assert.deepEqual([end.status, end.details.tests, end.canRetry], ['done', 'timeout', false]);
  assert.match(end.summary.proof, /didn't finish in time, so nobody knows yet/);
  assert.doesNotMatch(JSON.stringify(end), /failing|fail with/);
  assert.deepEqual(end.log.map((x) => x.id), ['copy', 'tests'], 'they are not run a second time to find out who is to blame');
  assert.deepEqual([end.log[1].ok, end.log[1].timeout], [false, true]);
  assert.equal(usualTestTime(repo, runsDir), 0, 'a run that was stopped says nothing about how long they take');

  delete process.env.SLOW_TESTS;
  const again = await testWork({ runId: work.runId, repoPath: repo, runsDir }).done;
  assert.deepEqual([again.status, again.details.tests, again.log.at(-1).ok], ['done', 'passed', true]);
  assert.throws(() => testWork({ runId: work.runId, repoPath: repo, runsDir }), /nothing here/, 'they passed, so there is nothing left to run');
});

test('how long the tests usually take is the middle of the last three times they ran to the end, in this project only', (t) => {
  const { repo, runsDir } = project(t);
  const ran = (n, minutes, { where = repo, ...more } = {}) => {
    const runId = `2026123112${String(n).padStart(2, '0')}-abcd`, dir = path.join(runsDir, runId), at = Date.parse('2026-12-31T12:00:00Z');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify({ runId, createdAt: new Date(at + n * 60_000).toISOString(), question: 'q', workspacePath: where, results: [], synthesis: {} }));
    fs.writeFileSync(path.join(dir, 'work.json'), JSON.stringify({ runId, status: 'done', copies: [], log: [{ id: 'tests', at: new Date(at).toISOString(), end: new Date(at + minutes * 60_000).toISOString(), ok: true, ...more }] }));
  };
  assert.equal(usualTestTime(repo, runsDir), 0);
  ran(1, 50); ran(2, 7); ran(3, 6, { ok: false }); ran(4, 9);
  ran(5, 20, { ok: false, timeout: true }); ran(6, 0, { ok: undefined, skipped: true }); ran(7, 1, { where: path.join(repo, 'other') });
  assert.equal(usualTestTime(repo, runsDir) / 60_000, 7);
});

test('the finished page says what a dash means, and what was put right counts as fixed only after another look', () => {
  const { checksOf, unproven, putRight } = runInNewContext(`${MARKS_JS};({ checksOf, unproven, putRight })`, {});
  const work = (tests, more = {}) => ({ status: 'done', copies: [{}], details: { changedFiles: ['a.js'], tests }, ...more });
  const words = ['timeout', 'already_failing', 'setup', 'rewired', 'none', 'text'].map((x) => checksOf(work(x))[0]);
  assert.ok(words.every((c) => c.tone === 'open' && c.word !== 'Tests'));
  assert.equal(words[0].word, 'Tests didn’t finish');
  assert.deepEqual(['passed', 'timeout', 'already_failing', 'setup', 'none', 'text', 'rewired', 'failed'].filter((x) => unproven(work(x))), ['timeout', 'already_failing', 'setup']);
  assert.equal(unproven(work('timeout', { kept: true })), false);

  const tries = [{ found: ['one', 'two'], foundBy: 'Opus' }], look = { name: 'Opus', found: [] };
  assert.equal(putRight(work('passed', { look })), null, 'nothing had to be put right');
  assert.equal(putRight(work('passed', { tries, look })).gone, true);
  assert.equal(putRight(work('passed', { tries })).gone, false, 'nobody looked again');
  assert.equal(putRight(work('passed', { tries, look: { name: 'Opus', problem: 'It ran out of time.' } })).gone, false);
  assert.equal(putRight(work('passed', { tries, look: { name: 'Opus', found: [{ what: 'one' }] } })), null, 'something is still there, and that is said instead');
});
