import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { LEAD_CSS, LEAD_JS } from '../src/lead-page.mjs';
import { accessTo, modelsOnPlan } from '../src/my-table.mjs';
import { openTable, startsBrowser } from '../src/open-table.mjs';
import { COUNCIL_SKILL_MD } from '../src/setup.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { buildAutoRoster, findTable, loadDeveloperMemory } from '../src/workspace.mjs';
import { standIns } from './helpers/stand-ins.mjs';

const model = (id, more) => ({ id, name: id, about: '', ...more });
const plan = (id, more) => ({ ready: true, cliAvailable: true, cliSignedIn: true, billingType: 'plan', model: `${id}-cli`, ...more });
const claude = plan('claude', { planName: 'Claude Pro', usualModel: 'claude-opus-5-6', planModels: [model('claude-opus-5-6', { also: 'opus' }), model('claude-sonnet-5-6'), model('claude-fable-5-2'), model('claude-haiku-5-5'), model('claude-opus-4-8', { older: true })] });
const codex = plan('codex', { planName: 'ChatGPT Plus' });
const key = { ready: true, billingType: 'api', apiAvailable: true };
const signedOut = { ready: true, cliAvailable: true, cliSignedIn: false, billingType: 'plan' };
const none = { ready: false, billingType: 'none' };
const atLimit = { ...claude, ready: false, cooldownUntil: '6:40 PM' };
const models = (roster) => roster.seats.map((s) => s.model);

test('Council tells a plan, a key, a plan at its limit, a sign-in that is missing and nothing at all apart', () => {
  assert.deepEqual(accessTo({ claude, codex: signedOut, gemini: key, openrouter: none }), { claude: 'plan', codex: 'signin', gemini: 'key', grok: 'none', openrouter: 'none' });
  assert.equal(accessTo({ claude: atLimit }).claude, 'resting');
  assert.equal(accessTo({ codex: { ...codex, planQuota: { backAtIso: '2026-12-27T10:00:00Z' } } }).codex, 'resting');
  assert.equal(accessTo({ codex: { ...signedOut, apiAvailable: true } }).codex, 'key', 'an app nobody signed in to does not hide a key');
  assert.deepEqual(Object.values(accessTo()), ['none', 'none', 'none', 'none', 'none']);
});

test('someone with plans and keys starts on the plans, never on what is charged per question', () => {
  const both = (p) => ({ ...p, apiAvailable: true });
  assert.deepEqual(models(buildAutoRoster({ claude: both(claude), codex: both(codex), gemini: both(plan('gemini')), openrouter: key })), ['claude-cli', 'codex-cli', 'gemini-cli']);
  assert.deepEqual(models(buildAutoRoster({ claude: both(claude), openrouter: key })).filter((m) => !m.startsWith('claude-cli')), [], 'one plan is enough to leave the keys alone');
});

test('one plan gives three different models it covers, and two plans give a third view', () => {
  assert.deepEqual(modelsOnPlan('claude', claude), ['claude-cli', 'claude-cli:claude-sonnet-5-6', 'claude-cli:claude-haiku-5-5'], 'nothing old, nothing that eats up the plan');
  assert.deepEqual(models(buildAutoRoster({ claude })), ['claude-cli', 'claude-cli:claude-sonnet-5-6', 'claude-cli:claude-haiku-5-5']);
  assert.deepEqual(models(buildAutoRoster({ codex })), ['codex-cli', 'codex-cli', 'codex-cli'], 'an app that has not named its models');
  assert.deepEqual(models(buildAutoRoster({ codex, claude })), ['claude-cli', 'codex-cli', 'claude-cli:claude-sonnet-5-6']);
  const seats = buildAutoRoster({ claude: key, codex: key, openrouter: { ...key, planModels: [model('deepseek/new')] } }).seats;
  assert.deepEqual(seats.map((s) => s.provider), ['claude', 'codex', 'openrouter'], 'only who can answer sits down');
  assert.equal(seats[2].model, 'deepseek/new', 'what OpenRouter sells today');
});

