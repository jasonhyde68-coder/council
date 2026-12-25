import test from 'node:test';
import assert from 'node:assert/strict';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

const page = renderInteractiveFlightCard();
const css = page.slice(page.indexOf('<style>'), page.indexOf('</style>'));

/** The named colors of a theme. In a chat panel the host's own colors come first; here the fallback counts. */
function theme(selector) {
  const block = css.slice(css.indexOf(selector) + selector.length).split('}')[0];
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(?:var\([\w-]+, )?(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
}
const light = theme(':root {');
const dark = { ...light, ...theme('body.dark {') };

const brightness = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
function contrast(a, b) {
  const [low, high] = [brightness(a), brightness(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

test('the colors are Natural Indigo and Blaze Orange', () => {
  assert.equal(dark.paper, '#003740');
  assert.equal(dark.blaze, '#fe6700');
  assert.equal(light.blaze, '#fe6700');
});

test('text stands out from every background, in dark and in light', () => {
  const weak = [];
  for (const [name, t] of Object.entries({ dark, light })) {
    for (const text of ['ink', 'fg', 'muted', 'accent', 'green', 'rose', 'seat-claude', 'seat-codex', 'seat-gemini']) {
      for (const back of ['paper', 'side', 'card']) {
        const ratio = contrast(t[text], t[back]);
        if (!(ratio >= 4.5)) weak.push(`${name}: ${text} on ${back} ${ratio.toFixed(2)}`);
      }
    }
    for (const fill of ['blaze', 'blaze-hover']) assert.ok(contrast(t['on-blaze'], t[fill]) >= 4.5, `${name}: text on ${fill}`);
  }
  assert.deepEqual(weak, []);
});

test('orange buttons carry dark text, never white', () => {
  const white = css.split('}').filter((rule) => /background(-color)?:\s*(var\(--blaze|#fe6700)/.test(rule) && /[;{\s]color:\s*(#fff|white)/.test(rule));
  assert.deepEqual(white, []);
});
