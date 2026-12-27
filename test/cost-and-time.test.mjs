import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createContext, runInContext } from 'node:vm';

process.env.TZ = 'America/New_York';
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-cost-'));
process.env.COUNCIL_HOME = home;

const { askTime, currentPricing, estimateAskCost, getUsageSummary, planPays, recordProviderUsage } = await import('../src/usage.mjs');
const { askCost, defaultModels } = await import('../src/providers.mjs');
const { soundsLikeDesign } = await import('../src/design-taste.mjs');
const { renderInteractiveFlightCard } = await import('../src/card-ui.mjs');
const { synthesizeAndSave } = await import('../src/synthesizer.mjs');
const { prepareReconvenePreview } = await import('../src/reconvene.mjs');
const { buildContextPacket, findWork } = await import('../src/context.mjs');
const { ideaCast } = await import('../src/ideas.mjs');

test.after(() => fs.rmSync(home, { recursive: true, force: true }));

const SONNET = 'anthropic/claude-sonnet-5.6';
const FLASH = 'gemini-3.8-flash';
/** Signed in, and no key: everything goes through the plan. */
const planOnly = {
  claude: { ready: true, billingType: 'plan', cliAvailable: true, cliSignedIn: true, apiAvailable: false, model: 'claude-cli' },
  gemini: { ready: true, billingType: 'plan', cliAvailable: true, cliSignedIn: true, apiAvailable: false, model: 'gemini-cli' },
};
/** Signed in, with a key as well: a member set to a key's model is charged to the key. */
const planAndKey = {
  claude: { ...planOnly.claude, apiAvailable: true },
  gemini: { ...planOnly.gemini, apiAvailable: true },
};
const table = [{ provider: 'claude', model: SONNET }, { provider: 'gemini', model: FLASH }];

test('a plan pays only when the call really goes through the plan', () => {
  assert.equal(planPays('claude-cli:opus', 'claude', planAndKey.claude), true, 'a plan model');
  assert.equal(planPays(SONNET, 'claude', planOnly.claude), true, 'no key, so the signed-in app answers');
  assert.equal(planPays(SONNET, 'claude', planAndKey.claude), false, 'there is a key, and the key is charged');
  assert.equal(planPays('', 'claude', planAndKey.claude), true, 'no model picked: a plan goes first');
  assert.equal(planPays('', 'claude', { billingType: 'api', apiAvailable: true }), false);
  assert.equal(planPays('deepseek/deepseek-r1', 'openrouter', { billingType: 'api' }), false);
  assert.deepEqual(defaultModels({ claude: planAndKey.claude, codex: { billingType: 'plan', model: 'ChatGPT app default' }, gemini: { billingType: 'api', model: 'gemini-4-neon (fallback: gemini-3.8-flash)' } }),
    { claude: 'claude-cli', codex: 'codex-cli', gemini: 'gemini-4-neon' });
});

test('the cost before sending: nothing on plans, and a real price as soon as a key is charged', () => {
  const free = askCost({ seats: table, providers: planOnly, packetTokens: 9000 });
  assert.deepEqual([free.usd, free.label], [0, 'Claude and Gemini use your plans, no extra charge']);
  const paid = askCost({ seats: table, providers: planAndKey, packetTokens: 9000 });
  assert.ok(paid.usd > 0.05, 'nine thousand tokens of code are not free');
  assert.match(paid.label, /^about \$0\.\d\d · comparing uses your Gemini plan$/, 'not "Gemini uses your plan": its answer is charged');
  const mixed = askCost({ seats: [table[0], { provider: 'gemini', model: 'gemini-cli' }], providers: planAndKey });
  assert.match(mixed.label, /^about \$0\.\d\d · Gemini uses your plan$/);
  assert.equal(estimateAskCost({ seats: ['claude', 'codex', 'gemini'].map((p) => ({ provider: p, model: p + '-cli' })), pricing: currentPricing() }).label, 'Claude, Codex and Gemini use your plans, no extra charge');
});

