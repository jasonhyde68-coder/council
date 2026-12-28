import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { afterOpening, OPENING_FAILED, openingHtml, PAGE_HEAD, PAINTED } from '../src/opening.mjs';
import { changedIn, lookUpChanges } from '../src/sessions.mjs';
import { pageColors } from '../src/styles.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';

const opening = openingHtml();
const scriptOf = (html) => html.split('<script>').at(-1).split('</script>')[0];

test('the first thing on screen is Council itself, in every style', () => {
  assert.ok(opening.startsWith(PAGE_HEAD));
  assert.match(opening, /<div id="opening" role="status"><span class="mark"><svg[\s\S]*<b>Council<\/b><p>One invocation\. Multiple minds\. One direction\.<\/p>/);
  assert.match(opening, /#opening\{[^}]*position:fixed;inset:0;z-index:2147483000/, 'it covers whatever is drawn behind it');
  assert.ok(pageColors().length > 5);
  assert.equal(pageColors()[0].id, 'dark', 'what new people see');
  assert.ok(opening.includes('#opening{--paper:' + pageColors()[0].paper) && opening.includes('content="' + pageColors()[0].paper + '"'), 'and the opening screen starts in it');
  for (const { id, paper, ink } of pageColors()) {
    const own = opening.match(new RegExp('#opening\\[data-style="' + id + '"\\]\\{([^}]*)\\}'))?.[1] || '';
    assert.ok(own.includes('--paper:' + paper) && own.includes('--ink:' + ink), id);
  }
});

function open({ search = '', wide = 1050, high = 797, style = 'light' } = {}) {
  const did = [];
  const el = { dataset: {}, classList: { toggle: (name, on) => did.push([name, on]) } };
  const theme = {};
  runInNewContext(scriptOf(opening), {
    document: { getElementById: () => el, querySelector: () => theme }, localStorage: { getItem: () => style },
    getComputedStyle: () => ({ getPropertyValue: (name) => (name === '--paper' ? ' #fff ' : '') }),
    location: { search, pathname: '/' }, history: { replaceState: (...a) => did.push(['address', a[2]]) },
    screen: { availWidth: 1536, availHeight: 816, availLeft: 0, availTop: 0 }, outerWidth: wide, outerHeight: high,
    moveTo: (...a) => did.push(['move', ...a]), resizeTo: (...a) => did.push(['size', ...a]),
  });
  return { did: did.map((d) => d.join(' ')), style: el.dataset.style, theme: theme.content };
}

test('the window takes the whole screen when the shortcut opened it, and is left alone otherwise', () => {
  assert.deepEqual(open({ search: '?full' }).did, ['address /', 'move 0 0', 'size 1536 816']);
  assert.deepEqual(open({ search: '?full', wide: 1550, high: 830 }).did, ['address /']);
  assert.deepEqual(open().did, []);
  assert.deepEqual([open().style, open().theme, open({ style: '"] x' }).style], ['light', '#fff', undefined]);
});

test('opened by the shortcut, the page says when it is painted, and shows its mark once the window has its place', async () => {
  const classes = new Set(), heard = [], page = { title: 'Council' };
  const el = { dataset: {}, classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) } };
  const doc = Object.assign(page, { getElementById: () => el, querySelector: () => ({}) });
  const timers = [];
  runInNewContext(scriptOf(opening), {
    document: doc, localStorage: { getItem: () => 'dark' }, getComputedStyle: () => ({ getPropertyValue: () => '' }),
    location: { search: '?unseen', pathname: '/' }, history: { replaceState() {} }, screen: { availWidth: 1920, availHeight: 1020 }, outerWidth: 1940, outerHeight: 1040,
    moveTo: () => assert.fail('the shortcut sets the size'), resizeTo: () => assert.fail('the shortcut sets the size'),
    addEventListener: (what, go) => heard.push(go), setTimeout: (go, ms) => timers.push(ms), requestAnimationFrame: (go) => setImmediate(go),
  });
  const settle = async () => { for (let i = 0; i < 8; i++) await new Promise(setImmediate); };
  assert.ok(classes.has('at-once') && page.title === 'Council');
  await settle();
  assert.equal(page.title, PAINTED);
  assert.ok(classes.has('at-once'), 'the mark waits for the window');
  heard.at(-1)();
  await settle();
  assert.ok(!classes.has('at-once'));
  assert.ok(timers.includes(800) && timers.includes(500), 'and neither waits forever');
});

