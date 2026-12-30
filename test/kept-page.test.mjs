import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { ASKS_JS } from '../src/asks-page.mjs';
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
    classList: { has: new Set(), toggle(c, on) { if (on) this.has.add(c); else this.has.delete(c); }, add(c) { this.has.add(c); }, remove(c) { this.has.delete(c); }, contains(c) { return this.has.has(c); } }, contains: () => false, focus() {} };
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
  const api = runInNewContext(LEAD_JS + ASKS_JS + '\n({ renderYourWork, renderNeeded, renderSessionPage, drawAsks, drawLast, askOf, asksOpen, bringUp, needsYou, waitCount, pointRow, awayRow, pointNow, fixPoints, doneIn, nameFixButton, ticked, openWork, openNeeded, AWAY_WORDS, POINT_WORDS })', {
    doesIt: (w) => w.name + ' does it.', openHealth() {}, pressSignIn() {}, flow: {}, flowEl: (id) => (nodes[id] ??= makeEl()), memberFace: () => '', renderRailAndRecent() {}, miniPath: () => null, opensOn: () => (lines.on ? { view: 'start', tablePlayback: true } : null),
    lookInto: (b) => b, state, standaloneCfg: {}, ownName: (name) => name, say: (words, plain) => (developer ? words : plain ?? words), document: { getElementById: (id) => (nodes[id] ??= makeEl()), createElement: makeEl },
    callMcpTool: async (name, args) => { sent.push([name, args]); return tool(name, args); }, setToast: (t) => sent.push(['toast', t]), renderAll() {}, toggleRail() {}, currentFolder: () => 'x', folderLoading: false, folderRevision: 0, persistTabState() {}, refreshWork() {}, ideaFolder: () => ({}), sessionForFolder: () => '',
    isIdle: () => true, selectFolder: (...a) => opened.push(a), openHistoricalRun: (id) => opened.push([id]), scrollArea() {}, layoutScreen() {}, watchWork: (id) => opened.push(['watch', id]), sessionStorage: { getItem: () => JSON.stringify({ id: 'visit-1', seen: Date.now() }), setItem() {} },
    AIS: { claude: 'Claude' }, reviewPage: '', setTimeout() {}, clearTimeout() {}, previousRecommendation: () => '', leadSeat: () => null, wordRailButton() {}, onPlan: () => true, checkInDue, ideaFolder: () => ({ repo_path: 'x' }),
  });
  return { ...api, state, nodes, sent, opened, lines };
}

const theAsk = (key, more = {}) => ({ key: 'r:' + key, title: 'Ask ' + key, words: 'Ask ' + key, at: ago(3), last: ago(1), council: true, state: 'answered', open: 0, point: '', parts: [{ key: 'r:' + key, runId: key, at: ago(3), title: 'Ask ' + key, kind: 'council' }], ...more });

test('the left side has one entry per ask: what waits stands first, and nothing is started from there', () => {
  const now = session('today', 0, { now: true, commits: [{ hash: 'aaa1111', at: ago(0.1), subject: 'x', what: 'One', files: 1 }] });
  const asks = [theAsk('new'), theAsk('work', { state: 'keep', row: { runId: 'work', state: 'keep', step: 'x' } }), theAsk('lost', { state: 'unanswered', council: false, parts: [{ key: 'p:1', noteId: '1', pending: 'unanswered', title: 'Ask lost', kind: 'council', at: ago(1) }] })];
  const { nodes, renderYourWork, drawAsks, asksOpen } = app({ sessions: [now], asks, waiting: [{ runId: 'y', state: 'yes', step: 'A next step' }], needed: [{ runId: 'r', title: 'Old', points: [point('a'), point('busy', { fixing: { runId: 'f', state: 'working', by: 'Sonnet' } })] }] });
  asks.forEach((a) => asksOpen.set(a.key, true));
  const list = makeEl();
  drawAsks(list);
  assert.match(list.textContent, /Waiting for you.*Ask work.*Ask lost.*No answer came.*Everything you asked.*Ask new/);
  assert.equal(list.textContent.match(/Ask new/g).length, 1, 'nothing stands in two places');
  assert.doesNotMatch(names(list).join(), /Fix it|Keep it|Do it/, 'the work itself is in the middle');
  renderYourWork();
  assert.match(nodes.workFoot.textContent, /Everything still open 2.*Done this session 1/);
});

test('what somebody is still at does not count as waiting, and has a heading of its own', () => {
  const asks = [theAsk('going', { state: 'working', row: { runId: 'going', state: 'working', step: 'x' } }), theAsk('mine', { state: 'keep', row: { runId: 'mine', state: 'keep', step: 'x' } })];
  const { drawAsks, waitCount } = app({ asks, waiting: [{ runId: 'going', state: 'working', step: 'x' }, { runId: 'mine', state: 'keep', step: 'x' }] });
  const list = makeEl();
  drawAsks(list);
  assert.match(list.textContent, /Waiting for you.*Ask mine.*Going on now.*Ask going/);
  assert.equal(waitCount(), 1);
});

