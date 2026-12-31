import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { againstStep, computeActionCertainty, isConsensus, loadSavedRun, renderCompactCard } from '../src/synthesizer.mjs';
import { readFinds, tweakStep, withAdded } from '../src/finds.mjs';
import { appWith } from './helpers/stand-ins.mjs';

const temp = (t) => { const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-consensus-'))); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
const labels = (text) => [...new Set([...text.matchAll(/"label":\s*"(Reviewer [A-G])"/g)].map((m) => m[1]))];
async function start(t, against, more = {}) {
  const repo = temp(t), home = temp(t), was = process.env.COUNCIL_RUNS_DIR;
  process.env.COUNCIL_RUNS_DIR = path.join(home, 'runs');
  t.after(() => (was === undefined ? delete process.env.COUNCIL_RUNS_DIR : (process.env.COUNCIL_RUNS_DIR = was)));
  const app = await appWith(t, { repo, home, say: { compare: (id, text) => ({ do_first: 'Show the price in euros.', against_step: against(labels(text)), agree: [], only_one: [], conflicts: [], missing_context: [] }), ...more } });
  const { review } = await app.call('council_ask', { question: 'Which currency?' });
  return { ...app, review, run: loadSavedRun(review.runId) };
}

test('it is a consensus only when several answered and nobody would do something else', async (t) => {
  const all = await start(t, () => []);
  assert.equal(isConsensus(all.run), true);
  assert.equal(isConsensus({ ...all.run, results: all.run.results.slice(0, 1) }), false, 'one voice');
  assert.equal(isConsensus({ ...all.run, synthesis: { ...all.run.synthesis, against_step: undefined } }), false, 'nobody asked who was against it');
  const split = await start(t, (who) => who.slice(0, 1));
  assert.equal(isConsensus(split.run), false);
  // Said in a chat as well, although no conflict was listed
  assert.match(renderCompactCard(split.run), /Would do something else first: /);
  assert.doesNotMatch(renderCompactCard(all.run), /Would do something else first/);
});

test('one member\u2019s own idea is never called a consensus, also when nobody is named as against it', () => {
  // As it was on 31 December 2026: three members, three different steps, and the comparison named nobody as against the chosen one
  const own = {
    'Claude #1': 'Build the next question worth asking, as one quiet line under the next step.',
    'Claude #2': 'Walk the whole newcomer path on a clean machine, then fix the setup instructions.',
    'Claude #3': 'Add a local tally of whether the advice worked, per kind of question.',
  };
  const results = Object.entries(own).map(([seatLabel, recommended_action]) => ({ seatLabel, parsed: { recommended_action } }));
  const run = (synthesis, more = {}) => ({ results, failures: [], judgeModel: 'mock', manifest: { estimatedTokens: 10, includedFiles: [] }, synthesis: { do_first: 'Build the next question worth asking.', against_step: [], agree: [], only_one: [], conflicts: [], ...synthesis }, ...more });
  const from = (...reviewers) => ({ step_from: [{ part: 'Build the next question worth asking', reviewers }] });
  const alone = run(from('Claude #1')), card = renderCompactCard(alone);
  assert.equal(isConsensus(alone), false);
  assert.deepEqual(againstStep(alone), ['Claude #2', 'Claude #3']);
  assert.match(card, /\*\*Next step:\*\*/);
  assert.match(card, /Would do something else first: Claude #2, Claude #3/);
  assert.doesNotMatch(card, /Consensus|Everyone is behind/);
  assert.match(computeActionCertainty(alone).label, /No consensus/);

  assert.equal(isConsensus(run(from('Claude #1', 'Claude #2', 'Claude #3'))), true, 'all of them proposed it');
  assert.deepEqual(againstStep(run({ ...from('Claude #1', 'Claude #2', 'Claude #3'), against_step: ['Claude #2'] })), ['Claude #2'], 'being named as against it counts most');
  const same = results.map((r) => (r.seatLabel === 'Claude #3' ? r : { ...r, parsed: { recommended_action: own['Claude #1'] } }));
  assert.deepEqual(againstStep(run(from('Claude #1'), { results: same })), ['Claude #3'], 'whoever says the same in nearly the same words is behind it, named or not');
  const silent = results.map((r) => (r.seatLabel === 'Claude #1' ? r : { ...r, parsed: { verdict: 'Fine' } }));
  for (const [why, r] of Object.entries({ 'no step of their own': run(from('Claude #1'), { results: silent }), 'nobody said whose it was': run({}), 'it came from no member': run(from()) })) {
    assert.equal(againstStep(r), null, why);
    assert.equal(isConsensus(r), false, why);
    assert.doesNotMatch(renderCompactCard(r), /Consensus|Everyone is behind|something else/, why);
  }
});

test('the words of the decision can be changed, and what the members came to stays', async (t) => {
  const { call, review } = await start(t, () => []), at = { run_id: review.runId };
  const changed = await call('council_finds', { ...at, op: 'tweak', text: 'Euros first, dollars behind.' });
  assert.deepEqual([changed.finds.step, changed.agreedStep], ['Euros first, dollars behind.', 'Show the price in euros.']);
  const saved = loadSavedRun(review.runId);
  assert.equal(saved.synthesis.do_first, 'Show the price in euros.', 'the answer itself is not written over');
  assert.equal(withAdded(saved).synthesis.do_first, 'Euros first, dollars behind.', 'what gets done');
  const { directive } = await call('council_direct', at);
  assert.ok(directive);
  const { left } = await call('council_left', { op: 'list' });
  assert.equal(left.waiting[0]?.step, 'Euros first, dollars behind.');
  const back = await call('council_finds', { ...at, op: 'tweak', text: '' });
  assert.deepEqual([back.finds.step, back.agreedStep], ['Show the price in euros.', '']);
  assert.throws(() => tweakStep({ run: saved, text: 'x'.repeat(2001) }), /too long/);
  assert.throws(() => tweakStep({ run: saved, text: 'Use ' + 'sk-ant-' + 'api03-' + 'a1B2c3D4'.repeat(12) }), /secret/);
});

test('a yes to changed words does not come from an earlier yes', async (t) => {
  const { call, review } = await start(t, () => []), at = { run_id: review.runId };
  assert.ok((await call('council_finds', { ...at, op: 'approve' })).finds.approved);
  await call('council_finds', { ...at, op: 'tweak', text: 'Something else.' });
  assert.equal(readFinds(review.runId).approved, '');
});
