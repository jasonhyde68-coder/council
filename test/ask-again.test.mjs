import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { askAgain, rememberAsk } from '../src/ask-again.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { buildContextPacket } from '../src/context.mjs';
import { fanOutBlind } from '../src/providers.mjs';
import { executeReconvene, readPlainReply } from '../src/reconvene.mjs';
import { explainMiss, listRecentRuns, loadSavedRun, synthesizeAndSave } from '../src/synthesizer.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';

// Own folders, so nothing here touches the real Council on this computer
const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-again-')));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
after(() => fs.rmSync(own, { recursive: true, force: true }));

const answer = (verdict) => ({ verdict, key_points: [], bugs_or_risks: [], missing_context: [], recommended_action: verdict, case_against: '' });
const compared = { do_first: 'Ship it.', agree: [], conflicts: [], only_one: [], missing_context: [] };
/** Stands in for a model. It compares answers when shown several, and keeps what it was sent. */
const member = (name, reply, heard = [], compares = true) => async (text, opts) => {
  if (text.includes('# ANONYMOUS REVIEWS')) return compares ? { provider: name, model: 'm', parsed: compared } : Promise.reject(new Error('busy'));
  heard.push({ name, text, model: opts.modelOverride, lens: opts.roleLens });
  if (reply instanceof Error) throw reply;
  return { provider: name, model: 'm', rawText: reply, parsed: answer(reply) };
};

let folder = 0;
/** A saved review of price.js where Gemini did not answer. */
async function reviewed({ error = 'Model returned non-JSON output', runsDir = path.join(own, `runs-${++folder}`) } = {}) {
  const repo = path.join(own, `shop-${folder}`);
  fs.mkdirSync(repo, { recursive: true });
  fs.writeFileSync(path.join(repo, 'price.js'), 'export const price = 5;\n');
  const ask = { contextSummary: 'We sell in euros.', files: ['price.js'], mode: 'quick' };
  const packet = buildContextPacket({ question: 'Is the price right?', repoPath: repo, ...ask });
  const heard = [];
  const callers = { claude: member('Claude', 'Yes', heard), codex: member('Codex', 'Yes', heard), gemini: member('Gemini', new Error(error), heard) };
  const seats = [{ provider: 'claude' }, { provider: 'codex' }, { provider: 'gemini', model: 'neon', roleLens: 'red_team' }];
  const fan = await fanOutBlind(packet.text, ['claude', 'codex', 'gemini'], 'quick', callers, seats);
  const saved = await synthesizeAndSave({
    ...fan, safeQuestion: packet.safeQuestion, manifest: packet.manifest, sentCode: packet.sentCode,
    workspacePath: repo, asked: rememberAsk(packet, ask), runsDir, customCallers: callers,
  });
  return { repo, runsDir, first: heard.at(-1), run: loadSavedRun(saved.runId, { runsDir }) };
}

test('fixing a garbled answer asks only that member, the same question, blind to the others', async () => {
  const { repo, runsDir, run, first } = await reviewed();
  assert.equal(run.failures.length, 1);
  const heard = [];
  const everyone = Object.fromEntries(['claude', 'codex', 'gemini'].map((p) => [p, member(p, 'No, it is too low', heard)]));
  const { saved } = await askAgain({ run, seatKey: 'gemini-3', repoPath: repo, runsDir, callers: everyone });

  assert.deepEqual(heard, [{ ...first, name: 'gemini' }], 'one member, word for word what it was sent before, same model and role');
  const now = loadSavedRun(saved.runId, { runsDir });
  assert.deepEqual([now.results.length, now.failures.length], [3, 0]);
  assert.equal(now.results.at(-1).seatLabel, 'Gemini');
  assert.notEqual(now.judgeModel, 'deterministic', 'all the answers were compared again');
  assert.deepEqual(loadSavedRun(run.runId, { runsDir }), run, 'the first review is still on disk, unchanged');
  assert.deepEqual(listRecentRuns({ runsDir }).map((r) => r.runId), [saved.runId], 'and the list shows one, not two');
  await assert.rejects(askAgain({ run: now, seatKey: 'gemini-3', repoPath: repo, runsDir, callers: everyone }), /already answered/);
});

