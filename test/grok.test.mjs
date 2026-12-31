import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const own = fs.mkdtempSync(path.join(os.tmpdir(), 'council-grok-test-'));
const env = { COUNCIL_HOME: path.join(own, 'home'), COUNCIL_RUNS_DIR: path.join(own, 'runs'), GROK_HOME: path.join(own, 'grok'), COUNCIL_GROK_BIN: path.join(own, 'not here'), XAI_API_KEY: 'made-up' };
Object.assign(process.env, env);
fs.mkdirSync(env.GROK_HOME);
test.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

const { callGrok, checkCliSignedIn, checkProviderStatus, fanOutBlind, getActiveCooldown, noteSignedIn } = await import('../src/providers.mjs');
const { getPlanModels, readGrokModels, savePlanModels } = await import('../src/plan-models.mjs');
const { estimateAskCost, whoPays } = await import('../src/usage.mjs');
const { memberChoices } = await import('../src/member-choices.mjs');
const { accessTo } = await import('../src/my-table.mjs');
const { buildAutoRoster } = await import('../src/workspace.mjs');
const { explainMiss, synthesizeAndSave } = await import('../src/synthesizer.mjs');
const { lastThought } = await import('../src/live-report.mjs');
globalThis.whoPays = whoPays;

const LIST = 'You are logged in with grok.com.\n\nDefault model: grok-4.7\n\nAvailable models:\n  * grok-4.7 (default)\n  - grok-4.5\n';
const ANSWER = { verdict: 'Fine', recommended_action: 'Show the price in euros', confidence: 'high' };

/** A made-up Grok app. It notes how it was started and says what `script` lets it say, line by line, as the real one does. */
let count = 0;
function pretend(script) {
  const dir = path.join(own, `app with space ${count++}`), log = path.join(dir, 'started.jsonl'), windows = process.platform === 'win32';
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'app.mjs'), `import fs from 'node:fs';
    const args = process.argv.slice(2), at = args.indexOf('--system-prompt-file');
    let input = ''; if (args[0] === '-p') for await (const d of process.stdin) input += d;
    fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ args, input, cwd: process.cwd(), told: at < 0 ? '' : fs.readFileSync(args[at + 1], 'utf8'), env: Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(GROK_|XAI_)/.test(k))) }) + '\\n');
    const say = (...lines) => lines.forEach((l) => console.log(JSON.stringify(l)));
    if (args[0] !== '-p') process.exit(0);
    ${script}`);
  const exe = path.join(dir, windows ? 'grok.cmd' : 'grok');
  fs.writeFileSync(exe, windows ? `@"${process.execPath}" "%~dp0app.mjs" %*\r\n` : `#!/bin/sh\nexec "${process.execPath}" "${path.join(dir, 'app.mjs')}" "$@"\n`, { mode: 0o755 });
  process.env.COUNCIL_GROK_BIN = exe;
  return () => fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
}
const answers = (text, end = '') => pretend(`const text = ${JSON.stringify(text)};
  say({ type: 'thought', data: 'They sell in Europe. ' }, { type: 'text', data: text.slice(0, 9) }, { type: 'text', data: text.slice(9) }, { type: 'end', stopReason: 'end_turn', modelUsage: { 'grok-4.7': {} } ${end} });`);
const signedIn = (yes) => (yes ? fs.writeFileSync(path.join(env.GROK_HOME, 'auth.json'), 'not even json') : fs.rmSync(path.join(env.GROK_HOME, 'auth.json'), { force: true }));

test('Grok lists its models, and for somebody who is not signed in that list says nothing', () => {
  assert.deepEqual(readGrokModels(LIST), { plan: '', usual: 'grok-4.7', models: [{ id: 'grok-4.7', name: 'Grok 4.7', about: '' }, { id: 'grok-4.5', name: 'Grok 4.5', about: '' }] });
  assert.equal(readGrokModels(LIST.replace('You are logged in with grok.com.', 'You are not authenticated.')), null);
  assert.equal(readGrokModels(''), null);
});

