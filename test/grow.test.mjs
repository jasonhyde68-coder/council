import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { GROW_JS } from '../src/grow-page.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

const { shapeOf, shapeAt } = runInNewContext(GROW_JS + ';({ shapeOf, shapeAt })', {});

test('a list starts with the place and the shape of its button, and ends as itself', () => {
  const button = { x: 300, y: 500, w: 90, h: 40 }, list = { x: 400, y: 300, w: 240, h: 250 };
  const s = shapeOf(button, list);
  // What is seen of the list at the start lies exactly on the button
  assert.deepEqual([list.x + s.left + s.dx, list.y + s.top + s.dy, list.w - s.left - s.right, list.h - s.top - s.bottom], [300, 500, 90, 40]);
  assert.equal(shapeAt(s, 1).translate, '0px 0px');
  assert.match(shapeAt(s, 1).clipPath, /^inset\(-40\.0px -40\.0px -40\.0px -40\.0px round 15\.0px\)$/, 'nothing of it or its shadow is cut off');
});

test('a list smaller than its button is never asked for more than it has', () => {
  const s = shapeOf({ x: 0, y: 0, w: 500, h: 60 }, { x: 10, y: 70, w: 200, h: 40 });
  assert.deepEqual([s.left, s.right, s.top, s.bottom], [0, 0, 0, 0]);
});

test('an answer has two buttons, and tweaking is the first thing under More', () => {
  const page = renderInteractiveFlightCard();
  assert.equal(page.match(/\['Tweak it'/g).length, 1);
  assert.ok(page.indexOf("['Tweak it'") > page.indexOf('function moreRows(') && page.indexOf("['Tweak it'") < page.indexOf("['Ask a follow-up', flowDid"));
});
