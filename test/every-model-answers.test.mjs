import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REVIEW_TIME_MS, fanOutBlind, parseJsonLoose } from '../src/providers.mjs';
import { synthesizeAndSave } from '../src/synthesizer.mjs';
import { withTeam } from '../src/teams.mjs';

const ANSWER = JSON.stringify({ verdict: 'ok', bugs_or_risks: [] });
const PROVIDERS = ['claude', 'codex', 'gemini'];
const flush = () => new Promise((r) => setImmediate(r));

/** Real callers against a pretend internet: no key, no cost, nothing sent. All on "api", or the apps on this computer would answer. */
function pretendInternet(t, reply) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-answers-'));
  const env = { COUNCIL_HOME: home, COUNCIL_CLAUDE_MODE: 'api', COUNCIL_CODEX_MODE: 'api', COUNCIL_GEMINI_MODE: 'api', OPENROUTER_API_KEY: 'test', OPENAI_API_KEY: 'test', GEMINI_API_KEY: 'test', ANTHROPIC_API_KEY: 'test' };
  const before = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  Object.assign(process.env, env);
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const host = new URL(url).hostname;
    const call = { host, body: JSON.parse(init.body) };
    sent.push(call);
    const { status = 200, text = ANSWER, stop, usage = {} } = reply(call, sent) || {};
    const chat = { choices: [{ finish_reason: stop || 'stop', message: { content: text } }], usage };
    const shape = {
      'openrouter.ai': chat,
      'api.openai.com': chat,
      'api.anthropic.com': { content: text ? [{ type: 'text', text }] : [], stop_reason: stop || 'end_turn', usage },
      'generativelanguage.googleapis.com': { candidates: [{ finishReason: stop || 'STOP', content: { parts: text ? [{ text }] : [] } }], usageMetadata: usage },
    };
    return new Response(JSON.stringify(shape[host]), { status });
  });
  t.after(() => {
    for (const [k, v] of Object.entries(before)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    fs.rmSync(home, { recursive: true, force: true });
  });
  return { sent, home };
}
const openRouterSeat = { provider: 'openrouter', model: 'anthropic/claude-sonnet-5.6', reasoningEffort: 'medium' };

test('two quick answers never cut off a slower third one', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ok = async () => ({ provider: 'x', model: 'mock', parsed: { verdict: 'ok' } });
  const slow = (_p, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('Codex timed out')));
    setTimeout(() => resolve(ok()), REVIEW_TIME_MS - 1000);
  });
  for (const mode of ['quick', 'deep']) {
    const running = fanOutBlind('p', PROVIDERS, mode, { claude: ok, codex: ok, gemini: slow });
    await flush();
    t.mock.timers.tick(REVIEW_TIME_MS - 1000);
    const fan = await running;
    assert.equal(fan.results.length, 3, `${mode}: all three are in`);
    assert.deepEqual(fan.failures, []);
  }
});

test('a model that never answers is stopped, and the review says so without losing the others', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ok = async () => ({ provider: 'x', model: 'mock', parsed: { verdict: 'ok' } });
  const stuck = (_p, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('Codex timed out'))));
  const running = fanOutBlind('p', PROVIDERS, 'quick', { claude: ok, codex: stuck, gemini: ok });
  await flush();
  t.mock.timers.tick(REVIEW_TIME_MS);
  const fan = await running;
  assert.equal(fan.results.length, 2);
  assert.equal(fan.failures[0].error, 'ran out of time (200 seconds)');
  assert.equal(fan.failures[0].timedOut, true);
});

test('every model has room to think and still answer', async (t) => {
  const { sent } = pretendInternet(t, () => ({}));
  const fan = await fanOutBlind('p', [...PROVIDERS, 'openrouter'], 'quick', null, [
    { provider: 'claude' }, { provider: 'codex', model: 'gpt-4.1' }, { provider: 'gemini' }, openRouterSeat,
  ]);
  assert.deepEqual(fan.failures, []);
  assert.equal(sent.length, 4);
  for (const { host, body } of sent) {
    const room = body.max_tokens ?? body.generationConfig.maxOutputTokens;
    assert.ok(room >= 16384, `${host} got ${room}`);
  }
});

