import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { BUSY_LINE_JS } from '../src/busy-line.mjs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** A made-up page with buttons that can be pressed, and a note of which one has the line. */
function page() {
  let press;
  const runs = new Set();
  const button = (name, { shown = true, inRail = false } = {}) => ({
    name, isConnected: true, style: {}, offsetHeight: 40, getClientRects: () => (shown ? [1] : []),
    classList: { add: () => runs.add(name), remove: () => runs.delete(name) },
    querySelector: () => null, insertAdjacentHTML() {},
    lastElementChild: { firstChild: { setAttribute() {}, getTotalLength: () => 100, style: {} } },
    closest(what) { return what === '#rail' ? (inRail ? this : null) : this; },
  });
  const work = button('Your work');
  const { showsWait } = runInNewContext(BUSY_LINE_JS + '\n({ showsWait })', {
    document: { addEventListener: (_, f) => { press = f; }, getElementById: () => work }, getComputedStyle: () => ({ position: 'static', borderTopLeftRadius: '8px' }),
    performance, setTimeout, clearTimeout, Date, Math, parseFloat,
  });
  return { runs, button, press: (target) => press({ target }), showsWait };
}

test('what was pressed has a running line until the answer is there, also when it went wrong', async () => {
  const p = page();
  p.press(p.button('Save'));
  let done;
  p.showsWait('council_save_session', new Promise((r) => { done = r; }));
  await wait(100);
  assert.deepEqual([...p.runs], [], 'a short wait shows nothing');
  await wait(320);
  assert.deepEqual([...p.runs], ['Save']);
  done({ ok: false });
  await wait(10);
  assert.deepEqual([...p.runs], []);
});

test('nothing runs without a press, for what is asked by itself, or for what shows its own work', async () => {
  const p = page();
  p.showsWait('council_left', new Promise(() => {}));
  p.press(p.button('Ask Council'));
  p.showsWait('council_start', new Promise(() => {}));
  p.showsWait('council_left', new Promise(() => {}), { folder: 'x' });
  p.showsWait('council_preview', new Promise(() => {}), { work_only: true });
  await wait(100);
  p.showsWait('council_plan_usage', new Promise(() => {})); // asked by itself, long after the press
  await wait(400);
  assert.deepEqual([...p.runs], []);
});

test('a list that closed again shows the wait at "Your work"', async () => {
  const p = page();
  p.press(p.button('An answer', { shown: false, inRail: true }));
  p.showsWait('council_open_run', new Promise(() => {}));
  await wait(400);
  assert.deepEqual([...p.runs], ['Your work']);
});
