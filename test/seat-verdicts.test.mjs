import { test } from 'node:test';
import assert from 'node:assert/strict';
import { notUsed, stepParts, touchesOf, forComparing } from '../src/put-together.mjs';
import { SEAT_VERDICTS_CSS, SEAT_VERDICTS_JS } from '../src/seat-verdicts.mjs';
import { JOURNEY_JS } from '../src/journey-page.mjs';
import { renderInteractiveFlightCard, renderMcpAppHtml } from '../src/card-ui.mjs';
import { appWith } from './helpers/stand-ins.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const euro = { seatLabel: 'Claude #1', parsed: { verdict: 'Show the price in euros everywhere.', recommended_action: 'Show the price in euros on every page', key_points: ['Most customers pay in euros'], bugs_or_risks: [{ issue: 'The checkout still charges dollars' }], fine_touch: 'Line the prices up on the comma.' } };
const choice = { seatLabel: 'Gemini #2', parsed: { verdict: 'Let visitors choose their currency.', recommended_action: 'Add a switch for the currency at the top', key_points: ['A third of the visitors come from abroad'], bugs_or_risks: [], fine_touch: 'none' } };
const results = [euro, choice];

test('a part of the step belongs to a member only when its own answer has it', () => {
  const synthesis = { do_first: 'Show the price in euros on every page, and warn people once.', step_from: [
    { part: 'Show the price in euros on every page', reviewers: ['Claude #1', 'Gemini #2'] },
    { part: 'warn people once', reviewers: [] },
    { part: 'Paint the shop blue', reviewers: ['Claude #1'] },
  ] };
  const { parts, whole } = stepParts({ synthesis, results });
  assert.deepEqual(parts, [
    { part: 'Show the price in euros on every page', by: ['Claude #1'], unsure: ['Gemini #2'] },
    { part: 'warn people once', by: [], unsure: [] },
  ], 'a part that is not in the step does not count, and a name that does not fit is said to be unsure');
  assert.equal(whole, true);
  assert.equal(stepParts({ synthesis: { ...synthesis, step_from: synthesis.step_from.slice(1, 2) }, results }).whole, false);
  assert.equal(stepParts({ synthesis: { do_first: 'Anything' }, results }), null, 'an answer from before this was asked says nothing about it');
});

test('what the outcome left out is listed, and what it kept is not', () => {
  const synthesis = { do_first: 'Show the price in euros on every page.', agree: [{ point: 'Most customers pay in euros', reviewers: ['Claude #1'] }], only_one: [{ point: 'Someone pays the wrong amount', reviewer: 'Claude #1', refs: ['A1'] }], conflicts: [] };
  const left = notUsed({ synthesis, results, refs: { A1: { risk: euro.parsed.bugs_or_risks[0] } } });
  assert.deepEqual(left.map((n) => [n.reviewer, n.kind, n.point]), [
    ['Gemini #2', 'step', 'Add a switch for the currency at the top'],
    ['Gemini #2', 'point', 'A third of the visitors come from abroad'],
  ]);
});

test('a point that only opens like one that was kept is still listed as left out', () => {
  const start = 'On the checkout page every returning customer ', risk = (issue) => ({ issue, severity: 'low' });
  const one = { provider: 'Claude', parsed: { bugs_or_risks: [risk(start + 'pays twice.'), risk(start + 'loses the address.'), risk('Alert missing for price < 5'), risk('Alert missing for price > 5'), risk('Visitors on a phone cannot see the total.')] } };
  const left = notUsed({ synthesis: { do_first: 'Fix the button.', only_one: [{ reviewer: 'Claude', point: start + 'pays twice.' }, { reviewer: 'Claude', point: 'Alert missing for price < 5' }, { reviewer: 'Claude', point: 'Visitors on a phone cannot see the total, because the button covers it completely.' }] }, results: [one] });
  assert.deepEqual(left.map((n) => n.point), [start + 'loses the address.', 'Alert missing for price > 5']);
});

test('small touches never reach the one who compares, and "none" is not a touch', () => {
  assert.deepEqual(touchesOf(results), [{ reviewer: 'Claude #1', point: 'Line the prices up on the comma.' }]);
  assert.equal('fine_touch' in forComparing(euro.parsed), false);
  assert.equal(euro.parsed.fine_touch, 'Line the prices up on the comma.', 'the answer itself keeps it');
});