test('the empty box says what was asked last, and only then', () => {
  const { nodes, drawLast, state } = app({ asks: [theAsk('new'), theAsk('old')] });
  drawLast('ask');
  assert.equal(nodes.flowLast.hidden, false);
  assert.match(nodes.flowLast.textContent, /^\u21a9 .*Ask new/, 'it leads back, and looks like it');
  const talk = app({ asks: [theAsk('talk', { council: false, parts: [{ key: 'c:1', chatId: '1', at: ago(1), title: 'Tell me about it', back: 'Where is that work?', kind: 'lead' }] })] });
  talk.drawLast('ask');
  assert.match(talk.nodes.flowLast.textContent, /Where is that work\?/, 'what they said last is where it opens');
  for (const [mode, more] of [['answer', {}], ['ask', { objective: 'Something new' }], ['ask', { objective: '', parentRunId: 'x' }]]) {
    Object.assign(state, more);
    drawLast(mode);
    assert.equal(nodes.flowLast.hidden, true);
  }
  assert.equal(app({ asks: [] }).nodes.flowLast?.textContent || '', '');
});

test('"Did this do what you wanted?" waits under "Your work", and counts as asked once someone sees the answers', () => {
  const checkIns = [{ goalId: 'g', title: 'Codes by mail', keptAt: ago(80), keptIn: 'visit-0' }];
  const { nodes, drawAsks, renderNeeded, state, sent } = app({ checkIns }), list = makeEl();
  drawAsks(list);
  assert.match(list.textContent, /Did "Codes by mail" do what you wanted\?.*You kept this/);
  assert.deepEqual(sent, [], 'a line on the left is not asking yet');
  state.view = 'needed';
  renderNeeded();
  assert.match(nodes.neededPages.textContent, /Did "Codes by mail" do what you wanted\?/);
  assert.deepEqual(names(nodes.neededPages).slice(0, 4), ['Yes', 'Not quite', 'Drop it', 'Ignore']);
  assert.deepEqual([sent[0][1].op, sent[0][1].asked, sent.length], ['check_in', true, 1]);
  const later = makeEl();
  app({ checkIns: [{ ...checkIns[0], askedIn: 'visit-0' }] }).drawAsks(later);
  assert.doesNotMatch(later.textContent, /Codes/);
});

test('the number on the left is the number of rows on the page it opens', () => {
  const { nodes, renderYourWork, renderNeeded, state } = app({ waiting: [{ runId: 'y', state: 'yes', step: 'A next step' }, { runId: 'z', state: 'split', step: 'Pick one' }],
    needed: [{ runId: 'r', title: 'Old', points: ['a', 'b', 'c', 'd', 'e'].map((k, i) => point(k, { rank: i })) }] });
  renderYourWork();
  const total = Number(nodes.workFoot.textContent.match(/still open (\d+)/)[1]);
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
  assert.deepEqual(ok.sent.filter(([name]) => name === 'council_open_run').map(([, a]) => a.run_id), ['fix-1'], 'the work comes up by itself');
  const gone = app(left, { tool: async () => { gone.state.view = 'review'; return { ok: true, result: { structuredContent: { runId: 'fix-2' } } }; } });
  await gone.fixPoints(['a'], sonnet, null);
  assert.ok(!gone.sent.some(([name]) => name === 'council_open_run'), 'nobody is pulled away from where they went meanwhile');
  const no = app(left, { tool: async () => ({ ok: true, result: { structuredContent: { blocker: 'Sonnet is out for today.', worker: { id: 'codex', name: 'Codex', provider: 'codex' } } } }) });
  await no.fixPoints(['a'], sonnet, null);
  assert.deepEqual(no.sent.at(-1), ['toast', 'Sonnet is out for today.']);
  assert.match(no.pointRow(point('a')).textContent, /Codex can fix this/, 'the next press goes to who can');
});

