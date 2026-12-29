import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { buildContextPacket, findBase, findWork, fitDiff, formatPreviewManifest } from '../src/context.mjs';
import { rememberRead } from '../src/lead-chat.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { aboutMyCode, workFor } from '../src/your-work.mjs';
import { pageWords } from './helpers/page-words.mjs';
import { git, review } from './helpers/work-project.mjs';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-your-work-')));
Object.assign(process.env, { COUNCIL_HOME: path.join(own, 'home'), COUNCIL_RUNS_DIR: path.join(own, 'runs') });
after(() => fs.rmSync(own, { recursive: true, force: true }));

const script = renderInteractiveFlightCard().split('<script>')[1].split('</script>')[0];
const slice = (from, to) => { const at = script.indexOf(from); assert.ok(at >= 0, from); return script.slice(at, script.indexOf(to, at)); };
const pageCheck = slice('const CODE_WORDS =', 'function askCostLabel(');

const put = (repo, file, text) => { fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true }); fs.writeFileSync(path.join(repo, file), text); };
const commit = (repo, message) => { git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', message); };
/** A shop on `main`, with a finished change waiting on the branch `coupons`. */
function shopWithBranch(name) {
  const repo = path.join(own, name);
  if (name !== 'template') {
    if (!fs.existsSync(path.join(own, 'template'))) shopWithBranch('template');
    fs.cpSync(path.join(own, 'template'), repo, { recursive: true });
    return repo;
  }
  fs.mkdirSync(repo);
  git(repo, 'init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Test'], ['user.email', 'test@council.local'], ['core.autocrlf', 'false']]) git(repo, 'config', k, v);
  put(repo, 'src/cart.mjs', 'export const total = (items) => items.length;\n');
  put(repo, 'notes.md', 'Notes\n');
  commit(repo, 'start');
  git(repo, 'checkout', '-q', '-b', 'coupons');
  put(repo, 'src/cart.mjs', 'export const total = (items, off) => items.length - off;\n');
  commit(repo, 'coupons');
  return repo;
}
const packet = (repoPath, diffMode, more = {}) => buildContextPacket({ question: 'Is this safe?', repoPath, diffMode, ...more });

const ABOUT_CODE = [
  'Is this safe to merge?', 'Any bugs in this?', 'Review this branch', 'Review this PR', 'What did I break?', 'Check the auth change', 'Any security holes?',
  'Can I ship this?', 'Review my commit', 'Is the SQL injectable?', 'Review the last 3 commits', 'is this auth change safe to merge?', 'Review my changes',
  'Why is this test failing?', 'Is this function too slow?', 'review my code', 'code review please', 'Is this ready?', 'Does this look right?', 'Can you check this before I push?',
  'Review my current git diff for bugs, risks, and improvements.', 'Check my latest changes. What is wrong, and what should I fix first?',
];
const ABOUT_LIFE = [
  'I want to open a small café. What are the 3 biggest risks, and what should I do first?', 'Is this contract safe to sign?', 'Check this email before I send it',
  'Can I ship this product to Canada?', 'Is it safe to travel to Egypt?', 'What did I miss in my budget?', 'Should I change my job?', 'How is climate change affecting farms?',
  'Help me decide: should I take the job in Leeds?', 'A name for my bakery', 'I want this checked:\n\nDear customer, your bread is ready.', '',
];

test('Council can tell when a question is about your code', () => {
  const inPage = runInNewContext(`${pageCheck}; ({ aboutMyCode, workFor })`, { RegExp, String, Number, Math });
  for (const [list, expected] of [[ABOUT_CODE, true], [ABOUT_LIFE, false]]) for (const q of list) {
    assert.equal(aboutMyCode(q), expected, q);
    assert.equal(inPage.aboutMyCode(q), expected, `the page agrees: ${q}`);
  }
});