test('a low balance gets the smaller room instead of no answer', async (t) => {
  const { sent } = pretendInternet(t, ({ body }) => (body.max_tokens > 4096 ? { status: 402 } : {}));
  const fan = await fanOutBlind('p', ['openrouter'], 'quick', null, [openRouterSeat, { ...openRouterSeat, model: 'x-ai/grok-4' }]);
  assert.equal(fan.results.length, 2);
  assert.deepEqual(sent.map((s) => s.body.max_tokens).sort((a, b) => a - b), [4096, 4096, 16384, 16384]);
});

test('no answer comes with the real reason, and what it cost still counts', async (t) => {
  const usage = { prompt_tokens: 1000, completion_tokens: 16384, cost: 0.17 };
  const { home } = pretendInternet(t, ({ host }) => ({
    'openrouter.ai': { text: '', stop: 'length', usage },
    'generativelanguage.googleapis.com': { text: '{"verdict":"ok","bugs_or_risks":[{"issue":"a"},{"iss', stop: 'MAX_TOKENS' },
    'api.openai.com': { text: '', stop: 'content_filter' },
    'api.anthropic.com': { text: 'Sorry, I cannot do that.' },
  })[host]);
  const fan = await fanOutBlind('p', [...PROVIDERS, 'openrouter'], 'deep', null, [
    openRouterSeat, { provider: 'gemini' }, { provider: 'codex', model: 'gpt-4.1' }, { provider: 'claude' },
  ]);
  const why = Object.fromEntries(fan.failures.map((f) => [f.id, f.error]));
  assert.deepEqual(why, {
    openrouter: 'used all its room thinking and never got to an answer',
    gemini: 'its answer was cut off before the end',
    codex: 'sent back an empty answer (content_filter)',
    claude: "sent back an answer Council couldn't read",
  });
  const ledger = fs.readdirSync(home).map((f) => fs.readFileSync(path.join(home, f), 'utf8')).join('\n');
  assert.match(ledger, /0\.17/, 'the spending record has the lost answer too');

  const saved = await synthesizeAndSave({
    safeQuestion: 'q', manifest: { repoPath: home, estimatedTokens: 10, diffMode: 'none', diffHunks: 0, includedFiles: [] },
    results: [{ provider: 'Gemini', model: 'codex-cli', durationMs: 5, parsed: { verdict: 'ok' } }],
    failures: fan.failures, totalDurationMs: 5, allowedProviders: [], workspacePath: home, runsDir: path.join(home, 'runs'),
  });
  assert.match(saved.card, /⚠ No answer from .*never got to an answer/);
  assert.match(saved.card, /cost about \$0\.17|cost \$0\.17/);
});

test('one stray mark inside quoted code does not lose the whole answer', () => {
  const messy = '{"verdict":"Uses "retry" twice","key_points":["see "a.js", line 2","regex \\d+\there"],"bugs_or_risks":[{"issue":"calls send("x")\nagain"}]}';
  assert.throws(() => JSON.parse(messy));
  const read = parseJsonLoose(messy);
  assert.equal(read.verdict, 'Uses "retry" twice');
  assert.deepEqual(read.key_points, ['see "a.js", line 2', 'regex \\d+\there']);
  assert.equal(read.bugs_or_risks[0].issue, 'calls send("x")\nagain');
  assert.throws(() => parseJsonLoose('{"bugs_or_risks":[{"issue":"a"},{"iss'), 'half an answer is never passed off as a whole one');
});

test('the comparison starts with a model that just answered', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-compare-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const run = async (answered) => {
    const asked = [];
    const judge = (id) => async () => { asked.push(id); return { provider: id, model: 'mock', parsed: { do_first: 'x' } }; };
    await synthesizeAndSave({
      safeQuestion: 'q', manifest: { repoPath: dir, estimatedTokens: 10, diffMode: 'none', diffHunks: 0, includedFiles: [] },
      results: answered.map((id) => ({ id, provider: id, model: 'mock', durationMs: 5, parsed: { verdict: id } })),
      failures: [], totalDurationMs: 5, allowedProviders: PROVIDERS, workspacePath: dir, runsDir: dir,
      customCallers: Object.fromEntries(PROVIDERS.map((id) => [id, judge(id)])),
    });
    return asked;
  };
  assert.deepEqual(await run(['claude', 'codex']), ['codex'], 'not Gemini, which gave nothing');
  assert.deepEqual(await run(PROVIDERS), ['gemini'], 'otherwise the usual order');
});