test('the rest of the page follows the opening screen, which leaves once the table is there', () => {
  const whole = renderInteractiveFlightCard();
  const rest = afterOpening(whole);
  const page = opening + rest;
  for (const once of ['<!doctype html>', '<body', '</body>', '</html>', '<title>']) assert.equal(page.split(once).length, 2, once);
  assert.match(scriptOf(rest), /classList\.add\('gone'\)[\s\S]*opening\.remove\(\)/);
  assert.throws(() => afterOpening('<html>something else</html>'), /opening screen/);
});

test('Council sends its opening screen before it has the page', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-opening-'));
  const app = await startStandaloneWebApp({ port: 0, councilHome: dir });
  t.after(() => { app.server.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const reader = (await fetch(app.url + '/')).body.getReader();
  const read = new TextDecoder();
  const first = read.decode((await reader.read()).value, { stream: true });
  assert.ok(first.includes('id="opening"') && !first.includes('__COUNCIL_STANDALONE__'));
  let page = first;
  for (let piece = await reader.read(); !piece.done; piece = await reader.read()) page += read.decode(piece.value, { stream: true });
  assert.ok(page.includes('__COUNCIL_STANDALONE__') && page.trimEnd().endsWith('</html>'));
});

test('a page that could not be made says so and offers another try', () => {
  const words = {};
  const added = [];
  let again = 0;
  runInNewContext(scriptOf(OPENING_FAILED), {
    document: { getElementById: () => ({ querySelector: (q) => (words[q] ??= { style: {} }), querySelectorAll: () => [], append: (b) => added.push(b) }), createElement: () => ({}) },
    location: { reload: () => again++ },
  });
  assert.deepEqual([words.p.textContent, added[0].textContent], ['Council could not open this page.', 'Try again']);
  added[0].onclick();
  assert.equal(again, 1);
});

test('asking Git everything at once gives the answers it gives one by one', async (t) => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'council-changes-'));
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], { cwd: repo, encoding: 'utf8' }).trim();
  const save = (text) => { fs.writeFileSync(path.join(repo, 'a.js'), text); git('add', '.'); git('commit', '-qm', 'change'); return git('rev-parse', 'HEAD'); };
  git('init', '-q');
  save('const one = 1;\nconst two = 2;\n');
  const second = save('const one = 10;\nconst two = 2;\n');
  const third = save('const one = 10;\nconst two = 20;\n');
  const commits = [third, second].map((id, i) => ({ id, at: new Date(Date.now() - i * 1000).toISOString(), files: ['a.js'] }));
  const ask = (quote, toLookUp) => changedIn({ repo, file: 'a.js', quote, createdAt: '2020-01-01' }, commits, toLookUp)?.id;
  const later = [];
  assert.equal(ask('const one = 1;', later), third, 'the newest change stands in until Git has answered');
  ask('const one = 1;', later);
  await lookUpChanges(later);
  assert.equal(ask('const one = 1;'), second);
  assert.equal(ask('const two = 2;'), third);
});

test('what is left of the plans is asked before the first screen, and a slow app does not hold it up', async (t) => {
  const { standIns } = await import('./helpers/stand-ins.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-plans-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const quota = (left) => ({ fiveHourPct: left, fiveHourResetLabel: null, weeklyPct: null, weeklyResetLabel: null, sessionOverLabel: null, lowLimit: null, seenLabel: null });
  const pageWhen = async (answer) => {
    const { options } = standIns();
    options.providers.codex.planQuota = quota(11);
    const { server, url } = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [], councilHome: home, standIns: { ...options, whatIsLeft: () => answer(options.providers.codex) } });
    try {
      const from = Date.now();
      const html = await (await fetch(url, { headers: { connection: 'close' } })).text();
      return { left: html.match(/"fiveHourPct":(\d+)/)?.[1], took: Date.now() - from };
    } finally { server.close(); }
  };
  const inTime = await pageWhen(async (codex) => { await new Promise((next) => setTimeout(next, 400)); codex.planQuota = quota(73); });
  assert.equal(inTime.left, '73', 'the number of this morning, not of yesterday');
  const slow = await pageWhen(() => new Promise(() => {}));
  assert.equal(slow.left, '11');
  assert.ok(slow.took < 15_000, 'the page comes anyway');
  assert.equal((await pageWhen(async () => { throw new Error('no answer'); })).left, '11');
});