test('it picks the work the question is about', () => {
  const nothing = { edited: [], fresh: [], commits: 0, back: 40 };
  const unsaved = { ...nothing, edited: ['a.mjs'] };
  const finished = { ...nothing, commits: 3 };
  const both = { ...unsaved, commits: 3 };
  for (const [q, ...expected] of [
    ['Review my changes', 'head', 'branch', 'head', 'HEAD~1'],
    ['Any bugs in this?', 'head', 'branch', 'head', 'none'],
    ['Is this safe to merge?', 'head', 'branch', 'branch', 'HEAD~1'],
    ['Review the last 3 commits', 'HEAD~3', 'HEAD~3', 'HEAD~3', 'HEAD~3'],
    ['Review my last commit', 'HEAD~1', 'HEAD~1', 'HEAD~1', 'HEAD~1'],
  ]) assert.deepEqual([unsaved, finished, both, nothing].map((w) => workFor(q, w)), expected, q);
  assert.equal(workFor('Review the last 9 commits', { ...nothing, back: 2 }), 'HEAD~2', 'never further back than there is');
  assert.equal(workFor('Review my changes', null), 'none');
});

test('a finished branch can be reviewed whole', () => {
  const repo = shopWithBranch('finished');
  assert.equal(packet(repo, 'head').manifest.diffHunks, 0, 'nothing is unsaved');
  const { text, manifest, sentCode } = packet(repo, 'branch');
  assert.match(text, /# GIT DIFF \(everything since main\)[\s\S]*\+export const total = \(items, off\)/);
  assert.deepEqual([manifest.diffMode, manifest.diffBase, manifest.diffHunks, sentCode.length], ['branch', 'main', 1, 1]);
  assert.match(formatPreviewManifest(manifest, ['claude']), /Git Diff:\*\* everything since main \(1 hunk\)/);

  // What main got in the meantime is not this branch's work, and what is not committed yet is
  git(repo, 'checkout', '-q', 'main'); put(repo, 'news.md', 'Elsewhere\n'); commit(repo, 'news'); git(repo, 'checkout', '-q', 'coupons');
  put(repo, 'notes.md', 'Unsaved\n');
  const more = packet(repo, 'branch').text;
  assert.doesNotMatch(more, /Elsewhere/);
  assert.match(more, /\+Unsaved/);
  assert.equal(packet(repo, 'main').text.replace('main', ''), more.replace('main', ''), 'the branch can also be named');
  assert.match(packet(repo, 'HEAD~1').text, /everything since HEAD~1/);
});

test('a comparison Council does not know is refused, not quietly swapped for another', () => {
  const repo = shopWithBranch('unknown');
  for (const mode of ['banana', '--output=x', 'constructor', 'a b']) assert.throws(() => packet(repo, mode), /There is no branch or commit called/, mode);
  assert.equal(fs.existsSync(path.join(repo, 'x')), false);
  const alone = path.join(own, 'alone');
  fs.mkdirSync(alone); git(alone, 'init', '-q', '-b', 'solo');
  assert.throws(() => packet(alone, 'branch'), /could not find a main branch/);
});

test('the branch is compared with the nearest main branch, never with itself', () => {
  const repo = shopWithBranch('nearest');
  const start = git(repo, 'rev-parse', 'main');
  assert.deepEqual(findBase(repo), { name: 'main', sha: start, commits: 1 });
  git(repo, 'checkout', '-q', 'main');
  assert.equal(findBase(repo), null, 'main has nothing to be compared with here');
  git(repo, 'update-ref', 'refs/remotes/origin/main', start);
  put(repo, 'src/cart.mjs', 'export const total = 0;\n'); commit(repo, 'not pushed yet');
  assert.deepEqual(findBase(repo), { name: 'main', sha: start, commits: 1 }, 'work on main itself that was not pushed');
  git(repo, 'checkout', '-q', '-b', 'next'); put(repo, 'src/next.mjs', '1\n'); commit(repo, 'next');
  assert.equal(findBase(repo).commits, 1, 'only what this branch adds');
});

test('a change that is too big keeps whole files, code first, and names the rest', () => {
  const file = (name, size) => `diff --git a/${name} b/${name}\n@@ -0,0 +1 @@\n${'+x\n'.repeat(size)}`;
  const all = file('docs/long.md', 500) + file('src/a.mjs', 300) + file('test/a.test.mjs', 300) + file('src/b.mjs', 300);
  const { text, leftOut } = fitDiff(all, 2100);
  assert.deepEqual([...text.matchAll(/^diff --git a\/(\S+)/gm)].map((m) => m[1]), ['src/a.mjs', 'src/b.mjs']);
  assert.deepEqual(leftOut, ['test/a.test.mjs', 'docs/long.md']);
  assert.deepEqual(fitDiff(all, 1e6), { text: all, leftOut: [] });
  const huge = fitDiff(file('src/huge.mjs', 9000), 5000);
  assert.deepEqual(huge.leftOut, ['src/huge.mjs (in part)']);
  assert.ok(huge.text.length < 5100 && /\+x\n\.\.\. \[the rest of this file did not fit\]/.test(huge.text));

  const repo = shopWithBranch('big');
  put(repo, 'src/huge.mjs', 'export const x = 1;\n'.repeat(12000)); commit(repo, 'huge');
  const sent = packet(repo, 'branch');
  assert.deepEqual(sent.manifest.diffLeftOut, ['src/huge.mjs (in part)']);
  assert.match(sent.text, /Not shown: src\/huge\.mjs \(in part\)/, 'members are told too');
  assert.ok(sent.manifest.estimatedTokens <= sent.manifest.maxTokens);
});

test('it finds what there is to look at, and leaves private things alone', async () => {
  const repo = shopWithBranch('found');
  assert.deepEqual(await findWork(repo), { branch: 'coupons', edited: [], editedTokens: 0, fresh: [], freshToSend: [], base: 'main', commits: 1, branchFiles: 1, branchTokens: 48, back: 1 });
  put(repo, 'src/cart.mjs', 'export const total = 1;\n');
  put(repo, '.env', 'KEY=1\n');
  put(repo, 'src/new.mjs', 'export const fresh = 1;\n');
  put(repo, 'src/secret-codes.mjs', 'export const codes = 1;\n');
  put(repo, 'src/leaky.mjs', `const key = "sk-ant-${'a'.repeat(30)}";\n`);
  put(repo, 'src/enormous.mjs', 'x'.repeat(30000));
  const work = await findWork(repo);
  assert.deepEqual(work.edited, ['src/cart.mjs']);
  assert.deepEqual(work.fresh.sort(), ['src/enormous.mjs', 'src/leaky.mjs', 'src/new.mjs', 'src/secret-codes.mjs']);
  assert.deepEqual(work.freshToSend, ['src/new.mjs'], 'the others are only offered');
  const plain = path.join(own, 'plain'); fs.mkdirSync(plain);
  assert.equal(await findWork(plain), null);
});

/** Just enough of a page to open the "What members will see" window and read it. */
function makeEl(tag) {
  const el = {
    tag, children: [], own: '', dataset: {}, style: {}, open: false, disabled: false,
    get textContent() { return this.own + this.children.map((c) => c.textContent).join(''); }, set textContent(t) { this.children = []; this.own = String(t); },
    get firstChild() { return this.children[0]; },
    append(...more) { this.children.push(...more); more.forEach((c) => { c.parent = el; }); }, replaceChildren(...more) { this.own = ''; this.children = []; this.append(...more); },
    before() {}, remove() {}, setAttribute(k, v) { this[k] = v; }, showModal() { this.open = true; }, close() { this.open = false; this.onclose?.(); },
    all(want) { return this.children.flatMap((c) => [...(c.tag === want ? [c] : []), ...(c.all?.(want) || [])]); },
  };
  return el;
}
async function sendingWindow(t, repo, question, over = {}, lead = []) {
  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: process.env.COUNCIL_HOME });
  t.after(() => app.server.close());
  const callMcpTool = async (name, args) => (await fetch(app.url + '/api/tool', { method: 'POST', headers: { 'x-council-token': app.sessionToken }, body: JSON.stringify({ name, arguments: args }) })).json();
  const state = { repoPath: repo, repoName: 'shop', knownWorkspaces: [], detailLevel: 'technical', workAlong: null, attachDiff: false, ...over };
  const body = makeEl('body');
  const document = { body, createElement: makeEl, createTextNode: (t) => Object.assign(makeEl('#text'), { own: t }) };
  const { checkReviewContext } = runInNewContext(`${pageCheck}\n${slice('function reviewTarget(', '\nfunction presentAnswer(')}\n({ checkReviewContext })`, {
    state, document, callMcpTool, lensId: () => state.lens?.id || null, askContext: () => '', previousRecommendation: () => '', askCostLabel: () => 'nothing extra', leadCostLabel: () => 'one plan', selectFolder() {}, ...pageWords(state), RegExp, String, Number, Math, Promise, Set, Object, Boolean,
  });
  const answer = checkReviewContext(question, ...lead);
  let look;
  const early = await Promise.race([answer, new Promise((next) => { look = setInterval(() => {
    const send = body.children[0]?.all('footer')[0]?.children[1];
    if (send && !/Checking/.test(body.textContent)) next('open');
  }, 20); })]);
  clearInterval(look);
  if (early !== 'open') return { window: null, sent: early };
  const dialog = body.children[0];
  const rows = dialog.all('label').map((l) => `${l.firstChild.checked ? '[x]' : '[ ]'} ${l.textContent}`);
  const button = dialog.all('footer')[0].children[1];
  const settle = async () => { while (/Checking/.test(dialog.textContent)) await new Promise((r) => setTimeout(r, 20)); };
  return { rows, folded: !dialog.all('details')[0].open, button: button.textContent, words: dialog.textContent, tick: async (i, on) => { const box = dialog.all('label')[i].firstChild; box.checked = on; box.onchange(); await settle(); return dialog.all('label').map((l) => l.firstChild.checked); }, send: () => { button.onclick(); return answer; } };
}