const page = new Function('state', 'say', 'standaloneCfg', SEAT_VERDICTS_JS + '; return { onlyBy, answersAtSeats, verdictOf, everyoneAsked, VERDICT_LIGHT };');
const { onlyBy, answersAtSeats, verdictOf, everyoneAsked, VERDICT_LIGHT } = page({ review: null, seats: [] }, (dev) => dev, true);

test('with the very same model at every seat, an answer stays at the seat it was asked at, whoever was first', () => {
  const seats = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: 'chair-' + n, provider: 'claude', model: 'claude-cli:claude-sonnet-5-6', roleLens: 'neutral' }));
  const r = { rawSeats: [3, 4, 1, 7, 2, 5].map((n) => ({ id: 'chair-' + n + '-' + n, provider: 'Claude #' + n, model: 'claude-cli:claude-sonnet-5-6', parsed: {} })), failures: [{ id: 'claude', seatKey: 'chair-6-6', seatLabel: 'Claude #6', model: 'claude-cli:claude-sonnet-5-6' }] };
  assert.deepEqual(answersAtSeats(r, seats).map((x) => x.name), seats.map((_, i) => 'Claude #' + (i + 1)));
  assert.deepEqual(answersAtSeats(r, seats.map((s, i) => ({ ...s, id: 'seat-' + (i + 1) }))).map((x) => x.name), seats.map((_, i) => 'Claude #' + (i + 1)), 'also when the seats got other names since');
});
const codex = (name, model, roleLens = 'neutral') => ({ id: name.toLowerCase(), provider: name, model, roleLens, parsed: { verdict: name } });

test('two members from the same AI each get their own answer', () => {
  const r = { rawSeats: [codex('Codex #1', 'codex-cli:gpt-6.3-astra'), codex('Codex #2', 'codex-cli:gpt-6.2-sol')], failures: [] };
  const seats = [{ provider: 'Codex', model: 'gpt-6.2-sol' }, { provider: 'Codex', model: 'gpt-6.3-astra' }];
  assert.deepEqual(answersAtSeats(r, seats).map((a) => a.name), ['Codex #2', 'Codex #1']);
  const jobs = { rawSeats: [codex('Codex #1', 'codex-cli', 'red_team'), codex('Codex #2', 'codex-cli')], failures: [] };
  assert.deepEqual(answersAtSeats(jobs, [{ provider: 'Codex', roleLens: 'neutral' }, { provider: 'Codex', roleLens: 'red_team' }]).map((a) => a.name), ['Codex #2', 'Codex #1']);
});

test('what each one would do stands there once per way, with everyone who said it', () => {
  const { eachWay } = new Function('state', 'say', 'standaloneCfg', SEAT_VERDICTS_JS + '; return { eachWay };')({ review: null, seats: [] }, (dev) => dev, true);
  const says = (name, text) => ({ id: name, provider: name, parsed: { recommended_action: text } });
  const r = { rawSeats: [says('Claude', 'One screen, no tour.'), says('Codex', 'Start with a real question'), says('Gemini', 'one screen, no tour'), says('Claude #2', '')], failures: [{ provider: 'Grok', error: 'late' }] };
  assert.deepEqual(eachWay(r), [{ text: 'one screen, no tour', by: ['Claude', 'Gemini'] }, { text: 'Start with a real question', by: ['Codex'] }], 'who said nothing or did not answer is not given a way');
});

test('chasing one member\u2019s way makes an ask of its own and asks nobody', () => {
  const did = [], state = { review: { runId: 'r1', question: 'How do we start?' }, tablePlayback: true, seats: [] };
  const { chaseWay } = new Function('state', 'say', 'standaloneCfg', 'askOf', 'chaseThis', 'callMcpTool', SEAT_VERDICTS_JS + '; return { chaseWay };')(state, (dev) => dev, true, () => ({ title: 'Starting' }), (x) => did.push(x), () => did.push('asked'));
  chaseWay('Start with a real question.');
  assert.deepEqual(did, [{ thought: 'Start with a real question', asked: 'How do we start?', key: 'r:r1', title: 'Starting', lens: undefined }]);
  assert.equal(state.review.runId, 'r1', 'the answer it came from stays');
});

