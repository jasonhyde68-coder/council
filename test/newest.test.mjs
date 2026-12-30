import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-newest-')));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
test.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
const { startStandaloneWebApp } = await import('../src/web-app.mjs');
const { bringUp } = await import('../src/newest.mjs');

const ask = (url, headers = { 'x-council-opening': '1' }) => fetch(`${url}/api/newest`, { method: 'POST', headers });
const start = (more) => startStandaloneWebApp({ port: 0, allowedWorkspaces: [own], councilHome: process.env.COUNCIL_HOME, offerApp: () => null, standIns: {}, ...more });

test('an older Council makes room, and one that is up to date stays', async () => {
  let gone = 0;
  let changed = false;
  const app = await start({ makeRoom: () => { gone++; }, changed: () => changed });
  assert.deepEqual(await (await ask(app.url)).json(), { leaving: false });
  assert.equal(gone, 0);
  changed = true;
  assert.equal((await ask(app.url, {})).status, 403, 'a website that sends something here cannot stop Council');
  assert.equal(gone, 0);
  const closed = new Promise((done) => app.server.on('close', done));
  assert.deepEqual(await (await ask(app.url)).json(), { leaving: true });
  await closed;
  assert.equal(gone, 1);
});

test('with something in hand it stays, however old it is', async () => {
  let pick;
  const app = await start({ makeRoom: () => assert.fail('work was stopped'), changed: () => true, allowedWorkspaces: null, chooseFolder: () => new Promise((done) => { pick = done; }) });
  try {
    const call = fetch(`${app.url}/api/tool`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-council-token': app.sessionToken }, body: JSON.stringify({ name: 'council_browse_folder', arguments: {} }) });
    while (!pick) await new Promise((next) => setTimeout(next, 10));
    assert.deepEqual(await (await ask(app.url)).json(), { leaving: false });
    pick(null);
    await call;
  } finally {
    app.server.close();
  }
});

test('a Council that was not opened by the shortcut is never ended this way', async () => {
  const app = await start({ changed: () => true });
  try {
    assert.equal((await ask(app.url)).status, 403);
  } finally {
    app.server.close();
  }
});

test('an older one that is slow to answer and leaves after all is still replaced', async () => {
  const root = path.join(own, 'slow');
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  // Stands in for the new Council: it only has to be there, and goes by itself
  fs.writeFileSync(path.join(root, 'src', 'cli.mjs'), "import net from 'node:net'; net.createServer((s) => s.destroy()).listen(Number(process.argv[4]), '127.0.0.1'); setTimeout(() => process.exit(), 4000);");
  const old = http.createServer((req, res) => setTimeout(() => { res.end('{"leaving":true}'); old.close(); old.closeAllConnections(); }, 2600));
  await new Promise((up) => old.listen(0, '127.0.0.1', up));
  const { port } = old.address();
  await bringUp(port, { root });
  await new Promise((next) => setTimeout(next, 900));
  assert.equal(await new Promise((done) => { const s = net.connect(port, '127.0.0.1', () => { s.destroy(); done(true); }).on('error', () => done(false)); }), true, 'somebody is there when the window opens');
});

test('opening Council after an update gives the new one, and without an update the same one', async () => {
  const root = path.join(own, 'app');
  const here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  fs.cpSync(path.join(here, 'src'), path.join(root, 'src'), { recursive: true });
  fs.copyFileSync(path.join(here, 'package.json'), path.join(root, 'package.json'));
  fs.symlinkSync(path.join(here, 'node_modules'), path.join(root, 'node_modules'), 'junction');
  const port = await new Promise((done) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port: free } = s.address(); s.close(() => done(free)); }); });
  const url = `http://127.0.0.1:${port}`;
  // The mark on the page only the updated files have
  const isNew = async () => (await (await fetch(`${url}/manifest.webmanifest`)).text()).includes('Updated in a test');
  const env = { ...process.env, PATH: '' };
  await bringUp(port, { root, env });
  try {
    assert.equal(await isNew(), false);
    const app = path.join(root, 'src', 'web-app.mjs');
    const text = fs.readFileSync(app, 'utf8');
    assert.ok(text.includes('Council — Multi-Model Decision Companion'));
    await bringUp(port, { root, env });
    assert.equal(await isNew(), false, 'nothing changed, so it is the same one');
    fs.writeFileSync(app, text.replace('Council — Multi-Model Decision Companion', 'Updated in a test'));
    await bringUp(port, { root, env });
    assert.equal(await isNew(), true);
  } finally {
    // Another change, and nobody starts it again
    fs.appendFileSync(path.join(root, 'src', 'web-app.mjs'), '\n');
    await ask(url).catch(() => {});
  }
});
