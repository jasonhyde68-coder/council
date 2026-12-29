import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { LEAD_CSS, LEAD_JS } from '../src/lead-page.mjs';
import { checkInDue } from '../src/your-work.mjs';

const page = renderInteractiveFlightCard();
const HOUR = 3600e3;
const ago = (h) => new Date(Date.now() - h * HOUR).toISOString();

/** Just enough of a page to draw on. */
function makeEl(tag = 'div') {
  const node = { tag, children: [], dataset: {}, style: {}, className: '', disabled: false, attrs: {}, own: '',
    append(...kids) { node.children.push(...kids); }, prepend(...kids) { node.children.unshift(...kids); }, replaceChildren(...kids) { node.children = kids; },
    setAttribute(k, v) { node.attrs[k] = v; }, getAttribute: (k) => node.attrs[k] ?? null, set textContent(v) { node.own = String(v); node.children = []; },
    get textContent() { return node.own + node.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(' '); },
    classList: { has: new Set(), toggle(c, on) { if (on) this.has.add(c); else this.has.delete(c); }, add(c) { this.has.add(c); }, remove(c) { this.has.delete(c); }, contains(c) { return this.has.has(c); } } };
  return node;
}
const buttons = (n) => (n.children || []).flatMap((c) => (typeof c === 'string' ? [] : c.tag === 'button' ? [c] : buttons(c)));
const names = (n) => buttons(n).map((b) => b.textContent);

const sonnet = { id: 'sonnet', name: 'Sonnet', provider: 'claude' };
const point = (key, more = {}) => ({ key, kind: 'warned', by: 'Codex', what: 'What ' + key + ' says', where: 'src/a.mjs:1', rank: 1, createdAt: ago(80), worker: sonnet, ...more });
const session = (id, hours, more = {}) => ({ id, from: ago(hours + 1), to: ago(hours), now: false, asked: [{ runId: 'run-' + id, at: ago(hours + 1), title: 'Question of ' + id }], commits: [], ...more });

function app(left = {}, { developer = false, state: more = {}, tool = async () => ({ ok: true, result: { structuredContent: {} } }) } = {}) {
  const nodes = {}, sent = [], opened = [];
  const lines = { on: false };
  const state = { view: 'start', askMode: 'review', activity: 'idle', objective: '', seats: [], left: { waiting: [], earlier: [], needed: [], wants: [], you: [], away: [], sessions: [], ...left }, ...more };
  const api = runInNewContext(LEAD_JS + '\n({ renderYourWork, renderNeeded, renderSessionPage, drawSessions, bringUp, keptThing, pointRow, awayRow, pointNow, fixPoints, doneIn, nameFixButton, ticked, openWork, openNeeded, AWAY_WORDS, POINT_WORDS })', {
    flow: {}, miniPath: () => null, opensOn: () => (lines.on ? { view: 'start', tablePlayback: true } : null),
    state, standaloneCfg: {}, ownName: (name) => name, say: (words, plain) => (developer ? words : plain ?? words), document: { getElementById: (id) => (nodes[id] ??= makeEl()), createElement: makeEl },
    callMcpTool: async (name, args) => { sent.push([name, args]); return tool(name, args); }, setToast: (t) => sent.push(['toast', t]), renderAll() {}, toggleRail() {}, currentFolder: () => 'x', folderLoading: false, folderRevision: 0, persistTabState() {}, refreshWork() {}, ideaFolder: () => ({}), sessionForFolder: () => '',
    isIdle: () => true, selectFolder: (...a) => opened.push(a), openHistoricalRun: (id) => opened.push([id]), scrollArea() {}, layoutScreen() {}, watchWork: (id) => opened.push(['watch', id]), sessionStorage: { getItem: () => JSON.stringify({ id: 'visit-1', seen: Date.now() }), setItem() {} },
    AIS: { claude: 'Claude' }, reviewPage: '', setTimeout() {}, clearTimeout() {}, previousRecommendation: () => '', leadSeat: () => null, wordRailButton() {}, onPlan: () => true, checkInDue, ideaFolder: () => ({ repo_path: 'x' }),
  });
  return { ...api, state, nodes, sent, opened, lines };
}

