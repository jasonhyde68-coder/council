import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { BANDS_JS } from '../src/bands-page.mjs';
import { askAgain } from '../src/ask-again.mjs';

/** What the bands say, without drawing them. */
function bands(seats, r = {}, more = {}) {
  const run = { runId: 'r', doFirst: 'Show euros.', decisionBrief: {}, rawSeats: seats, ...r };
  return [...runInNewContext(BANDS_JS + '; bandsOf(r)', {
    r: run, answersAtSeats: () => seats, verdictOf: (a) => ({ tone: a.tone }), memberName: (m) => m.seat, madeCase: (a) => a.parsed?.my_case || '',
    cleanPoint: (t) => String(t || ''), inRoom: (t) => String(t || ''), howSure: () => 'Sure', findAt: (a) => (a.finds ? { n: a.finds, best: { i: 0, point: 'No paper.' }, looks: a.looks } : { n: 0 }),
    clashesOf: (x) => (x.stance ? [{ stance: x.stance }] : []), state: { seats: [] }, standaloneCfg: {}, ...more,
  })].map((b) => [b.tone, [...b.by].join(), b.says, b.text]);
}
const a = (name, tone = 'agrees', more = {}) => ({ name, tone, parsed: { verdict: name + ' says why.', recommended_action: tone === 'against' ? name + ' first' : 'Show euros' }, ...more });

test('a full table that differs on one thing gives one band, with the check that would settle it', () => {
  const seven = [1, 2, 3, 4, 5, 6, 7].map((n) => a('Claude #' + n, 'partly')), positions = seven.map((x, n) => ({ reviewer: x.name, stance: n % 2 ? 'Two weeks' : 'One week' }));
  const rows = bands(seven, { conflicts: [{ topic: 'How long it should last', positions, settle_check: 'See who books within two days.' }] });
  assert.deepEqual(rows.filter(([tone]) => tone === 'partly'), [['partly', '0,2,4,6,1,3,5', 'They differ: How long it should last', 'To settle it: See who books within two days.']]);
  assert.deepEqual(bands(seven, { conflicts: [{ topic: 'How long', positions }] }).at(-1).slice(2), ['They differ: How long', 'One week \u00b7 Two weeks'], 'without a check, what they say');
  assert.equal(bands(seven, { conflicts: [{ topic: 'How long', positions: positions.slice(0, 1) }] }).filter(([tone]) => tone === 'partly').length, 0, 'one side alone is no difference');
});

test('what could be wrong and what they did not know stand right under the step, before what one member saw', () => {
  const rows = bands([a('Claude', 'agrees', { finds: 1 }), a('Codex')], { decisionBrief: { caseAgainst: { reviewer: 'Codex', point: 'Too early.' }, missing: ['What the tool does.', 'Who it is for'] } });
  assert.deepEqual(rows.map(([tone, , says, text]) => [tone, says, text]).slice(1), [['doubt', 'What could be wrong', 'Codex: Too early.'], ['doubt', 'They did not know', 'What the tool does.'], ['found', 'Only Claude saw this', 'No paper.']]);
});

test('who would do something else is shown with its whole way, not only its first small step', () => {
  assert.match(bands([a('Claude'), a('Codex', 'against', { stance: 'Help thirty people by hand' })])[1][3], /^Help thirty people by hand\./);
});

test('everyone behind the step is one band, and each one against it has its own, with its reason', () => {
  assert.deepEqual(bands([a('Claude'), a('Codex', 'against'), a('Gemini', 'against')]), [
    ['agrees', '0', 'Sure', 'Claude: Claude says why.'],
    ['against', '1', 'Codex would do something else', 'Codex first. Codex says why.'],
    ['against', '2', 'Gemini would do something else', 'Gemini first. Gemini says why.'],
  ], 'two who disagree are never put together');
});

test('what only one member saw stands there, also while it is looked up', () => {
  assert.deepEqual(bands([a('Claude'), a('Codex', 'agrees', { finds: 2 })]).at(-1), ['found', '1', 'Only Codex saw this, and 1 more', 'No paper.']);
  assert.deepEqual(bands([a('Claude'), a('Codex', 'agrees', { finds: 1, looks: true })]).at(-1), ['said', '1', 'Only Codex saw this', 'No paper. It is being looked up.']);
});

test('what could be wrong stands under every step once, and it says so when nobody named anything', () => {
  assert.deepEqual(bands([a('Claude'), a('Codex')]).at(-1), ['doubt', '', 'What could be wrong', 'No member said.']);
  assert.deepEqual(bands([a('Claude'), a('Codex')], { decisionBrief: { caseAgainst: { reviewer: 'Codex', point: 'Too early.' } } }).at(-1), ['doubt', '1', 'What could be wrong', 'Codex: Too early.']);
  assert.equal(bands([a('Claude'), a('Codex', 'against')], { decisionBrief: { caseAgainst: { reviewer: 'Codex', point: 'Too early.' } } }).length, 2, 'whoever is against it says it already');
});

test('work and a talk with the Lead have words of their own', () => {
  assert.deepEqual(bands([a('Claude')], { work: {} }), []);
  assert.deepEqual(bands([a('Claude')], { fromLead: true }), []);
});

test('someone new gets the question only while no work was started, and never in a second round', async () => {
  const join = { provider: 'gemini' };
  await assert.rejects(askAgain({ run: { runId: 'none-such', influencedRound: 2, results: [], failures: [] }, join, repoPath: '.' }), /Someone new has no first answer/);
});

test('a step somebody does outside Council never leaves its button at "Running"', async () => {
  const page = readFileSync(new URL('../src/card-ui.mjs', import.meta.url), 'utf8'), at = page.indexOf('async function takeTheStep('), btn = { disabled: false, textContent: 'I’ve done this →' };
  const body = page.slice(at, page.indexOf("  if (action.type === 'do_work') {", at)) + '}';
  let told = 0;
  await runInNewContext(body + ';takeTheStep({}, btn)', { btn, resolveGuidedNextAction: () => ({ type: 'your_step' }), tellWhatHappened: () => { told += 1; } });
  assert.deepEqual([told, btn.disabled, btn.textContent], [1, false, 'I’ve done this →']);
});