test('keys only sit down once their owner says so', () => {
  assert.equal(findTable({ claude, openrouter: key }).state, 'set');
  assert.equal(findTable({ openrouter: key }).state, 'keys');
  assert.equal(findTable({ openrouter: key }, { useKeys: true }).state, 'set');
  assert.equal(findTable({ claude: atLimit }).state, 'resting');
  assert.deepEqual([findTable({ claude: signedOut }).state, findTable({ claude: signedOut }).seats], ['none', []]);
});

/** The real app for someone who opens it for the first time. */
async function firstVisit(t, providers) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-table-'));
  process.env.COUNCIL_RUNS_DIR = path.join(home, 'runs'); // nothing asked before
  const members = standIns();
  const app = await startStandaloneWebApp({ port: 0, councilHome: home, standIns: { ...members.options, providers } });
  t.after(() => { app.server.close(); fs.rmSync(home, { recursive: true, force: true }); });
  const table = async (args = {}) => (await (await fetch(`${app.url}/api/tool`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-council-token': app.sessionToken }, body: JSON.stringify({ name: 'council_my_table', arguments: args }),
  })).json()).result.structuredContent;
  const isSet = async () => /"tableSet":true/.test(await (await fetch(app.url)).text());
  return { table, isSet, sent: members.sent, saved: () => loadDeveloperMemory(home).preferredSeats };
}

test('one press finds and seats who can answer, keeps it for next time, and asks no model anything', async (t) => {
  const me = await firstVisit(t, { claude, codex, gemini: signedOut });
  assert.equal(await me.isSet(), false, 'a first visit starts with free places');
  const found = await me.table();
  assert.deepEqual([found.state, found.by], ['set', ['claude', 'codex']]);
  assert.deepEqual(me.saved().map((s) => s.model), ['claude-cli', 'codex-cli', 'claude-cli:claude-sonnet-5-6']);
  assert.equal(await me.isSet(), true);
  assert.equal(me.sent.length, 0);
});

test('a key is not used, and nothing is kept, until someone chooses it', async (t) => {
  const me = await firstVisit(t, { openrouter: key });
  assert.equal((await me.table()).state, 'keys');
  assert.equal(me.saved(), null);
  assert.equal(await me.isSet(), false);
  assert.equal((await me.table({ use_keys: true })).state, 'set');
  assert.equal(me.saved().length, 3);
});

/** What the box says on the page, with a made-up result. */
function says(found, over = {}) {
  const state = { detailLevel: 'plain', objective: '', scope: 'general', recentRuns: [], seats: [], tableSet: found?.state === 'set', pricing: {}, providers: {}, ...over };
  return runInNewContext(`${LEAD_JS}\ntable = found; ({ tableSays, freePlaces })`, {
    state, found: found && { ...found, at: 0 }, standaloneCfg: { browse: true }, ownName: (name) => name, say: (words, plain) => plain ?? words,
    atTime: (label) => `at ${label}`, estimateAskCost: () => ({ usd: 0.03, unknown: [] }), sayCost: () => 'about $0.03', browseFolder() {}, checkProject() {},
  });
}
const labels = (box) => box[2].map((b) => b[0]);