test('the left side shows what goes on, what is in the queue and what was done, and only opens things', () => {
  const now = session('today', 0, { now: true, commits: [
    { hash: 'aaa1111', at: ago(0.1), subject: 'fix(mail): never twice', what: 'Never twice', files: 1 }, { hash: 'bbb2222', at: ago(0.2), subject: 'x', what: 'Two', files: 1 },
    { hash: 'ccc3333', at: ago(0.3), subject: 'x', what: 'Three', files: 2 }, { hash: 'ddd4444', at: ago(0.4), subject: 'x', what: 'Four', files: 1 }] });
  const left = { sessions: [now], waiting: [{ runId: 'w', state: 'working', step: 'Work that runs' }, { runId: 'k', state: 'keep', step: 'Work to look at' }, { runId: 'y', state: 'yes', step: 'A next step' }],
    needed: [{ runId: 'r', title: 'Old', points: [point('less', { rank: 3 }), point('most', { rank: 0 }), point('busy', { fixing: { runId: 'f', state: 'working', by: 'Sonnet' } })] }] };
  for (const developer of [false, true]) {
    const { nodes, renderYourWork } = app(left, { developer });
    renderYourWork();
    assert.match(nodes.workNow.textContent, /Work that runs.*Work to look at/);
    assert.match(nodes.workWaiting.textContent, /A next step.*What most says.*What less says/, 'most serious first');
    assert.doesNotMatch(nodes.workWaiting.textContent, /busy|Work that runs/, 'nothing stands in two places');
    assert.match(nodes.workDone.textContent, /aaa1111.*bbb2222.*ccc3333/);
    assert.match(nodes.workDone.textContent, developer ? /fix\(mail\)/ : /Never twice/);
    assert.match(nodes.workDone.textContent, /All 4/);
    for (const id of ['workNow', 'workWaiting', 'workDone']) assert.doesNotMatch(names(nodes[id]).join(), /Fix it|Keep it/, 'the work itself is in the middle');
  }
});

test('"Did this do what you wanted?" waits under "Your work", and counts as asked once someone sees the answers', () => {
  const checkIns = [{ goalId: 'g', title: 'Codes by mail', keptAt: ago(80), keptIn: 'visit-0' }];
  const { nodes, renderYourWork, renderNeeded, state, sent } = app({ checkIns });
  renderYourWork();
  assert.match(nodes.workNow.textContent, /You kept this.*Did "Codes by mail" do what you wanted\?/);
  assert.deepEqual(sent, [], 'a line on the left is not asking yet');
  state.view = 'needed';
  renderNeeded();
  assert.match(nodes.neededPages.textContent, /Did "Codes by mail" do what you wanted\?/);
  assert.deepEqual(names(nodes.neededPages).slice(0, 4), ['Yes', 'Not quite', 'Drop it', 'Ignore']);
  assert.deepEqual([sent[0][1].op, sent[0][1].asked, sent.length], ['check_in', true, 1]);
  assert.doesNotMatch(app({ checkIns: [{ ...checkIns[0], askedIn: 'visit-0' }] }).nodes.workNow?.textContent || '', /Codes/);
});

test('the number on the left is the number of rows on the page it opens', () => {
  const { nodes, renderYourWork, renderNeeded, state } = app({ waiting: [{ runId: 'y', state: 'yes', step: 'A next step' }, { runId: 'z', state: 'split', step: 'Pick one' }],
    needed: [{ runId: 'r', title: 'Old', points: ['a', 'b', 'c', 'd', 'e'].map((k, i) => point(k, { rank: i })) }] });
  renderYourWork();
  const total = Number(nodes.workWaiting.textContent.match(/still open · (\d+)/)[1]);
  state.view = 'needed';
  renderNeeded();
  const rows = (n) => n.children.flatMap((c) => (typeof c === 'string' ? [] : /needed-row/.test(c.className) ? [c] : rows(c)));
  const open = rows(nodes.neededPages).filter((r) => !/Look what is solved/.test(r.textContent));
  assert.equal(open.length, total);
  assert.equal(total, 7);
});

