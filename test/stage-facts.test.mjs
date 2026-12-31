import assert from 'node:assert/strict';
import test from 'node:test';
import { JOURNEY_JS } from '../src/journey-page.mjs';
import { whatWent } from '../src/journey.mjs';
import { synthesizeAndSave } from '../src/synthesizer.mjs';
import { readWork, whatTestsSaid } from '../src/do-work.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { addLabel, project, write } from './helpers/work-project.mjs';

const page = (state) => new Function('state', `const ownName = (n) => n; const closingBrief = () => [], pointGone = () => false; let flow = {}, copies = new Map();
  const treeShows = () => Boolean(state.tree);
  ${JOURNEY_JS.slice(JOURNEY_JS.indexOf('const AI_NAMES'), JOURNEY_JS.indexOf('/** What is kept about a stage once'))}; return { liveStage, testingNow, pulseOf, faultIn, workSteps };`)(state);

test('while members answer, a stage says what is known, and nothing where nothing is known', () => {
  const asked = [{ name: 'Claude' }, { name: 'Codex' }, { name: 'Gemini' }];
  const seats = [{ status: 'complete', durationMs: 41000 }, { status: 'reviewing', durationMs: 0 }, { status: 'cooldown' }];
  const sent = whatWent({ includedFiles: ['a.js', 'b.js'], diffHunks: 2, redacted: true });
  const { liveStage } = page({ asking: asked, liveProgress: { seats, sent } });
  assert.match(liveStage('ask', 'done').says, /all of them at the same moment, with 2 files\.$/);
  assert.deepEqual(liveStage('ask', 'done').rows.map((r) => r[1]), ['a.js', 'b.js', 'Your latest changes', 'What looked like a password or key was taken out']);
  assert.match(liveStage('answers', 'now').says, /None of them sees what another says/);
  assert.deepEqual([liveStage('next', 'later').rows, liveStage('next', 'now').says], [[], 'The answers are being put together.'], 'who compares is only said once it is known');
  const nothing = page({ liveProgress: null, asking: null });
  assert.deepEqual(nothing.liveStage('ask', 'done').rows, []);
  const compares = page({ asking: asked, liveProgress: { seats, sent, compare: { by: 'codex', answers: 3, warned: 2 } } }).liveStage('next', 'now');
  assert.equal(compares.says, 'Codex compares the 3 answers. It is not told whose they are.');
  assert.match(compares.rows[0].join(' '), /2 serious warnings among the answers Council puts back any that get lost/);
});

test('the line to look away from claims no more than Council can see', () => {
  const { pulseOf } = page({}), at = Date.parse('2026-01-01T10:00:00Z'), w = { startedAt: '2026-01-01T10:00:00Z' }, min = 60000, files = (n) => ({ files: new Map([['a.js', at + n * min]]), limit: 15 });
  assert.deepEqual(pulseOf(w, null, at + 5000), { tone: 'live', text: '' });
  assert.deepEqual(pulseOf(w, files(3.8), at + 4 * min), { tone: 'live', text: '4 min so far' });
  assert.deepEqual(pulseOf(w, files(1), at + 6 * min), { tone: 'quiet', text: '6 min so far · No file has changed for 5 min. It is still running, and Council stops it after 15 min.' });
  assert.match(pulseOf({ ...w, trying: true }, files(1), at + 9 * min).text, /^9 min so far$/, 'the list above it says what it waits for');
  assert.equal(pulseOf({ ...w, trying: true, testing: 'tests', usual: 7 * min, log: [{ id: 'tests', at: '2026-01-01T10:05:00Z' }] }, files(1), at + 9 * min).text, '4 min, usually 7', 'a narrow window hides the list, so the time stands here');
});

test('a failed check names what failed in the words of the test, or names nothing', () => {
  const { faultIn } = page({});
  assert.equal(faultIn('> shop@1 test\nx a dozen buns cost 5\n  expected 5, and got 4'), 'a dozen buns cost 5');
  assert.equal(faultIn('ok 1 - opens\nnot ok 2 - adds up'), 'adds up');
  assert.equal(faultIn('\u2716 the price is right (3ms)'), 'the price is right (3ms)');
  assert.equal(faultIn('exit 1'), '');
});

test('who compares the answers is told at the moment it starts, not guessed', async (t) => {
  const runsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-facts-'));
  t.after(() => fs.rmSync(runsDir, { recursive: true, force: true }));
  const heard = [], parsed = { verdict: 'Fix it.', recommended_action: 'Fix it.', risks: [{ issue: 'The price is counted twice', severity: 'high' }] };
  const results = ['claude', 'gemini'].map((id) => ({ id, provider: id, seatLabel: id, model: 'm', parsed }));
  const customCallers = { gemini: async () => { throw new Error('down'); }, claude: async () => { heard.push('asked claude'); throw new Error('down'); } };
  await synthesizeAndSave({ safeQuestion: 'q', manifest: { includedFiles: [], diffHunks: 0, estimatedTokens: 10 }, results, failures: [], totalDurationMs: 1, allowedProviders: ['claude', 'gemini'], runsDir, customCallers, onCompare: (c) => heard.push(c) });
  assert.deepEqual(heard.map((h) => h.by || h), ['gemini', 'claude', 'asked claude']);
  assert.equal(heard[0].answers, 2);
});

