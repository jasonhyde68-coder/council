import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { SMOOTH_CSS } from '../src/smooth-motion.mjs';
import { FOLDER_SPOT_JS } from '../src/folder-spot.mjs';
import { JOURNEY_JS } from '../src/journey-page.mjs';
import { MARKS_JS } from '../src/marks-page.mjs';
import { FLOW_JS } from '../src/flow-page.mjs';
import { BANDS_JS } from '../src/bands-page.mjs';
import { DEMO_JS } from '../src/folder-demo.mjs';
import { closingBrief } from '../src/journey.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

const page = renderInteractiveFlightCard();
const between = (js, from, to) => js.slice(js.indexOf(from), js.indexOf(to, js.indexOf(from)));

test('a window never changes its size by itself', () => {
  const rules = [...SMOOTH_CSS.matchAll(/dialog(?:\[open\])?\{([^}]*)\}/g)].map((m) => m[1]);
  assert.ok(rules.length >= 3);
  assert.ok(rules.every((r) => !/scale|transform/.test(r)), 'it only fades');
});

test('an arrow opens for the mouse, a press keeps it open, and the next press closes it', () => {
  let open = false, focused = 0;
  const stopped = [];
  const spot = { isConnected: true, currentCSSZoom: 1 }, other = { isConnected: true, currentCSSZoom: 1 }, peek = { on: false };
  const folderList = { matches: () => open, showPopover() { open = true; }, hidePopover() { open = false; peek.on = false; }, querySelector: () => ({ focus: () => focused++ }), style: {}, dataset: {} };
  const js = between(FOLDER_SPOT_JS, 'function openList(', '\n}\n') + '\n}';
  const openList = runInNewContext('let listFrom = null;' + js + ';openList', { folderList, peek, placeList() {}, seeFolder() {}, setTimeout, clearTimeout: (n) => stopped.push(n), requestAnimationFrame() {} });
  peek.shut = 7; // the mouse came straight from another button, whose list was about to close
  openList(spot, () => {}, true);
  assert.deepEqual([stopped, peek.shut], [[7], 0], 'and that closing does not take this one along');
  assert.deepEqual([open, peek.on, focused], [true, true, 0], 'pointing opens it and takes nobody out of the box they type in');
  openList(spot, () => {});
  assert.deepEqual([open, peek.on], [true, false], 'the press does not close what the mouse had opened');
  openList(spot, () => {});
  assert.equal(open, false);
  openList(spot, () => {});
  openList(other, () => {});
  assert.equal(open, true, 'another arrow opens its own');
});