test('ideas: a member whose key would be charged is not picked as a free one', () => {
  const want = 'How do I launch my new business and find customers?';
  const pick = (providers) => ideaCast({ want, seats: table, providers, pricing: currentPricing() }).cast.map((m) => m.onPlan);
  assert.deepEqual(pick(planOnly), [true, true]);
  assert.deepEqual(pick(planAndKey), [false, false]);
});

test('the time is up to 1 or 2 minutes, by what is picked and who is asked', () => {
  const keys = table.map((s) => ({ ...s, onPlan: false }));
  const plans = table.map((s) => ({ ...s, onPlan: true }));
  assert.equal(askTime({ seats: keys, level: 'low' }), 'up to 1 min');
  assert.equal(askTime({ seats: keys }), 'up to 2 min');
  assert.equal(askTime({ seats: keys, level: 'high' }), 'up to 2 min');
  assert.equal(askTime({ seats: plans, level: 'low' }), 'up to 1 min', 'the apps are told to think less: whole reviews took 34 to 37 seconds');
  assert.equal(askTime({ seats: plans }), 'up to 2 min');
  assert.equal(askTime({ seats: plans.slice(1) }), 'up to 1 min', 'one answer needs no comparing');
});

/** The page's own functions, with a stand-in for the page around them. */
function page({ providers, detailLevel, ...more }) {
  const script = renderInteractiveFlightCard().split('<script>')[1].split('</script>')[0];
  const part = (from, to) => script.slice(script.indexOf(from), script.indexOf(to, script.indexOf(from)));
  const els = {};
  const el = (id) => (els[id] ||= { style: {}, textContent: '' });
  const ctx = createContext({
    document: { getElementById: el, querySelector: (q) => el(q.match(/value="(\w+)"/)[1]) },
    previousRecommendation: () => '', soundsLikeDesign,
    state: { scope: 'repo', objective: '', seats: table, catalog: [], providers, detailLevel, pricing: currentPricing(), compareModels: defaultModels(providers), ...more },
  });
  runInContext([part('const PLAIN_WORDS =', '// The words that are part of the page itself'), part('function computeEnsembleDepth(', 'function pickModelsForConnectedProviders(')].join('\n'), ctx);
  runInContext('renderDepthTimes(); renderAskCost();', ctx);
  return { times: ['light', 'balanced', 'heavy'].map((t) => els[t].textContent), cost: els.estMeta.textContent };
}

test('a question about a design says that the guide goes along, and that is in the price', () => {
  const objective = 'Redesign the menu of my cafe';
  assert.equal(page({ providers: planOnly, detailLevel: 'plain', objective }).cost, 'Covered by your plans, no extra charge · Design guide included');
  assert.doesNotMatch(page({ providers: planOnly, detailLevel: 'plain', objective: 'Is this safe?' }).cost, /guide/);
});

test('both views show the same facts in their own words', () => {
  assert.deepEqual(page({ providers: planOnly, detailLevel: 'technical' }), {
    times: ['Fast (up to 1 min)', 'Balanced (up to 2 min)', 'Deep (up to 2 min)'], cost: 'All seats in your plan · Read-only',
  });
  const guided = page({ providers: planAndKey, detailLevel: 'plain' });
  assert.deepEqual(guided.times, ['Quick (up to 1 min)', 'Normal (up to 2 min)', 'Think hard (up to 2 min)']);
  assert.match(guided.cost, /^Cost: about \$0\.\d\d$/);
});

test('the cost on the first screen already counts the code that goes along', () => {
  const work = { branch: 'x', edited: ['a.mjs'], editedTokens: 8000, fresh: [], commits: 0, back: 3 };
  const usd = (more) => Number(page({ providers: planAndKey, detailLevel: 'technical', work, workAlong: null, ...more }).cost.match(/\$([\d.]+)/)[1]);
  const alone = usd({ objective: 'Which name is nicer?' });
  assert.ok(usd({ objective: 'Is this safe to merge?' }) > alone * 1.8);
  assert.equal(usd({ objective: 'Is this safe to merge?', workAlong: false }), alone, 'left out, so not paid for');
});