test('it never mixes answers about different code, or changes answers behind approved work', async () => {
  const { repo, runsDir, run } = await reviewed();
  const never = { gemini: () => assert.fail('nobody should be asked') };
  const again = () => askAgain({ run, seatKey: 'gemini-3', repoPath: repo, runsDir, callers: never });
  const work = path.join(runsDir, run.runId, 'work.json');
  fs.writeFileSync(work, JSON.stringify({ status: 'done', canRetry: false }));
  await assert.rejects(again(), /already started/);
  fs.rmSync(work);
  fs.writeFileSync(path.join(repo, 'price.js'), 'export const price = 9;\n');
  assert.deepEqual(await again(), { changed: true });
  assert.equal(listRecentRuns({ runsDir }).length, 1);
});

test('if the answers cannot be compared this time, the review that was compared keeps its place', async () => {
  const { repo, runsDir, run } = await reviewed();
  const { saved, notCompared } = await askAgain({ run, seatKey: 'gemini-3', repoPath: repo, runsDir, callers: { gemini: member('Gemini', 'No', [], false) } });
  assert.equal(notCompared, true);
  assert.deepEqual(listRecentRuns({ runsDir }).map((r) => r.runId).sort(), [run.runId, saved.runId].sort(), 'both are in the list');
});

test('a stand-in answers under its own name, and a second failure says so without touching the review', async () => {
  const { repo, runsDir, run } = await reviewed({ error: 'usage limit reached' });
  const failing = await askAgain({ run, seatKey: 'gemini-3', useInstead: 'claude', repoPath: repo, runsDir, callers: { claude: member('Claude', new Error('Not logged in')) } });
  assert.deepEqual([failing.miss.seat, failing.miss.fix, failing.miss.seatKey, failing.miss.useInstead], ['Claude #2', 'signin', 'gemini-3', 'claude']);
  assert.equal(listRecentRuns({ runsDir }).length, 1);
  const { saved } = await askAgain({ run, seatKey: 'gemini-3', useInstead: 'claude', repoPath: repo, runsDir, callers: { claude: member('Claude', 'Yes') } });
  assert.deepEqual(loadSavedRun(saved.runId, { runsDir }).results.map((r) => r.seatLabel).sort(), ['Claude', 'Claude #2', 'Codex']);
});

test('a member asked again looks through the same lens, and fails for its own reason', async () => {
  fs.rmSync(path.join(process.env.COUNCIL_HOME, 'cooldowns.json'), { force: true }); // the limit from the test above
  const { repo, runsDir, run } = await reviewed();
  const lens = { id: 'our-lens', version: 1, name: 'Ours', text: 'Look at this as a shopkeeper would.' };
  const again = (withLens, gemini) => askAgain({ run: { ...run, lens: withLens }, seatKey: 'gemini-3', repoPath: repo, runsDir, callers: { ...Object.fromEntries(['claude', 'codex'].map((p) => [p, member(p, 'Yes')])), gemini } });
  const garbled = async () => { throw Object.assign(new Error('Model returned non-JSON output'), { answer: { rawText: 'Hm.' } }); };
  const { miss } = await again(lens, garbled);
  assert.equal(miss.detail, 'Model returned non-JSON output', 'a lens changes nothing about why an answer could not be read');
  let told = '';
  await again(lens, async (text, opts) => { if (!text.includes('# ANONYMOUS REVIEWS')) told = opts.systemPrompt; return member('Gemini', 'No')(text, opts); });
  assert.ok(told.includes(lens.text), 'the lens goes along again');
});

