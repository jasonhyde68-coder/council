import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { pageWords } from './helpers/page-words.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { buildContextPacket, listProjectFiles, suggestFiles } from '../src/context.mjs';
import { prepareNextAction } from '../src/synthesizer.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { git, review } from './helpers/work-project.mjs';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-moving-')));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
after(() => fs.rmSync(own, { recursive: true, force: true }));

const shop = path.join(own, 'shop');
const put = (name, text) => { fs.mkdirSync(path.dirname(path.join(shop, name)), { recursive: true }); fs.writeFileSync(path.join(shop, name), text); };
put('src/order.mjs', '// 10% off a dozen buns\nexport const total = (n) => (n > 12 ? n * 0.9 : n);\n');
put('test/order.test.mjs', '// a dozen buns get the discount\n');
put('src/map.mjs', 'export const street = "Main Street";\n');
put('.env', 'BUNS=1\n');
put('src/bun-discount-passwords.txt', 'buns discount\n');
put('src/keys.mjs', 'export const bunsDiscount = "sk-ant-api03-' + 'a1B2'.repeat(24) + '";\n');
put('ignored/buns.mjs', 'buns discount\n');
put('.gitignore', 'ignored/\n');
execFileSync('git', ['init', '-q'], { cwd: shop });

test('Council finds the files a question is about, and leaves private ones out', () => {
  assert.deepEqual(suggestFiles(shop, 'Why did a customer with 12 buns not get the discount?').sort(), ['src/order.mjs', 'test/order.test.mjs']);
  assert.deepEqual(suggestFiles(shop, 'Is map.mjs correct?'), ['src/map.mjs'], 'a named file is the one you mean');
  assert.deepEqual(suggestFiles(shop, 'What is the capital of France?'), []);
  assert.deepEqual(suggestFiles(path.join(own, 'nowhere'), 'buns'), []);
  const all = listProjectFiles(shop);
  assert.ok(all.includes('src/order.mjs') && !all.includes('.env') && !all.includes('ignored/buns.mjs'));
});

test('of a long file only the part about the question is picked, and it fits what members can read', () => {
  const lines = Array.from({ length: 3000 }, (_, i) => 'export const row' + i + ' = "nothing to see on this line";');
  lines[2100] = '// refunds after a cancelled wedding cake';
  put('src/long.mjs', lines.join('\n'));
  const [spec] = suggestFiles(shop, 'How do refunds work for a wedding cake?');
  const [, from, to] = spec.match(/^src\/long\.mjs:(\d+)-(\d+)$/).map(Number);
  assert.ok(from <= 2101 && to >= 2101 && to - from < 130, spec);
  const packet = buildContextPacket({ question: 'q', repoPath: shop, diffMode: 'none', files: [spec], mode: 'quick' });
  assert.match(JSON.stringify(packet), /cancelled wedding cake/);
  fs.rmSync(path.join(shop, 'src/long.mjs'));
});

test('being asked to share code leads to showing it, not to a worker', () => {
  const type = (step) => prepareNextAction(review(step), { scope: 'repo' }).type;
  assert.equal(type('Share the discount code and its tests so we can safely fix it.'), 'collect_and_reconvene');
  assert.equal(type('Please paste the source file that adds up an order.'), 'collect_and_reconvene');
  assert.equal(type('Change the discount so 12 buns count as a dozen.'), 'do_work');
  assert.equal(type('Fix the share button in the code.'), 'do_work');
  assert.equal(type('Show the discount code at the checkout.'), 'do_work');
  assert.equal(type('Send a code by email when someone signs up.'), 'do_work');
});

