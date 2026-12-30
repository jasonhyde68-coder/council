import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { journeyOf } from '../src/journey.mjs';
import { LIVE_JS } from '../src/live-page.mjs';
import { fanOutBlind } from '../src/providers.mjs';
import { appWith } from './helpers/stand-ins.mjs';

const seats = [['claude', 'claude-cli:claude-opus-5-6'], ['codex', 'codex-cli'], ['gemini', 'gemini-cli']].map(([provider, model]) => ({ id: provider, provider, model, roleLens: 'neutral' }));
const until = async (ready) => { for (let i = 0; i < 200 && !(await ready()); i++) await new Promise((r) => setTimeout(r, 20)); };

test('what a member found is there as soon as it has answered, and no other member gets it', async () => {
  const seen = [], got = {}, open = {};
  const caller = (id) => async (text, opts) => {
    got[id] = text + opts.systemPrompt;
    await new Promise((r) => { open[id] = r; });
    return { provider: id, model: id, parsed: { verdict: 'v', recommended_action: 'The step of ' + id, my_case: 'w'.repeat(2000), case_against: 'It costs a day', assumes: [{ what: 'Nobody uses it', checked: '' }] } };
  };
  const run = fanOutBlind('The question', ['claude', 'codex', 'gemini'], 'quick', { claude: caller('claude'), codex: caller('codex'), gemini: caller('gemini') }, seats, null, (p) => seen.push(structuredClone(p.seats)));
  await until(() => Object.keys(open).length === 3);
  open.codex();
  await until(() => seen.at(-1).some((s) => s.status === 'complete'));
  const [claude, codex, gemini] = seen.at(-1);
  assert.deepEqual([claude.said, gemini.said], [undefined, undefined], 'nothing is said about who is still at it');
  assert.deepEqual([codex.said.step, codex.said.against, codex.said.open], ['The step of codex', 'It costs a day', 'Nobody uses it']);
  assert.ok(codex.said.why.length <= 901, 'short enough to be asked for twice a second');
  open.claude();
  open.gemini();
  await run;
  for (const text of Object.values(got)) assert.doesNotMatch(text, /The step of/);
});

test('a question can be stopped while members are at it, and what comes in later changes nothing', async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-live-')), was = process.env.COUNCIL_RUNS_DIR;
  process.env.COUNCIL_RUNS_DIR = path.join(home, 'runs');
  t.after(() => { if (was === undefined) delete process.env.COUNCIL_RUNS_DIR; else process.env.COUNCIL_RUNS_DIR = was; });
  const { ask, options } = await appWith(t, { repo: undefined, home });
  const open = [], signals = [];
  for (const [id, call] of Object.entries(options.callers)) options.callers[id] = async (text, opts) => { signals.push(opts.signal); await new Promise((r) => open.push(r)); return call(text, opts); };
  assert.equal((await ask('council_stop', { session_id: 'mine' })).result.structuredContent.stopped, false, 'nothing runs yet');
  const going = ask('council_ask', { question: 'Ship on Friday?', scope: 'general', seats, session_id: 'mine' });
  await until(() => open.length === 3);
  assert.equal((await ask('council_stop', { session_id: 'someone-else' })).result.structuredContent.stopped, false, 'only who asked can stop it');
  assert.ok(signals.every((s) => !s.aborted));
  assert.equal((await ask('council_stop', { session_id: 'mine' })).result.structuredContent.stopped, true);
  const out = await going;
  assert.deepEqual([out.ok, out.error], [false, 'You stopped this question.']);
  assert.ok(signals.every((s) => s.aborted), 'every member is told to stop');
  const live = async () => (await ask('council_live_state', { session_id: 'mine', progress_only: true })).result.structuredContent;
  assert.deepEqual([(await live()).activity, (await live()).liveProgress], ['idle', null]);
  open.forEach((go) => go());
  await new Promise((r) => setTimeout(r, 60));
  assert.equal((await live()).activity, 'idle');
  assert.equal(fs.existsSync(process.env.COUNCIL_RUNS_DIR) && fs.readdirSync(process.env.COUNCIL_RUNS_DIR).some((f) => /\.json$/.test(f)), false, 'no answer is saved');
});

test('the line says how far it is, member by member, and never more than is known', () => {
  const page = (state) => new Function('state', `const onlyThese = () => null, seatRows = (n) => ({ at: [2, 1, 3] }), formatChairLabels = (s) => ({ providerLabel: s.provider }), ownName = (n) => n, aiName = (n) => n;
    const cleanPoint = (t) => String(t || ''), inRoom = (t) => t, roundHere = () => state.round; ${LIVE_JS.slice(LIVE_JS.indexOf('/** The same AI more than once'), LIVE_JS.indexOf('function liveFold'))} ${LIVE_JS.match(/const howFar = .*/)[0]} return { liveRows, howFar };`)(state);
  const { liveRows, howFar } = page({ seats: [{ provider: 'codex' }, { provider: 'claude' }, { provider: 'claude' }], liveProgress: { seats: [
    { provider: 'codex', status: 'complete', said: { step: 'Do it now', why: 'It is small' } }, { provider: 'claude', status: 'reviewing' }, { provider: 'claude', status: 'cooldown' }] } });
  const rows = liveRows();
  assert.deepEqual(rows.map((r) => r.name + ' ' + r.text), ['claude #1 has your question', 'codex Do it now', 'claude #2 is at its limit'], 'in the order they stand in');
  assert.deepEqual(rows.map((r) => r.opens), [false, true, false], 'only an answer opens');
  const busy = page({ seats: [{ provider: 'codex' }], liveProgress: { seats: [{ provider: 'codex', status: 'reviewing', doing: { part: 'case_against', words: '', way: ['Who pays?', 'Not everyone.'] } }] } }).liveRows()[0];
  assert.deepEqual([busy.text, busy.thought, busy.opens], ['argues the other side', '', true], 'an older thought does not stand under something newer, but it can be opened');
  assert.equal(howFar(rows), '1 of 3 have answered');
  assert.equal(howFar([rows[1], rows[1]]), 'All 2 have answered');
  assert.equal(page({ seats: [{ provider: 'codex' }], liveProgress: { seats: [{ provider: 'codex', status: 'complete' }] } }).liveRows()[0].text, 'has answered', 'without its words only that it answered');
  // In a second round only those who answered are asked, in the order their answers came
  const again = page({ round: {}, seats: [{ provider: 'claude' }, { provider: 'codex' }, { provider: 'claude' }], liveProgress: { seats: [{ provider: 'claude', seatKey: 'chair-3-3' }, { provider: 'claude', seatKey: 'chair-1-1' }] } }).liveRows();
  assert.deepEqual(again.map((r) => [r.i, r.name]), [[0, 'claude #1'], [2, 'claude #2']], 'everyone keeps the place and the number');
});

test('a next step that waits for a reader stands at its own stop', () => {
  const j = journeyOf({ asking: 'ready' });
  assert.equal(j.at, 'next');
  assert.deepEqual(j.stages.map((s) => s.state), ['done', 'done', 'you']);
});

test('two of the same AI are told apart before anyone is asked', () => {
  const number = new Function('state', LIVE_JS.match(/function tableNumber\(i\) \{[\s\S]*?\n\}/)[0] + ' return tableNumber;')({ seats: [{ provider: 'codex' }, { provider: 'claude' }, { provider: 'codex' }] });
  assert.deepEqual([0, 1, 2].map(number), [' #1', '', ' #2']);
});