test('each thing that was found has "Fix it", and says what became of it', () => {
  const { pointRow, awayRow, AWAY_WORDS } = app();
  assert.deepEqual(names(pointRow(point('a'))), ['What a says', 'Fix it', '✓', '×']);
  assert.deepEqual(names(pointRow(point('a', { kind: 'step', canStart: true }))), ['What a says', 'Do it', '✓', '×']);
  assert.deepEqual(names(pointRow(point('a', { kind: 'step' })))[1], 'Open it');
  assert.ok(!names(pointRow(point('a', { worker: null }))).includes('Fix it'), 'no button that cannot work');
  const busy = pointRow(point('a', { fixing: { runId: 'f', state: 'keep', by: 'Sonnet' } }));
  assert.match(busy.textContent, /waiting for your yes/);
  assert.deepEqual(names(busy), ['What a says', 'Look at it']);
  assert.match(pointRow(point('a', { seen: { by: 'Sonnet', at: ago(1), note: 'Line 4 is the same.' } })).textContent, /still open: Line 4 is the same/);
  for (const why of ['fixed', 'checked', 'solved', 'changed', 'commit', 'done', 'dropped', 'dropped_idea', 'moved_on', 'old']) {
    assert.ok(AWAY_WORDS[why], why);
    const row = awayRow({ ...point('a'), why, by: 'Cursor', at: ago(1), hash: 'abc1234' });
    assert.match(row.textContent, /abc1234/);
    assert.ok(names(row).includes('Put back'), 'nothing is put away for good');
  }
  assert.match(AWAY_WORDS.dropped({ by: 'Cursor' }), /Cursor/);
  assert.match(AWAY_WORDS.dropped({ by: 'you' }), /You said/);
});

test('several that are ticked go together, and a refusal says why and changes nothing', async () => {
  const keys = ['a', 'b'];
  const left = { needed: [{ runId: 'r', title: 'Old', points: keys.map((k) => point(k)) }] };
  const ok = app(left, { tool: async () => ({ ok: true, result: { structuredContent: { runId: 'fix-1', left: { waiting: [], needed: [] } } } }) });
  keys.forEach((k) => ok.ticked.add(k));
  ok.nameFixButton();
  assert.equal(ok.nodes.neededFixBtn.textContent, 'Fix these 2');
  await ok.nodes.neededFixBtn.onclick();
  assert.deepEqual(ok.sent[0][1].points.join(), 'a,b');
  assert.equal(ok.sent[0][1].worker_id, 'sonnet');
  assert.deepEqual(ok.opened, [['watch', 'fix-1']]);
  assert.equal(ok.ticked.size, 0);
  const no = app(left, { tool: async () => ({ ok: true, result: { structuredContent: { blocker: 'Sonnet is out for today.', worker: { id: 'codex', name: 'Codex', provider: 'codex' } } } }) });
  await no.fixPoints(['a'], sonnet, null);
  assert.deepEqual(no.sent.at(-1), ['toast', 'Sonnet is out for today.']);
  assert.match(no.pointRow(point('a')).textContent, /Codex can fix this/, 'the next press goes to who can');
});

test('one kept thing at a pause: with a day, three answers, and never from what they are in the middle of', async () => {
  const bring = { ...point('a', { kind: 'agreed' }), runId: 'old' };
  const { bringUp, keptThing, sent } = app({ bring });
  const [words, small, choices] = bringUp();
  assert.match(words, /^Kept from .+: What a says$/);
  assert.match(small, /Sonnet can fix it on a separate copy/);
  assert.deepEqual([...choices].map((c) => c[0]), ['Fix it', 'Later', 'Not needed']);
  assert.deepEqual([...choices].map((c) => c[2]), ['primary', 'ghost', 'ghost'], 'one orange button');
  assert.deepEqual(names(keptThing()), ['Fix it', 'Later', 'Not needed']);
  assert.ok(buttons(keptThing()).every((b) => !/primary/.test(b.className)), 'quiet under work that was just kept');
  await choices[1][1]();
  assert.equal(sent[0][1].op, 'later');
  assert.equal(sent[0][1].brought, true);
  assert.equal(app({ bring, answeredIn: sent[0][1].visit }).bringUp(), null, 'once a visit');
  assert.equal(app({ bring, sessions: [session('s', 0, { now: true, asked: [{ runId: 'old', at: ago(0.1), title: 'x' }] })] }).bringUp(), null);
  assert.equal(app().bringUp(), null);
});

