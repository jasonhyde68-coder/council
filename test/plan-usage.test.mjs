import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const own = fs.mkdtempSync(path.join(os.tmpdir(), 'council-usage-'));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
test.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

const U = await import('../src/plan-usage.mjs');
const { callClaude, callGemini } = await import('../src/providers.mjs');
const { MODEL_CATALOG, renderInteractiveFlightCard } = await import('../src/card-ui.mjs');
const page = renderInteractiveFlightCard({ snapshot: { repoName: 'demo', branch: 'main', dirtyFiles: [] } }, {}, []);

const NOW = new Date('2026-12-25T21:00:00Z');
const at = (iso) => Date.parse(iso) / 1000;

// What the three apps really sent on 2026-12-25
const ANTIGRAVITY = [
  'Gemini Models\tWeekly Limit Remaining\t56%\t2026-12-31T15:13:51Z',
  'Gemini Models\tFive Hour Limit Remaining\t99%\t2026-12-26T02:19:06Z',
  'Claude and GPT models\tWeekly Limit Remaining\t12%\t',
].join('\n');
const CODEX = {
  ordinaryUsageAllowed: false,
  rateLimits: {
    primary: { usedPercent: 0, windowDurationMins: 300, resetsAt: at('2026-12-26T02:24:57Z') },
    secondary: { usedPercent: 100, windowDurationMins: 10080, resetsAt: at('2026-12-26T23:36:20Z') },
    credits: { hasCredits: false, unlimited: false, balance: '0' },
    rateLimitReachedType: 'rate_limit_reached',
  },
};
const CLAUDE = {
  status: 'allowed',
  unifiedWindows: {
    five_hour: { utilization: 0.03, resetsAt: at('2026-12-26T01:50:00Z') },
    seven_day: { utilization: 0.02, resetsAt: at('2026-12-26T02:00:00Z') },
  },
};
const saved = (plan, when = NOW) => ({ ...plan, at: when.toISOString() });

test('what is left is read from all three apps, for now and for the week', () => {
  const left = (plan) => [plan.session?.left, plan.week?.left];
  assert.deepEqual(left(U.readAntigravityUsage(ANTIGRAVITY)), [99, 56], "Antigravity's other models are not Gemini's");
  assert.deepEqual(left(U.readCodexUsage(CODEX)), [100, 0]);
  assert.deepEqual(left(U.readClaudeUsage(CLAUDE)), [97, 98]);

  assert.equal(U.readClaudeUsage({ unifiedWindows: { five_hour: { utilization: 0.998 } } }).session.left, 1, '0 is only for nothing left');
  assert.equal(U.readClaudeUsage({ rateLimitType: 'seven_day', utilization: 0.9, status: 'allowed_warning' }).week.left, 10);
  for (const nothing of [U.readAntigravityUsage('Please sign in'), U.readCodexUsage({ rateLimits: { primary: null, secondary: null } }), U.readClaudeUsage(undefined), U.readClaudeUsage({ status: 'allowed' })]) {
    assert.equal(nothing, null, 'no number is made up');
  }
});

