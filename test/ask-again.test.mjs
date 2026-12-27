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
});
