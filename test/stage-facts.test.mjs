import assert from 'node:assert/strict';
import test from 'node:test';
import { JOURNEY_JS } from '../src/journey-page.mjs';
import { whatWent } from '../src/journey.mjs';
import { synthesizeAndSave } from '../src/synthesizer.mjs';
import { readWork } from '../src/do-work.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { addLabel, project, write } from './helpers/work-project.mjs';

const page = (state) => new Function('state', `const ownName = (n) => n; const closingBrief = () => [], pointGone = () => false; let flow = {}, copies = new Map();
  ${JOURNEY_JS.slice(JOURNEY_JS.indexOf('const AI_NAMES'), JOURNEY_JS.indexOf('/** What is kept about a stage once'))}; return { liveStage, testingNow, pulseOf, faultIn };`)(state);

test('while members answer, a stage says what is known, and nothing where nothing is known', () => {
  const asked = [{ name: 'Claude' }, { name: 'Codex' }, { name: 'Gemini' }];
  const seats = [{ status: 'complete', durationMs: 41000 }, { status: 'reviewing', durationMs: 0 }, { status: 'cooldown' }];
  const sent = whatWent({ includedFiles: ['a.js', 'b.js'], diffHunks: 2, redacted: true });
  const { liveStage } = page({ asking: asked, liveProgress: { seats, sent } });
  assert.match(liveStage('ask', 'done').says, /all of them at the same moment, with 2 files\.$/);
  assert.deepEqual(liveStage('ask', 'done').rows.map((r) => r[1]), ['a.js', 'b.js', 'Your latest changes', 'What looked like a password or key was taken out']);
  assert.deepEqual(liveStage('answers', 'now').rows.map((r) => r.slice(1).join(' ')), ['Claude answered after 41 s', 'Codex is still at it', 'Gemini is at its limit']);
  assert.deepEqual([liveStage('next', 'later').rows, liveStage('next', 'now').says], [[], 'The answers are being put together.'], 'who compares is only said once it is known');
  const nothing = page({ liveProgress: null, asking: null });
  assert.deepEqual([nothing.liveStage('ask', 'done').rows, nothing.liveStage('answers', 'now').rows], [[], []]);
  const compares = page({ asking: asked, liveProgress: { seats, sent, compare: { by: 'codex', answers: 3, warned: 2 } } }).liveStage('next', 'now');
  assert.equal(compares.says, 'Codex compares the 3 answers. It is not told whose they are.');
  assert.match(compares.rows[0].join(' '), /2 serious warnings among the answers Council puts back any that get lost/);
});

test('the line to look away from claims no more than Council can see', () => {
  const { pulseOf } = page({}), at = Date.parse('2026-01-01T10:00:00Z'), w = { startedAt: '2026-01-01T10:00:00Z' }, min = 60000, files = (n) => ({ files: new Map([['a.js', at + n * min]]), limit: 15 });
  assert.deepEqual(pulseOf(w, null, at + 5000), { tone: 'live', text: 'Just started · Nothing needed from you' });
  assert.deepEqual(pulseOf(w, files(3.8), at + 4 * min), { tone: 'live', text: '4 min so far · A file changed just now · Nothing needed from you' });
  assert.deepEqual(pulseOf(w, files(1), at + 6 * min), { tone: 'quiet', text: '6 min so far · No file has changed for 5 min. It is still running, and Council stops it after 15 min.' });
  assert.match(pulseOf({ ...w, trying: true }, files(1), at + 9 * min).text, /Waiting for the tests to finish/);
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