test('the check says which tests run, and forgets it when they are over', async (t) => {
  const { start, runsDir } = project(t), seen = new Set();
  const { work, done } = start(async (cwd) => { await addLabel(cwd); write(cwd, 'price.txt', '6\n'); });
  const look = setInterval(() => { const now = readWork(work.runId, runsDir ? { runsDir } : {}); if (now?.testing) seen.add(now.testing); }, 15);
  const finished = await done;
  clearInterval(look);
  assert.equal('testing' in finished, false);
  assert.ok(seen.has('tests') || seen.has('without'), [...seen].join());
});

test('while the tests run it says that the computer does it', () => {
  const { testingNow } = page({});
  assert.deepEqual(testingNow({ trying: true, testing: 'tests', then: 'Claude Opus' }), ['Your computer runs the tests', 'Your project\u2019s own tests, on the copy with this change in it. No AI is at work.']);
  assert.match(testingNow({ trying: true, testing: 'without' })[1], /^Your computer runs them, no AI/);
});

test('a long report starts at what failed, not at the end of what passed', () => {
  const passed = Array.from({ length: 300 }, (_, i) => `✔ number ${i} is fine`).join('\n');
  const said = whatTestsSaid(`${passed}\nℹ tests 301\nℹ pass 300\nℹ fail 1\n\n✖ failing tests:\n\n✖ the price is right\n  expected 5, got 6`);
  assert.match(said, /^ℹ tests 301[^]*✖ the price is right[^]*got 6$/);
  assert.equal(whatTestsSaid('x'.repeat(5000)).length, 3000, 'a report of another kind keeps its end');
});

test('the running list says what was done, what goes on and what comes, and only what is known', () => {
  const { workSteps } = page({}), now = Date.parse('2026-01-01T10:10:00Z'), at = '2026-01-01T10:00:00Z', w = { status: 'working', worker: 'Sonnet', then: 'Opus' };
  const list = (more, c) => workSteps({ ...w, ...more }, c, now).map((x) => [x.state, x.text, x.small].filter(Boolean).join(' | '));
  const beside = page({ tree: true }).workSteps({ ...w, log: [{ id: 'copy', at }, { id: 'read', at, files: ['src/a.js'] }], details: { changedFiles: ['src/b.js'] } }, null, now);
  assert.deepEqual(beside.slice(1, 3).map((x) => x.small.replace(/ ?·? ?\d+ min.*/, '')), ['', ''], 'names that stand in the tree are not said again');
  const copy = { id: 'copy', at }, read = { id: 'read', at, files: ['src/a.mjs', 'src/b.mjs'] }, c = { files: new Map([['src/a.mjs', 1]]) };
  assert.deepEqual(list({}), ['now | Making a separate copy', 'later | The tests', 'later | A second look, by Opus', 'later | You decide']);
  assert.equal(list({ log: [copy] })[1], 'now | At work. No file has changed yet', 'a member that does not tell what it reads is not made up for');
  assert.equal(list({ log: [copy, read] })[1], 'now | Reading: 2 files so far | b.mjs, a.mjs');
  assert.deepEqual(list({ log: [copy, read] }, c).slice(1, 3), ['done | Read 2 files | b.mjs, a.mjs', 'now | Changing files: 1 so far | a.mjs']);
  const tried = { trying: true, testing: 'tests' }, failed = { id: 'tests', at, end: at, ok: false };
  assert.deepEqual(list({ ...tried, log: [copy, { id: 'tests', at }] }, c).slice(2), ['now | Running the tests | 10 min', 'later | A second look, by Opus', 'later | You decide']);
  const since = (ms, usual) => list({ ...tried, usual, log: [copy, { id: 'tests', at: new Date(now - ms).toISOString() }] }, c)[2];
  assert.equal(since(5000, 7.2 * 60000), 'now | Running the tests | usually 7 min');
  assert.equal(since(4.9 * 60000, 7.2 * 60000), 'now | Running the tests | 4 min, usually 7');
  assert.equal(since(5000, 3000), 'now | Running the tests', 'nothing to say about tests that are over in a moment');
  assert.deepEqual(list({ trying: true, log: [copy, { id: 'tests', at, end: at, ok: false, timeout: true }] }, c).slice(2), ['flag | The tests did not finish in time', 'later | A second look, by Opus', 'later | You decide'], 'time that ran out is not a fault');
  assert.deepEqual(list({ trying: true, testing: 'without', log: [copy, failed, { id: 'without', at }] }, c).slice(2, 4), ['bad | The tests failed', 'now | Once more without this change, to see if it broke them | 10 min']);
  assert.deepEqual(list({ trying: true, log: [copy, { id: 'tests', at, end: at, skipped: true }] }, c).slice(2), ['done | Only text changed, so no tests ran', 'later | A second look, by Opus', 'later | You decide']);
  assert.ok(!list({ trying: true, testing: 'without', log: [copy, failed, { id: 'without', at, end: at, ok: true }] }, c).join().includes('second look'), 'nobody looks at what goes back anyway');
  assert.equal(list({ trying: true, looking: { name: 'Opus' }, log: [copy, { id: 'tests', at, end: at, ok: true }, { id: 'look', at, files: ['src/a.mjs'] }] }, c)[3], 'now | A second look | 1 file read: a.mjs');
  assert.deepEqual(list({ status: 'done', then: undefined, details: { changedFiles: ['src/a.mjs'] }, look: { name: 'Opus', found: [] }, log: [copy, read, { id: 'tests', at, end: at, ok: true }] }),
    ['done | Made a separate copy', 'done | Read 2 files | b.mjs, a.mjs', 'done | Changed 1 file | a.mjs', 'proved | The tests passed', 'done | Opus found nothing wrong']);
});
