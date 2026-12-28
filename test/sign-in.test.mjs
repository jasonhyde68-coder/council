import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { signInDesk, signInPage } from '../src/sign-in.mjs';
import { SIGN_IN_JS } from '../src/sign-in-page.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { pretendApps } from './helpers/pretend-sign-in.mjs';
import { smallPage } from './helpers/small-page.mjs';
import { standIns } from './helpers/stand-ins.mjs';

/** Made-up apps with made-up accounts in a folder of their own, and what Council heard from them. */
function apps(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-sign-in-'));
  const them = pretendApps(dir, options);
  const heard = [];
  const desk = signInDesk({ find: them.find, signedIn: (...said) => heard.push(said), lookMs: 4000, ...options });
  t.after(async () => { await desk.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
  /** Looks as the page does, until something is as wanted. */
  const until = async (id, want) => {
    let now = await desk.look(id, -1);
    for (let i = 0; i < 20 && !want(now); i++) now = await desk.look(id, now.rev);
    assert.ok(want(now), 'ended as ' + JSON.stringify(now));
    return now;
  };
  return { ...them, desk, heard, until, page: (id) => until(id, (now) => now.page) };
}

for (const id of ['claude', 'codex', 'gemini']) {
  test(`${id}: one press, sign in on the page, and it is ready`, async (t) => {
    const it = apps(t);
    assert.equal((await it.desk.start(id)).state, 'waiting');
    const now = await it.page(id);
    assert.equal(now.state, 'waiting', 'an open page is not a sign-in');
    assert.equal(now.code, id === 'claude', 'only who takes a code is asked for one');
    it.onPage(id, 'ok first@example.com');
    const done = await it.until(id, (n) => n.state !== 'waiting');
    assert.deepEqual([done.state, done.page], ['done', '']);
    assert.deepEqual(it.heard, [[id, true, { sameAccount: false }]]);
    assert.equal(it.began(id), 1);
  });

  test(`${id}: another account counts only once that one has signed in`, async (t) => {
    const it = apps(t);
    it.signedIn(id, 'first@example.com');
    await it.desk.start(id, { another: true });
    assert.equal((await it.page(id)).state, 'waiting', 'the old sign-in is not taken for the new one');
    it.onPage(id, 'ok second@example.com');
    await it.until(id, (n) => n.state === 'done');
    assert.equal(it.account(id), 'second@example.com');
    assert.deepEqual(it.heard.at(-1), [id, true, { sameAccount: false }]);
  });
}

test('the same account again keeps what is known about its plan', async (t) => {
  const it = apps(t);
  it.signedIn('claude', 'first@example.com');
  await it.desk.start('claude');
  await it.page('claude');
  it.onPage('claude', 'ok first@example.com');
  await it.until('claude', (n) => n.state === 'done');
  assert.deepEqual(it.heard, [['claude', true, { sameAccount: true }]]);
});

test('cancel ends the app, and says so when someone is signed out by then', async (t) => {
  const it = apps(t);
  it.signedIn('codex', 'first@example.com');
  await it.desk.start('codex', { another: true });
  await it.page('codex');
  assert.ok(it.alive('codex'));
  assert.equal((await it.desk.cancel('codex')).state, 'cancelled');
  assert.equal(it.alive('codex'), false, 'nothing is left running');
  assert.equal(it.account('codex'), 'first@example.com');
  assert.equal(it.heard.at(-1)[1], true);

  it.signedIn('gemini', 'first@example.com');
  await it.desk.start('gemini', { another: true });
  await it.page('gemini');
  await it.desk.cancel('gemini');
  assert.equal(it.heard.at(-1)[1], false, 'Antigravity had to sign out first');
});

test('a page that was closed too early opens again with a second press', async (t) => {
  const it = apps(t);
  await it.desk.start('claude');
  await it.page('claude');
  await it.desk.start('claude');
  await it.page('claude');
  assert.equal(it.began('claude'), 2);
  it.onPage('claude', 'ok first@example.com');
  await it.until('claude', (n) => n.state === 'done');
});

test('no is no, nobody is waited for forever, and an app that is not here says so', async (t) => {
  const it = apps(t, { without: ['gemini'] });
  await it.desk.start('codex');
  await it.page('codex');
  it.onPage('codex', 'no');
  await it.until('codex', (n) => n.state === 'failed');
  assert.equal((await it.desk.start('gemini')).state, 'missing');
  await assert.rejects(it.desk.start('openrouter'), /only sign in to/);

  const short = apps(t, { giveUpMs: 1200 });
  await short.desk.start('codex');
  await short.until('codex', (n) => n.state === 'late');
  await short.desk.close();
  assert.equal(short.alive('codex'), false);
});

test('a code from the page goes to the app, and a wrong one can be tried again', async (t) => {
  const it = apps(t);
  await it.desk.start('claude');
  await it.page('claude');
  it.desk.code('claude', 'half-a-code');
  const first = await it.until('claude', (n) => n.wrongCode);
  const second = it.desk.code('claude', 'two#\nlines');
  assert.deepEqual([second.rev, second.wrongCode], [first.rev + 1, true], 'only one line can go to the app, so this one never got there');
  it.desk.code('claude', ' first#second ');
  await it.until('claude', (n) => n.state === 'done');
  assert.equal(it.account('claude'), 'by-code@example.com');
});

test("only the maker's own page can be opened, and only once its address is complete", () => {
  const page = 'https://claude.ai/oauth/authorize?a=1';
  assert.equal(signInPage('claude', `visit:\n${page}\nPaste`), page);
  assert.equal(signInPage('claude', `\x1b[4m${page}\x1b[0m\n`), page);
  assert.equal(signInPage('claude', `visit:\n${page}`), '', 'the rest may still be on its way');
  for (const wrong of ['http://claude.ai/a', 'https://claude.ai.example.com/a', 'https://me@claude.ai/a', 'https://claude.ai:8443/a', 'https://auth.openai.com/a', 'http://localhost:1455/a']) {
    assert.equal(signInPage('claude', `${wrong}\n`), '', wrong);
  }
});

test('the app answers for a page on this computer only, and hands over who is ready', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-sign-in-'));
  const them = pretendApps(dir);
  const { options } = standIns();
  options.providers.codex.cliSignedIn = false;
  const app = await startStandaloneWebApp({
    port: 0, councilHome: path.join(dir, 'home'),
    standIns: { ...options, signIn: { find: them.find, signedIn: (id, yes) => { options.providers[id].cliSignedIn = yes; } } },
  });
  t.after(async () => { app.server.close(); await new Promise((r) => setTimeout(r, 300)); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
  const ask = async (args) => (await (await fetch(`${app.url}/api/tool`, {
    method: 'POST', headers: { connection: 'close', 'content-type': 'application/json', 'x-council-token': app.sessionToken },
    body: JSON.stringify({ name: 'council_cli_login', arguments: { provider: 'codex', ...args } }),
  })).json()).result.structuredContent;
  let now = await ask({});
  assert.equal(now.providers, undefined, 'nobody is ready yet');
  while (!now.page) now = await ask({ step: 'look', rev: now.rev });
  them.onPage('codex', 'ok first@example.com');
  while (now.state === 'waiting') now = await ask({ step: 'look', rev: now.rev });
  assert.equal(now.state, 'done');
  assert.equal(now.providers.codex.cliSignedIn, true);
  assert.match(fs.readFileSync(new URL('../src/web-app.mjs', import.meta.url), 'utf8'), /'council_cli_login' && !atThisComputer\(req\)/);
});

/** The page's own code, with an app that answers what the test says. */
function line(answers) {
  const page = smallPage();
  const said = [];
  const asked = [];
  const opened = [];
  const state = { providers: {} };
  const context = {
    document: page.document, state, standaloneCfg: {}, navigator: { platform: 'Win32' }, renderAll() {},
    window: { open: (url) => opened.push(url) },
    setToast: (words) => said.push(words), copyReviewText: async (words) => said.push(words), say: (dev, plain) => plain || dev,
    memberName: ({ seat }) => ({ claude: 'Claude', codex: 'Codex', gemini: 'Antigravity' })[seat],
    callMcpTool: async (name, args) => {
      asked.push(args);
      if (name === 'council_plan_usage') return { ok: true, result: { structuredContent: {} } };
      return { ok: true, result: { structuredContent: await answers(args) } };
    },
  };
  // The small page knows no "contains", and every element counts as connected
  const use = runInNewContext(SIGN_IN_JS + '\n({ signInTo, signing, copySetUp })', context);
  return { ...use, page, state, said, asked, opened, box: () => page.document.body.querySelector('.sign-box') };
}
const soon = () => new Promise((r) => setTimeout(r, 5));

test('one line while waiting, gone when it is done, and nothing to press in between', async () => {
  let finish;
  const it = line((args) => (args.step === 'look'
    ? new Promise((r) => { finish = () => r({ state: 'done', rev: 3, providers: { codex: { ready: true, cliSignedIn: true } } }); })
    : { state: 'waiting', rev: 2, page: 'https://auth.openai.com/x', code: false }));
  const over = it.signInTo('codex');
  await soon();
  assert.match(it.box().textContent, /Sign in to Codex on the page that opened\. Council goes on by itself\./);
  assert.deepEqual(it.box().querySelectorAll('button').map((b) => b.textContent), ['Open the sign-in page', 'Cancel']);
  finish();
  assert.equal(await over, 'done');
  assert.equal(it.box(), null);
  assert.deepEqual(it.said, ['You are signed in. Codex is ready.']);
  assert.ok(it.asked.some((a) => a.after_answer), 'and what is left is asked again');
});

test('changing accounts says first what it does, and starts only on a press', async () => {
  const it = line((args) => (args.step ? new Promise(() => {}) : { state: 'waiting', rev: 1, page: '' }));
  it.signInTo('gemini', { another: true });
  assert.match(it.box().textContent, /^Change the account for Antigravity\? It changes everywhere on this computer, also for work it is doing right now\. Antigravity signs you out first\./);
  assert.equal(it.asked.length, 0);
  assert.equal(it.box().querySelector('.main').textContent, 'Use another account', 'the one filled button');
  it.box().press('Use another account');
  await soon();
  assert.deepEqual({ ...it.asked[0] }, { provider: 'gemini', another: true });
});

test('a code field only for who needs it, and a wrong code says so', async () => {
  const news = [];
  const it = line((args) => (args.step === 'look' ? new Promise((r) => news.push(r)) : { state: 'waiting', rev: 1, page: 'https://claude.ai/x', code: true }));
  it.signInTo('claude');
  await soon();
  assert.equal(it.box().querySelector('input'), null);
  it.box().press('Open the sign-in page');
  assert.deepEqual(it.opened, ['https://claude.ai/x']);
  it.box().querySelector('input').value = 'half';
  it.box().querySelector('form').onsubmit({ preventDefault() {} });
  assert.match(it.box().textContent, /Checking the code/);
  assert.deepEqual({ ...it.asked.at(-1) }, { provider: 'claude', step: 'code', code: 'half' });
  news.shift()({ state: 'waiting', rev: 2, page: 'https://claude.ai/x', code: true, wrongCode: true });
  await soon();
  assert.match(it.box().textContent, /That code did not work/);
  assert.equal(it.box().querySelector('input').disabled, false);
});

test('cancel takes the line away at once and tells who is signed out now', async () => {
  const it = line((args) => (args.step === 'cancel' ? { state: 'cancelled', rev: 2, providers: { gemini: { cliSignedIn: false } } }
    : args.step ? new Promise(() => {}) : { state: 'waiting', rev: 1, page: 'https://accounts.google.com/x' }));
  const over = it.signInTo('gemini', { another: true });
  it.box().press('Use another account');
  await soon();
  it.box().press('Cancel');
  assert.equal(it.box(), null);
  assert.equal(await over, 'cancelled');
  await soon();
  assert.deepEqual(it.said, ['Cancelled. Antigravity is signed out now.']);
});

test('all three places use the same line, and nothing asks to refresh or to copy a sign-in command', () => {
  const page = renderInteractiveFlightCard();
  assert.equal(page.split('signInTo(').length - 1, 4, 'the plan buttons, the window of a member, a missing answer, and where it is made');
  assert.doesNotMatch(page, /Refresh status|check_only|in the window that opened\. This screen/);
  assert.doesNotMatch(page, /gemini-cli'\s*:\s*'npm|@google\/gemini-cli/, 'the older app cannot sign in this way');
});
