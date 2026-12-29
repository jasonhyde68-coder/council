import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const own = fs.mkdtempSync(path.join(os.tmpdir(), 'council-choices-'));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
test.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

const M = await import('../src/plan-models.mjs');
const { savePlanUsage } = await import('../src/plan-usage.mjs');
const { actualRunCost, currentPricing, estimateAskCost, planPays, whoPays } = await import('../src/usage.mjs');
const { memberChoices: choicesFor } = await import('../src/member-choices.mjs');
const { MODEL_CATALOG, renderInteractiveFlightCard } = await import('../src/card-ui.mjs');
const { callClaude, getActiveCooldown, recordProviderCooldown } = await import('../src/providers.mjs');
const { explainMiss, recommendWorker } = await import('../src/synthesizer.mjs');
globalThis.whoPays = whoPays; // in the page it stands beside memberChoices
const page = renderInteractiveFlightCard({ snapshot: { repoName: 'demo', branch: 'main', dirtyFiles: [] } }, {}, []);

// What the apps and OpenRouter really sent on 2026-12-25, shortened
const CLAUDE = {
  account: { subscriptionType: 'Claude Pro', email: 'someone@example.com' },
  models: [
    { value: 'default', resolvedModel: 'claude-opus-5-6', displayName: 'Default (recommended)' },
    { value: 'opus', resolvedModel: 'claude-opus-5-6', displayName: 'Opus 5.6', description: 'For complex work and everyday tasks' },
    { value: 'fable', resolvedModel: 'claude-fable-5-2', displayName: 'Fable 5.2', description: 'For your toughest challenges' },
    { value: 'haiku', resolvedModel: 'claude-haiku-5-5', displayName: 'Haiku 5.5', description: 'Fastest for quick answers' },
    { value: 'claude-fable-5-1', resolvedModel: 'claude-fable-5-1', displayName: 'Fable 5.1', overflow: true },
  ],
};
const AGY = 'Fetching available models...\ngemini-4-neon-high\tGemini Neon (High)\ngemini-4-neon-low\tGemini Neon (Low)\ngemini-helium-high\tGemini Helium (High)\ngemini-pro-orchestrator\tOrchestrator (Carbon)\nclaude-opus-5-5-low\tClaude Opus 5.5 (Low)\nclaude-opus-5-5-medium\tClaude Opus 5.5 (Medium)\n';
const row = (id, name, prompt, completion, created, out = ['text']) => ({ id, name, created, pricing: { prompt, completion }, architecture: { output_modalities: out } });
const SHOP = { data: [
  row('deepseek/deepseek-v4.1-flash', 'DeepSeek: DeepSeek V4.1 Flash', '0.00000002', '0.0000001', 30),
  row('deepseek/deepseek-v4.1-flash:batch', 'DeepSeek: DeepSeek V4.1 Flash (batch)', '0.00000001', '0.00000005', 40),
  row('deepseek/deepseek-old', 'DeepSeek: DeepSeek Old', '0.000001', '0.000002', 10),
  row('qwen/qwen4-35b-a3b', 'Qwen: Qwen4 35B A3B', '0.00000002', '0.00000015', 50),
  row('qwen/qwen4-max', 'Qwen: Qwen4 Max', '0.0000014', '0.0000043', 20),
  row('some/painter', 'Some: Painter', '0.000001', '0.000002', 60, ['image']),
  row('some/router', 'Some: Router', '-1', '-1', 60),
] };
const claude = (more = {}) => ({ ready: true, cliAvailable: true, cliSignedIn: true, billingType: 'plan', apiAvailable: false, usualModel: 'claude-opus-5-6', planName: 'Claude Pro', planModels: M.readClaudeModels(CLAUDE).models, ...more });
const names = (items) => items.map((i) => i.name);

