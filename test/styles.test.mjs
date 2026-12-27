import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { STYLES, styleCss, classicCss } from '../src/styles.mjs';

const page = renderInteractiveFlightCard();
const script = page.split('<script>')[1].split('</script>')[0];

const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const brightness = (rgb) => rgb.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
function contrast(a, b) {
  const [low, high] = [brightness(a), brightness(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
const over = (top, share, back) => top.map((v, i) => v * share + back[i] * (1 - share));

test('Settings shows the five space styles, Dark, Light and the six color sets, each by its own colors', () => {
  assert.deepEqual(STYLES.map((s) => s.name), ['Orbit night', 'Orbit day', 'Aurora', 'Saturn', 'Eclipse', 'Dark', 'Light', 'Apricot', 'Santorini', 'Twilight', 'Blackberry', 'Lacquer', 'Spa day']);
  const menu = page.slice(page.indexOf('id="prefsMenu"'), page.indexOf('id="toggleProseBtn"'));
  for (const { id, colors } of STYLES) {
    const button = menu.split(`data-style-id="${id}"`)[1].split('</button>')[0];
    assert.deepEqual([...button.matchAll(/background:(#\w+)/g)].map((m) => m[1]), colors);
  }
});

test('text stands out in every color set, on plain and on tinted patches', () => {
  const weak = [];
  const rules = styleCss().split('\n');
  assert.equal(rules.length, STYLES.length * 2, 'a page and a menu for each set');
  for (const rule of rules) {
    assert.doesNotMatch(rule, /undefined/);
    const where = rule.slice(0, 60);
    const t = Object.fromEntries([...rule.matchAll(/--([\w-]+):(#[0-9a-f]{6})/g)].map((m) => [m[1], parts(m[2])]));
    const glow = rule.match(/--glow:([\d ]+)/)[1].split(' ').map(Number);
    const check = (what, text, back) => { const c = contrast(text, back); if (!(c >= 4.5)) weak.push(`${where}: ${what} ${c.toFixed(2)}`); };
    for (const back of ['paper', 'side', 'card']) {
      for (const text of ['ink', 'muted', 'accent', 'tint', 'green', 'rose', 'amber', 'seat-gemini']) check(`${text} on ${back}`, t[text], t[back]);
      for (const text of ['ink', 'muted', 'accent']) check(`${text} on tinted ${back}`, t[text], over(glow, 0.12, t[back]));
      for (const text of ['green', 'rose']) check(`${text} on tinted ${back}`, t[text], over(t[text], 0.08, t[back]));
    }
    for (const fill of ['blaze', 'blaze-hover']) check(`button text on ${fill}`, t['on-blaze'], t[fill]);
  }
  assert.deepEqual(weak, []);
});

function app({ works = true } = {}) {
  const saved = {};
  const meta = {};
  const body = { dataset: {}, dark: true, classList: { toggle: (name, on) => { body[name] = on; } } };
  const buttons = STYLES.map(({ id, base }) => ({ dataset: { styleId: id, base }, pressed: '', setAttribute(name, value) { this.pressed = value; } }));
  const world = {
    document: {
      body,
      querySelector: (q) => (q.startsWith('meta') ? meta : buttons.find((b) => q.includes(`"${b.dataset.styleId}"`)) || null),
      querySelectorAll: () => buttons,
    },
    getComputedStyle: () => ({ getPropertyValue: () => ' #123456' }),
    localStorage: { setItem: (k, v) => { if (!works) throw new Error('blocked'); saved[k] = v; } },
  };
  const source = script.slice(script.indexOf('function pickStyle('), script.indexOf('function providerForModel('));
  return { body, buttons, saved, meta, pick: (id, keep) => runInNewContext(`${source}; pickStyle(id, keep)`, { ...world, id, keep }) };
}

test('picking a style changes the page, marks the choice and keeps it for next time', () => {
  const a = app();
  a.pick('santorini', true);
  assert.deepEqual([a.body.dataset.style, a.body.dark, a.saved.council_style, a.meta.content], ['santorini', false, 'santorini', '#123456']);
  assert.deepEqual(a.buttons.filter((b) => b.pressed === 'true').map((b) => b.dataset.styleId), ['santorini']);
  a.pick('lacquer', true);
  assert.equal(a.body.dark, true, 'red lacquer follows the dark theme');
});

test('an unknown style changes nothing, and a browser that saves nothing still switches', () => {
  const a = app();
  a.pick('gone', true);
  assert.deepEqual([a.body.dataset.style, a.saved.council_style], [undefined, undefined]);
  const b = app({ works: false });
  b.pick('light', true);
  assert.equal(b.body.dataset.style, 'light');
});

test('new people start on Dark, and the card inside a chat keeps its own colors', () => {
  assert.match(script, /pickStyle\('dark'\);\s+pickStyle\(/);
  assert.doesNotMatch(page.match(/<body[^>]*>/)[0], /data-style/);
  for (const rule of styleCss().split('\n')) assert.match(rule, /^\.one-screen\[data-style=/);
  assert.match(page, /\.style-row \{ display: none; \}/);
});

test('drop-down lists use the picked colors where the browser allows it, in the app only', () => {
  const block = page.split('@supports (appearance:base-select){')[1].split('\n}\n')[0];
  assert.match(block, /option:is\(:hover,:focus\)\{outline:none;background:var\(--blaze\);color:var\(--on-blaze\)\}/);
  assert.match(block, /::picker\(select\)\{[^}]*background:var\(--card\);color:var\(--ink\)/);
  for (const line of block.trim().split('\n')) assert.match(line, /^\.one-screen/);
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b/i, 'no fixed colors');
});

test('both classic palettes keep the shared table, focus and provider reflections without sky artwork', () => {
  for (const id of ['dark','light']) {
    const theme=STYLES.find(s=>s.id===id);
    assert.equal(theme.base,id);
    assert.equal(theme.colors[0],theme.page.paper);
    assert.equal(theme.colors[2],theme.page.blaze);
    assert.ok(styleCss().includes('.one-screen[data-style="'+id+'"]{--paper:'+theme.page.paper));
  }
  const finish=classicCss();
  assert.doesNotMatch(finish,/url\(|animation:|@@|undefined/);
  assert.match(finish,/var\(--orb-shine-on,none\)/);
  assert.match(finish,/:focus-visible/);
  assert.ok(page.includes(finish));
});

test('glass keeps reflections behind the orb colors and centers the lead above the crown', () => {
  const css = classicCss();
  assert.match(css, /var\(--orb-shine-on,none\),\s+linear-gradient\(117deg/);
  assert.match(page, /data-side="lead"\] \.orb-words\{[^}]*left:50%;transform:translateX\(-50%\)/);
  assert.match(page, /data-side="lead"\] :is\(\.orb-who,\.orb-left\)\{[^}]*flex-direction:column;align-items:center/);
  assert.ok(page.includes("view.style.setProperty('--lead-stack', labels.offsetHeight"));
  assert.deepEqual(page.match(/[^\n]*data-side="lead"\] \.orb-words\{position:static;display:contents/g).filter((rule) => !rule.startsWith('.one-screen #viewStart.long ')), [], 'only the long table has them at both sides of the crown');
});
