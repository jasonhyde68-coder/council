import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

const page = renderInteractiveFlightCard();
const script = page.split('<script>')[1].split('</script>')[0];
const source = script.slice(script.indexOf('function closeOpenPanels('), script.indexOf('// This runs before the button'));

/** Every panel starts open; `where` is what the click was in. Returns the panels still open. */
function openAfterClick(where) {
  const open = new Set(['prefsMenu', 'contextMenu', 'activityDrawer', 'health']);
  const state = { healthExpanded: true };
  const document = {
    getElementById: (id) => ({ classList: { add: () => open.delete(id) }, setAttribute() {} }),
  };
  const clicked = where && { closest: (list) => list.split(', ').includes(where) || null };
  runInNewContext(`${source}; closeOpenPanels(clicked)`, { document, state, clicked, syncPulseGridVisibility: () => { if (!state.healthExpanded) open.delete('health'); } });
  return [...open];
}

test('a click closes every panel except the one it was in', () => {
  assert.deepEqual(openAfterClick('.prefs-wrap'), ['prefsMenu']);
  assert.deepEqual(openAfterClick('.ctx-wrap'), ['contextMenu']);
  assert.deepEqual(openAfterClick('#activityBtn'), ['activityDrawer']);
  assert.deepEqual(openAfterClick('#activityDrawer'), ['activityDrawer']);
  assert.deepEqual(openAfterClick('#healthTogglePill'), ['health']);
  assert.deepEqual(openAfterClick('#northStar'), []);
  assert.deepEqual(openAfterClick(null), [], 'Escape closes them all');
});

test('the rule runs before the buttons, so a button that keeps its click cannot leave another panel open', () => {
  const listener = script.slice(script.indexOf('// This runs before the button'), script.indexOf("document.querySelectorAll('#navTabs"));
  assert.match(listener, /closeOpenPanels\(t\);/);
  assert.match(listener, /\}, true\);\s*$/);
});

test('speech bubbles stay hidden while a panel is open', () => {
  assert.match(page, /body:has\(:is\(#prefsMenu, #contextMenu, #activityDrawer\):not\(\.hidden\)\) \.chair-bubble \{ visibility:hidden; \}/);
});