test('a number is dropped after its reset, says how old it is, and warns when low', () => {
  const plan = U.readClaudeUsage({ status: 'allowed', unifiedWindows: { five_hour: { utilization: 0.85, resetsAt: at('2026-12-25T22:00:00Z') }, seven_day: { utilization: 0.4, resetsAt: at('2026-12-30T22:00:00Z') } } });
  const fresh = U.describePlan(saved(plan), NOW);
  assert.deepEqual([fresh.fiveHourPct, fresh.weeklyPct, fresh.lowLimit, fresh.sessionOverLabel, fresh.seenLabel], [15, 60, 'session', null, null]);
  assert.match(fresh.lowWarning, /^5-hour limit low \(15% left · resets /);

  const later = new Date('2026-12-25T22:30:00Z');
  const old = U.describePlan(saved(plan), later);
  assert.deepEqual([old.fiveHourPct, old.weeklyPct, old.lowWarning], [null, 60, null], 'the 5-hour limit started fresh since');
  assert.ok(old.sessionOverLabel, 'and says since when');
  const low = (session, week) => U.describePlan(saved({ session: session === null ? null : { left: session, resetAt: null }, week: { left: week, resetAt: null } }), NOW).lowLimit;
  assert.deepEqual([low(80, 18), low(80, 5), low(10, 5), low(20, 60), low(21, 6)], [null, 'week', 'week', 'session', null], 'the week only warns when it is nearly gone');
  assert.deepEqual([low(null, 18), low(null, 21)], ['week', null], 'or when it is the only limit an app reports');
  assert.ok(old.seenLabel, 'an old number says when it was seen');
  assert.equal(U.describePlan(saved(plan), new Date('2027-01-02T00:00:00Z')), null, 'nothing true is left to say');
  assert.equal(U.describePlan(undefined, NOW), null);
});

test('a plan that is used up says when it is back, but credits keep it going', () => {
  const codex = U.describePlan(saved(U.readCodexUsage(CODEX)), NOW);
  assert.equal(codex.backAtIso, '2026-12-26T23:36:20.000Z', 'the limit that is empty, not the first to reset');
  const credits = structuredClone(CODEX);
  credits.rateLimits.credits.hasCredits = true;
  assert.equal(U.describePlan(saved(U.readCodexUsage(credits)), NOW).backAtIso, null);
});

test('Antigravity and Codex are asked directly, and an app that cannot answer keeps its last numbers', async () => {
  const codexApp = path.join(own, 'codex-app.mjs');
  fs.writeFileSync(codexApp, `
    import readline from 'node:readline';
    if (process.argv[2] === 'broken') process.exit(1);
    readline.createInterface({ input: process.stdin }).on('line', (line) => {
      const m = JSON.parse(line);
      if (m.method === 'initialize') console.log(JSON.stringify({ id: m.id, result: {} }));
      if (m.method === 'model/list') setTimeout(() => console.log(JSON.stringify({ id: m.id, result: { data: [{ id: 'gpt-6.2-sol', isDefault: false }, { id: 'gpt-6.3-astra', isDefault: true }] } })), process.argv[2] === 'late' ? 50 : 0);
      if (m.method === 'account/rateLimits/read') console.log('not json\\n' + JSON.stringify({ method: 'something/else' }) + '\\n' + JSON.stringify({ id: m.id, result: ${JSON.stringify(CODEX)} }));
    });`);
  const codex = await U.askCodex(process.execPath, { args: [codexApp] });
  assert.deepEqual([codex.week.left, codex.model], [0, 'gpt-6.3-astra'], 'and which model it uses when nobody picks one');
  const late = await U.askCodex(process.execPath, { args: [codexApp,'late'] });
  assert.equal(late.model,'gpt-6.3-astra');
  await assert.rejects(U.askCodex(process.execPath, { args: [codexApp, 'broken'] }));
  const said = await U.askAntigravity(process.execPath, { args: ['-e', `console.log(${JSON.stringify(ANTIGRAVITY)})`] });
  assert.equal(said.week.left, 56);

  const soon = new Date(Date.now() + 3600_000).toISOString();
  U.savePlanUsage('gemini', { session: { left: 40, resetAt: soon }, week: null, blocked: false });
  await U.refreshPlanUsage({ gemini: path.join(own, 'no-such-app') }, { maxAgeMs: 0 });
  assert.equal(U.getPlanUsage().gemini.fiveHourPct, 40);
  const before = U.getPlanUsage().gemini.fetchedAt;
  // An unrecognized response must not clear the prior reading or make it newer.
  const emptyDir = fs.mkdtempSync(path.join(own, 'blank-'));
  const exe = path.join(emptyDir,process.platform === 'win32' ? 'blank.cmd' : 'blank');
  fs.writeFileSync(exe,process.platform === 'win32' ? '@echo unavailable' : '#!/bin/sh\necho unavailable\n',{mode:0o755});
  await U.refreshPlanUsage({gemini:exe},{maxAgeMs:0});
  assert.equal(U.getPlanUsage().gemini.fetchedAt,before);
  U.savePlanUsage('gemini', null);
  assert.equal(U.getPlanUsage().gemini, null, 'an app that reports no limits has none');
});

/** Puts a stand-in for a member's app first on the PATH. It notes how it was started and answers with `script`. */
function standIn(name, script) {
  const dir = fs.mkdtempSync(path.join(own, 'app with space '));
  const file = path.join(dir, 'app.mjs');
  const log = path.join(dir, 'started.jsonl');
  fs.writeFileSync(file, `#!/usr/bin/env node
    import fs from 'node:fs';
    const args = process.argv.slice(2);
    let input = ''; for await (const d of process.stdin) input += d;
    fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ args, input }) + '\\n');
    ${script}`);
  if (process.platform === 'win32') fs.writeFileSync(path.join(dir, `${name}.cmd`), `@"${process.execPath}" "%~dp0app.mjs" %*\r\n`);
  else {
    fs.writeFileSync(path.join(dir, name), `#!/bin/sh\nexec "${process.execPath}" "${file}" "$@"\n`);
    fs.chmodSync(path.join(dir, name), 0o755);
  }
  const before = process.env.PATH;
  process.env.PATH = dir + path.delimiter + before;
  return { starts: () => fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)), remove: () => { process.env.PATH = before; } };
}
const ANSWER = JSON.stringify({ verdict: 'Fine', key_points: [], bugs_or_risks: [], recommended_action: 'Ship it', confidence: 0.8, missing_context: [] });

