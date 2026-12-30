import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { CARDS_JS } from '../src/cards-page.mjs';

const settle = () => new Promise((next) => setImmediate(next));
/** The page without its picture: what is remembered, and where Back and Home lead. */
function page(store = {}, asks = {}) {
  const box = { value: '', scrollTop: 0 };
  const state = { view: 'start', scope: 'repo', objective: '', parentRunId: '', review: null, chat: null, tablePlayback: false, activity: 'idle' };
  const flow = { stage: null, behind: '' };
  const api = runInNewContext(CARDS_JS + `
    drawEdge = () => {}; slideAway = () => {}; drawWay = () => {}; shoot = () => {};
    function renderAll() { noteCard(); }
    ({ cards, goHome, cardBack, cardForward, isAhead, openCard, edgeCards, renderAll, cardsAgain, waitsAt })`, { workWords: (w) => 'words for ' + w.state,
    state, flow, standaloneCfg: {}, tabRestoring: false, folderLoading: false, folderRevision: 1, console, Date, JSON, queueMicrotask, requestAnimationFrame() {},
    document: { body: { classList: { toggle() {}, contains: () => true } }, getElementById: () => box }, flowEl: () => box, toggleRail() {}, hasFlow: () => true, currentFolder: () => '/shop',
    isIdle: () => state.activity === 'idle', stageOpen: () => (flow.behind ? 'answers' : flow.stage?.id || 'next'),
    flowMode: () => (state.tablePlayback ? (flow.behind ? 'behind' : 'answer') : state.chat ? 'chat' : state.activity === 'idle' ? 'ask' : 'work'),
    readsOf: () => state.saidBy?.name || '', openFind: () => null, memberName: (m) => m.seat, answersAtSeats: () => [], consensus: () => true, howSure: () => 'Consensus decision \u00b7 both agree', stageSays: () => '',
    thoughtOf: (text) => text, STAGE_WORDS: {}, AIS: {}, askOf: ({ runId }) => (asks[runId] ? { key: asks[runId] } : null), sessionStorage: { getItem: () => store.saved ?? null, setItem: (_, v) => { store.saved = v; } },
    openHere: async ({ runId }) => { state.review = { runId, question: 'Q', doFirst: 'Do ' + runId }; },
  });
  const show = async (over, at = {}) => { Object.assign(state, over); Object.assign(flow, { behind: '', stage: null }, at); api.renderAll(); await settle(); };
  const answer = (runId, at, more = {}) => show({ review: { runId, question: 'Q', doFirst: 'Do ' + runId }, tablePlayback: true, activity: 'idle', parentRunId: '', saidBy: null, view: 'start', ...more }, at);
  const now = () => api.cards.trail.map((c) => c.label).join(' > ');
  const edge = () => [...api.edgeCards()].map((c) => c.label).join(', ');
  return { ...api, state, flow, box, show, answer, now, edge };
}

test('back goes one step up, home puts the card aside, and the edge opens it where it was', async () => {
  const p = page();
  await p.answer('r1');
  await p.answer('r1', { behind: 'r1' });
  await p.answer('r1', { behind: 'r1' }, { saidBy: { run: 'r1', name: 'Gemini' } });
  assert.equal(p.now(), 'Consensus decision > All answers > Gemini answered');
  await p.cardBack(); await settle();
  assert.equal(p.now(), 'Consensus decision > All answers');
  p.goHome(); await settle();
  assert.equal(p.now(), '');
  assert.equal(p.edge(), 'All answers, Gemini answered, Consensus decision', 'the one they were at last comes first');
  await p.openCard(p.edgeCards()[1]); await settle();
  assert.deepEqual([p.state.saidBy.name, p.flow.behind, p.now()], ['Gemini', 'r1', 'Consensus decision > All answers > Gemini answered'], 'with its own way back');
});

test('a new ask starts without cards, a follow-up keeps them, and a screen that only passes by is no card', async () => {
  const p = page();
  await p.answer('r1');
  await p.show({ tablePlayback: false, parentRunId: 'r1', objective: 'And shoes?' });
  assert.equal(p.now(), 'Consensus decision > Your follow-up');
  await p.show({ activity: 'reviewing' });
  // The answer comes in: for one picture the page is empty
  Object.assign(p.state, { activity: 'idle', parentRunId: '' }); p.renderAll();
  await p.answer('r2');
  assert.equal(p.now(), 'Consensus decision > Consensus decision', 'the first answer is still one step back');
  assert.ok(!p.edge().includes('follow-up'), 'it was sent');
  p.goHome(); await settle();
  assert.equal(p.edge().split(', ').length, 2);
  await p.show({ objective: 'Something else', activity: 'reviewing' });
  assert.equal(p.edge(), '');
  await p.answer('r3');
  assert.deepEqual([p.now(), p.edge()], ['Consensus decision', '']);
});