test('each app names its own plan and models, and nothing personal is kept', () => {
  const said = M.readClaudeModels(CLAUDE);
  assert.deepEqual([said.plan, said.usual, names(said.models)], ['Claude Pro', 'claude-opus-5-6', ['Opus 5.6', 'Fable 5.2', 'Haiku 5.5', 'Fable 5.1']]);
  assert.ok(!JSON.stringify(said).includes('example.com'));
  const codex = M.readCodexModels({ data: [{ id: 'gpt-6.3-astra', displayName: 'GPT-6.3-Astra', description: 'Our most capable model.' }, { id: 'gpt-6-sol', displayName: 'GPT-6-Sol', description: 'Legacy model.' }, { id: 'x', hidden: true }] }, { account: { planType: 'plus', email: 'someone@example.com' } });
  assert.deepEqual([codex.plan, names(codex.models), codex.models.map((m) => m.older)], ['ChatGPT Plus', ['GPT-6.3 Astra', 'GPT-6 Sol'], [false, true]]);
  assert.deepEqual(M.readAntigravityModels(AGY).models.map((m) => [m.id, m.name, m.older]), [
    ['gemini-4-neon', 'Gemini 4 Neon', false], ['gemini-helium', 'Gemini Helium', false],
    ['gemini-pro-orchestrator', 'Orchestrator (Carbon)', true], ['claude-opus-5-5-medium', 'Claude Opus 5.5', true]], 'once each, not once per thinking level');
  for (const nothing of [M.readClaudeModels({}), M.readCodexModels({ error: 1 }), M.readAntigravityModels('Please sign in'), M.readOpenRouterModels({})]) assert.equal(nothing, null);
});

test('when the Claude app only says "Opus", people still see which one', (t) => {
  t.after(() => fs.rmSync(path.join(process.env.COUNCIL_HOME, 'plan-models.json'), { force: true }));
  M.savePlanModels('claude', M.readClaudeModels({ models: [ // as it said it on 2026-12-27
    { value: 'default', resolvedModel: 'claude-opus-5-6', displayName: 'Default (recommended)' },
    { value: 'opus', resolvedModel: 'claude-opus-5-6', displayName: 'Opus', description: 'Opus 5.6 · For complex work and everyday tasks' },
    { value: 'haiku', resolvedModel: 'claude-haiku-5-5-20261001', displayName: 'Haiku', description: 'Haiku 5.5 · Fastest for quick answers' },
    { value: 'sonnet', resolvedModel: 'claude-sonnet-6', displayName: 'Sonnet' },
    { value: 'fable', displayName: 'Fable' },
  ] }));
  const { planModels } = M.getPlanModels().claude;
  assert.deepEqual(planModels.map((m) => [m.name, m.about]), [['Opus 5.6', 'For complex work and everyday tasks'], ['Haiku 5.5', 'Fastest for quick answers'], ['Sonnet 6', ''], ['Fable', '']], 'and no version is made up');
  const js = page.slice(page.indexOf('function niceModel('), page.indexOf('function yesIsNext('));
  const label = (model) => new Function('state', 'onPlan', 'say', 'isGuided', js + '; return formatChairLabels;')({ catalog: MODEL_CATALOG, providers: { claude: { planModels } } }, () => true, (words) => words, () => true)({ provider: 'claude', model }).modelLabel;
  assert.deepEqual(['claude-cli:opus', 'claude-cli:claude-opus-5-6', 'claude-cli:haiku', 'claude-cli:fable'].map(label), ['Opus 5.6', 'Opus 5.6', 'Haiku 5.5', 'Fable · version unconfirmed']);
  const job = (do_first) => recommendWorker({ allowedProviders: ['claude'], synthesis: { do_first } }).name;
  assert.deepEqual([job('Fix how refunds reach the payment provider.'), job('Fix the label on the button.')], ['Claude Opus 5.6', 'Claude Sonnet 6'], 'who does the work is just as exact');
});