test('one warning at a time, first in "Your work": with a day, three answers, and never from what they are in the middle of', async () => {
  const bring = { ...point('a', { kind: 'agreed' }), runId: 'old' };
  const { bringUp, needsYou, waitCount, drawAsks, asksOpen, sent } = app({ bring });
  const [words, small, choices] = bringUp();
  assert.match(words, /^Warned .+: What a says$/);
  assert.match(small, /Sonnet can fix it on a separate copy/);
  assert.deepEqual([...choices].map((c) => c[0]), ['Fix it', 'Later', 'Not needed']);
  assert.deepEqual([...choices].map((c) => c[2]), ['primary', 'ghost', 'ghost'], 'one orange button');
  assert.deepEqual([needsYou().length, waitCount()], [1, 1], 'it counts in the number');
  const list = makeEl();
  drawAsks(list);
  assert.match(list.textContent, /^Waiting for you.*What a says/);
  assert.doesNotMatch(names(list).join(), /Fix it|Later/, 'what can be done is behind the arrow');
  asksOpen.set('bring', true);
  drawAsks(list);
  assert.deepEqual(names(list).slice(-3), ['Fix it', 'Later', 'Not needed']);
  await choices[1][1]();
  assert.equal(sent[0][1].op, 'later');
  assert.equal(sent[0][1].brought, true);
  assert.equal(app({ bring, answeredIn: sent[0][1].visit }).bringUp(), null, 'once a visit');
  assert.equal(app({ bring, sessions: [session('s', 0, { now: true, asked: [{ runId: 'old', at: ago(0.1), title: 'x' }] })] }).bringUp(), null);
  assert.equal(app().bringUp(), null);
});

test('a member who cannot answer stands in the same place, and nowhere twice', () => {
  const { needsYou, waitCount, drawAsks } = app({}, { state: { seatTrouble: [{ id: 'codex', name: 'Codex', signIn: true }] } });
  assert.equal(waitCount(), 1);
  assert.equal(needsYou()[0].title, 'Codex needs you to sign in');
  const list = makeEl();
  drawAsks(list);
  assert.match(list.textContent, /^Waiting for you.*Codex needs you to sign in/);
  assert.equal(names(list).length, 2, 'the row and its arrow');
  assert.deepEqual([...needsYou()[0].acts].map((a) => a[0]), ['Sign in']);
});

test('a session shows what was asked, every saved version with its hash, and what is still open', () => {
  const s = session('one', 70, { commits: [{ hash: 'aaa1111', at: ago(70.5), subject: 'feat: a list', what: 'A list', files: 2 }] });
  const solved = { ...point('z'), why: 'fixed', by: 'Sonnet', at: ago(70.2) };
  const { nodes, renderSessionPage } = app({ sessions: [session('today', 0, { now: true }), s], needed: [{ runId: 'run-one', title: 'x', points: [point('a')] }], away: [solved, { ...solved, key: 'y', what: 'Outside', at: ago(2) }] }, { state: { view: 'session', sessionId: 'one' } });
  renderSessionPage();
  const text = nodes.viewSession.textContent;
  for (const part of [/Still open from this session.*What a says/, /aaa1111 A list/, /What z says/, /What you asked.*Question of one/, /1 question · 1 commit · 1 still open/]) assert.match(text, part);
  assert.doesNotMatch(text, /Outside/, 'what was solved later belongs to that later session');
  assert.equal(buttons(nodes.viewSession).filter((b) => /primary/.test(b.className)).length, 1);
});

test('under an ask stands what came of it, the open part stands out, and one press opens it', async () => {
  const parts = [{ key: 'r:a', runId: 'a', at: ago(5), title: 'Which currency?', kind: 'council' }, { key: 'c:talk', chatId: 'talk', at: ago(4), title: 'And the receipt?', kind: 'lead', by: 'claude', turns: 2 },
    { key: 'r:b', runId: 'b', at: ago(3), title: 'Which currency?', kind: 'second' }, { key: 'r:c', runId: 'c', at: ago(2), title: 'Add the euro sign', kind: 'work', kept: true, hash: 'abc1234567', did: 'Prices show euros', by: 'Claude' }];
  const a = app({ asks: [theAsk('a', { title: 'Which currency?', parts })] }, { state: { tablePlayback: true, review: { runId: 'b' }, repoPath: 'C:/x' } }), list = makeEl();
  a.drawAsks(list);
  assert.match(list.textContent, /Which currency\?.*First answer.*And the receipt\?.*With your Lead · 2 messages.*Second round.*Add the euro sign.*Prices show euros.*abc1234.*In your project · Claude/);
  const rows = buttons(list).filter((b) => /ask-part/.test(b.className));
  assert.deepEqual(rows.map((r) => / here/.test(r.className)).slice(0, 4), [false, false, true, false]);
  await rows[0].onclick();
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
  for (const id of ['workFoot', 'railHistory', 'flowLast']) assert.ok(page.includes('id="' + id + '"'), id);
  assert.doesNotMatch(LEAD_CSS, /:not\(\.guided\) \.your-work\{display:none/);
  assert.match(page, /addFix\(actBar, r, 'warned', idx\)/);
  assert.match(page, /addFix\(acts, r, 'agreed', i\)/);
});