test('the +1 is only for what the comparison said one member saw alone', () => {
  const r = { onlyOne: [{ reviewer: 'Codex', point: 'a' }, { reviewer: 'Codex', point: 'b', putBack: true }, { reviewer: 'Claude', point: 'c' }] };
  assert.deepEqual(onlyBy({ name: 'Codex' }, r).map((o) => o.point), ['a']);
});

test('someone who was not asked has no color, and a silent one does not disagree', () => {
  const r = { rawSeats: [codex('Codex', 'codex-cli:gpt-6.3-astra')], failures: [{ id: 'gemini', label: 'Gemini', model: 'gemini-cli', error: 'limit' }] };
  const at = answersAtSeats(r, [{ provider: 'Claude', model: 'opus' }, { provider: 'Codex', model: 'gpt-6.2-sol' }, { provider: 'Gemini' }]);
  assert.equal(at[0], null);
  assert.equal(at[1], null, 'the same AI with another model was not there');
  assert.equal(verdictOf(at[2], r).tone, 'silent');
  assert.equal(verdictOf(null, r), null);
});

test('a seat is green behind the step, partly amber when it differs on a point, red when it would do something else', () => {
  const r = { rawSeats: ['A', 'B', 'C'].map((n) => codex(n, '')), agree: [], decisionBrief: { comparison: 'compared', againstStep: ['C'] }, conflicts: [{ topic: 'One or two', positions: [{ reviewer: 'B', stance: 'two' }, { reviewer: 'C', stance: 'none' }] }] };
  const tones = (review) => everyoneAsked(review).map((a) => verdictOf(a, review).tone);
  assert.deepEqual(tones(r), ['agrees', 'partly', 'against']);
  assert.deepEqual(tones({ ...r, decisionBrief: { comparison: 'compared' } }), ['said', 'against', 'against'], 'an older answer: only who is named on a side has a side');
  assert.deepEqual(tones({ ...r, decisionBrief: { comparison: 'not_compared' } }), ['said', 'said', 'said'], 'nobody agrees with anything before the answers are compared');
  assert.deepEqual(tones({ rawSeats: r.rawSeats.slice(0, 1), decisionBrief: { comparison: 'single' } }), ['said']);
  for (const color of Object.values(VERDICT_LIGHT)) assert.match(color, /^#[0-9a-f]{6}$/);
});

test('the answer has a place beside it in the app; in an editor it opens on the lines', () => {
  const app = renderInteractiveFlightCard(), panel = renderMcpAppHtml();
  assert.match(app, /<div id="saidPane" role="region"/);
  assert.match(app, /scrollArea\(byId\('saidPane'\)/, 'long text scrolls in its own box');
  assert.doesNotMatch(panel, /<div id="saidPane"/);
  assert.match(SEAT_VERDICTS_CSS, /prefers-reduced-motion:reduce\)\{\.one-screen \.verdict-ring circle\{animation:none\}/);
  assert.match(SEAT_VERDICTS_CSS, /\.calm-mode \.verdict-ring circle\{animation:none\}/);
  assert.doesNotMatch(app, /Ready to move forward/, 'words nobody said are not put in a member\'s mouth');
});

test('a whole question: the touches stay out of the comparison, and the answer says where each part came from', async (t) => {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), 'council-seats-'));
  Object.assign(process.env, { COUNCIL_HOME: path.join(own, 'home'), COUNCIL_RUNS_DIR: path.join(own, 'runs') });
  t.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5 }));
  const answers = { claude: euro.parsed, codex: choice.parsed };
  const named = (text, id) => JSON.parse(text.split('# ANONYMOUS REVIEWS\n')[1]).find((x) => x.review.recommended_action === answers[id].recommended_action).label;
  const { call, sent } = await appWith(t, { repo: own, home: path.join(own, 'home'), say: {
    review: (id) => answers[id],
    compare: (id, text) => ({ do_first: 'Show the price in euros on every page.', step_by: 'member', against_step: [named(text, 'codex')], step_from: [{ part: 'Show the price in euros on every page', reviewers: [named(text, 'claude')] }] }),
  } });
  const { review } = await call('council_ask', { question: 'Euros or dollars?', scope: 'general', seats: [{ provider: 'claude', model: 'opus' }, { provider: 'codex' }] });
  const { stepParts: from, touches, notUsed: left, againstStep, putTogetherBy } = review.decisionBrief;
  const [claude, codexName] = ['claude', 'codex'].map((id) => review.rawSeats.find((s) => s.id.startsWith(id)).provider);
  assert.deepEqual(from, { parts: [{ part: 'Show the price in euros on every page', by: [claude], unsure: [] }], whole: true }, 'with the names back in place');
  assert.deepEqual(touches, [{ reviewer: claude, point: 'Line the prices up on the comma.' }]);
  assert.ok(left.some((n) => n.reviewer === codexName && n.point === 'Add a switch for the currency at the top'));
  assert.deepEqual([...againstStep], [codexName]);
  assert.ok(putTogetherBy);
  const compared = sent.find((s) => s.job === 'compare');
  assert.doesNotMatch(compared.text, /fine_touch|comma/, 'nobody weighs the touches');
  assert.match(compared.prompt, /Use \[\] for a part that no reviewer proposed/);
  assert.match(sent.find((s) => s.job === 'review').prompt, /"fine_touch"/);
});

