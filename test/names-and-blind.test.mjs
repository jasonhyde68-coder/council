import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { JOURNEY_JS } from '../src/journey-page.mjs';
import { heldStep, openQuestions } from '../src/put-together.mjs';
import { loadSavedRun, prepareNextAction } from '../src/synthesizer.mjs';
import { standaloneAsk } from './helpers/ask-once.mjs';

const STEP = 'Move the bakery to a cheaper street first';
const wants = { claude: ['What the rent is per month'], codex: ['what the rent is per month.', 'Why sales fell in March'], gemini: ['none', ''] };
const say = {
  review: (id) => ({ verdict: `Seen by ${id}.`, missing_context: wants[id] }),
  // The one who compares forgets a question and never says who asked
  compare: { do_first: 'Ask the landlord for a lower rent.', missing_context: ['the rent'] },
};

test('no member and no comparison gets the step the Lead suggested, and it stands beside the outcome', async (t) => {
  const { sent, call, runsDir } = await standaloneAsk(t, say);
  const said = 'What they said while thinking it over:\n- Rent went up twice';
  const { review } = await call('council_ask', { question: 'Should the bakery stay here?', scope: 'repo', seats: ['claude', 'codex', 'gemini'].map((provider) => ({ provider })), context_summary: said, lead_step: { text: STEP, by: 'Claude' } });
  assert.deepEqual([...new Set(sent.map((s) => s.job))].sort(), ['compare', 'review']);
  assert.deepEqual(sent.filter((s) => s.job === 'review').map((s) => s.id).sort(), ['claude', 'codex', 'gemini'], 'the Lead answers as a member like the others');
  for (const s of sent) assert.doesNotMatch(s.text + s.prompt, /cheaper street|suggested a step/i, `${s.job} by ${s.id}`);
  for (const s of sent.filter((x) => x.job === 'review')) assert.match(s.text, /Rent went up twice/, 'what the person said still goes along');
  assert.deepEqual(review.decisionBrief.heldStep, { text: STEP, by: 'Claude' });
  assert.equal(review.manifest.heldBack, true);
  const saved = loadSavedRun(review.runId, runsDir);
  assert.equal(saved.heldStep.text, STEP, 'and is still there after closing Council');
  assert.doesNotMatch(JSON.stringify(saved.asked), /cheaper street/, 'a member who answers again later does not get it either');
  assert.match(fs.readFileSync(path.join(runsDir, review.runId, 'card.md'), 'utf8'), /What Claude suggested before:\*\* Move the bakery .*no member was told/);
});

test('every open question keeps the names of who asked, also when the comparison drops it', async (t) => {
  const { call, runsDir } = await standaloneAsk(t, say);
  const { review } = await call('council_ask', { question: 'Should the bakery stay here?', scope: 'repo', seats: ['claude', 'codex', 'gemini'].map((provider) => ({ provider })) });
  const open = review.decisionBrief.openQuestions;
  assert.deepEqual(open.map((q) => [q.what.replace(/\.$/, '').toLowerCase(), [...q.by].sort()]), [['what the rent is per month', ['Claude', 'Codex']], ['why sales fell in march', ['Codex']]]);
  const card = fs.readFileSync(path.join(runsDir, review.runId, 'card.md'), 'utf8');
  assert.match(card, /What they still wanted to know\*\*[^]*\*\*Codex\*\*: Why sales fell in March/);
  assert.equal(review.decisionBrief.heldStep, null, 'without a talk before it nothing was held back');
});

test('only the same words are the same question, and an empty list asks nothing', () => {
  const from = (...lists) => openQuestions(lists.map((missing_context, i) => ({ seatLabel: 'M' + (i + 1), parsed: { missing_context } })));
  assert.equal(from(['src/a.mjs'], ['src/b.mjs']).length, 2);
  assert.equal(from(['The price in 2026'], ['The price in 2027']).length, 2);
  assert.deepEqual(from(['The rent?'], ['the  rent'], ['The rent', 'The rent.']), [{ what: 'The rent?', by: ['M1', 'M2', 'M3'] }]);
  assert.deepEqual([from(undefined, 'text', ['None', 'n/a', null]), openQuestions(undefined)], [[], []]);
});

test('a key in the Lead\u2019s step is taken out before it is kept, and an empty step is no step', () => {
  assert.doesNotMatch(heldStep({ text: 'Use ' + 'sk-' + 'ant-api03-' + 'a1B2'.repeat(12) }).text, /a1B2a1B2/);
  assert.deepEqual([heldStep(undefined), heldStep('  '), heldStep({ text: '', by: 'Claude' })], [null, null, null]);
});

test('when members have to see more, it says who', () => {
  const run = { question: 'Is the total right?', results: [{ seatLabel: 'Codex', parsed: { missing_context: ['Include the source file src/total.mjs'] } }, { seatLabel: 'Claude', parsed: {} }], failures: [], manifest: { includedFiles: ['a.mjs'], diffHunks: 1 }, synthesis: { do_first: '', missing_context: ['Include the source file src/total.mjs'] } };
  assert.equal(prepareNextAction(run, { scope: 'repo' }).why, 'Codex needs to see more to be sure: Include the source file src/total.mjs.');
});

test('the stage says it while members answer, and names it afterwards', () => {
  const from = JOURNEY_JS.indexOf('const AI_NAMES');
  const page = (state) => new Function('state', `const ownName = (n) => n, memberName = (m) => m.seat, cleanPoint = (t) => t, inWords = (l) => l.join(' and ');
    ${JOURNEY_JS.slice(from, JOURNEY_JS.indexOf('const rowWords'))}; return { liveStage, stageRows };`)(state);
  const live = (held) => page({ asking: [], liveProgress: { seats: [], sent: { files: [], count: 0, held } } }).liveStage('ask', 'done').rows;
  assert.match(live(true)[0].join(' '), /Your Lead already suggested a step nobody gets it before all have answered/);
  assert.deepEqual(live(false), []);
  const rows = page({}).stageRows('next', 'you', { rawSeats: [], decisionBrief: { heldStep: { text: STEP }, openQuestions: [{ what: 'the rent', by: ['Claude', 'Codex'] }, { what: 'x', by: ['Codex'] }] } });
  assert.deepEqual(rows.map((r) => r.slice(1).join(' ')), ['Claude and Codex still wanted to know: the rent and 1 more', `Your Lead suggested before: ${STEP} no member was told`]);
});

test('the Lead words a question without leaning, here and in another app', async (t) => {
  const { sent, call } = await standaloneAsk(t, { lead: { answer: 'Rent decides it.', next: STEP } });
  await call('council_lead', { question: 'Should the bakery stay here?', seats: [{ provider: 'claude' }] });
  assert.match(sent.find((s) => s.job === 'lead').prompt, /Never say in it what you would do or which way you lean/);
  assert.match(fs.readFileSync(new URL('../src/server.mjs', import.meta.url), 'utf8'), /Never your own opinion or the step you would take/);
  assert.match(fs.readFileSync(new URL('../src/setup.mjs', import.meta.url), 'utf8'), /It never goes along to the members either/i);
});