test('your code goes along by itself, and you see it before it is sent', async (t) => {
  const repo = shopWithBranch('window');
  put(repo, 'src/cart.mjs', 'export const total = 1;\n');
  put(repo, 'src/new.mjs', 'export const fresh = 1;\n');
  const mine = await sendingWindow(t, repo, 'Review my changes');
  assert.deepEqual(mine.rows, ['[x] My latest changes · 1 file', '[ ] All my work that is not in the main project yet · 1 file', '[x] notes.md', '[x] src/new.mjs · new'], 'what the project says about itself goes along too');
  assert.equal(mine.button, 'Send with these files');
  const sent = await mine.send();
  assert.deepEqual([sent.diff_mode, [...sent.files], typeof sent.preview_key], ['head', ['notes.md', 'src/new.mjs'], 'string']);

  const looked = await sendingWindow(t, repo, 'Review my changes', { lens: { id: 'find-blind-spots', name: 'Find blind spots' } });
  assert.match(looked.words, /Also goes along: the lens “Find blind spots”\./, 'a lens is said before anything is sent');
  assert.notEqual((await looked.send()).preview_key, sent.preview_key, 'what was seen is what goes out, the lens included');
  assert.doesNotMatch(mine.words, /lens/i);

  const merge = await sendingWindow(t, repo, 'Is this safe to merge?', { detailLevel: 'plain' });
  assert.deepEqual(merge.rows, ['[ ] My latest changes · 1 file', '[x] All my work that is not in the main project yet · 1 file', '[x] notes.md', '[x] src/new.mjs · new']);
  assert.deepEqual(await merge.tick(0, true), [true, false, true, true], 'one or the other, as the whole already holds the latest');
  assert.equal((await merge.send()).diff_mode, 'head');
});