test('Claude gets the thinking level and none of its tools, and its usage is kept', async () => {
  const limits = structuredClone(CLAUDE);
  for (const w of Object.values(limits.unifiedWindows)) w.resetsAt = Math.round(Date.now() / 1000) + 3600;
  const app = standIn('claude', `
    console.log(JSON.stringify({ type: 'system', subtype: 'init', model: args.includes('--model') ? 'claude-haiku-4-5' : 'claude-opus-5-6' }));
    console.log(JSON.stringify({ type: 'rate_limit_event', rate_limit_info: ${JSON.stringify(limits)} }));
    console.log(JSON.stringify({ type: 'result', is_error: false, result: ${JSON.stringify(ANSWER)} }));`);
  try {
    const res = await callClaude('THE QUESTION', { modelOverride: 'claude-cli', reasoningEffort: 'low' });
    assert.equal(res.parsed.verdict, 'Fine');
    const [{ args, input }] = app.starts();
    assert.equal(args[args.indexOf('--effort') + 1], 'low');
    assert.equal(args[args.indexOf('--tools') + 1], '', 'no tools');
    assert.ok(args.includes('--strict-mcp-config') && input.includes('THE QUESTION') && !args.join(' ').includes('QUESTION'));
    assert.deepEqual([U.getPlanUsage().claude.fiveHourPct, U.getPlanUsage().claude.weeklyPct], [97, 98]);
    await callClaude('q', { modelOverride: 'claude-cli:haiku' });
    assert.equal(U.getUsualModels().claude, 'claude-opus-5-6', 'a model someone picked is not the usual one');
    await assert.rejects(callClaude('x', { modelOverride: 'claude-cli:sonnet & whoami' }), /characters no model uses/);
    assert.equal(app.starts().length, 2, 'and nothing was started for it');
  } finally {
    app.remove();
  }
});

test('an older Claude app without the new switches still answers', async () => {
  const app = standIn('claude', `
    if (args.includes('--tools')) { console.error("error: unknown option '--no-session-persistence'"); process.exitCode = 1; }
    else console.log(${JSON.stringify(ANSWER)});`);
  try {
    assert.equal((await callClaude('q', { modelOverride: 'claude-cli', reasoningEffort: 'low' })).parsed.verdict, 'Fine');
    assert.equal(app.starts().length, 2);
  } finally {
    app.remove();
  }
});