test('OpenRouter: only models that write, at their real price, with the newest all-round one of each maker first', () => {
  const { models } = M.readOpenRouterModels(SHOP);
  assert.deepEqual(models.map((m) => m.id), ['deepseek/deepseek-v4.1-flash', 'deepseek/deepseek-old', 'qwen/qwen4-35b-a3b', 'qwen/qwen4-max']);
  assert.deepEqual([models[3].name, models[3].maker, models[3].input, models[3].output], ['Qwen4 Max', 'Qwen', 1.4, 4.3]);
  assert.deepEqual(M.openRouterPicks(models).map((m) => m.id), ['deepseek/deepseek-v4.1-flash', 'qwen/qwen4-max']);
  M.savePlanModels('openrouter', { models });
  assert.deepEqual(Object.keys(M.openRouterPrices(['qwen/qwen4-max', 'unknown/one'])), ['qwen/qwen4-max']);
});

test('Fable is only free on plans that include it, and nothing is promised while the plan is unknown', () => {
  const pays = (planName, model = 'claude-cli:claude-fable-5-2') => whoPays(model, 'claude', { billingType: 'plan', planName });
  assert.deepEqual(['Claude Max', 'Claude Ultra', 'Claude Pro', 'Claude Team', ''].map((p) => pays(p)), ['plan', 'plan', 'credits', 'credits', 'credits']);
  assert.equal(pays('Claude Pro', 'claude-cli:fable'), 'credits', 'also by its short name');
  assert.equal(pays('Claude Pro', 'claude-cli:claude-opus-5-6'), 'plan');
  assert.equal(whoPays('anthropic/claude-fable-5.2', 'claude', { billingType: 'plan', apiAvailable: true }), 'key');
  assert.equal(planPays('claude-cli:fable', 'claude', { planName: 'Claude Pro' }), false);

  const pro = choicesFor('claude', claude(), MODEL_CATALOG);
  assert.deepEqual([pro.plan, names(pro.covered), names(pro.extra), names(pro.more)], ['Claude Pro', ['Auto', 'Opus 5.6', 'Haiku 5.5'], ['Fable 5.2'], ['Fable 5.1']]);
  assert.deepEqual([pro.extra[0].tag, pro.extra[0].note, pro.covered[0].note], ['Credits', 'Not in Claude Pro. Uses paid usage credits.', 'Picked for you. Now: Opus 5.6']);
  const max = choicesFor('claude', claude({ planName: 'Claude Max' }), MODEL_CATALOG);
  assert.ok(names(max.covered).includes('Fable 5.2') && !max.extra.length);
  const unknown = choicesFor('claude', claude({ planName: '', planModels: [] }), MODEL_CATALOG);
  assert.ok(!names(unknown.covered).some((n) => /Fable/.test(n)) && unknown.extra.some((i) => /Only Claude Max and Ultra/.test(i.note)), 'the built-in list says so too');
});

test('every connection splits into covered and extra, and what costs extra says how much', () => {
  const price = (model) => `PRICE ${model}`;
  const withKey = choicesFor('claude', claude({ apiAvailable: true, keyFrom: 'OpenRouter' }), MODEL_CATALOG, price);
  assert.ok(withKey.extra.some((i) => i.tag === 'API' && i.note === 'PRICE anthropic/claude-opus-5.6, with your OpenRouter key'));
  assert.ok(withKey.covered.every((i) => /^claude-cli/.test(i.value)) && withKey.extra.filter((i) => i.tag === 'API').every((i) => !/-cli/.test(i.value)));
  const router = choicesFor('openrouter', { ready: true, planModels: M.readOpenRouterModels(SHOP).models }, MODEL_CATALOG, price);
  assert.ok(!router.covered.length && router.extra[0].note === 'DeepSeek · PRICE deepseek/deepseek-v4.1-flash');
  assert.deepEqual(choicesFor('gemini', { cliAvailable: true, planModels: [] }, MODEL_CATALOG).covered.map((i) => i.name), ['Auto', 'Gemini 4 Neon', 'Gemini 4 Carbon', 'Gemini Helium', 'Gemini 4 Hydrogen', 'Gemini Pro Orchestrator Neon']);
  assert.equal(choicesFor('cursor', { cliAvailable: true }, MODEL_CATALOG).covered.length, 1);
  assert.equal(choicesFor('custom', { ready: true, model: 'qwen' }, MODEL_CATALOG).extra[0].value, 'qwen');
  assert.ok(MODEL_CATALOG.every((m) => !/alias|haiku-4|o4-mini/i.test(m.value + m.label)), 'no doubles and no old models in the built-in list');
});