test('a session shows what was asked, every saved version with its hash, and what is still open', () => {
  const s = session('one', 70, { commits: [{ hash: 'aaa1111', at: ago(70.5), subject: 'feat: a list', what: 'A list', files: 2 }] });
  const solved = { ...point('z'), why: 'fixed', by: 'Sonnet', at: ago(70.2) };
  const { nodes, renderSessionPage, drawSessions } = app({ sessions: [session('today', 0, { now: true }), s], needed: [{ runId: 'run-one', title: 'x', points: [point('a')] }], away: [solved, { ...solved, key: 'y', what: 'Outside', at: ago(2) }] }, { state: { view: 'session', sessionId: 'one' } });
  renderSessionPage();
  const text = nodes.viewSession.textContent;
  for (const part of [/Still open from this session.*What a says/, /aaa1111 A list/, /What z says/, /What you asked.*Question of one/, /1 question · 1 commit · 1 still open/]) assert.match(text, part);
  assert.doesNotMatch(text, /Outside/, 'what was solved later belongs to that later session');
  assert.equal(buttons(nodes.viewSession).filter((b) => /primary/.test(b.className)).length, 1);
  const list = makeEl();
  drawSessions(list);
  assert.equal(list.children.length, 2, 'what was asked today, then the earlier session');
  assert.match(list.textContent, /Question of today.*Question of one/);
});

test('every question of today is on the left, told apart, and opens its own answer', async () => {
  const asked = [{ runId: 'a', at: ago(0.5), title: 'Which currency?' }, { runId: 'b', at: ago(0.4), title: 'Second round: Which currency?' }, { runId: 'c', at: ago(0.3), title: 'Which currency?', lens: 'Original thinking' },
    { chatId: 'talk', at: ago(0.2), title: 'And the receipt?' }, { runId: 'f', at: ago(0.1), title: 'Fix it', fix: true }];
  const a = app({ sessions: [session('today', 0, { now: true, asked })] }, { state: { tablePlayback: true, review: { runId: 'c' }, repoPath: 'C:/x' } }), list = makeEl();
  a.drawSessions(list);
  const rows = buttons(list);
  assert.equal(rows.length, 4, 'a fix is not a question');
  assert.match(rows[0].textContent, /And the receipt\?.*With your Lead/, 'newest first');
  assert.match(rows[1].textContent, /Original thinking/);
  assert.match(rows[2].textContent, /^ *Which currency\?.*Second round/);
  assert.deepEqual(rows.map((r) => /active/.test(r.className)), [false, true, false, false], 'the open one stands out');
  await rows[3].onclick();
  assert.equal(a.sent[0][1].run_id, 'a');
});

test('a page opened over the full answer leaves that answer under it', () => {
  const a = app({}, { state: { view: 'review', review: { runId: 'r' }, tablePlayback: false } });
  a.lines.on = true;
  a.openNeeded();
  assert.deepEqual([a.state.view, a.state.tablePlayback], ['needed', true]);
  const home = app({}, { state: { view: 'start', tablePlayback: false, review: { runId: 'r' } } });
  home.lines.on = true;
  home.openNeeded();
  assert.equal(home.state.tablePlayback, false, 'from the question box Back leads to the question box');
});

test('an answer from the same project opens without leaving the page first, and what was typed stays', async () => {
  let while_;
  const a = app({}, { state: { view: 'needed', objective: 'half a question', repoPath: 'C:/x' }, tool: async () => { while_ = a.state.view; return { ok: true, result: { structuredContent: { review: { runId: 'old', question: 'Old question' } } } }; } });
  await a.openWork({ runId: 'old' });
  assert.deepEqual([a.sent.length, a.sent[0][0], a.opened.length, while_], [1, 'council_open_run', 0, 'needed']);
  assert.deepEqual([a.state.view, a.state.review.runId, a.state.objective], ['review', 'old', 'half a question']);
  a.state.tablePlayback = false;
  a.lines.on = true;
  await a.openWork({ runId: 'old' });
  assert.deepEqual([a.state.view, a.state.tablePlayback], ['start', true], 'on the main screen, with its step first');
  const gone = app({}, { state: { view: 'needed' }, tool: async () => ({ ok: false, error: 'Run not found.' }) });
  await gone.openWork({ runId: 'old' });
  assert.deepEqual([gone.state.view, gone.sent.at(-1)[1]], ['needed', 'Run not found.']);
});

test('the tab looks the same in both views, and every finding in an answer can be fixed from there', () => {
  for (const id of ['workNow', 'workWaiting', 'workDone', 'queueHead', 'doneHead', 'earlierHead']) assert.ok(page.includes('id="' + id + '"'), id);
  assert.doesNotMatch(LEAD_CSS, /:not\(\.guided\) \.your-work\{display:none/);
  assert.match(page, /addFix\(actBar, r, 'warned', idx\)/);
  assert.match(page, /addFix\(acts, r, 'agreed', i\)/);
});