test('Gemini is handed the question directly, with the thinking level, and its own error comes through', async () => {
  const app = standIn('agy', `
    const asked = input ? JSON.parse(input).message.content : '';
    const result = asked.includes('BREAK') ? { status: 'ERROR', response: '', error: 'the model is not there' } : { status: 'SUCCESS', response: ${JSON.stringify(ANSWER)} };
    console.log(JSON.stringify({ event: 'init' })); console.log(JSON.stringify({ event: 'result', result }));`);
  try {
    assert.equal((await callGemini('THE QUESTION', { modelOverride: 'gemini-cli', reasoningEffort: 'low' })).parsed.verdict, 'Fine');
    await callGemini('q', { modelOverride: 'gemini-cli:gemini-4-neon', reasoningEffort: 'high' });
    await assert.rejects(callGemini('BREAK', { modelOverride: 'gemini-cli' }), /the model is not there/);
    const [plain, named] = app.starts();
    assert.equal(plain.args[plain.args.indexOf('--effort') + 1], 'low');
    assert.ok(plain.input.includes('THE QUESTION') && !plain.args.join(' ').includes('QUESTION'));
    assert.equal(named.args[named.args.indexOf('--model') + 1], 'gemini-4-neon-high', 'the level is part of that model name');
    assert.ok(!named.args.includes('--effort'));
  } finally {
    app.remove();
  }
});

test('Gemini accepts every Council tool: each list says what is in it', async () => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(root, 'src', 'server.mjs')], env: { ...process.env }, stderr: 'ignore' }));
  try {
    const { tools } = await client.listTools();
    const untyped = [];
    const walk = (node, where) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'array' && !Object.keys(node.items || {}).length) untyped.push(where);
      for (const [key, value] of Object.entries(node)) walk(value, `${where}.${key}`);
    };
    for (const tool of tools) walk(tool.inputSchema, tool.name);
    assert.ok(tools.length > 5);
    assert.deepEqual(untyped, []);
  } finally {
    await client.close();
  }
});

test('a card always shows its face, its model and what is left, whatever the size of the window', () => {
  const css = page.slice(0, page.indexOf('</style>'));
  const hidden = css.split('}').filter((rule) => /display:\s*none/.test(rule) && /\.(chair-face|chair-mascot|chair-name|chair-model|chair-fuel|fuel-row|fuel-top)(?![-\w])/.test(rule.split('{').at(-2) || ''));
  assert.deepEqual(hidden, []);

  const js = page.slice(page.indexOf('/** What the app itself says is left of the plan that pays'), page.indexOf('/** Each choice says how long it takes'));
  const build = () => new Function('state', 'onPlan', 'say', 'creditLeft', `${js}; return { planLeftWords, runningLow, planLeft };`);
  const pq = (now, week) => ({ fiveHourPct: now, weeklyPct: week, fiveHourResetLabel: '8:50 PM', weeklyResetLabel: 'Thu, Dec 31, 10:13 AM', lowLimit: week <= 5 ? 'week' : now <= 20 ? 'session' : null, lowWarning: null, seenLabel: null });
  const state = {
    providers: { claude: { planQuota: pq(95, 98) }, gemini: { planQuota: pq(88, 4) }, codex: { planQuota: pq(3, 90) } },
    seats: [{ provider: 'claude' }, { provider: 'gemini' }, { provider: 'gemini' }, { provider: 'codex', paid: true }],
  };
  const plain = build()(state, (seat) => !seat.paid, (words, own) => own ?? words, () => null);
  assert.equal(plain.planLeftWords(pq(95, 98), true), '95% left for now, fresh again at 8:50 PM · 98% left this week, fresh again Thu, Dec 31, 10:13 AM');
  assert.deepEqual(plain.runningLow().map((m) => m.words), ['Gemini: only 4% left this week'], 'once per member, and not for one on a paid key');
  assert.equal(plain.planLeft(state.seats[3]), null, "a paid key does not use the plan's numbers");
});