test('a team says when only part of it answered', () => {
  const seated = { summary: 'Red team: Claude, Codex, Gemini', notes: ['They look for faults.'] };
  const fan = { results: [{ seatLabel: 'Codex' }], failures: [{ id: 'claude' }, { id: 'gemini' }] };
  assert.match(withTeam(seated, 'card', fan), /Only 1 of 3 answered \(Codex\), so this isn't the whole team's view\./);
  assert.doesNotMatch(withTeam(seated, 'card', { results: [{}, {}, {}], failures: [] }), /answered/);
  assert.doesNotMatch(withTeam(seated, 'preview'), /answered/);
});

test('an AI that stalls while comparing does not use up the turn of the next one', async (t) => {
  const runsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-turns-'));
  t.after(() => fs.rmSync(runsDir, { recursive: true, force: true }));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const tried = [], review = (p) => ({ id: p, provider: p, seatLabel: p, model: 'mock', parsed: { verdict: 'Yes', recommended_action: 'Do it', key_points: [], bugs_or_risks: [], missing_context: [] } });
  const stuck = (_p, { signal }) => new Promise((_, reject) => { tried.push('gemini'); signal.addEventListener('abort', () => reject(new Error('too long'))); });
  const does = async () => { tried.push('codex'); return { provider: 'Codex', model: 'mock', parsed: { do_first: 'Do it', agree: [], only_one: [], conflicts: [], missing_context: [] } }; };
  const saved = synthesizeAndSave({ safeQuestion: 'q', manifest: { repoPath: runsDir, estimatedTokens: 10, diffMode: 'none', diffHunks: 0, includedFiles: [] },
    results: [review('gemini'), review('codex')], failures: [], totalDurationMs: 1, allowedProviders: ['gemini', 'codex'], customCallers: { gemini: stuck, codex: does }, workspacePath: runsDir, runsDir });
  await flush();
  t.mock.timers.tick(99_000); // Gemini needed 75s for a real one: work that is nearly done is not thrown away
  await flush();
  assert.deepEqual(tried, ['gemini']);
  t.mock.timers.tick(1_000);
  const run = (await saved).run || (await saved);
  assert.deepEqual(tried, ['gemini', 'codex']);
  assert.match(JSON.stringify(run.judgeModel || run), /Codex \(mock\)/);
});

test('an AI that compares alone has all of the time, because nobody else is waiting for a turn', async (t) => {
  const runsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-turns-'));
  t.after(() => fs.rmSync(runsDir, { recursive: true, force: true }));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let done, cut = false;
  const review = (n) => ({ id: 'gemini', provider: 'gemini', seatLabel: 'Gemini #' + n, model: 'mock', parsed: { verdict: 'Yes', recommended_action: 'Do it', key_points: [], bugs_or_risks: [], missing_context: [] } });
  const slow = (_p, { signal }) => new Promise((resolve) => { signal.addEventListener('abort', () => { cut = true; }); done = () => resolve({ provider: 'Gemini', model: 'mock', parsed: { do_first: 'Do it', agree: [], only_one: [], conflicts: [], missing_context: [] } }); });
  const saved = synthesizeAndSave({ safeQuestion: 'q', manifest: { repoPath: runsDir, estimatedTokens: 10, diffMode: 'none', diffHunks: 0, includedFiles: [] },
    results: [review(1), review(2)], failures: [], totalDurationMs: 1, allowedProviders: ['gemini'], customCallers: { gemini: slow }, workspacePath: runsDir, runsDir });
  await flush();
  t.mock.timers.tick(170_000);
  assert.equal(cut, false);
  done();
  const run = (await saved).run || (await saved);
  assert.match(JSON.stringify(run), /Gemini \(mock\)/);
});
