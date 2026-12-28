import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PAINTED } from '../src/opening.mjs';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-desktop-')));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
test.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
const { appInstalled, appToOffer, newestInstaller } = await import('../src/desktop-app.mjs');
const { startStandaloneWebApp } = await import('../src/web-app.mjs');
const { isAppInstallDir } = await import('../src/workspace.mjs');

const put = (name, text = 'x', age = 0) => {
  const file = path.join(own, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  fs.utimesSync(file, new Date(Date.now() - age), new Date(Date.now() - age));
  return file;
};
const older = put('app/Council Setup 0.8.0.exe', 'old', 60_000);
const newer = put('app/Council Setup 0.9.0.exe', 'the installer');
put('app/Council 0.9.0.exe');
put('app/builder-debug.yml');
const env = { COUNCIL_APP_DIR: path.join(own, 'app'), APPDATA: path.join(own, 'roaming') };

test('the app is offered until it is on this computer, and only when there is something to download', () => {
  assert.equal(newestInstaller(env.COUNCIL_APP_DIR, 'win32'), newer);
  assert.notEqual(newer, older);
  assert.equal(newestInstaller(env.COUNCIL_APP_DIR, 'darwin'), '', 'not one for another kind of computer');
  const ask = (more) => appToOffer({ platform: 'win32', env, home: own, published: {}, inside: false, ...more });
  assert.deepEqual(ask(), { link: '/download/app', file: newer });
  assert.deepEqual(ask({ published: { win32: 'https://example.com/setup.exe' } }), { link: 'https://example.com/setup.exe' });
  assert.equal(ask({ env: { ...env, COUNCIL_APP_DIR: path.join(own, 'nothing') } }), null, 'no button that leads nowhere');
  assert.equal(ask({ inside: true }), null, 'never inside the app itself');
  put('roaming/Microsoft/Windows/Start Menu/Programs/Council.lnk');
  assert.equal(appInstalled({ platform: 'win32', env }), true);
  assert.equal(ask(), null);
  put('Applications/Council.app');
  assert.equal(appInstalled({ platform: 'darwin', env: {}, home: own }), true);
});

test('the page gets the link, and the download is the installer itself', async () => {
  const start = (offerApp, more) => startStandaloneWebApp({ port: 0, allowedWorkspaces: [own], councilHome: process.env.COUNCIL_HOME, offerApp, ...more });
  const [app, none, locked] = await Promise.all([start(() => ({ link: '/download/app', file: newer })), start(() => null), start(() => ({ link: '/download/app', file: newer }), { remoteAuth: true })]);
  try {
    assert.match(await (await fetch(app.url)).text(), /app: "\/download\/app"/);
    assert.match(await (await fetch(none.url)).text(), /app: ""/);
    const got = await fetch(app.url + '/download/app');
    assert.equal(got.headers.get('content-disposition'), 'attachment; filename="Council Setup 0.9.0.exe"');
    assert.equal(await got.text(), 'the installer');
    assert.equal((await fetch(none.url + '/download/app')).status, 404);
    assert.equal((await fetch(locked.url + '/download/app')).status, 404, 'not before the device is paired');
  } finally {
    for (const a of [app, none, locked]) a.server.close();
  }
});

test('the app never takes the folder it was started from for a project', () => {
  const installed = path.join(own, 'My Apps', 'Council');
  assert.equal(isAppInstallDir(installed, installed), true, 'wherever someone installed it');
  assert.equal(isAppInstallDir(path.join(own, 'Downloads'), installed), false);
  const main = fs.readFileSync(new URL('../desktop/main.mjs', import.meta.url), 'utf8');
  assert.match(main, /process\.chdir\(path\.dirname\(process\.execPath\)\);[^]*startStandaloneWebApp\(/, 'it leaves that folder before Council starts');
  assert.match(main, /start\(PORT\)\.catch\(\(\) => start\(0\)\)/, 'one address, so colors are remembered');
});

test('with no folder added yet, the first screen starts without a project and lists none', async () => {
  const start = (more) => startStandaloneWebApp({ port: 0, councilHome: path.join(own, 'fresh'), ...more });
  const firstScreen = async (app) => {
    const html = await (await fetch(app.url)).text();
    app.server.close();
    return [html.match(/"scope":"([a-z]+)"/)[1], JSON.parse(html.match(/"knownWorkspaces":(\[[^\]]*\])/)[1]).map((w) => w.name)];
  };
  const before = process.cwd();
  const installed = fs.mkdirSync(path.join(own, 'appdata/local/programs/council'), { recursive: true }) && path.join(own, 'appdata/local/programs/council');
  process.chdir(installed);
  try {
    assert.deepEqual(await firstScreen(await start()), ['general', []]);
  } finally {
    process.chdir(before);
  }
  const letters = path.join(own, 'letters');
  fs.mkdirSync(letters);
  assert.deepEqual(await firstScreen(await start({ allowedWorkspaces: [letters] })), ['repo', ['letters']]);
});

test('the pill has words and color, and is gone after the download', () => {
  const source = fs.readFileSync(new URL('../src/card-ui.mjs', import.meta.url), 'utf8');
  assert.match(source, /<header class="topbar">[^]*?<a id="appPill" class="app-pill hidden" download>Download app<\/a>/);
  assert.match(source, /\.one-screen \.app-pill\{[^}]*background:var\(--blaze\);color:var\(--on-blaze\)/);
  const block = source.slice(source.indexOf('let appTaken = false;'), source.indexOf('renderAppOffer();\n\n'));
  const saved = new Map();
  const open = (app) => {
    const el = () => { const on = new Set(['hidden']); return { classList: { toggle: (c, yes) => (yes ? on.add(c) : on.delete(c)) }, shown: () => !on.has('hidden') }; };
    const parts = { appPill: el(), appRow: { ...el(), lastElementChild: {} } };
    const said = [];
    new Function('standaloneCfg', 'document', 'localStorage', 'setTimeout', 'setToast', block + 'renderAppOffer();')({ app }, { getElementById: (id) => parts[id] }, { getItem: (k) => saved.get(k), setItem: (k, v) => saved.set(k, v) }, (fn) => fn(), (t) => said.push(t));
    return { ...parts, said };
  };
  assert.deepEqual([open('').appPill.shown(), open('').appRow.shown()], [false, false]);
  const first = open('/download/app');
  assert.deepEqual([first.appPill.shown(), first.appRow.shown(), first.appPill.href], [true, false, '/download/app']);
  first.appPill.onclick();
  assert.deepEqual([first.appPill.shown(), first.appRow.shown(), first.said.length], [false, true, 1]);
  const later = open('/download/app');
  assert.deepEqual([later.appPill.shown(), later.appRow.shown()], [false, true], 'it stays away, and Settings still has it');
});

test('Council opens filling the screen, from the shortcut and in the app', () => {
  const read = (name) => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');
  const opener = read('scripts/open-council.mjs');
  assert.match(opener, /\[`--app=\$\{address\}\?\$\{comeUp \? 'unseen' : 'full'\}`, '--start-maximized'\]/, 'the page is asked for the whole screen, and a browser that was not running too');
  assert.match(opener, /!before\.has\(one\) && [\s\S]*titleOf\(one\)[\s\S]*finally \{\s*user\.ShowWindow\(window, MAXIMIZED\)/, 'only the new window, and it comes up whatever happens');
  assert.ok(opener.includes("'Council\\u200b'") && PAINTED === 'Council\u200b', 'the page and the shortcut mean the same sign');
  assert.match(read('desktop/main.mjs'), /mainWindow\?\.maximize\(\);\s*mainWindow\?\.show\(\);/);
});

test('the shortcut does nothing that looks like a virus', () => {
  // McAfee took one away that asked the network for something and started hidden PowerShell
  const files = fs.readdirSync(new URL('../scripts/', import.meta.url));
  assert.deepEqual(files.filter((name) => name.endsWith('.ps1')), []);
  const script = fs.readFileSync(new URL('../scripts/launch-council-app.vbs', import.meta.url), 'utf8');
  assert.doesNotMatch(script, /powershell|WinHttp|XMLHTTP|https?:\/\/|Bypass/i);
  assert.ok(files.includes(script.match(/BuildPath\(scripts, "([^"]+)"\)/)[1]));
});