test('members are shown exactly what was on the screen when it was approved', async () => {
  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [shop], councilHome: process.env.COUNCIL_HOME });
  const call = async (name, args) => (await (await fetch(app.url + '/api/tool', { method: 'POST', headers: { 'x-council-token': app.sessionToken }, body: JSON.stringify({ name, arguments: args }) })).json()).result.structuredContent;
  try {
    const run = { ...review('Share the bun discount code and its tests.'), runId: 'share-1', workspacePath: shop, question: 'Why did 12 buns not get the discount?' };
    fs.mkdirSync(path.join(process.env.COUNCIL_RUNS_DIR, run.runId), { recursive: true });
    fs.writeFileSync(path.join(process.env.COUNCIL_RUNS_DIR, run.runId, 'run.json'), JSON.stringify(run));
    const open = async () => (await call('council_open_run', { run_id: run.runId })).review.decisionBrief.nextAction;
    const seen = (await open()).steps[0];
    assert.equal(seen, 'Show the members these files: src/order.mjs, test/order.test.mjs.');
    git(shop, 'add', 'src/map.mjs');
    git(shop, '-c', 'user.name=Me', '-c', 'user.email=me@here', 'commit', '-q', '-m', 'start');
    put('src/map.mjs', 'export const street = "Side Street";\n');
    const now = await call('council_authorize_next_action', { run_id: run.runId, repo_path: shop, shown: seen });
    assert.equal(now.blocked, true, 'nothing is sent that was not on the screen');
    assert.match(now.nextAction.steps[0], /, and your latest changes\.$/);
    assert.equal((await open()).steps[0], now.nextAction.steps[0]);
  } finally {
    app.server.close();
  }
});

test('a page that was reloaded collects the answer it was waiting for', async () => {
  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [shop], councilHome: process.env.COUNCIL_HOME });
  const call = async (body, token = app.sessionToken) => (await fetch(app.url + '/api/tool', { method: 'POST', headers: { 'x-council-token': token }, body: JSON.stringify(body) })).json();
  try {
    const preview = { repo_path: shop, question: 'Why did 12 buns not get the discount?', suggest: true, check_context: true };
    const first = await call({ name: 'council_preview', arguments: preview, ticket: 't1' });
    const { suggested, projectFiles, includedFiles, previewKey } = first.result.structuredContent;
    assert.deepEqual(suggested.sort(), ['src/order.mjs', 'test/order.test.mjs']);
    assert.deepEqual([...includedFiles].sort(), suggested);
    assert.ok(previewKey && projectFiles.includes('src/map.mjs'));
    assert.deepEqual(await call({ name: 'council_collect', ticket: 't1' }), first);
    await call({ name: 'no_such_tool', arguments: {}, ticket: 't2' });
    assert.equal((await call({ name: 'council_collect', ticket: 't2' })).ok, false);
    assert.match((await call({ name: 'council_collect', ticket: 'gone' })).error, /^Council was closed before this was finished/);
    assert.match((await call({ name: 'council_collect', ticket: 't1' }, 'wrong')).error, /invalid session token/);
  } finally {
    app.server.close();
  }
});

const script = renderInteractiveFlightCard().split('<script>')[1].split('</script>')[0];
const slice = (from, to) => script.slice(script.indexOf(from), script.indexOf(to, script.indexOf(from)));
const whole = (start) => slice(start, '\n}\n') + '\n}';
function page(store = {}, over = {}) {
  const els = {};
  const calls = [];
  const toasts = [];
  const state = { scope: 'repo', repoPath: '/shop', view: 'start', askMode: 'review', activity: 'idle', objective: '', parentRunId: '', ...over };
  const api = runInNewContext([
    whole('function arrivedLate('), slice('const JOBS =', 'let checkingContext'), whole('function showIdeas('),
    slice('let tabRestoring =', 'function persistTabState'), whole('function persistTabState'), whole('async function restoreTabState()'),
    'function renderAll() { persistTabState(); }', // as the real one does
    '({ doJob, restoreTabState, waiting, leave() { leavingPage = true; } })',
  ].join('\n'), {
    state, ...pageWords(state), standaloneCfg: {}, mcpHostReady: true, folderLoading: false, askingSeat: '', console, Date, Math,
    window: { addEventListener() {} }, document: { getElementById: (id) => (els[id] ??= {}) },
    sessionStorage: { getItem: () => store.saved ?? null, setItem: (_, v) => { store.saved = v; } },
    setInterval: () => 0, clearInterval() {}, setTimeout: (fn) => setImmediate(fn),
    currentFolder: () => (state.scope === 'general' ? '__general__' : state.repoPath), folderKey: (p) => p, sessionForFolder: () => 's', folderViews: new Map(),
    setToast: (m) => toasts.push(m), async loadIdeaBoard() {}, async refreshWork() {}, async refreshPlans() {},
    openHealth() {}, toAnswer: () => true, openLate() {}, chasedFrom: () => null,
    presentAnswer: (payload, submitted, parent) => { state.shown = [payload, submitted, parent]; },
    callMcpTool: (name, args, ticket) => new Promise((answer) => { calls.push({ name, args, ticket, answer }); }),
  });
  return { ...api, state, els, calls, toasts };
}
const settle = () => new Promise((next) => setImmediate(() => setImmediate(next)));

