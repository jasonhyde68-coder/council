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
    clashesOf: () => [{ stance: 'Smaller.' }], state: { seats: [] }, standaloneCfg: {}, ...more,
  })].map((b) => [b.tone, [...b.by].join(), b.says, b.text]);
}
const a = (name, tone = 'agrees', more = {}) => ({ name, tone, parsed: { verdict: name + ' says why.', recommended_action: tone === 'against' ? name + ' first' : 'Show euros' }, ...more });

test('everyone behind the step is one band, and each one against it has its own, with its reason', () => {
  assert.deepEqual(bands([a('Claude'), a('Codex', 'against'), a('Gemini', 'against')]), [
    ['agrees', '0', 'Sure', 'Claude: Claude says why.'],
    ['against', '1', 'Codex would do something else', 'Codex first. Codex says why.'],
    ['against', '2', 'Gemini would do something else', 'Gemini first. Gemini says why.'],
  ], 'two who disagree are never put together');
});

test('what only one member saw stands there, also while it is looked up', () => {
  assert.deepEqual(bands([a('Claude'), a('Codex', 'agrees', { finds: 2 })])[1], ['found', '1', 'Only Codex saw this, and 1 more', 'No paper.']);
  assert.deepEqual(bands([a('Claude'), a('Codex', 'agrees', { finds: 1, looks: true })])[1], ['said', '1', 'Only Codex saw this', 'No paper. It is being looked up.']);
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