test('each card names the model that answers there', () => {
  const js = page.slice(page.indexOf('function niceModel('), page.indexOf('function renderCouncilTable()'));
  const labels = (seat, info) => new Function('state', 'onPlan', 'say', `${js}; return formatChairLabels;`)(
    { catalog: MODEL_CATALOG, providers: { [seat.provider]: info } }, (s) => !s.model?.includes('/'), (words) => words)(seat);
  const name = (seat, usualModel) => labels(seat, { usualModel }).modelLabel;
  const claude = (model) => ({ provider: 'claude', model });
  assert.equal(name(claude('claude-cli:claude-opus-5-6')), 'Opus 5.6');
  assert.equal(name(claude('anthropic/claude-sonnet-5.6')), 'Sonnet 5.6');
  assert.equal(name(claude('claude-cli:claude-opus-5-5-20260801')), 'Opus 5.5', 'also one that is not on the list');
  assert.equal(name({ provider: 'gemini', model: 'gemini-cli:gemini-4-neon' }), 'Gemini 4 Neon');
  assert.equal(name({ provider: 'gemini', model: 'gemini-cli:gemini-4-carbon-high' }), 'Gemini 4 Carbon');
  const gemini = { provider: 'gemini', model: 'gemini-cli:gemini-4-neon' };
  assert.equal(labels(gemini, { billingLabel: 'Plan (Antigravity CLI)' }).providerLabel, 'Antigravity', 'named after the app that answers');
  assert.equal(labels(gemini, { billingLabel: 'Plan (Antigravity CLI)' }).modelLabel, 'Gemini 4 Neon', 'and the model keeps its own name');
  assert.equal(labels({ provider: 'gemini', model: 'google/gemini-4-neon' }, { billingLabel: 'Plan (Antigravity CLI)' }).providerLabel, 'Gemini', 'not when it is paid with a key');
  assert.equal(name(claude('claude-cli'), 'claude-opus-5-6[1m]'), 'Opus 5.6', 'nobody picked one: the one the app says it uses');
  assert.equal(name({ provider: 'codex', model: 'codex-cli' }, 'gpt-6.3-astra'), 'GPT-6.3 Astra');
  assert.equal(name(claude('claude-cli'), null), 'Auto · model unconfirmed', 'and no guess when the app has not said');
  assert.equal(name(claude('claude-cli:opus')), 'Opus · version unconfirmed', 'a name alone is not a model');
});

test('a speech bubble covers nothing, or stays away', () => {
  const js = page.slice(page.indexOf('function placeBubble('), page.indexOf('function clearTableBubbles('));
  const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
  const place = (card, others, view = box(0, 0, 1000, 600)) => {
    const at = (r, id) => ({ id, getBoundingClientRect: () => r });
    const own = at(card);
    const screen = { ...at(view), children: [], querySelectorAll: () => [own, ...others.map((r) => at(r))], parentElement: at(view) };
    const bubble = { parentElement: own, style: { setProperty() {} }, dataset: {}, get offsetWidth() { return parseInt(this.style.maxWidth, 10); }, get offsetHeight() { return this.offsetWidth > 200 ? 48 : 64; } };
    const shown = new Function('document', `${js}; return placeBubble;`)({ getElementById: () => screen })(bubble);
    return shown ? bubble.dataset.side : null;
  };
  const question = box(170, 200, 660, 180);
  assert.equal(place(box(424, 100, 152, 84), [question]), 'right', 'the top card has room beside it');
  assert.equal(place(box(840, 250, 152, 80), [question]), 'above', 'a card beside the question box speaks upward');
  assert.equal(place(box(840, 250, 152, 80), [question, box(840, 160, 152, 80)]), 'below');
  assert.equal(place(box(8, 250, 152, 80), [question, box(8, 160, 152, 80), box(8, 340, 152, 80)]), null, 'no free side');
});

