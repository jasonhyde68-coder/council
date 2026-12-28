import assert from 'node:assert/strict';
import test from 'node:test';
import { FLOW_JS } from '../src/flow-page.mjs';
import { LEAD_JS } from '../src/lead-page.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

const cut = (source, from, to) => { const at = source.indexOf(from); assert.ok(at >= 0, from); return source.slice(at, source.indexOf(to, at)); };
const WAIT = cut(FLOW_JS, 'const HOLD_MS', '/** How one member stands right now. */');

function table({ seats = 2, on = true, filled = null, objective = 'Which price?' } = {}) {
  const w = { state: { objective, view: 'review', holding: null, paused: false }, flow: { on }, folder: 'shop', toasts: [], lead: [], field: { value: objective, focus() { this.on = true; } } };
  const make = new Function('w', `let folderRevision = 1, filled = w.filled; const { state, flow } = w;
    const whoIsAsked = () => Array(${seats}).fill({}), currentFolder = () => w.folder, renderAll = () => {}, drawFlow = () => {}, setToast = (t) => w.toasts.push(t), flowEl = () => w.field, askLead = () => w.lead.push(state.objective);
    ${WAIT}; return { holdOn, takeBack, onlyMyLead };`);
  w.filled = filled;
  return Object.assign(w, make(w));
}

test('nobody gets a question for everyone until the three seconds are over', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const w = table();
  let sent = null;
  const asked = w.holdOn().then((go) => { sent = go; });
  assert.deepEqual([Boolean(w.state.holding), w.state.view], [true, 'start']);
  t.mock.timers.tick(2900);
  await Promise.resolve();
  assert.equal(sent, null);
  t.mock.timers.tick(100);
  await asked;
  assert.deepEqual([sent, w.state.holding], [true, null]);
  w.takeBack();
  assert.equal(w.field.on, undefined, 'too late: it is on its way');
});

test('taken back, the words are still in the box and nobody was asked', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const w = table(), asked = w.holdOn();
  w.takeBack();
  assert.equal(await asked, false);
  assert.deepEqual([w.state.objective, w.field.value, w.field.on, w.state.holding, w.lead], ['Which price?', 'Which price?', true, null, []]);
  t.mock.timers.tick(9000);
  assert.deepEqual(w.toasts, []);
  const chat = table({ objective: 'What the Lead worded', filled: { was: 'half a thought', text: 'What the Lead worded' } }), then = chat.holdOn();
  chat.takeBack();
  await then;
  assert.equal(chat.state.objective, 'half a thought', 'what they were typing, not what the chat put there');
});

test('the Lead alone can still have it, and then the others never get it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const w = table(), asked = w.holdOn();
  w.onlyMyLead();
  assert.equal(await asked, false);
  assert.deepEqual(w.lead, ['Which price?']);
});

test('another folder, or Council turned off, stops it, and that is said', async (t) => {
  for (const change of [(w) => { w.folder = 'home'; }, (w) => { w.state.paused = true; }]) {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
    const w = table(), asked = w.holdOn();
    change(w);
    t.mock.timers.tick(200);
    assert.equal(await asked, false);
    assert.deepEqual(w.toasts, ['Your question was not sent.']);
    t.mock.timers.reset();
  }
});

test('one member, or a page without the Weave, does not wait', async () => {
  assert.equal(await table({ seats: 1 }).holdOn(), true);
  assert.equal(await table({ on: false }).holdOn(), true);
});

test('what the screen says is what happens: the files first, and three seconds only when no window asked for a press', () => {
  const page = renderInteractiveFlightCard();
  const ask = cut(page, "document.getElementById('copyPrompt').onclick = async", 'function syncPulseGridVisibility');
  const at = ['holding: { looking: true }', 'await checkReviewContext(', 'if (waits && !context.preview_key && !(await holdOn())) return;', 'await doJob('].map((s) => ask.indexOf(s));
  assert.ok(at[0] > 0 && at.every((n, i) => !i || n > at[i - 1]), 'busy from the press on, then the files, then the wait, then the members');
  assert.match(cut(LEAD_JS, 'const isIdle = ', '\n'), /!state\.holding/);
});