test('no secret is kept with the question', () => {
  const key = `sk-ant-api03-${'a'.repeat(40)}`;
  const packet = buildContextPacket({ question: 'Safe?', contextSummary: `key ${key}`, repoPath: own, allowRedact: true });
  assert.equal(JSON.stringify(rememberAsk(packet, { contextSummary: `key ${key}` })).includes(key), false);
});

test('each kind of problem gets the one fix that solves it', () => {
  const real = {
    'Model returned non-JSON output': 'ask',
    "Expected ',' or ']' after array element in JSON at position 5376 (line 79 column 6)": 'ask',
    'Gemini (gemini-4-neon) returned empty text': 'ask',
    'ran out of time (85 seconds)': 'ask',
    'Claude CLI failed (1): ': 'ask',
    'Claude CLI failed (1): Not logged in · Please run /login': 'signin',
    'ANTHROPIC_API_KEY (or OPENROUTER_API_KEY / claude CLI) not found': 'signin',
    'Gemini HTTP 402: {"error":{"message":"Your prepayment credits are depleted."}}': 'credit',
    'usage limit reached (cooldown until tomorrow 6:36 PM)': 'swap',
    'on cooldown until 10:50 AM': 'swap',
  };
  for (const [error, fix] of Object.entries(real)) assert.equal(explainMiss({ id: 'claude', error }).fix, fix, error);
  assert.equal(explainMiss({ id: 'claude', error: 'Not logged in' }).actionUrl, '', 'signing in is never offered as buying credit');
});

test('the button says what it will do, and only the app itself shows it', () => {
  const script = renderInteractiveFlightCard().split('<script>')[1].split('</script>')[0];
  const part = script.slice(script.indexOf('const missKey ='), script.indexOf('async function fixMiss('));
  const label = (m, extra = {}) => runInNewContext(`let askingSeat = ''; const missesSince = new Map(); ${part}; fixButton(r, m)?.textContent`, {
    standaloneCfg: {}, ownName: (name) => name, document: { createElement: () => ({}) }, state: { providers: { claude: { ready: true }, codex: { ready: true, cooldownUntil: 'later' } } },
    r: { runId: 'a', rawSeats: [] }, m: { seat: 'gemini', provider: 'gemini', seatKey: 'gemini-3', ...m }, ...extra,
  });
  assert.equal(label({ fix: 'ask' }), 'Fix this: ask Gemini again');
  assert.equal(label({ fix: 'signin' }), 'Fix this: sign in to Gemini');
  assert.equal(label({ fix: 'credit' }), 'Fix this: add Gemini credit');
  assert.equal(label({ fix: 'swap' }), 'Fix this: use Claude instead', 'never someone who is at their limit too');
  assert.equal(label({ fix: 'swap' }, { state: { providers: {} } }), 'Fix this: pick someone else');
  assert.equal(label({ fix: 'ask' }, { r: { runId: 'a', work: { status: 'done' } } }), undefined);
  assert.equal(label({ fix: 'ask' }, { standaloneCfg: null }), undefined);
  const second = { r: { runId: 'a', rawSeats: [], influencedRound: 2 } };
  assert.equal(label({ fix: 'swap' }, second), 'Fix this: ask Gemini again', 'nobody can stand in for a second round');
  assert.equal(label({ fix: 'swap', provider: 'codex' }, second), undefined, 'and asking has no use before the limit is over');
});