test('not here, not signed in, and ready are three different things, and its sign-in is never read', () => {
  assert.deepEqual([checkProviderStatus().grok.cliAvailable, accessTo(checkProviderStatus()).grok], [false, 'none']);
  answers('');
  assert.deepEqual([checkProviderStatus().grok.ready, accessTo(checkProviderStatus()).grok], [false, 'signin']);
  signedIn(true); // what is in the file is no sign-in at all: only that it is there counts
  const now = checkProviderStatus().grok;
  assert.deepEqual([now.ready, now.billingType, now.planQuota, accessTo(checkProviderStatus()).grok], [true, 'plan', null, 'plan']);
  noteSignedIn('grok', false);
  assert.equal(checkCliSignedIn('grok'), false, 'what the app itself says counts for more');
  noteSignedIn('grok', true);
  assert.equal(checkCliSignedIn('grok'), true);
});

test('Grok gets the question and nothing else: no tools, no settings of other apps, no memory and no key', async () => {
  savePlanModels('grok', readGrokModels(LIST));
  const starts = answers(JSON.stringify(ANSWER));
  const said = await callGrok('# Euros or dollars?', { systemPrompt: 'Answer in JSON.', modelOverride: 'grok-cli', reasoningEffort: 'high' });
  assert.deepEqual([said.provider, said.model, said.billing, said.usage, said.parsed.recommended_action], ['Grok', 'grok-cli:grok-4.7', 'subscription', null, 'Show the price in euros']);
  const [first] = starts(), after = (flag) => first.args[first.args.indexOf(flag) + 1];
  assert.deepEqual([first.input, first.told], ['# Euros or dollars?', 'Answer in JSON.']);
  assert.ok(!first.args.join(' ').includes('Euros'), 'a question is never part of a command');
  assert.deepEqual([after('--tools'), after('--disallowed-tools'), after('--permission-mode'), after('--effort')], ['read_file', 'read_file,search_tool,use_tool', 'dontAsk', 'high']);
  for (const what of ['Bash', 'Edit', 'Write', 'Read', 'Grep', 'WebFetch', 'WebSearch', 'MCPTool', 'Task']) assert.ok(first.args.some((a, i) => a === what && first.args[i - 1] === '--deny'), what);
  for (const flag of ['--disable-web-search', '--no-memory', '--no-subagents', '--no-plan', '--verbatim']) assert.ok(first.args.includes(flag), flag);
  assert.ok(!first.args.includes('--always-approve') && !first.args.includes('--model'));
  assert.equal(first.env.XAI_API_KEY, undefined, 'with a key each question would cost money');
  assert.deepEqual([first.env.GROK_CLAUDE_MCPS_ENABLED, first.env.GROK_CURSOR_HOOKS_ENABLED, first.env.GROK_CLAUDE_AGENTS_ENABLED, first.env.GROK_MEMORY, first.env.GROK_TURN_SUMMARY], ['0', '0', '0', '0', '0']);
  assert.ok(path.basename(first.cwd).startsWith('council-grok-') && !fs.existsSync(first.cwd), 'an empty folder of its own, gone afterwards');
});

test('the name shown is the model that answered, and without certainty there is none', async () => {
  const named = async (modelUsage, modelOverride) => {
    pretend(`say({ type: 'text', data: ${JSON.stringify(JSON.stringify(ANSWER))} }, { type: 'end', stopReason: 'end_turn', modelUsage: ${JSON.stringify(modelUsage)} });`);
    return (await callGrok('Euros?', { modelOverride })).model;
  };
  assert.equal(await named({ 'grok-4.5': {} }, 'grok-cli:grok-4.7'), 'grok-cli:grok-4.5', 'another one answered than was asked');
  assert.equal(await named({ 'grok-4.7': {}, 'grok-small': {} }, 'grok-cli:grok-4.7'), 'grok-cli:grok-4.7');
  assert.equal(await named({ 'grok-secret': {} }, 'grok-cli:grok-4.7'), 'grok-cli');
  assert.equal(await named({ 'grok-4.7': {}, 'grok-small': {} }, 'grok-cli'), 'grok-cli');
});