test('your code stays here when you say so, or when the question is about something else', async (t) => {
  const repo = shopWithBranch('stays');
  put(repo, 'src/cart.mjs', 'export const total = 1;\n');
  const out = await sendingWindow(t, repo, 'Any bugs in this?', { workAlong: false });
  assert.ok(out.rows.every((r) => r.startsWith('[ ]')), out.rows.join());
  assert.equal(out.button, 'Send only my question');
  assert.equal((await out.send()).diff_mode, 'none');
  const asked = await sendingWindow(t, repo, 'What is a good gift for my mum?', { workAlong: true });
  assert.match(asked.rows[0], /^\[x\] My latest changes/);
});

test('every member gets what the project says about itself, and the window for it comes once', async (t) => {
  const repo = path.join(own, 'farm');
  put(repo, 'HANDOFF.md', 'Never save anything on the device.\n');
  for (let i = 0; i < 14; i++) put(repo, `src/part${i}.mjs`, `export const part${i} = ${i};\n`);
  const seats = [{ provider: 'claude' }, { provider: 'codex' }];
  const q = 'Another AI app gave me the answer below. Which parts of that answer are wrong?\n\nNEXT STEP: Add accounts and a database.';
  const first = await sendingWindow(t, repo, q, { seats });
  assert.deepEqual(first.rows, ['[x] HANDOFF.md']);
  assert.match(first.words, /says about itself, so members know its rules[^]*You see this again only when something in it is new to a member/);
  const sent = await first.send();
  assert.deepEqual([[...sent.files], [...sent.kept_back]], [['HANDOFF.md'], []]);

  const councilHome = process.env.COUNCIL_HOME;
  rememberRead({ repo, councilHome, provider: 'claude', names: ['HANDOFF.md'] });
  assert.ok((await sendingWindow(t, repo, q, { seats })).rows, 'one member never got it, so it is shown again');
  rememberRead({ repo, councilHome, provider: 'codex', names: ['HANDOFF.md'] });
  const again = await sendingWindow(t, repo, 'What is a good gift for my mum?', { seats });
  assert.deepEqual([again.window, [...again.sent.files]], [null, ['HANDOFF.md']], 'no window, and it still goes along');
  assert.ok((await sendingWindow(t, repo, 'Is there a bug in src/part3.mjs?', { seats })).rows.length, 'a question about the code always shows it');
  rememberRead({ repo, councilHome, provider: 'council', names: [], keptBack: ['HANDOFF.md'] });
  assert.deepEqual({ ...(await sendingWindow(t, repo, q, { seats })).sent }, {}, 'unticked once, so it stays back');
});