/** A second round after a first one in which Gemini wanted something else. Gemini is missing from it. */
async function secondRound(geminiError) {
  fs.rmSync(path.join(process.env.COUNCIL_HOME, 'cooldowns.json'), { force: true }); // an earlier test put Gemini on a limit
  const runsDir = path.join(own, `rounds-${++folder}`), repo = path.join(own, `rounds-shop-${folder}`), first = '202612281148-aaaa';
  for (const dir of [repo, path.join(runsDir, first)]) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(repo, 'price.js'), 'export const price = 5;\n');
  const seat = (id, name, verdict) => ({ id, seatKey: id + '-1', provider: name, seatLabel: name, model: 'm', parsed: answer(verdict) });
  const positions = [{ reviewer: 'Claude', stance: 'Plan first.' }, { reviewer: 'Gemini', stance: 'Test first.' }];
  fs.writeFileSync(path.join(runsDir, first, 'run.json'), JSON.stringify({
    runId: first, workspacePath: repo, allowedProviders: ['claude', 'codex', 'gemini'], question: 'What comes first?', judgeModel: 'm', failures: [],
    results: [seat('claude', 'Claude', 'Plan first.'), seat('codex', 'Codex', 'Plan first.'), seat('gemini', 'Gemini', 'Test first.')],
    synthesis: { do_first: 'Write the plan.', against_step: ['Gemini'], agree: [], only_one: [], conflicts: [{ topic: 'Plan or test, see price.js:1?', positions }] },
  }));
  const callers = { claude: member('Claude', 'KEEP: plan first, Reviewer C forgets why.'), codex: member('Codex', 'KEEP: plan first.'), gemini: member('Gemini', geminiError) };
  const out = await executeReconvene({ runId: first, approved: true, runsDir, customCallers: callers, detailLevel: 'plain' });
  return { runsDir, repo, out, run: loadSavedRun(out.runId, { runsDir }) };
}

test('a second round says who it did not hear, and never counts them as agreeing', async () => {
  const { run, out } = await secondRound(new Error('Model returned non-JSON output'));
  assert.equal(out.decisionBrief.nextAction.why, "Claude and Codex saw the others' points and held on to the first view. Gemini would have done something else first, and is missing from this round.");
  assert.deepEqual(run.decisionBrief.nextAction.why, out.decisionBrief.nextAction.why, 'the saved review says the same');
  assert.equal(explainMiss(run.failures[0]).unread, true, 'it did answer, and that is what is said');
});