test('the size of the work is guessed close to what is really sent, moved files included', async (t) => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'council-size-'));
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: repo, stdio: 'ignore', windowsHide: true });
  const lines = (word, n) => Array.from({ length: n }, (_, i) => `export const ${word}${i} = (value) => value * ${i} + base; // ${word} number ${i} of the list we keep`).join('\n') + '\n';
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  git('config', 'core.autocrlf', 'false');
  fs.writeFileSync(path.join(repo, 'old name.mjs'), lines('old', 60));
  git('add', '-A');
  git('commit', '-qm', 'start');
  git('mv', 'old name.mjs', 'new name.mjs');
  fs.writeFileSync(path.join(repo, 'more.mjs'), lines('more', 200));
  git('add', '-A');
  const work = await findWork(repo);
  assert.deepEqual(work.edited.sort(), ['more.mjs', 'new name.mjs']);
  const sent = buildContextPacket({ question: 'ok?', repoPath: repo, diffMode: 'head' }).manifest.estimatedTokens;
  assert.ok(work.editedTokens > sent * 0.6 && work.editedTokens < sent * 1.6, `${work.editedTokens} guessed, ${sent} sent`);
});

const answer = (provider, model, verdict) => ({
  id: provider.toLowerCase(), provider, model, durationMs: 40,
  parsed: { verdict, key_reasons: ['a'], bugs_or_risks: [{ severity: 'medium', location: 'a.mjs:1', issue: verdict }], missing_context: [], recommended_action: 'Fix it', confidence: 0.8 },
});

test('the time of a review counts the comparing, and a second round on plans costs nothing', async () => {
  const slow = async () => {
    await new Promise((done) => setTimeout(done, 300));
    return { provider: 'Gemini', model: 'gemini-cli', billing: 'subscription', parsed: { do_first: 'Fix it', agree: [], only_one: [], missing_context: [],
      conflicts: [{ topic: 'Ship?', positions: [{ reviewer: 'Reviewer A', stance: 'yes' }, { reviewer: 'Reviewer B', stance: 'no' }], settle_check: 'Run it' }] } };
  };
  const runsDir = path.join(home, 'runs');
  const saved = await synthesizeAndSave({
    safeQuestion: 'Ship?', manifest: { estimatedTokens: 10, includedFiles: [] }, results: [answer('Claude', 'claude-cli', 'Yes'), answer('Gemini', 'gemini-cli', 'No')],
    failures: [], totalDurationMs: 40, allowedProviders: ['claude', 'gemini'], workspacePath: home, runsDir, customCallers: { gemini: slow, claude: slow },
  });
  assert.ok(saved.totalDurationMs >= 330, `40 ms of answers and 300 of comparing, not ${saved.totalDurationMs}`);
  assert.equal(JSON.parse(fs.readFileSync(path.join(saved.runDir, 'run.json'), 'utf8')).totalDurationMs, saved.totalDurationMs);
  const again = prepareReconvenePreview({ runId: saved.runId, runsDir });
  assert.equal(again.eligible, true);
  assert.equal(again.estimatedCostLabel, 'Claude and Gemini use your plans, no extra charge');
  assert.equal(again.estimate.usd, 0);
});

test('"today" is the person\'s own day, so the total does not start over in the evening', () => {
  const evening = new Date('2026-12-26T01:30:00Z'); // half past eight in New York, already tomorrow in London
  recordProviderUsage({ provider: 'claude', model: SONNET, promptTokens: 1000, completionTokens: 1000, now: new Date('2026-12-25T15:00:00Z') });
  recordProviderUsage({ provider: 'claude', model: SONNET, promptTokens: 1000, completionTokens: 1000, now: evening });
  const seen = getUsageSummary(null, evening);
  assert.deepEqual([seen.date, seen.today.calls], ['2026-12-25', 2]);
});