test('a member on paid credits is never counted as free, before or after', () => {
  const seats = [{ provider: 'claude', model: 'claude-cli:claude-fable-5-2', onPlan: false, onCredits: true }, { provider: 'gemini', model: 'gemini-cli', onPlan: true }];
  const { label } = estimateAskCost({ seats, pricing: currentPricing(), compareModels: { gemini: 'gemini-cli' } });
  assert.match(label, /Claude uses paid credits/);
  assert.doesNotMatch(label, /no extra charge|not known/);
  const fable = { model: 'claude-cli:claude-fable-5-2', billing: 'credits', usage: { costUsd: 0.11 } };
  assert.equal(actualRunCost([fable, { model: 'gemini-cli', billing: 'subscription' }]).usd, 0.11);
});

test('what is left on OpenRouter is asked with any key, and warns in steps', async () => {
  const answers = (table) => async (url, { headers }) => {
    assert.equal(headers.authorization, 'Bearer KEY');
    const data = table[url.split('/').pop()];
    return { ok: Boolean(data), json: async () => ({ data }) };
  };
  assert.deepEqual(await M.askOpenRouterBalance('KEY', { fetchImpl: answers({ credits: { total_credits: 16, total_usage: 12.35 } }) }), { left: 3.6500000000000004, of: 'account' });
  assert.deepEqual(await M.askOpenRouterBalance('KEY', { fetchImpl: answers({ key: { limit_remaining: 1.5 } }) }), { left: 1.5, of: 'key' }, 'a key that may not see the account knows its own limit');
  assert.equal(await M.askOpenRouterBalance('KEY', { fetchImpl: answers({ key: { limit_remaining: null } }) }), null, 'no number is made up');

  const now = new Date('2026-12-25T21:00:00Z');
  const says = (left, at = now) => M.describeBalance({ left, of: 'account', at: at.toISOString() }, now);
  assert.deepEqual([3.659, 1.99, 0.49, 0, -0.2].map((left) => [says(left).left, says(left).low]), [[3.65, 0], [1.99, 1], [0.49, 2], [0, 3], [0, 3]], 'never more than there is');
  assert.ok(says(3, new Date('2026-12-25T20:00:00Z')).seenLabel, 'an old number says when it was seen');
  assert.equal(M.describeBalance(undefined, now), null);

  await M.refreshPlanModels({ openrouterKey: 'KEY' }, { fetchImpl: async (url) => ({ ok: true, json: async () => (url.endsWith('models') ? SHOP : { data: { total_credits: 5, total_usage: 1 } }) }) });
  assert.equal(M.getPlanModels().openrouter.balance.left, 4);
  assert.ok(!fs.readFileSync(path.join(process.env.COUNCIL_HOME, 'plan-models.json'), 'utf8').includes('KEY'), 'the key is not written down');
});