test('what Grok keeps of a question goes again, and only that', async () => {
  const kept = path.join(env.GROK_HOME, 'sessions'), theirs = path.join(kept, encodeURIComponent('C:\\my project'));
  fs.mkdirSync(theirs, { recursive: true });
  const starts = pretend(`const mine = ${JSON.stringify(kept)} + '/' + encodeURIComponent(process.cwd()); fs.mkdirSync(mine, { recursive: true }); fs.writeFileSync(mine + '/prompt_history.jsonl', input);
    say({ type: 'text', data: ${JSON.stringify(JSON.stringify(ANSWER))} }, { type: 'end', stopReason: 'end_turn' });`);
  await callGrok('Euros or dollars?', { modelOverride: 'grok-cli:grok-4.5' });
  for (let i = 0; i < 100 && (starts().length < 2 || fs.readdirSync(kept).length > 1); i++) await new Promise((r) => setTimeout(r, 100));
  const [asked, gone] = starts();
  assert.deepEqual(gone.args, ['sessions', 'delete', asked.args[asked.args.indexOf('--session-id') + 1]]);
  assert.equal(asked.args[asked.args.indexOf('--model') + 1], 'grok-4.5');
  assert.deepEqual(fs.readdirSync(kept), [path.basename(theirs)], 'the talks of its owner stay');

  // Stopped halfway: the same, although Grok never got to its end
  const starts2 = pretend(`const mine = ${JSON.stringify(kept)} + '/' + encodeURIComponent(process.cwd()); fs.mkdirSync(mine, { recursive: true }); fs.writeFileSync(mine + '/prompt_history.jsonl', input); process.chdir(mine); setTimeout(() => {}, 1500);`);
  const stop = new AbortController(), asking = callGrok('Euros or dollars?', { signal: stop.signal });
  for (let i = 0; i < 100 && fs.readdirSync(kept).length < 2; i++) await new Promise((r) => setTimeout(r, 100));
  assert.equal(fs.readdirSync(kept).length, 2);
  stop.abort();
  await assert.rejects(asking);
  for (let i = 0; i < 100 && fs.readdirSync(kept).length > 1; i++) await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(fs.readdirSync(kept), [path.basename(theirs)]);
  for (let i = 0; i < 50 && fs.existsSync(starts2()[0].cwd); i++) await new Promise((r) => setTimeout(r, 100));
  assert.ok(!fs.existsSync(starts2()[0].cwd), 'and the folder it worked in');
});

test('while it answers, its own thoughts are told, and never its step', async () => {
  answers(JSON.stringify({ assumes: [{ what: 'The shop is in Europe.', checked: '' }], ...ANSWER }));
  const told = [], fan = await fanOutBlind('Euros?', ['grok'], 'quick', null, null, 1, (p) => told.push(...(p.seats || []).map((s) => s.doing?.words).filter(Boolean)));
  assert.equal(fan.results[0].parsed.recommended_action, 'Show the price in euros');
  assert.ok(told.includes('They sell in Europe.'), JSON.stringify(told));
  assert.ok(!told.some((w) => /euros/.test(w)));
  const task = 'The user wants me to act as an independent senior engineer on a blind technical Council and return JSON. ';
  assert.deepEqual([lastThought(task), lastThought('They sell in Europe. ' + task)], ['', 'They sell in Europe.'], 'what Council told it to be is no thought about the question');
});

