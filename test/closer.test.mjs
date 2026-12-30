import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { CLOSER_JS } from '../src/closer-page.mjs';
import { REMARK_JS } from '../src/remark-page.mjs';

/** The page around it, with a clock that only moves when told to. */
function page() {
  const waits = [];
  const api = runInNewContext(`${CLOSER_JS};({ whenMouseSettles, closerSize, closer, inCloser })`, {
    document: { addEventListener() {}, documentElement: { addEventListener() {} } }, innerWidth: 1400, innerHeight: 720, Math, Object,
    setTimeout: (f) => waits.push(f), clearTimeout: (n) => { if (n) waits[n - 1] = null; },
  });
  const heard = {}, picture = { addEventListener: (name, f) => { heard[name] = f; } };
  const move = (x, y = 0, more = {}) => heard.pointermove({ pointerType: 'mouse', buttons: 0, clientX: x, clientY: y, target: {}, ...more });
  return { ...api, picture, move, heard, rest: () => waits.splice(0, waits.length, ...waits.map((f) => (f?.(), null))) };
}

test('a picture grows only when the mouse goes into it and rests there', () => {
  const p = page();
  let grown = 0;
  p.whenMouseSettles(p.picture, 20, () => grown++);
  p.move(0); p.rest();
  assert.equal(grown, 0, 'it grew under a mouse that did not move');
  p.move(10); p.rest();
  assert.equal(grown, 0);
  p.move(30); p.heard.pointerleave(); p.rest();
  assert.equal(grown, 0, 'passing over it does nothing');
  p.move(0); p.move(30); p.rest();
  assert.equal(grown, 1);
  p.move(31); p.rest();
  assert.equal(grown, 1, 'the next size needs a move of its own');
  p.move(80, 0, { target: { closest: () => ({}) } }); p.rest();
  assert.equal(grown, 1, 'on the way to a button nothing changes place');
  p.move(0); p.move(90, 0, { pointerType: 'touch' }); p.rest();
  assert.equal(grown, 1, 'a finger scrolls, and opens with a press');
});

test('every size stays on the screen, and the last one leaves a rim to get out of', () => {
  const { closerSize } = page();
  for (const [wide, high] of [[1396, 720], [361, 760], [1920, 1080], [900, 500]]) for (const shot of [{ w: 1396, h: 662 }, { w: 361, h: 690 }]) for (const step of [1, 2]) {
    const { box } = closerSize(step, shot, { x: wide - 60, y: high - 40, w: 50, h: 30 }, wide, high), at = JSON.stringify([wide, high, shot, step, box]);
    assert.ok(box.x >= 8 && box.y >= 8 && box.x + box.w <= wide - 8 && box.y + box.h <= high - 8, at);
  }
  const near = closerSize(1, { w: 1396, h: 662 }, { x: 300, y: 100 }, 1396, 720).box, full = closerSize(2, { w: 1396, h: 662 }, { x: 300, y: 100 }, 1396, 720).box;
  assert.ok(full.w > near.w * 1.5);
});

test('a remark takes along what was on the screen and what is true about it', () => {
  const { aboutPage } = runInNewContext(`${REMARK_JS};({ aboutPage })`, { Map, String });
  const r = { doFirst: 'Show the price in euros', work: { status: 'done', summary: { changed: 'Euros now', proof: 'Tests pass' }, details: { changedFiles: ['price.txt'] } } };
  const said = aboutPage(r, 'The price tag now shows euros.');
  for (const part of ['The price tag now shows euros.', 'Show the price in euros', 'Tests pass', 'price.txt', 'still on a separate copy']) assert.ok(said.includes(part), part);
  assert.match(aboutPage({ ...r, work: { ...r.work, kept: true } }, ''), /in their project now/);
  assert.match(aboutPage({ doFirst: 'X', work: { status: 'working' } }, ''), /being worked on right now/);
  assert.ok(aboutPage({ doFirst: 'x'.repeat(9000) }, 'y'.repeat(9000)).length <= 2400);
});

test('the line for a remark gives way before anything the members found is hidden', () => {
  const run = (mode, hiddenBelow) => {
    const names = new Set(), line = { hidden: false, contains: () => false, classList: { add: (n) => names.add(n), remove: (n) => names.delete(n) } }, found = { clientHeight: 100, get scrollHeight() { return names.has('no-room') ? 100 : 100 + hiddenBelow; } };
    let fits = 0;
    runInNewContext(`${REMARK_JS};fitWithLine()`, { Map, flow: { mode }, document: { activeElement: null }, fitFlow: () => fits++, flowEl: (id) => (id === 'flowRemark' ? line : found) });
    return [names.has('no-room'), fits];
  };
  assert.deepEqual(run('answer', 40), [true, 2]);
  assert.deepEqual(run('answer', 0), [false, 1]);
  assert.deepEqual(run('behind', 40), [false, 1], 'on the page of the work it stays');
});