test('a low balance shows on the member it pays for, with both ways out', () => {
  const js = page.slice(page.indexOf('function paidBy('), page.indexOf('/** Each choice says how long it takes'));
  const run = (state) => new Function('state', 'whoPays', 'say', `${js}; return { creditLeft, runningLow, planReady };`)(state, whoPays, (words, plain) => plain ?? words);
  const state = {
    seats: [{ provider: 'claude', model: 'anthropic/claude-opus-5.6' }, { provider: 'openrouter', model: 'x/y' }, { provider: 'claude', model: 'claude-cli' }],
    providers: { claude: { billingType: 'plan', apiAvailable: true, keyFrom: 'OpenRouter', cliSignedIn: true, ready: true }, codex: { cliSignedIn: true, ready: true }, openrouter: { balance: { left: 0.45, low: 2 } } },
  };
  assert.deepEqual(state.seats.map((s) => run(state).creditLeft(s)?.left ?? null), [0.45, 0.45, null]);
  assert.deepEqual(run(state).runningLow(), [{ id: 'money', step: 2, words: 'OpenRouter: only $0.45 left' }], 'said once, however many it pays for');
  assert.deepEqual([run(state).planReady(state.seats[0]), run(state).planReady(state.seats[1])], ['claude', 'codex'], 'its own plan first, else one not at the table yet');
  state.providers.openrouter.balance = { left: 3.65, low: 0 };
  assert.deepEqual(run(state).runningLow(), []);
  assert.match(page, /'Add credits ↗'[^\n]*\n?[^\n]*'Use my plan instead', useMyPlan/);
});