test('one member missing from a second round can be asked alone, and sees what the others saw', async () => {
  const { runsDir, repo, run } = await secondRound(new Error('Model returned non-JSON output'));
  const heard = [], compared2 = [];
  const listen = (reply) => async (text, opts) => {
    if (text.includes('# ANONYMOUS REVIEWS')) compared2.push(text);
    else heard.push(opts.systemPrompt);
    return member('Any', reply)(text, opts);
  };
  const only = { gemini: listen('REVISE: plan first after all.'), claude: listen('never'), codex: listen('never') };
  const { saved } = await askAgain({ run, seatKey: 'gemini-1', repoPath: repo, runsDir, callers: only });
  assert.equal(heard.length, 1, 'only the missing one was asked');
  assert.match(heard[0], /SECOND ROUND: you now see the other reviewers' points.*In Round 1 you were Reviewer C and your position was: "Test first\."/s);
  assert.doesNotMatch(compared2[0].split('# ANONYMOUS REVIEWS')[1], /Claude|Codex|Gemini/, 'the comparison sees no names');
  const now = loadSavedRun(saved.runId, { runsDir });
  assert.deepEqual([now.influencedRound, now.results.length, now.failures.length, now.parentRunId], [2, 3, 0, run.parentRunId]);
  assert.match(now.decisionBrief.nextAction.why, /^Gemini saw the others' points and took a new view\. Claude and Codex saw .* held on to the first view\.$/);
  assert.equal(listRecentRuns({ runsDir }).some((r) => r.runId === run.runId), false, 'and it takes the place of the one before');
  await assert.rejects(askAgain({ run, seatKey: 'gemini-1', useInstead: 'codex', repoPath: repo, runsDir, callers: only }), /nobody can stand in/);
});

test('a second round says the project changed only when it did', async () => {
  const { runsDir, repo, run } = await secondRound(new Error('Model returned non-JSON output'));
  const again = (r) => askAgain({ run: r, seatKey: 'gemini-1', repoPath: repo, runsDir, callers: { gemini: () => assert.fail('nobody should be asked') } });
  assert.deepEqual(await again({ ...run, parentRunId: '202612281148-gone' }), { notKept: true });
  fs.writeFileSync(path.join(repo, 'price.js'), 'export const price = 9;\n');
  assert.deepEqual(await again(run), { changed: true });
});

test('a second-round answer in ordinary sentences still counts, and nothing else does', async () => {
  const said = Object.assign(new Error('Model returned non-JSON output'), { answer: { model: 'neon', rawText: '**REVISE:** plan first. Nothing else is open.' } });
  const { run } = await secondRound(said);
  assert.equal(run.failures.length, 0);
  const gemini = run.results.find((r) => r.seatLabel === 'Gemini');
  assert.deepEqual([gemini.model, gemini.parsed.verdict], ['neon', 'REVISE: plan first. Nothing else is open.']);
  assert.equal(run.blackboard.deltas.find((d) => d.reviewer === 'Gemini').stance, 'REVISED');
  for (const no of ['', 'I cannot help with that.', '{"verdict":"KEEP: cut off', 'KEEP:', 'Keep in mind that the limit is near.']) assert.equal(readPlainReply(no), null, no);
});

test('the app does it end to end', async (t) => {
  const model = http.createServer((req, res) => res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer('Yes')) } }] })));
  await new Promise((done) => model.listen(0, '127.0.0.1', done));
  Object.assign(process.env, { COUNCIL_CUSTOM_BASE_URL: `http://127.0.0.1:${model.address().port}/v1`, COUNCIL_CUSTOM_MODEL: 'local' });
  const { repo, run } = await reviewed({ runsDir: process.env.COUNCIL_RUNS_DIR });
  // Everyone real is on a usage limit here, and only the local stand-in may be asked
  const limit = { resetAtIso: new Date(Date.now() + 3_600_000).toISOString(), resetLabel: 'later' };
  fs.mkdirSync(process.env.COUNCIL_HOME, { recursive: true });
  fs.writeFileSync(path.join(process.env.COUNCIL_HOME, 'cooldowns.json'), JSON.stringify({ claude: limit, codex: limit, gemini: limit }));
  const file = path.join(process.env.COUNCIL_RUNS_DIR, run.runId, 'run.json');
  fs.writeFileSync(file, JSON.stringify({ ...run, allowedProviders: ['custom'] }));
  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: process.env.COUNCIL_HOME });
  t.after(() => { app.server.close(); model.close(); });
  const call = async (args) => (await fetch(app.url + '/api/tool', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-council-token': app.sessionToken }, body: JSON.stringify({ name: 'council_ask_again', arguments: args }),
  })).json();
  assert.match((await call({ run_id: run.runId, seat_key: 'nobody' })).error, /already answered/);
  const kept = (await call({ run_id: run.runId, seat_key: 'gemini-3', use_instead: 'custom' })).result.structuredContent;
  assert.deepEqual([kept.notCompared, kept.review], [true, undefined], 'nobody here can compare answers, so the first review stays');
  fs.writeFileSync(file, JSON.stringify({ ...run, allowedProviders: ['custom'], judgeModel: 'deterministic' }));
  const out = (await call({ run_id: run.runId, seat_key: 'gemini-3', use_instead: 'custom' })).result.structuredContent;
  assert.deepEqual([out.review.respondedCount, out.review.totalSeats, out.review.failures.length], [3, 3, 0]);
  assert.equal(out.view, 'review');
  // Someone who was not there the first time gets the same question, and comes on top of everybody who answered
  const later = (await call({ run_id: out.review.runId, join: { provider: 'custom', model: 'local' } })).result.structuredContent;
  assert.deepEqual([later.review.respondedCount, later.review.failures.length, later.review.question], [4, 0, out.review.question]);
});