test('while nobody has the question yet, the cards stay', async () => {
  const p = page();
  await p.answer('r1');
  p.goHome(); await settle();
  await p.show({ objective: 'Something else', holding: { back: '' }, activity: 'reviewing' });
  await p.show({ holding: null, activity: 'idle' });
  assert.equal(p.edge(), 'Consensus decision');
});

test('home keeps what was typed: a follow-up waits in its card, anything else stays in the box', async () => {
  const p = page();
  await p.answer('r1');
  await p.show({ tablePlayback: false, parentRunId: 'r1', objective: 'And shoes?' });
  p.goHome(); await settle();
  assert.equal(p.box.value, '');
  await p.openCard(p.edgeCards()[0]); await settle();
  assert.deepEqual([p.box.value, p.state.parentRunId], ['And shoes?', 'r1']);
  await p.answer('r1', {}, { objective: 'half a thought' });
  p.goHome(); await settle();
  assert.equal(p.box.value, 'half a thought');
});

test('after a refresh the same card is open, with its way back', async () => {
  const store = {}, before = page(store);
  await before.answer('r1');
  await before.answer('r1', { behind: 'r1' });
  const p = page(store);
  await p.cardsAgain(); await settle();
  assert.deepEqual([p.state.review.runId, p.flow.behind, p.now()], ['r1', 'r1', 'Consensus decision > All answers']);
});

test('forward leads where back came from, and is gone once another way is taken', async () => {
  const p = page();
  await p.answer('r1');
  await p.answer('r1', { behind: 'r1' });
  assert.equal(p.isAhead(), null, 'nothing was left yet');
  await p.cardBack(); await settle();
  assert.equal(p.isAhead().label, 'All answers');
  await p.cardForward(); await settle();
  assert.deepEqual([p.now(), p.isAhead()], ['Consensus decision > All answers', null]);
  await p.cardBack(); await settle();
  await p.answer('r1', {}, { saidBy: { run: 'r1', name: 'Gemini' } });
  p.goHome(); await settle();
  await p.cardForward(); await settle();
  assert.equal(p.state.review.runId, 'r1', 'from home it leads back to the card they left');
  await p.show({ objective: 'Something else', activity: 'reviewing', tablePlayback: false });
  assert.equal(p.cards.ahead.length, 0, 'a new ask has nothing ahead of it');
});

test('back never leads into another ask', async () => {
  const p = page({}, { r1: 'one', r2: 'two' });
  await p.answer('r1');
  await p.answer('r2');
  assert.equal(p.now(), 'Consensus decision');
  await p.cardBack(); await settle();
  assert.equal(p.state.tablePlayback, false, 'home, not the answer to another question');
});

test('work that goes on by itself stays one card, so Back leads to where it was started', async () => {
  const p = page();
  await p.show({ chat: { id: 'c1', turns: [] } });
  await p.answer('w', {}, { chat: null });
  p.cards.trail.at(-1).key += '-earlier'; // it was at an earlier stage then
  await p.show({});
  assert.equal(p.cards.trail.length, 2, p.now());
  assert.equal(p.cards.all.length, 2, 'the stage it went past is no card of its own');
  await p.answer('w', { behind: 'w' });
  assert.equal(p.cards.trail.length, 3, 'a stage somebody opened is');
});

test('a card asks for something only while that is really open', async () => {
  const p = page();
  const at = (state) => { p.state.left = { waiting: [{ runId: 'r1', state }] }; return p.waitsAt({ runId: 'r1' }); };
  assert.equal(at('keep'), 'words for keep');
  assert.equal(at('yes'), 'words for yes');
  assert.equal(at('working'), '', 'while somebody else is at it, nobody has to do anything');
  p.state.left = { waiting: [] };
  assert.equal(p.waitsAt({ runId: 'r1' }), '', 'it was decided');
  assert.equal(p.waitsAt({ chatId: 'c1' }), '');
});