test('everything with an arrow says how it opens, so they all act the same', () => {
  const script = page.split('<script>')[1].split('</script>')[0];
  for (const one of [/\bb\.peeks = \(\) => go\(b, true\)/, /b\.peeks = \(\) => openFolderList\(true\)/, /b\.peeks = \(\) => openList\(b, drawPanelFolders, true\)/, /copySpot\.peeks/, /depthTrigger\.peeks/, /more\.peeks = \(\) => \{ askPeek/, /more\.peeks = \(\) => open\(true\)/]) assert.match(script, one);
});

/** The buttons after work, as the page makes them. */
function buttons(work, { lines, worker = { name: 'Codex' }, lead = true } = {}) {
  const js = between(MARKS_JS, 'const unproven', '/** What a second look') + between(JOURNEY_JS, 'const linesHere', 'function changesHere(') + between(JOURNEY_JS, 'const backToStep', '/** The line in small');
  const r = { runId: 'r', work: { status: 'done', copies: [{}], details: { changedFiles: ['a.js'] }, ...work } };
  const api = runInNewContext(js + ';({ stageButtons, stageMore, linesHere })', { flow: { sure: '' }, standaloneCfg: {}, stageOpen: () => 'done', leadNow: () => lead, nextOf: () => ({ worker }), doesIt: () => '', consensus: () => true, openMore() {}, flowDid: () => () => {} });
  if (lines) api.linesHere.set('r', lines);
  return [api.stageButtons(r, 'done').map((b) => b[0]), api.stageMore(r).map((b) => b[0])].map((list) => [...list]);
}
const file = (n, cut = 0) => ({ file: 'a.js', cut, lines: Array.from({ length: n }, () => ({ kind: 'added', text: 'x' })) });

test('after work there are two buttons at most, and the rest is behind the arrow', () => {
  assert.deepEqual(buttons({}), [['Keep it', 'More'], ['All changes', 'Discard']]);
  assert.deepEqual(buttons({}, { lines: [file(3)] })[0], ['Keep it', 'Discard'], 'with every line on the page there is nothing more to open');
  assert.deepEqual(buttons({}, { lines: [file(9)] })[0], ['Keep it', 'More']);
  assert.deepEqual(buttons({}, { lines: [file(3, 40)] })[0], ['Keep it', 'More'], 'a file that was cut is not all of it');
  assert.deepEqual(buttons({ look: { found: [{}] } }), [['Fix it →', 'Keep it', 'More'], ['All changes', 'Discard']]);
  for (const tests of ['timeout', 'already_failing', 'setup']) assert.deepEqual(buttons({ details: { changedFiles: ['a.js'], tests } })[0], ['Test again', 'Keep it', 'More'], 'nothing is proven yet, so keeping it is not the first thing: ' + tests);
  for (const tests of ['passed', 'none', 'text']) assert.equal(buttons({ details: { changedFiles: ['a.js'], tests } })[0][0], 'Keep it', tests);
  assert.deepEqual(buttons({ look: { found: [{}] }, details: { changedFiles: ['a.js'], tests: 'timeout' } }), [['Fix it →', 'Keep it', 'More'], ['All changes', 'Test again', 'Discard']]);
  assert.deepEqual(buttons({ kept: true, copies: [] })[0], ['Next step →', 'More'], 'one step, and the rest behind the arrow');
  assert.deepEqual(buttons({ status: 'failed', canRetry: true })[0].length <= 2, true);
});

test('work nobody checked says so, and asks to read it', () => {
  const words = closingBrief({ work: { status: 'done', copies: [{}], details: { tests: 'none', changedFiles: ['a.js'] } } })[0].items[0].text;
  assert.equal(words, 'No tests could check this. Nobody else looked at it either. Read it before you keep it.');
});

test('what opened for the mouse closes when it leaves, and the menu does so after a press in it too', () => {
  const waits = [], at = { activeElement: null };
  const { peekAt, peekLeaves, now } = runInNewContext(between(FOLDER_SPOT_JS, 'let peekPanel', 'document.addEventListener') + ';({ peekAt, peekLeaves, now: () => peekPanel })', {
    setTimeout: (f) => waits.push(f), clearTimeout: (n) => { waits[n - 1] = null; }, document: at, CSS: { supports: () => true }, listOpen: () => false, LEAVE_MS: 320 });
  const has = (...names) => ({ contains: (n) => names.includes(n) }), run = () => waits.splice(0).forEach((f) => f?.());
  let closed = 0;
  peekAt(has('button'), has('row'), () => closed++);
  peekLeaves('page');
  peekLeaves('row');
  run();
  assert.equal(closed, 0, 'on the way from the button into the menu it stays');
  peekLeaves('page');
  run();
  assert.deepEqual([closed, now()], [1, null]);
  // Pressed something in it: a list stays for that, the menu does not. Whoever types in it or has a list open keeps it
  const button = has('button');
  for (const [goes, held, stays] of [[false, '', true], [true, '', false], [true, ':focus-visible', true], [true, ':open', true]]) {
    closed = 0;
    at.activeElement = { tagName: 'SELECT', matches: (s) => s === held };
    peekAt(button, has('row', at.activeElement), () => closed++, goes);
    peekLeaves('page');
    run();
    assert.equal(closed, stays ? 0 : 1, goes + held);
  }
  closed = 0;
  peekAt(has('another'), has('list'), () => {});
  assert.equal(closed, 1, 'opening something else puts away what stood open');
});

test('the words that explain Council go once someone has asked or looked around, and news from the chat stays', () => {
  const js = FLOW_JS, words = (more = {}, editor = false, seen = false) => {
    const kept = new Map(seen ? [['council_met', '1']] : []);
    const api = runInNewContext(between(js, 'let metNow', '/** "Asked yesterday').replace(/^function flowWords[\s\S]*?const table = /m, 'function flowWords(mode) { const table = ') + ';({ flowWords, haveMet })', {
      localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, flow: { mode: 'ask' }, inEditor: editor, standaloneCfg: {}, slimNow: () => true, askTo: () => 'lead', leadNow: () => ({ name: 'Codex' }),
      say: (a, b) => b, tableSays: () => null, panelSetUp: () => null, SECOND_LOOK: 'Second look', state: { left: { asks: [] }, recentRuns: [], seats: [], ...more } });
    return api;
  };
  const fresh = words();
  assert.match(fresh.flowWords('ask').sub, /^Codex answers here/);
  fresh.haveMet();
  assert.deepEqual([fresh.flowWords('ask').sub, fresh.flowWords('ask').met], ['', true]);
  assert.equal(words({}, false, true).flowWords('ask').sub, '', 'also the next time Council opens');
  assert.equal(words({ left: { asks: [{}] } }).flowWords('ask').sub, '');
  assert.match(words({ left: { asks: [{}] }, chatNow: { what: 'the price tag' } }, true).flowWords('ask').sub, /^In your chat: the price tag/);
});

test('what the person wrote has one look, and nothing Council says has it', () => {
  assert.match(page, /\.one-screen \.yours\{[^}]*font-style:italic/);
  assert.doesNotMatch(page, /talk-wait\{[^}]*italic/);
  const { mineSaid } = runInNewContext(between(page, 'const mineSaid', '\n') + ';({ mineSaid })', { el: (tag, className, text) => ({ className, text }) });
  assert.equal(mineSaid('Can it show euros?').className, 'talk-me yours');
  assert.match(mineSaid('word '.repeat(80)).className, /long/);
});

test('the small picture plays once, waits for a real pointer after that, and makes room for what is real', () => {
  let plays = 0, frames = [];
  const box = { hidden: true, offsetWidth: 1, getAnimations: () => [], classList: { remove() {}, contains: () => false, add: () => plays++ }, firstElementChild: { on: {}, getClientRects: () => [1], addEventListener(k, f) { this.on[k] = f; } } };
  const page = { state: {}, standaloneCfg: {}, copyHere: () => null, flowEl: () => box, restsNow: () => false, lying: false, requestAnimationFrame: (f) => frames.push(f) };
  const { drawDemo, setUpDemo } = runInNewContext(DEMO_JS + ';({ drawDemo, setUpDemo })', page), draw = (mode) => { drawDemo(mode); frames.splice(0).forEach((f) => f()); };
  draw('answer');
  assert.deepEqual([box.hidden, plays], [true, 0]);
  page.state.objective = 'half a question';
  draw('ask');
  assert.equal(plays, 0, 'nobody would see it');
  page.state.objective = '';
  draw('ask');
  draw('ask');
  assert.deepEqual([box.hidden, plays], [false, 1]);
  setUpDemo();
  const { pointermove, pointerleave } = box.firstElementChild.on;
  pointermove({ pointerType: 'mouse', movementX: 0, movementY: 0 });
  assert.equal(plays, 1, 'the page moved, not the mouse');
  pointermove({ pointerType: 'mouse', movementX: 3 });
  pointermove({ pointerType: 'mouse', movementX: 3 });
  assert.equal(plays, 2, 'once for each time someone points at it');
  pointerleave();
  pointermove({ pointerType: 'mouse', movementX: 3 });
  assert.equal(plays, 3);
  page.copyHere = () => ({ runId: 'r' });
  draw('ask');
  assert.equal(box.hidden, true);
});

test('with many members the place for one more is still there', () => {
  assert.doesNotMatch(page, /\.many \.flow-seat\.free[^{]*\{display:none/);
});

test('one quick move that ends on a band opens it, and a page that moved under a still mouse does not', () => {
  const at = (x, y, movementX = 0) => ({ screenX: x, screenY: y, movementX, movementY: 0 });
  const make = (unfolded) => runInNewContext(between(BANDS_JS, 'function reallyMoved(', '\n}\n') + '\n};reallyMoved', { unfolded, Math, Boolean });
  assert.equal(make({ id: '', at: null })(at(5, 5, 40)), true);
  assert.equal(make({ id: '', at: null })(at(5, 5)), false);
  assert.equal(make({ id: 'a', at: null })(at(5, 5, 40)), false, 'with one open, it takes a little more');
});

test('an answer from the list is fetched before the list goes away', () => {
  const js = between(page, 'async function openHere(', '\n}\n');
  assert.ok(js.indexOf('council_open_run') < js.indexOf('toggleRail(false)'));
  assert.ok(js.indexOf('could not be opened') < js.indexOf('toggleRail(false)'), 'and it stays when there is no answer');
});

test('a quick press on a member never hits the cross that just came up under the mouse', () => {
  assert.match(page, /closest\?\.\('\.flow-out'\) && !\(Date\.now\(\) - b\.pointedAt < 400\) \? removeMember/);
});