test('the Lead gets the project from the first message on, and a chat is stopped only for names nobody saw yet', async (t) => {
  const repo = path.join(own, 'orders');
  put(repo, 'README.md', 'Regulars say their orders vanish.\n');
  put(repo, 'src/list.mjs', 'const list = [];\n');
  put(repo, 'src/page.mjs', 'export const page = 1;\n');
  const lead = ['Claude', 'claude'];
  const q = 'Regulars say their orders vanish. What should I do first?';
  const first = await sendingWindow(t, repo, q, {}, lead);
  assert.deepEqual(first.rows.sort(), ['[x] README.md', '[x] src/list.mjs', '[x] src/page.mjs']);
  assert.match(first.words, /What Claude will see[^]*so Claude knows what this is about[^]*Choose what goes along[^]*You see this again only for files that are new to Claude[^]*one plan/);
  assert.equal(first.button, 'Send with these files');
  assert.equal(first.folded, true, 'the names at a glance, the ticks only when asked for');
  await first.tick(2, false);
  const sent = await first.send();
  assert.deepEqual([sent.files.length, sent.kept_back.length], [2, 1]);

  const councilHome = process.env.COUNCIL_HOME;
  rememberRead({ repo, councilHome, provider: 'claude', names: [...sent.files], keptBack: [...sent.kept_back] });
  const next = await sendingWindow(t, repo, 'And the price of flour?', {}, lead);
  assert.deepEqual([next.window, next.sent.diff_mode, [...next.sent.files].sort()], [null, 'none', [...sent.files].sort()], 'no window, the same files');
  put(repo, 'src/new-thing.mjs', 'export const fresh = 1;\n');
  assert.ok((await sendingWindow(t, repo, q, {}, lead)).rows.includes('[x] src/new-thing.mjs'));
  assert.ok((await sendingWindow(t, repo, q, { pickFiles: true }, lead)).rows.length > 2, 'someone who wants to choose always can');
  rememberRead({ repo, councilHome, provider: 'claude', names: [] });
  assert.deepEqual({ ...(await sendingWindow(t, repo, 'And the price of flour?', {}, lead)).sent }, {}, 'sent alone last time, so no window now');
  assert.ok((await sendingWindow(t, repo, 'Is there a bug in src/list.mjs?', {}, lead)).rows.length, 'a question about the code asks again');

  const everyone = await sendingWindow(t, repo, q, { chat: { context: { files: ['src/page.mjs'] } } });
  assert.deepEqual(everyone.rows, ['[x] src/page.mjs', '[x] README.md'], 'the Council starts from what the Lead read, and knows the project');
  assert.match(everyone.words, /What members will see/);
});

