import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { LOOK_JS } from '../src/look-page.mjs';
import { MARKS_JS } from '../src/marks-page.mjs';

/** The page around a quick look. The clock only moves when the test says so. */
function page({ review = { runId: 'r1', doFirst: 'Show the price', question: 'Q' }, tool, waiting = false } = {}) {
  const pressed = [];
  let now = 1000, open = false;
  const asked = [], store = { cards: { all: [], trail: [{ key: 'c|1', label: 'Talk' }], ask: 'a' } };
  const make = (tag, look = '', text = '') => ({ tag, look, text, kids: [], append(...k) { this.kids.push(...k); } });
  const words = (n) => (typeof n === 'string' ? n : [n.text, ...n.kids.map(words)].filter(Boolean).join(' '));
  const folderList = { dataset: {}, kids: [], setAttribute() {}, replaceChildren(...k) { this.kids = k; }, contains: () => true, hidePopover() { open = false; api.tuckLook(); } };
  const button = () => ({ on: {}, isConnected: true, addEventListener(type, f) { this.on[type] = f; } });
  const context = {
    ...store, folderList, console, Map, Date, performance: { now: () => now }, listFrom: null, listOpen: () => open, state: { scope: 'repo', repoPath: '/shop', review: null }, currentFolder: () => '/shop', innerWidth: 1400, shotOf: () => null, inCloser: () => false, closeCloser() {}, waitsAt: () => (waiting ? 'Waiting for your yes' : ''), standaloneCfg: {}, isIdle: () => true, peek: {}, nextOf: (r) => r.next || {}, doesIt: (w) => w.name + ' does it.', journeyOf: () => ({ at: 'done', stages: [] }), finishWork: async (r, choice) => { pressed.push([choice, r.runId]); }, startStep: async (p) => { pressed.push(['start', p.key, p.worker.name]); }, placeList() {},
    openList(spot, draw) { if (open) folderList.hidePopover(); context.listFrom = { spot }; draw(); open = true; }, el: make, ownName: (n) => n, cardName: () => 'What is done', thoughtOf: (t) => t, everyoneAsked: () => [{ name: 'Codex', parsed: { recommended_action: 'Start with the price' } }, { name: 'Gemini' }], verdictOf: () => null,
    callMcpTool: async (name, args) => { asked.push(name); return tool ? tool(args) : { ok: true, result: { structuredContent: { review } } }; }, drawEdge() {}, keepCards() {}, edgeCards: () => context.cards.all, requestAnimationFrame: (f) => f(), flowEl: () => ({ hidden: false, classList: { add() {}, remove() {} }, firstChild: 'the edge' }),
  };
  const api = runInNewContext(MARKS_JS.slice(MARKS_JS.indexOf('const unproven'), MARKS_JS.indexOf('/** What a second look')) + LOOK_JS + '\n({ lookInto, tuckLook })', context);
  return { ...api, pressed, act: () => folderList.kids.find((k) => k.look === 'look-do')?.kids[0], asked, button, context, cards: context.cards, says: () => folderList.kids.map(words).join(' | '), wait: (ms) => { now += ms; }, leave: () => folderList.hidePopover(), isOpen: () => open };
}
const settle = () => new Promise((next) => setImmediate(next));

test('pointing at a button shows what is behind it, and only reads for that', async () => {
  const p = page(), b = p.lookInto(p.button(), { runId: 'r1' });
  b.peeks();
  assert.match(p.says(), /Opening/, 'nobody looks at an empty box');
  await settle();
  assert.match(p.says(), /Show the price.*Codex Start with the price.*Gemini No answer/);
  assert.deepEqual(p.asked, ['council_open_run']);
  p.leave();
  b.peeks();
  await settle();
  assert.equal(p.asked.length, 1, 'the second look asks for nothing');
});

