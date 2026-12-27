import test from 'node:test';
import assert from 'node:assert/strict';
import { SMOOTH_CSS, SMOOTH_JS, SPRINGS, springEase } from '../src/smooth-motion.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

const { springAt, springTime } = Function(SMOOTH_JS.split('const noMotion')[0] + ';return { springAt, springTime }')();
const path = (spring, speed = 0) => Array.from({ length: 200 }, (_, i) => springAt(spring, speed, i * springTime(spring, speed) / 199));

test('opening hardly swings, closing never goes past its place, and both are quick', () => {
  const open = path(SPRINGS.open), close = path(SPRINGS.close);
  assert.equal(open[0], 0);
  assert.ok(Math.max(...open) < 1.005, 'a swing nobody has to wait for');
  assert.ok(springTime(SPRINGS.close) < springTime(SPRINGS.open), 'leaving is quicker than coming');
  assert.ok(springTime(SPRINGS.menu) < springTime(SPRINGS.open), 'the smaller the part, the quicker');
  assert.ok(Math.max(...close) <= 1, 'a swing on the way out looks like a mistake');
  assert.ok(close.every((p, i) => !i || p >= close[i - 1]));
  for (const spring of Object.values(SPRINGS)) {
    assert.ok(springTime(spring) < .6);
    assert.ok(Math.abs(springAt(spring, 0, springTime(spring)) - 1) < .005);
  }
});

test('a movement that is turned around goes on from the speed it has', () => {
  for (const spring of Object.values(SPRINGS)) {
    for (const speed of [-12, 0, 12]) {
      assert.equal(springAt(spring, speed, 0), 0);
      const start = (springAt(spring, speed, .00001) - springAt(spring, speed, 0)) / .00001;
      assert.ok(Math.abs(start - speed) < .1, 'starts at ' + start + ' instead of ' + speed);
    }
  }
});

test('the same springs for menus and buttons, as CSS can read them', () => {
  const { ease, ms } = springEase(SPRINGS.menu);
  const steps = ease.match(/^linear\((.*)\)$/)[1].split(',').map(Number);
  assert.equal(steps[0], 0); assert.equal(steps.at(-1), 1);
  assert.ok(steps.every(Number.isFinite) && ms > 100 && ms < 600);
  assert.match(SMOOTH_CSS, /--menu-ease:linear\(0,/);
});

const lab = ({ view = '', stage = '', answer = 'hidden', write = '', body = '', main = false } = {}) => {
  const el = (id, cls) => ({ id, classList: { contains: (c) => cls.split(' ').includes(c) }, matches: (sel) => sel.split(',').some((s) => cls.split(' ').includes(s.slice(1))) });
  const parts = { viewStart: el('viewStart', view), councilTableStage: el('councilTableStage', stage), tablePlaybackCard: el('tablePlaybackCard', answer), composerCard: el('composerCard', write) };
  const source = SMOOTH_JS.slice(SMOOTH_JS.indexOf('function wideLayer'), SMOOTH_JS.indexOf('const wideSkin'));
  return Function('flow', 'document', source + ';return wideLayer()')({ on: main }, { body: el('body', body), getElementById: (id) => parts[id] })?.id;
};

test('the tab opens the chat, the answer or the box you write in, whichever is there', () => {
  assert.equal(lab(), 'composerCard');
  assert.equal(lab({ answer: '' }), 'tablePlaybackCard');
  assert.equal(lab({ view: 'chatting' }), 'councilTableStage');
});

test('there is no tab where it has nothing to open', () => {
  assert.equal(lab({ stage: 'live' }), undefined, 'while the members work, the table is what you look at');
  assert.equal(lab({ view: 'ideas-mode' }), undefined);
  assert.equal(lab({ body: 'no-table' }), undefined);
  assert.equal(lab({ view: 'hidden' }), undefined);
  assert.equal(lab({ main: true, view: 'chatting' }), undefined, 'the main screen gives a chat the room by itself');
});

test('the table under the chat is left alone, and one part carries the rest to the front', () => {
  const page = renderInteractiveFlightCard();
  assert.match(page, /if \(wideBox\.layer\) \{ if \(longFits\(\) !== view\.classList\.contains\('long'\)\) renderCouncilTable\(\); return; \}/, 'only the members find their places again, when the window gets another size');
  assert.equal(SMOOTH_JS.match(/layer\.showPopover\(\)/g).length, 1);
  assert.match(page, /<span>Chat in the whole window<\/span><kbd[^>]*>Alt \+ Enter<\/kbd>/);
  assert.match(SMOOTH_JS, /e\.key === 'Escape' && wideBox\.on/);
});

test('the words at the bottom right stay there while the line on the left goes along with the window', () => {
  assert.match(SMOOTH_CSS, /\.footer>:last-child\{margin-left:auto\}/);
});

test('a table that is drawn smaller on a small screen still opens to the whole window, and goes back to its own size', () => {
  const parts = Object.fromEntries(['wideGlass', 'toast'].map((id) => [id, { style: {} }]));
  const layer = { style: {} };
  const source = SMOOTH_JS.slice(SMOOTH_JS.indexOf('function wideZoom'), SMOOTH_JS.indexOf('function wideTab'));
  const zoom = (home, on) => { Function('wideBox', 'document', 'layer', 'on', source + ';wideZoom(layer, on)')({ home }, { getElementById: (id) => parts[id] }, layer, on); return [layer.style.zoom, parts.wideGlass.style.zoom, parts.toast.style.zoom]; };
  assert.deepEqual(zoom({ zoom: .8, own: 1 }, true), [1.25, '', ''], 'the answer, in a table drawn at .8');
  assert.deepEqual(zoom({ zoom: .8, own: .8 }, true), [1, '', ''], 'the chat is that table itself');
  assert.deepEqual(zoom({ zoom: .8, own: 1 }, false), ['', 1.25, 1.25], 'on the way back only the glass and the line at the bottom keep to the window');
  assert.deepEqual(zoom({ zoom: 1, own: 1 }, false), ['', '', '']);
});

test('with movement switched off, nothing moves', () => {
  assert.match(SMOOTH_JS, /if \(jump \|\| noMotion\(\)\) return wideDone\(\);/);
  assert.match(SMOOTH_JS, /if \(!b \|\| b\.disabled \|\| noMotion\(\)\) return;/);
  const moving = SMOOTH_CSS.split('@media(prefers-reduced-motion:no-preference){')[1];
  assert.ok(moving.includes('@starting-style'));
  for (const rule of moving.match(/^  \.one-screen[^{]*(dialog|ctx-menu|\.btn)[^{]*\{/gm)) assert.match(rule, /:not\(\.calm-mode\)/);
});

test('the first opening is drawn once in advance, where nobody sees or reads it', () => {
  assert.match(SMOOTH_CSS, /\.wide-warm\{[^}]*opacity:\.004;pointer-events:none/);
  assert.match(SMOOTH_CSS, /\.one-screen #wideTab,\.one-screen \.wide-glass\{display:none\}/, 'the glass is not hidden with the weight of an id, or it never shows');
  const warm = SMOOTH_JS.slice(SMOOTH_JS.indexOf('function wideWarm'), SMOOTH_JS.indexOf('const wideKey'));
  assert.match(warm, /if \(!layer \|\| wideBox\.layer \|\| noMotion\(\)/);
  assert.match(warm, /aria-hidden/); assert.match(warm, /inert = true/); assert.match(warm, /box\.remove\(\)/);
  assert.match(SMOOTH_JS, /if \(next && !wideBox\.warm\)/, 'once');
});