function firstScreen(over = {}, { how = '', isNew = false, more = {} } = {}) {
  const place = () => { const on = new Set(['hidden']); const list = () => ({ buttons: [], replaceChildren(...b) { this.buttons = b; } }); const parts = { strong: {}, span: {}, '.work-do': list(), '.start-do': list() };
    return { parts, on, classList: { toggle: (c, yes) => (yes ? on.add(c) : on.delete(c)), contains: (c) => on.has(c) }, querySelector: (q) => parts[q] }; };
  const [box, line] = [place(), place()];
  const field = { value: '', focus() {}, setSelectionRange() {} };
  const pressed = [];
  const state = { scope: 'repo', askMode: 'review', objective: '', parentRunId: '', workAlong: null, activity: 'idle', detailLevel: 'technical', ...over };
  const draw = runInNewContext(`${pageCheck}\n${slice('const STARTERS =', 'let workAsked = 0;')}\n${slice('function fewNames(', 'function selectGuideTab(')}\n({ renderWorkStart, hasQuestion })`, {
    state, standaloneCfg: {}, ...pageWords(state), renderAll() {}, renderAskCost() {}, setAskMode: (m) => pressed.push(m),
    howToFor: () => how, leadMember: () => ({ name: 'Claude' }), askEveryone: () => pressed.push('everyone'), tourTaken: () => !isNew, startTour: () => pressed.push('tour'), ...more, RegExp, String, Number, Math, JSON, Boolean, Object,
    document: { getElementById: (id) => ({ workStart: box, startLine: line, northStar: field })[id] || { click: () => pressed.push('ask') }, createElement: () => ({}) },
  });
  const said = (at, words, list) => (at.on.has('hidden') || at.on.has('quiet') ? '' : [at.parts[words].textContent, ...at.parts[list].buttons.map((b) => `[${b.textContent}]`)].filter(Boolean).join(' '));
  const show = () => { draw.renderWorkStart(); return said(line, 'span', '.start-do'); };
  return { show, state, pressed, press: (i) => line.parts['.start-do'].buttons[i].onclick(), above: () => said(box, 'strong', '.work-do'), box, line, hasQuestion: draw.hasQuestion };
}
const WORK = { branch: 'coupons', edited: [], fresh: [], freshToSend: [], base: 'main', commits: 0, branchFiles: 0, back: 3 };

test('the first screen starts from your work', () => {
  const changed = firstScreen({ work: { ...WORK, edited: ['src/cart.mjs'], fresh: ['src/new.mjs'] } });
  assert.equal(changed.show(), 'You have 2 changed files [Review them]');
  changed.press(0);
  assert.deepEqual([changed.state.workAlong, changed.pressed], ['head', ['ask']], 'one press, and the changes go along');
  assert.equal(changed.show(), 'Your 2 changed files go along with this question [Leave out]');
  changed.press(0);
  assert.equal(changed.show(), 'Is this about your 2 changed files? [Send along]');

  const finished = { ...WORK, commits: 2, branchFiles: 5 };
  const plain = firstScreen({ work: finished });
  assert.equal(plain.show(), 'You have finished work that is not in the main project yet [Check it]');
  plain.press(0);
  assert.equal(plain.state.workAlong, 'branch');
  assert.equal(firstScreen({ work: { ...finished, edited: ['a.mjs'] } }).show(), 'You have 1 changed file [Review it] [Check all my work]');
});

test('without changes, or without code, it offers simple ways to start', () => {
  const none = firstScreen({ scope: 'general', work: null });
  assert.equal(none.show(), '[Get unstuck] [Help me decide] [Check something]');
  none.press(1);
  assert.equal(none.state.objective, 'Help me decide: should I ');
  assert.equal(none.hasQuestion(), false, 'a start is not a question yet');
  none.state.objective += 'rent or buy?';
  assert.equal(none.hasQuestion(), true);
  assert.deepEqual(none.pressed, [], 'nothing was asked');
  none.show();
  assert.deepEqual([none.line.on.has('quiet'), none.line.on.has('hidden')], [true, false], 'it steps aside while someone types, and keeps its place');
  assert.match(firstScreen({ work: WORK }).show(), /\[Check my last change\]/);
  assert.equal(firstScreen({ work: undefined }).show(), '', 'nothing is claimed before Council has looked');
  assert.equal(firstScreen({ work: WORK, activity: 'reviewing' }).show(), '');
});

test('someone new can start right away or be shown around, and a question about Council brings up nothing while they type', () => {
  const newcomer = firstScreen({ scope: 'general', work: null }, { isNew: true });
  assert.equal(newcomer.show(), '[Get unstuck] [Help me decide] [Show me around]');
  newcomer.press(2);
  assert.deepEqual(newcomer.pressed, ['tour']);
  assert.doesNotMatch(firstScreen({ scope: 'general', work: null, recentRuns: [{}] }, { isNew: true }).show(), /around/, 'not once they have asked something');
  assert.match(firstScreen({ work: { ...WORK, edited: ['a.mjs'] } }, { isNew: true }).show(), /Review it/, 'their own work comes first');
  for (const how of ['start', 'lead']) assert.equal(firstScreen({ work: null, scope: 'general', objective: 'what do i do here' }, { how }).show(), firstScreen({ work: null, scope: 'general', objective: 'should i open a café' }).show());
});

