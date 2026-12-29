import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

const page = renderInteractiveFlightCard();
const script = page.split('<script>')[1].split('</script>')[0];
const source = script.slice(script.indexOf('function closeOpenPanels('), script.indexOf('/**\n * Beside a chat, a click anywhere'));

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

test('the left side stands still while Council looks for news', () => {
  const source = fs.readFileSync(new URL('../src/card-ui.mjs', import.meta.url), 'utf8');
  // It is measured again every 2 seconds without its tight spacing. Anything there that animates a size would show that as a jump.
  const [, animated] = source.match(/\.one-screen aside\.rail \*\{transition-property:([^}]*)\}/);
  assert.deepEqual(animated.split(',').filter((p) => !['color', 'background-color', 'border-color', 'opacity'].includes(p)), []);

  const row = (name, active) => ({ name, style: {}, classList: { contains: (c) => active && c === 'active' } });
  const list = { children: [row('a'), row('b', true), row('c'), row('d'), row('e')], querySelector: () => list.children.find((r) => r.className?.includes('rail-more')) || null, appendChild: (r) => { r.isConnected = true; list.children.push(r); made += 1; } };
  let made = 0;
  const on = new Set();
  const shown = () => list.children.filter((r) => r.style.display !== 'none').length;
  const rail = { classList: { add: (c) => on.add(c), remove: (...c) => c.forEach((x) => on.delete(x)) } };
  const history = { closest: () => rail, get clientHeight() { return 290 - shown() * 30 + on.size * 20; } };
  const fitRail = new Function('document', source.slice(source.indexOf('function fitRail('), source.indexOf('function fitDialogs(')) + 'return fitRail;')({
    getElementById: (id) => (id === 'railWorkspaces' ? list : history), createElement: () => ({ style: {}, isConnected: false }),
  });
  fitRail();
  const more = list.querySelector();
  const first = [shown(), more.textContent, [...on].join()];
  assert.match(first[1], /^[1-9] more…$/);
  fitRail();
  fitRail();
  assert.deepEqual([shown(), list.querySelector().textContent, [...on].join()], first, 'looking again changes nothing');
  assert.equal(list.querySelector(), more, 'and the button someone may be pressing is still the same one');
  assert.equal(made, 1);
});
