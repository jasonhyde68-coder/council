import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { validateReview } from '../src/providers.mjs';
import { pickCaseAgainst } from '../src/synthesizer.mjs';
import { appWith } from './helpers/stand-ins.mjs';

const page = renderInteractiveFlightCard();
const between = (from, to) => { const at = page.indexOf(from); assert.ok(at > 0, from); return page.slice(at, page.indexOf(to, at)); };

test('a member checks what it takes for granted and argues the other side before it settles, and nobody weighs its plea', async (t) => {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), 'council-case-'));
  Object.assign(process.env, { COUNCIL_HOME: path.join(own, 'home'), COUNCIL_RUNS_DIR: path.join(own, 'runs') });
  t.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5 }));
  const { call, sent } = await appWith(t, { repo: own, home: path.join(own, 'home'), say: {
    review: (id) => ({ recommended_action: 'Show euros, says ' + id, my_case: 'PLEA of ' + id, case_against: 'Dollars, because of ' + id, assumes: [{ what: 'People pay in euros', checked: '' }] }),
  } });
  const { review } = await call('council_ask', { question: 'Euros or dollars?', scope: 'general', seats: [{ provider: 'claude' }, { provider: 'codex' }] });
  const asked = sent.find((s) => s.job === 'review').prompt, at = (field) => asked.indexOf('"' + field + '":');
  const order = ['assumes', 'case_against', 'verdict', 'recommended_action', 'my_case'].map(at);
  assert.ok(order.every((n) => n > 0));
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'first the doubt, then the answer');
  const compared = sent.find((s) => s.job === 'compare').text;
  assert.doesNotMatch(compared, /PLEA|my_case/, 'the best writer is not always right');
  assert.match(compared, /People pay in euros/, 'what was not checked is weighed');
  assert.deepEqual(review.rawSeats.map((s) => s.parsed.my_case).sort(), ['PLEA of claude', 'PLEA of codex'], 'and the person can read it');
});

test('one broken assumption does not cost the others, and an older answer without a case still reads', () => {
  assert.deepEqual(validateReview({ assumes: ['Just words', null, { what: 'Seen', checked: 'price.txt' }, { what: 'Not seen', checked: null }] }).assumes.filter((a) => a.what), [
    { what: 'Just words', checked: '' }, { what: 'Seen', checked: 'price.txt' }, { what: 'Not seen', checked: '' },
  ]);
  const old = validateReview({ verdict: 'Yes' });
  assert.deepEqual([old.assumes, old.my_case], [[], '']);
});

test('what speaks against the step is never an argument for it', () => {
  const seats = [
    { seatLabel: 'Claude', parsed: { verdict: 'Euros', my_case: 'Most pay in euros', case_against: 'Visitors from abroad leave' } },
    { seatLabel: 'Gemini', parsed: { verdict: 'A switch', my_case: 'A third comes from abroad', case_against: 'One currency is calmer' } },
  ];
  const against = (over) => pickCaseAgainst({ against_step: ['Gemini'], ...over }, seats);
  // Gemini argued for the step when it took the other side: its own case is the objection
  assert.deepEqual(against({}), { reviewer: 'Gemini', point: 'A third comes from abroad' });
  assert.deepEqual(against({ case_against: { reviewer: 'Gemini', point: 'One currency is calmer' } }), { reviewer: 'Gemini', point: 'A third comes from abroad' });
  assert.deepEqual(against({ case_against: { reviewer: 'Claude', point: 'Visitors from abroad may leave' } }), { reviewer: 'Claude', point: 'Visitors from abroad may leave' });
  assert.deepEqual(pickCaseAgainst({}, seats), { reviewer: 'Claude', point: 'Visitors from abroad leave' }, 'when nobody is against it, as before');
  assert.equal(pickCaseAgainst({ against_step: ['Gemini'] }, [{ seatLabel: 'Gemini', parsed: { verdict: 'A switch', case_against: '' } }]).point, 'A switch', 'an older answer has only its verdict');
});

test('who had seen the others is never said to have answered without them', () => {
  const title = runInNewContext(between('const casesTitle', 'const madeCase') + '; casesTitle', {});
  assert.match(title({}, 3), /without hearing the others/);
  assert.match(title({ influencedRound: 2 }, 3), /after seeing the points of the others/);
  assert.doesNotMatch(title({}, 1), /others/);
});

test('everyone gets the same room, in whole sentences', () => {
  const inRoom = runInNewContext(between('function inRoom(', '/** In a second round') + '; inRoom', {});
  assert.equal(inRoom('Short enough. Really.', 5), 'Short enough. Really.');
  assert.equal(inRoom('One two three. Four five six. Seven eight.', 6), 'One two three. Four five six.');
  assert.equal(inRoom('One long sentence that is over the limit is never cut in half. Next.', 5), 'One long sentence that is over the limit is never cut in half.');
  assert.equal(inRoom(undefined), '');
});
