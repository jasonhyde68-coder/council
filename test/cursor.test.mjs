// The mouse unrolls a long answer, and turning the wheel away closes it. The page's own code, on a made-up box.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { BANDS_JS } from '../src/bands-page.mjs';

const code = BANDS_JS.slice(BANDS_JS.indexOf('const rolling = '), BANDS_JS.indexOf('const unfoldSoon = '));
function box({ long = 300 } = {}) {
  let at = 0;
  const words = {}, title = {};
  const fold = { hidden: false, scrollHeight: long, clientHeight: 100, offsetHeight: 100, lastChild: { offsetHeight: 26 }, contains: (n) => n === words, getBoundingClientRect: () => ({ top: 200, bottom: 300, height: 100 }),
    get scrollTop() { return at; }, set scrollTop(v) { at = Math.max(0, Math.min(long - 100, v)); } };
  const row = { lastChild: fold, contains: (n) => n === words || n === title };
  fold.parentElement = row;
  const unfolded = { id: 'a' };
  const on = runInNewContext(code + ';({ unroll, wheeled })', { unfolded, clearTimeout, bandRow: () => row, restsNow: () => true, unfold: (id) => { unfolded.id = id; }, Math });
  let now = 1000;
  return { fold, unfolded, move: (y) => on.unroll({ clientY: y, target: words }),
    turn: (by, { later = 10, ...more } = {}) => on.wheeled({ deltaX: 0, deltaY: by, deltaMode: 0, target: words, timeStamp: now += later, ...more }) };
}

test('moving down through a long answer shows the rest, and moving up brings back its start', () => {
  const { fold, move } = box();
  const seen = [205, 215, 225, 235, 245, 255].map((y) => { move(y); return fold.scrollTop; });
  assert.equal(seen[0], 0, 'coming in moves nothing');
  assert.ok(seen.every((v, i) => !i || v > seen[i - 1]), 'then it goes on evenly: ' + seen.join(' '));
  move(262);
  assert.equal(fold.scrollTop, 200, 'all of it is there before the mouse reaches the buttons');
  move(285); move(270);
  assert.equal(fold.scrollTop, 200, 'where the buttons are, nothing moves');
  for (const y of [250, 230, 215, 204]) move(y);
  assert.equal(fold.scrollTop, 0);
});

test('the wheel reads to the end first, and only a new turn closes the box', () => {
  const down = box();
  down.turn(50, { later: 1000 });
  assert.equal(down.unfolded.id, 'a');
  down.fold.scrollTop = 200;
  down.turn(50);
  assert.equal(down.unfolded.id, 'a', 'the same turn never closes what it was reading');
  down.turn(50, { later: 1000 });
  assert.equal(down.unfolded.id, '');

  const up = box();
  up.turn(-50, { later: 1000 });
  assert.equal(up.unfolded.id, '', 'at the top, up means away');

  const zoom = box();
  zoom.turn(-50, { later: 1000, ctrlKey: true });
  assert.equal(zoom.unfolded.id, 'a', 'making the page bigger is no way of leaving');
});

test('a wheel that turns calls off what was about to open', () => {
  const { unfolded, turn } = box();
  Object.assign(unfolded, { id: '', next: 'a' });
  turn(40);
  assert.deepEqual([unfolded.id, unfolded.next], ['', '']);
});