test('after a reload the page shows the work again and never asks twice', async () => {
  const store = {};
  const before = page(store, { objective: 'Is it safe?', parentRunId: 'r1', askMode: 'ideas' });
  await before.restoreTabState(); // a first visit: nothing to restore
  before.doJob({ kind: 'review', submitted: 'Is it safe?', parent: 'r1' }, 'council_ask', { question: 'Is it safe?', seats: [{ provider: 'claude', model: 'sonnet' }] });
  assert.deepEqual([before.state.activity, before.state.askMode], ['reviewing', 'review'], 'a review never says it is coming up with ideas');
  before.leave();
  before.calls[0].answer({ ok: false, lost: true, error: 'aborted' }); // the browser drops the request on its way out
  await settle();

  const now = page(store);
  const restored = now.restoreTabState();
  assert.deepEqual([now.state.activity, now.els.northStar.value], ['reviewing', 'Is it safe?'], 'shown at once, not after Council has looked at the project');
  now.calls[0].answer({ ok: true, result: { structuredContent: { activity: 'idle' } } });
  await restored;
  assert.deepEqual([now.state.activity, now.state.liveRev, now.state.objective], ['reviewing', 0, 'Is it safe?']);
  assert.equal(now.state.liveProgress.seats.length, 1, 'only who was asked, whoever is at the table by default');
  assert.match(now.els.askBtnText.textContent, /^Reviewing · \d+s$/);
  assert.deepEqual(now.calls.map((c) => c.name), ['council_workspace_view', 'council_collect']);
  assert.equal(now.calls[1].ticket, before.calls[0].ticket);
  const answer = { review: { runId: 'r2' } };
  now.calls[1].answer({ ok: true, result: { structuredContent: answer } });
  await settle();
  assert.deepEqual([now.state.shown, now.state.activity], [[answer, 'Is it safe?', 'r1'], 'idle']);
  assert.equal(now.waiting.size, 0);
  assert.equal(JSON.parse(store.saved).waiting.length, 0, 'nothing is collected a second time');
});

test('if Council was closed meanwhile, the page says so and keeps the question', async () => {
  const store = {};
  const before = page(store, { objective: 'Is it safe?' });
  await before.restoreTabState();
  before.doJob({ kind: 'review', submitted: 'Is it safe?', parent: '' }, 'council_ask', {});
  before.leave();
  const now = page(store);
  const restored = now.restoreTabState();
  now.calls[0].answer({ ok: true, result: { structuredContent: {} } });
  await restored;
  now.calls[1].answer({ ok: false, error: 'Council was closed.' });
  await settle();
  assert.deepEqual([now.state.activity, now.state.objective, now.toasts], ['idle', 'Is it safe?', ['Council was closed.']]);
});

test('an answer for another project waits there, and a dropped line is not an answer', async () => {
  const p = page({}, { objective: 'q', knownWorkspaces: [{ path: '/shop', name: 'Shop' }] });
  p.doJob({ kind: 'review', submitted: 'q', parent: '' }, 'council_ask', {});
  p.calls[0].answer({ ok: false, lost: true, error: 'Failed to fetch' });
  await settle();
  assert.equal(p.calls[1].name, 'council_collect');
  assert.equal(p.state.activity, 'reviewing');
  Object.assign(p.state, { repoPath: '/other', activity: 'idle', objective: 'something else' });
  p.calls[1].answer({ ok: true, result: { structuredContent: { review: { runId: 'r9' } } } });
  await settle();
  assert.deepEqual([p.state.lateReview.runId, p.state.lateReview.repoName, p.state.shown], ['r9', 'Shop', undefined]);
});