test('what was really looked at waits at the edge, and what the mouse went past does not', async () => {
  const p = page(), b = p.lookInto(p.button(), { runId: 'r1' });
  b.peeks(); await settle(); p.wait(100); p.leave();
  assert.equal(p.cards.all.length, 0);
  b.peeks(); await settle(); p.wait(900); p.leave();
  b.peeks(); await settle(); p.wait(900); p.leave();
  assert.deepEqual([...p.cards.all].map((c) => [c.runId, c.label, c.ask]), [['r1', 'What is done', 'a']], 'once, however often');
  assert.equal(p.cards.trail.length, 1, 'a look is no step on the way back');
});

test('going on to the next button keeps the first look, and a press opens it for real', async () => {
  const p = page(), a = p.lookInto(p.button(), { runId: 'r1' }), lines = p.lookInto(p.button(), { kind: 'Still needed', lines: () => [['', 'A second price']], card: { key: 'v|needed|', label: 'Still open' } });
  a.peeks(); await settle(); p.wait(900);
  lines.peeks();
  assert.match(p.says(), /Still needed \| A second price/);
  assert.deepEqual([...p.cards.all].map((c) => c.label), ['What is done']);
  p.wait(900);
  lines.on.click();
  assert.equal(p.isOpen(), false);
  assert.equal(p.cards.all.length, 1, 'the page that opens is a card by itself');
});

test('an answer that cannot be read says so, and one that comes too late shows nowhere', async () => {
  const gone = page({ tool: () => ({ ok: false }) });
  gone.lookInto(gone.button(), { runId: 'x' }).peeks();
  await settle();
  assert.match(gone.says(), /cannot be shown/);
  gone.wait(900); gone.leave();
  assert.equal(gone.cards.all.length, 0);
  let send;
  const late = page({ tool: () => new Promise((r) => { send = r; }) });
  late.lookInto(late.button(), { runId: 'x' }).peeks();
  late.leave();
  send({ ok: true, result: { structuredContent: { review: { runId: 'x', doFirst: 'Late' } } } });
  await settle();
  assert.doesNotMatch(late.says(), /Late/);
});

const DONE = { status: 'done', copies: [{}], look: { found: [] }, summary: { changed: 'Euros now' } };
const pointAt = async (options) => { const p = page(options); p.lookInto(p.button(), { runId: 'r1' }).peeks(); await settle(); return p; };

test('what is clear can be decided on the card, and only by a press', async () => {
  const p = await pointAt({ waiting: true, review: { runId: 'r1', work: DONE } });
  assert.equal(p.act().text, 'Keep it');
  await p.act().onclick();
  assert.deepEqual(p.pressed, [], 'a press meant for what stood there before does nothing');
  p.wait(500);
  await p.act().onclick();
  assert.deepEqual([...p.pressed.map((x) => [...x])], [['keep', 'r1']]);
  assert.equal(p.isOpen(), false);
  const step = await pointAt({ waiting: true, review: { runId: 'r1', doFirst: 'X', next: { type: 'do_work', executable: true, worker: { name: 'Sonnet' } } } });
  assert.match(step.says(), /Do it Sonnet does it\./, 'who does it, and what it uses, is said before the press');
});

test('what is not clear has no button on the card', async () => {
  for (const work of [{ ...DONE, kept: true }, { ...DONE, canRetry: true }, { ...DONE, look: { found: [{ what: 'x' }] } }, { ...DONE, status: 'working' }, { ...DONE, copies: [] }, { ...DONE, details: { ...DONE.details, tests: 'timeout' } }]) assert.equal((await pointAt({ waiting: true, review: { runId: 'r1', work } })).act(), undefined);
  assert.equal((await pointAt({ review: { runId: 'r1', work: DONE } })).act(), undefined, 'nothing is asked of them any more');
  assert.equal((await pointAt({ waiting: true, review: { runId: 'r1', next: { type: 'do_work', executable: false, worker: { name: 'Sonnet' } } } })).act(), undefined);
});