test('no screen of the picker ends without a button', () => {
  const js = page.slice(page.indexOf('  function address() {'), page.indexOf('  /** Any other model, by its exact name. */'));
  const ways = js.split(/nextStep\(|keySpace\(/).slice(1); // the space for a key has its own Save
  assert.ok(ways.length >= 7); // the line of a sign-in brings its own buttons: test/sign-in.test.mjs
  for (const way of ways) assert.match(way.slice(0, 900), /\[/, way.slice(0, 80));
  const ends = js.split(/\n\s+(?:return )?done\(\);/).slice(0, -1);
  assert.ok(ends.length >= 8);
  for (const end of ends) assert.match(end.split('\n').slice(-1)[0], /(leave|foot)\(/, 'and every one can go back');
});

test('an old "limit reached" ends when the app says there is room again', () => {
  const limit = { resetAtIso: new Date(Date.now() + 86400000).toISOString(), resetLabel: 'tomorrow', resetKnown: true, reason: 'Codex CLI failed (1): You have hit your usage limit' };
  const plan = (left, blocked = false) => ({ session: { left: 100, resetAt: null }, week: { left, resetAt: null }, blocked });
  recordProviderCooldown('codex', limit);
  savePlanUsage('codex', plan(0, true), new Date(Date.now() + 1000));
  assert.ok(getActiveCooldown('codex'), 'still empty');
  savePlanUsage('codex', plan(100), new Date(Date.now() + 2000));
  assert.equal(getActiveCooldown('codex'), null, 'topped up early');
  recordProviderCooldown('codex', { ...limit, reason: 'OpenAI HTTP 429' });
  assert.ok(getActiveCooldown('codex'), 'a plan says nothing about a key');
});

test('a Fable answer says what it cost, and running out of credits does not take Claude off the table', async () => {
  const dir = fs.mkdtempSync(path.join(own, 'app-'));
  const app = path.join(dir, 'claude.mjs');
  fs.writeFileSync(app, `let q = ''; process.stdin.on('data', (d) => (q += d)).on('end', () => { const out = q.includes('EMPTY');
    console.log(JSON.stringify({ type: 'rate_limit_event', rate_limit_info: { status: out ? 'rejected' : 'allowed', unifiedWindows: { seven_day: { utilization: out ? 1 : 0.1, resetsAt: ${Math.round(Date.now() / 1000) + 9000} } } } }));
    console.log(JSON.stringify({ type: 'result', is_error: out, total_cost_usd: 0.11, result: out ? 'You need usage credits for this model' : '{"verdict":"Fine"}' })); });`);
  if (process.platform === 'win32') fs.writeFileSync(path.join(dir, 'claude.cmd'), `@"${process.execPath}" "${app}" %*\r\n`);
  else fs.writeFileSync(path.join(dir, 'claude'), `#!/bin/sh\nexec "${process.execPath}" "${app}" "$@"\n`, { mode: 0o755 });
  const before = process.env.PATH;
  process.env.PATH = dir + path.delimiter + before;
  try {
    const paid = await callClaude('q', { modelOverride: 'claude-cli:claude-fable-5-2' });
    assert.deepEqual([paid.billing, paid.usage], ['credits', { costUsd: 0.11 }]);
    const covered = await callClaude('q', { modelOverride: 'claude-cli:claude-opus-5-6' });
    assert.deepEqual([covered.billing, covered.usage], ['subscription', null]);
    const error = await callClaude('EMPTY', { modelOverride: 'claude-cli:claude-fable-5-2' }).catch((e) => e);
    assert.equal(getActiveCooldown('claude'), null);
    const miss = explainMiss({ id: 'claude', error: error.message });
    assert.deepEqual([miss.fix, miss.actionUrl], ['credit', 'https://claude.ai/settings/usage']);
    assert.equal(explainMiss({ id: 'claude', error: 'OpenRouter Claude HTTP 402: no credits' }).actionUrl, 'https://openrouter.ai/settings/credits');
  } finally {
    process.env.PATH = before;
  }
});

test('the members someone chose in Council answer in every chat, and an older session does not change that', async () => {
  const { chosenMembers, resolveAskPreflight, sessionIsOld, whoMayAnswer } = await import('../src/workspace.mjs');
  const plan = { ready: true, cliAvailable: true, cliSignedIn: true, billingType: 'plan' }, key = { ready: true, apiAvailable: true, billingType: 'api' };
  const providers = { claude: plan, codex: plan, gemini: key, openrouter: key };
  const mine = [{ provider: 'claude', model: 'mine' }, { provider: 'openrouter', model: 'x-ai/grok-4.7' }], theirs = [{ provider: 'codex', model: 'theirs' }, { provider: 'gemini', model: 'theirs' }];
  const now = Date.now(), ago = (days) => new Date(now - days * 864e5).toISOString(), three = ['claude', 'codex', 'gemini'];
  const ask = (task, more = {}) => resolveAskPreflight({ state: { task }, providers, preferredSeats: mine, preferredSeatsAt: ago(1), ...more });
  const models = (r) => r.activeSeats.map((s) => s.model);

  const old = { startedAt: ago(5), seats: theirs, allowedProviders: three }; // written before a session noted who chose what
  assert.equal(sessionIsOld({ task: old }), true);
  assert.equal(sessionIsOld({ task: old, latestHandoff: { timestamp: ago(0) } }), false, 'work was handed over in it today');
  assert.equal(sessionIsOld({ task: { ...old, taskBranch: 'council/x' }, snapshot: { branch: 'council/x' } }), false, 'its own branch is open');
  for (const task of [undefined, old, { ...old, seatsChosen: true }]) assert.deepEqual(models(ask(task)), ['mine', 'x-ai/grok-4.7']);

  const today = { ...old, startedAt: ago(0), seatsChosen: true, providersChosen: false };
  assert.deepEqual(models(ask(today)), ['theirs', 'theirs'], 'today it was started with members of its own');
  assert.deepEqual(chosenMembers({ state: { task: today }, preferredSeats: mine, preferredSeatsAt: new Date(now + 1000).toISOString() }), mine, 'a choice made after that counts');

  const limited = { ...old, startedAt: ago(0), providersChosen: true, allowedProviders: ['claude'] };
  assert.deepEqual(whoMayAnswer(limited, mine), ['claude'], 'a limit somebody set stays');
  assert.deepEqual(models(ask(limited)), ['mine']);
  assert.deepEqual(ask(limited).leftOut, ['openrouter'], 'and it is said who was not asked');
  assert.throws(() => ask(limited, { requestedModels: ['openrouter'] }), /authorization denied/i, 'an AI app cannot add one');
  assert.deepEqual(whoMayAnswer({ ...old, allowedProviders: ['claude', 'codex'] }, mine), ['claude', 'codex'], 'an older limit that is not the usual three was set by someone');
  assert.equal(ask({ ...old, allowedProviders: [] }).code, 'offline');
});