test('a follow-up after Ideas is a review, and knows how the approved work went', () => {
  const state = { askMode: 'ideas', review: { runId: 'r', doFirst: 'Check the price.', work: { summary: { changed: 'Nothing yet.', proof: 'It looked.', decide: 'Go ahead?' } } } };
  const f = runInNewContext(slice('function previousRecommendation()', "document.getElementById('reviewCodeBtn').onclick") + ';({ beginFollowUp, previousRecommendation })', {
    state, standaloneCfg: {}, renderAll() {}, takeLens() {}, document: { getElementById: () => ({ focus() {} }) },
  });
  f.beginFollowUp();
  assert.deepEqual([state.askMode, state.view], ['review', 'start']);
  assert.equal(f.previousRecommendation(), 'Check the price.\n\nWhat happened when it was done: Nothing yet. It looked. Go ahead?');
  // Every other button that puts a question in the box, or plays a review, does the same
  const jumps = script.split("state.view = 'start';").slice(0, -1).filter((before) => /state\.objective = (?:clean|nextText|prompt|sample|craftedQuestion|p\.body)|playbackStep = 0;\s*$/.test(before.slice(-260)));
  assert.ok(jumps.length >= 5);
  for (const before of jumps) if (!/surface === 'companion'|useTablePlay/.test(before.slice(-460))) assert.match(before.slice(-420), /askMode = 'review'/);
});

test('a project that is new to Council stays in the list after the first answer', async () => {
  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [shop], councilHome: path.join(own, 'fresh-home') });
  try {
    const names = async (args) => {
      const res = await fetch(app.url + '/api/tool', { method: 'POST', headers: { 'x-council-token': app.sessionToken }, body: JSON.stringify({ name: 'council_live_state', arguments: args }) });
      return (await res.json()).result.structuredContent.knownWorkspaces.map((w) => w.name);
    };
    assert.deepEqual(await names({ repo_path: shop }), ['shop']);
    assert.deepEqual(await names({ repo_path: '__general__' }), ['shop'], 'also after switching to General');
  } finally {
    app.server.close();
  }
});

test('every session starts with the sidebar closed, and one button opens it and closes it again', () => {
  const html = renderInteractiveFlightCard();
  assert.equal(html.match(/<button[^>]*(?:Open|Close) (?:sidebar|menu)/g).length, 1, 'one button, not one for each way');
  const classes = () => { const on = new Set(); return { contains: (c) => on.has(c), add: (c) => on.add(c), remove: (c) => on.delete(c), toggle: (c, want = !on.has(c)) => { if (want) on.add(c); else on.delete(c); return want; } }; };
  const els = {};
  const body = { classList: classes() };
  const saved = {};
  let wide = true;
  const { pressRailButton, toggleRail } = runInNewContext(slice('function toggleRail(', 'function toggleTheme(') + ';({ pressRailButton, toggleRail })', {
    document: { body, getElementById: (id) => (els[id] ??= { classList: classes(), setAttribute(k, v) { this[k] = v; } }) },
    localStorage: { setItem: (k, v) => { saved[k] = v; } }, window: { matchMedia: () => ({ matches: wide }) },
  });
  const now = () => [body.classList.contains('rail-closed'), els.railToggleBtn.title, els.railToggleBtn['aria-expanded']];
  assert.match(html, /document\.body\.classList\.add\('rail-closed'\);[^\n]*\n/, 'closed at the start, whatever it was last time');
  assert.doesNotMatch(html, /council_sidebar/);
  pressRailButton();
  assert.deepEqual(now(), [true, 'Open sidebar', 'false']);
  toggleRail(false); // what opening a project or starting a review does
  assert.deepEqual(now(), [true, 'Open sidebar', 'false']);
  pressRailButton();
  assert.deepEqual(now(), [false, 'Close sidebar', 'true']);
  toggleRail(false);
  assert.equal(body.classList.contains('rail-closed'), true, 'what was opened from the list gets the room');
  pressRailButton();
  pressRailButton();
  toggleRail(true); // Ctrl+K needs the search box
  assert.equal(els.railToggleBtn.title, 'Close sidebar');

  wide = false;
  toggleRail(false);
  pressRailButton();
  assert.deepEqual([els.rail.classList.contains('open'), els.railToggleBtn.title], [true, 'Close sidebar']);
  pressRailButton();
  assert.deepEqual([els.rail.classList.contains('open'), els.railToggleBtn.title], [false, 'Open sidebar']);
  assert.deepEqual(saved, {});
});