test('the first visit has one thing to do, and every result has its next step', () => {
  const first = says(null);
  assert.deepEqual([...labels(first.tableSays())], ['Set up my Council']);
  assert.equal(first.freePlaces(), 3);
  const three = { ...findTable({ claude, codex, gemini: plan('gemini') }) };
  const [title, who] = says(three).tableSays();
  assert.deepEqual([title, who], ['Your Council is ready', 'Claude, Codex and Gemini can answer now, all on plans you already have.']);
  assert.deepEqual([...labels(says(three, { scope: 'repo', readable: 5 }).tableSays())], [], 'having a folder checked is at the folder');
  assert.match(says(findTable({ claude })).tableSays()[1], /^Claude answers with three different models/);
  assert.match(says(findTable({ codex })).tableSays()[1], /^Codex gives three separate answers/, 'the same model three times is not called three models');
  assert.deepEqual([...labels(says(findTable({ claude })).tableSays())], ['Think of something to build', 'I pay for another one']);
  const keys = says(findTable({ openrouter: key })).tableSays();
  assert.match(keys[1], /a question costs about \$0\.03/);
  assert.deepEqual([...labels(keys)], ['Use my key', 'I pay for a plan']);
  assert.deepEqual([...labels(says(findTable({})).tableSays())], ['Claude', 'ChatGPT', 'Gemini', 'Grok', 'I have a key']);
  assert.match(says(findTable({ claude: atLimit }), { providers: { claude: atLimit } }).tableSays()[1], /Claude is back at 6:40 PM/);
  assert.equal(says(three, { objective: 'Is this safe?' }).tableSays(), null, 'it makes room for a question');
  assert.equal(says(null, { tableSet: true }).tableSays(), null, 'someone who has a table is not asked to set one');
  const here = { tableSet: true, left: { sessions: [{ asked: [], commits: [{}] }] }, scope: 'repo', readable: 5 };
  assert.equal(says(null, here).tableSays()[0], 'Your Council is ready', 'closing the window does not take the first step away');
  for (const over of [{ recentRuns: [{}] }, { left: { sessions: [{ asked: [{}] }] } }, { left: { earlier: [{}] } }, { objective: 'Is this safe?' }, { left: null }]) assert.equal(says(null, { ...here, ...over }).tableSays(), null, 'it opens clean for who asked before: ' + JSON.stringify(over));
  assert.match(LEAD_CSS, /\.no-table :is\([^)]*#composerCard/, 'nothing else asks for attention');
});

test('/council on its own opens the table: the one that is running, a new one, never another program', async (t) => {
  const serve = (words) => new Promise((resolve) => {
    const server = http.createServer((req, res) => res.end(req.url === '/manifest.webmanifest' ? words : 'a page that takes long')).listen(0, '127.0.0.1', () => resolve(server.address().port));
    t.after(() => server.close());
  });
  const council = await serve('{"short_name":"Council"}');
  const other = await serve('something else');
  const opened = [];
  const open = (url) => opened.push(url);
  assert.deepEqual(await openTable({ places: [other, council], open, start: () => assert.fail('it is already open') }), { url: `http://127.0.0.1:${council}`, started: false });
  const started = [];
  const free = { on: (event, then) => then() }; // a page that cannot start, as its port is taken
  assert.deepEqual(await openTable({ places: [other], spare: council, open, start: (port) => { started.push(port); return port === other ? free : null; } }), { url: `http://127.0.0.1:${council}`, started: true });
  assert.deepEqual(started, [other, council]);
  assert.equal(opened.length, 2);
  assert.equal((await openTable({ places: [council], open, lead: 'codex' })).url, `http://127.0.0.1:${council}`);
  assert.equal(opened.pop(), `http://127.0.0.1:${council}/?lead=codex`, 'opened from Codex, it says so');
  await openTable({ places: [council], open, lead: 'claude', run: 'r-1' });
  assert.equal(opened.pop(), `http://127.0.0.1:${council}/?lead=claude&run=r-1`, 'and which answer was open');
  await openTable({ places: [council], open, lead: 'claude', setup: true });
  assert.equal(opened.pop(), `http://127.0.0.1:${council}/?lead=claude&setup=1`, 'and that they asked for the setup already');
  assert.deepEqual(startsBrowser('http://a/?lead=claude&run=r-1', 'win32')[1].at(-1), 'http://a/?lead=claude^&run=r-1', 'Windows would lose what comes after a bare &');
  assert.deepEqual(startsBrowser('http://a/?lead=claude&run=r-1', 'darwin'), ['open', ['http://a/?lead=claude&run=r-1']]);
  await assert.rejects(openTable({ places: [other], spare: other, open, start: () => free }), /did not open/);
  assert.match(COUNCIL_SKILL_MD, /`\/council` with nothing after it opens Council:\*\* Call `council_open_table`/);
});
