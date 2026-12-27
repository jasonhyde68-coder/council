import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { SPACE_PICTURES, SPACE_STYLES, spaceCss } from '../src/space-look.mjs';
import { STYLES } from '../src/styles.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';

const css = spaceCss().replace(/\/\*[^]*?\*\//g, '');
const own = (id) => css.split(`.one-screen:is([data-style="${id}"]){`)[1].split('}')[0];

test('every space style can be picked in Settings, and shows there as a small picture of itself', () => {
  assert.deepEqual(STYLES.slice(0, 5).map((s) => s.id), SPACE_STYLES);
  for (const id of SPACE_STYLES) assert.ok(css.includes(`.style-pick[data-style-id="${id}"] .style-colors{background:url(/space-${id}.webp)`), id);
});

test('every material the shared rules ask for is there in each style', () => {
  const asked = new Set([...css.matchAll(/var\(--([\w-]+)\)/g)].map((m) => m[1]));
  const page = renderInteractiveFlightCard();
  const missing = [];
  for (const id of SPACE_STYLES) {
    const has = own(id);
    for (const name of asked) if (!has.includes(`--${name}:`) && !page.includes(`--${name}:`)) missing.push(`${id}: ${name}`);
  }
  assert.deepEqual(missing, []);
  const names = (id) => [...own(id).matchAll(/--([\w-]+):/g)].map((m) => m[1]).sort();
  for (const id of SPACE_STYLES) assert.deepEqual(names(id), names('orbit'), id);
});

test('the space styles reach nothing else: not the other styles, and not the card inside a chat', () => {
  for (const line of css.split('\n')) if (/^[.#a-z]/.test(line)) assert.match(line, /^\.one-screen(:is\(\[data-style=| \.style-pick)/, line.slice(0, 90));
  assert.doesNotMatch(css, /undefined|NaN/);
});

test('the sky holds still, and shows only behind the table', () => {
  assert.doesNotMatch(css, /animation|@keyframes|background-attachment|backdrop-filter/);
  assert.match(css, /:not\(:has\(#viewStart:is\(\.orbs,\.chatting\):not\(\.hidden\)\)\) main\.workspace\{background:var\(--veil\)\}/, 'the round one and the long one');
  // No glow around an orb: its color falls on the rim only
  assert.doesNotMatch(css, /\.table-chair[^{]*::(before|after)/);
});

test('Council serves the five pictures, small enough to load at once, and nothing else from that folder', async (t) => {
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-sky-'));
  const app = await startStandaloneWebApp({ port: 0, councilHome });
  t.after(() => { app.server.close(); fs.rmSync(councilHome, { recursive: true, force: true }); });
  for (const at of SPACE_PICTURES) {
    const res = await fetch(new URL(at, app.url));
    const body = Buffer.from(await res.arrayBuffer());
    assert.equal(res.status, 200, at);
    assert.equal(res.headers.get('content-type'), 'image/webp');
    assert.equal(body.toString('latin1', 8, 12), 'WEBP');
    assert.ok(body.length < 160_000, `${at} is ${body.length}`);
  }
  for (const at of ['/space-none.webp', '/pictures/space-orbit.webp', '/space-orbit.webp/../styles.mjs']) {
    const res = await fetch(new URL(at, app.url));
    assert.doesNotMatch(res.headers.get('content-type') || '', /image\/webp/, at);
  }
  assert.deepEqual(fs.readdirSync(new URL('../src/pictures/', import.meta.url)).map((f) => '/' + f).sort(), [...SPACE_PICTURES].sort());
});