test('the table opens empty: it never brings up earlier work, and the box above it is only for setting the table', () => {
  const asked = [];
  const earlier = Object.fromEntries(['checkInNow', 'bringUp'].map((name) => [name, () => { asked.push(name); return ['Kept from Thursday: something old', 'Codex warned about this.', [['Take it up', () => {}]]]; }]));
  const left = { bring: { key: 'a' }, waiting: [{ runId: 'r', state: 'keep', step: 'Totals add up' }] };
  for (const over of [{ scope: 'general', work: null, left }, { work: WORK, left }, { work: { ...WORK, edited: ['a.mjs'] }, left }]) {
    const page = firstScreen(over, { more: earlier });
    page.show();
    assert.equal(page.above(), '');
    assert.equal(page.box.on.has('hidden'), true, 'no box, and no gap where it was');
    assert.doesNotMatch(page.show(), /Kept|old|Totals/);
  }
  assert.deepEqual(asked, []);

  let table = ['Your table is set', 'Claude and Codex can answer now.', [['Check my project', () => {}]]];
  const setting = firstScreen({ work: null, scope: 'general' }, { more: { tableSays: () => table } });
  assert.equal(setting.show(), '', 'one thing at a time');
  assert.equal(setting.above(), 'Your table is set [Check my project]');
  table = null;
  setting.state.objective = 'Should codes run out?';
  setting.show();
  assert.deepEqual([setting.box.on.has('hidden'), setting.box.on.has('quiet')], [false, true], 'what they type in stays where it is');
});

test('a second look shows members the same branch, and says so first', async () => {
  const repo = shopWithBranch('second');
  const run = { ...review('Share the cart code so we can check it.'), runId: 'second-1', workspacePath: repo, question: 'Is the cart total right?', manifest: { diffMode: 'branch', includedFiles: [], diffHunks: 1 } };
  put(process.env.COUNCIL_RUNS_DIR, 'second-1/run.json', JSON.stringify(run));
  put(process.env.COUNCIL_RUNS_DIR, 'second-2/run.json', JSON.stringify({ ...run, runId: 'second-2', manifest: { diffMode: 'none' } }));
  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: process.env.COUNCIL_HOME });
  try {
    for (const run_id of ['second-1', 'second-2']) {
      const res = await (await fetch(app.url + '/api/tool', { method: 'POST', headers: { 'x-council-token': app.sessionToken }, body: JSON.stringify({ name: 'council_open_run', arguments: { run_id } }) })).json();
      const next = res.result.structuredContent.review.decisionBrief.nextAction;
      assert.equal(next.payload.diffMode, 'branch');
      assert.equal(next.steps[0], 'Show the members these files: src/cart.mjs, and your work on this branch.');
    }
  } finally {
    app.server.close();
  }
});

test('the command line says when code stays behind, and stops at a comparison it does not know', async () => {
  const repo = shopWithBranch('cli');
  const ask = (...args) => new Promise((done) => {
    const child = spawn(process.execPath, [path.resolve(import.meta.dirname, '../src/cli.mjs'), 'ask', ...args, '--preview', '--repo', repo], {
      windowsHide: true, env: { ...process.env, COUNCIL_ALLOWED_WORKSPACES: repo, ANTHROPIC_API_KEY: 'test', GEMINI_API_KEY: 'test' },
    });
    const said = { stdout: '', stderr: '' };
    for (const out of ['stdout', 'stderr']) child[out].on('data', (text) => { said[out] += text; });
    child.on('close', (status) => done({ ...said, status }));
  });
  const q = 'Is this safe to merge?';
  const [forgot, sent, wrong] = await Promise.all([ask(q), ask(q, '--diff', 'branch'), ask(q, '--diff', 'banana')]);
  assert.match(forgot.stderr, /goes out without your code.*--diff branch/);
  assert.match(sent.stdout, /everything since main \(1 hunk\)/);
  assert.doesNotMatch(sent.stderr, /without your code/);
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /^There is no branch or commit called "banana" here\.[^\n]*\n$/);
});