test('every icon in the header has a name', () => {
  const header = page.slice(page.indexOf('<header class="topbar">'), page.indexOf('</header>'));
  const icons = [...header.matchAll(/<button id="(\w+)"[^>]*class="icon-btn[^>]*>/g)];
  assert.equal(icons.length, 7);
  const named = icons.filter(([tag, id]) => (/aria-label="[^"]+"/.test(tag) && /data-tip="[^"]+"/.test(tag)) || { modeBadge: 'nameIcon(badge,', healthTogglePill: 'nameIcon(pill,', calmModeToggleBtn: 'nameIcon(calmBtn,' }[id] && page.includes({ modeBadge: 'nameIcon(badge,', healthTogglePill: 'nameIcon(pill,', calmModeToggleBtn: 'nameIcon(calmBtn,' }[id]));
  assert.equal(named.length, icons.length);
});

test('preview seats keep versioned names and show a shared plan instead of fabricated seat quotas', async () => {
  const {exampleTable} = await import('./helpers/orbit-preview.mjs');
  const {preferredSeats,demoProviders} = exampleTable();
  const js = page.slice(page.indexOf('function niceModel('),page.indexOf('function renderCouncilTable()'));
  const format = new Function('state','onPlan','say','isGuided',js+';return formatChairLabels')(
    {catalog:MODEL_CATALOG,providers:demoProviders},()=>true,s=>s,()=>true);
  assert.deepEqual(preferredSeats.map(s=>format(s).modelLabel),[
    'Opus 5.6','GPT-6.3 Astra','Gemini 4 Neon','Haiku 5.5','GPT-6.2 Sol'
  ]);
  assert.deepEqual(preferredSeats.map(s=>demoProviders[s.provider].planQuota.weeklyPct),[87,63,18,87,63]);
  assert.equal(demoProviders.claude.planQuota.fiveHourPct,null);
  assert.ok(page.includes('class="fuel-word"> left'));
});

test('standalone Health shows readiness, warnings, sign-in and missing status, and keeps its name while it is open', () => {
  const body = page.slice(page.indexOf('function syncPulseGridVisibility()'),page.indexOf('function replaceUnavailableSeat('));
  const control = {dataset:{},classList:{toggle(){}},setAttribute(k,v){this[k]=v}};
  const label = {};
  const document = {getElementById:id=>id==='healthPillLabel'?label:control};
  const info = {ready:true};
  const state = {seats:[{provider:'codex'}],providers:{codex:info}};
  const draw = new Function('document','state','appLook','nameIcon','onPlan','creditLeft','planLeft','say',
    body+';return syncPulseGridVisibility')(document,state,true,()=>{},()=>true,()=>null,()=>info.planQuota,x=>x);
  draw();
  assert.equal(label.textContent,'All ready, no extra charge','in the menu itself');
  assert.equal(control.dataset.fine,undefined,'when all is well nothing asks for a look');
  assert.equal(control.dataset.needs,undefined,'no number at the menu when nobody needs anything');
  info.planQuota={lowWarning:'18% left'};
  draw();
  assert.equal(label.textContent,'All ready, no extra charge','a plan that runs low says so at its seat, and can still answer');
  info.sessionWarning={message:'Close to the limit'};
  draw();
  assert.equal(label.textContent,'Health · 1 warning');
  assert.equal(control.dataset.needs,1);
  assert.deepEqual([control.dataset.fine,control.dataset.stopped],[undefined,undefined],'yellow: it can still answer');
  info.cliAvailable=true;
  info.cliSignedIn=false;
  draw();
  assert.equal(label.textContent,'Health · Sign in needed');
  assert.equal(control.dataset.stopped,1,'red: it cannot answer');
  state.healthExpanded=true;
  draw();
  assert.equal(label.textContent,'Health · Sign in needed');
  assert.equal(control['aria-expanded'],'true');
  state.healthExpanded=false;
  state.providers={};
  info.planQuota=null;
  draw();
  assert.equal(label.textContent,'Health · Unconfirmed');
  assert.equal(control['aria-expanded'],'false');
});