test('when it cannot answer it says why, in words with a way out', async () => {
  const fails = async (message, code = 1) => {
    pretend(`say({ type: 'error', message: ${JSON.stringify(message)} }); console.error(${JSON.stringify('Error: ' + message)}); process.exit(${code});`);
    return callGrok('Euros?', { modelOverride: 'grok-cli' }).then(() => assert.fail('it answered'), (err) => err.message);
  };
  const out = await fails('Not signed in. To authenticate without a browser, run:\n  grok login --device-code');
  assert.equal(explainMiss({ id: 'grok', label: 'Grok', error: out }).fix, 'signin');
  assert.equal(checkCliSignedIn('grok'), false, 'then the page asks for it');
  noteSignedIn('grok', true);
  assert.match(await fails("unexpected argument '--no-plan' found"), /too old/);
  assert.equal(getActiveCooldown('grok'), null);
  assert.match(await fails('Usage limit reached. Try again in 3 hours'), /Usage limit/);
  assert.match(checkProviderStatus().grok.limitNote, /limit/i);
  assert.equal(checkProviderStatus().grok.ready, false);
  fs.rmSync(path.join(env.COUNCIL_HOME, 'cooldowns.json'), { force: true });
  pretend('process.exit(0);');
  await assert.rejects(callGrok('Euros?', {}), /stopped early/);
  answers('{"verdict": "Fi', ', stopReason: "max_tokens"');
  await assert.rejects(callGrok('Euros?', {}), /cut off/);
  await assert.rejects(callGrok('Euros?', { images: [{}] }), /no pictures/);
  await assert.rejects(callGrok('Euros?', { modelOverride: 'grok-cli:a & del' }), /characters/);
});

test('the plan is paid by the plan, and a model from OpenRouter by the question', () => {
  const info = { cliAvailable: true, cliSignedIn: true, billingType: 'plan', apiAvailable: false, usualModel: 'grok-4.7', planModels: getPlanModels().grok.planModels };
  assert.deepEqual([whoPays('grok-cli', 'grok', info), whoPays('grok-cli:grok-4.5', 'grok', info), whoPays('', 'grok', info), whoPays('x-ai/grok-4.7', 'grok', info), whoPays('', 'grok', {})], ['plan', 'plan', 'plan', 'key', 'key']);
  assert.equal(estimateAskCost({ seats: [{ provider: 'grok', model: 'grok-cli' }] }).label, 'Grok uses your plan, no extra charge');
  const { plan, covered, extra } = memberChoices('grok', info);
  assert.deepEqual([plan, covered.map((m) => [m.value, m.name, m.note]), extra], ['Grok', [['grok-cli', 'Auto', 'Picked for you. Now: Grok 4.7'], ['grok-cli:grok-4.7', 'Grok 4.7', ''], ['grok-cli:grok-4.5', 'Grok 4.5', '']], []]);
});

test('who has only a Grok plan has a whole Council, and Grok compares the answers when nobody else is there to', async () => {
  const plan = { cliAvailable: true, cliSignedIn: true, billingType: 'plan', ready: true, planModels: getPlanModels().grok.planModels, usualModel: 'grok-4.7' };
  assert.deepEqual(buildAutoRoster({ grok: plan }).seats.map((s) => [s.provider, s.model]), [['grok', 'grok-cli'], ['grok', 'grok-cli:grok-4.5'], ['grok', 'grok-cli']]);
  assert.deepEqual(buildAutoRoster({ claude: plan, codex: plan, gemini: plan, grok: plan }).seats.map((s) => s.provider), ['claude', 'codex', 'gemini'], 'whoever has more plans keeps the usual three');
  const asked = [], compare = async () => { asked.push('grok'); return { provider: 'Grok', model: 'grok-cli', parsed: { do_first: 'Show the price in euros', agree: [], only_one: [], conflicts: [], missing_context: [] } }; };
  const results = [1, 2].map((n) => ({ id: 'grok', provider: 'Grok', seatLabel: `Grok #${n}`, model: 'grok-cli', parsed: { ...ANSWER, key_points: [], bugs_or_risks: [], missing_context: [], assumes: [] } }));
  const saved = await synthesizeAndSave({ safeQuestion: 'Euros?', manifest: { files: [], totalChars: 0, estimatedTokens: 0 }, results, failures: [], totalDurationMs: 1, allowedProviders: ['grok'], customCallers: { grok: compare }, runsDir: env.COUNCIL_RUNS_DIR });
  const run = JSON.parse(fs.readFileSync(path.join(env.COUNCIL_RUNS_DIR, saved.runId, 'run.json'), 'utf8'));
  assert.deepEqual([asked, run.judgeModel], [['grok'], 'Grok (grok-cli)']);
});