test('an answer stands next to the members who gave it, also when others sit there now', () => {
  const part = SEAT_VERDICTS_JS.slice(SEAT_VERDICTS_JS.indexOf('function everyoneAsked('), SEAT_VERDICTS_JS.indexOf('/** Where one member stands on the step.'));
  const codex = (n) => ({ id: 'codex-' + n, provider: 'Codex #' + n, model: 'codex-cli', parsed: {} });
  const old = { rawSeats: [codex(2), codex(1), codex(3)] }, state = { review: old, seats: [{ provider: 'claude', model: 'claude-cli' }, { provider: 'codex', model: 'codex-cli' }] };
  const { seatsOf, answersAtSeats, numbered } = new Function('state', part + ';return { seatsOf, answersAtSeats, numbered }')(state);
  const seats = seatsOf(old);
  assert.deepEqual(seats.map((s) => s.provider), ['codex', 'codex', 'codex'], 'Claude had no part in it');
  assert.deepEqual(answersAtSeats(old).map((a) => a.name), ['Codex #2', 'Codex #1', 'Codex #3'], 'the first has the middle row, so from the top they are 1, 2, 3');
  assert.equal(numbered(answersAtSeats(old)[2]), ' #3');
  const mine = { rawSeats: [{ id: 'codex', provider: 'Codex', model: 'codex-cli' }, { id: 'claude', provider: 'Claude', model: 'claude-cli' }] };
  assert.equal(seatsOf(mine), state.seats, 'who still sits there keeps the place');
  assert.deepEqual(answersAtSeats(mine).map((a) => a.name), ['Claude', 'Codex']);
});

test('beside a step out of the talk with the Lead stand only the ones who have a part in it', () => {
  const words = SEAT_VERDICTS_JS.slice(SEAT_VERDICTS_JS.indexOf('function everyoneAsked('), SEAT_VERDICTS_JS.indexOf('/** Where one member stands on the step.'));
  const part = JOURNEY_JS.slice(JOURNEY_JS.indexOf('/** The seat of whoever does the work.'), JOURNEY_JS.indexOf('/** The seat of whoever looks at the finished work.'));
  const seats = [['claude', 'claude-cli:claude-opus-5-6'], ['codex', 'codex-cli'], ['gemini', 'gemini-cli'], ['claude', 'claude-cli:claude-sonnet-5-6']].map(([provider, model]) => ({ provider, model }));
  const { seatsOf } = new Function('state', 'nextOf', words + part + ';return { seatsOf }')({ seats }, () => ({}));
  const lead = [{ id: 'claude', provider: 'Claude', model: 'claude-opus-5-6', parsed: {} }], work = { status: 'working', by: 'claude', worker: 'Claude Sonnet' };
  assert.deepEqual(seatsOf({ fromLead: true, rawSeats: lead, work }), [seats[0], seats[3]]);
  assert.deepEqual(seatsOf({ fromLead: true, rawSeats: lead, work: { ...work, status: 'done', look: { by: 'codex', name: 'Codex' } } }), [seats[0], seats[1], seats[3]], 'and who looks it over');
  assert.equal(seatsOf({ fromLead: true, rawSeats: lead }), seats, 'before the yes nothing changes');
  assert.equal(seatsOf({ rawSeats: lead, work }), seats, 'after a question to Council everybody stays');
});
