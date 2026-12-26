import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-address-')));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
test.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
const { startStandaloneWebApp } = await import('../src/web-app.mjs');

const folder = path.join(own, 'folder');
fs.mkdirSync(folder);
const start = (options = {}) => startStandaloneWebApp({ port: 0, councilHome: process.env.COUNCIL_HOME, allowedWorkspaces: [folder], ...options });
const ask = (app, host, { method = 'GET', url = '/', headers = {}, body } = {}) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port: app.port, method, path: url, headers: { host, ...headers } }, (res) => {
    let text = '';
    res.on('data', (d) => (text += d)).on('end', () => resolve({ status: res.statusCode, text }));
  });
  req.on('error', reject);
  req.end(body);
});
/** Exactly these bytes, because Node's own client fills in an address that is empty. */
const raw = (app, lines) => new Promise((resolve, reject) => {
  let text = '';
  const socket = net.connect(app.port, '127.0.0.1', () => socket.end(lines.join('\r\n') + '\r\n\r\n'));
  socket.on('data', (d) => (text += d)).on('close', () => resolve(text)).on('error', reject);
});
const tool = (app) => ({ method: 'POST', url: '/api/tool', headers: { 'x-council-token': app.sessionToken }, body: JSON.stringify({ name: 'council_journal', arguments: { op: 'meta' } }) });

test("Council only answers at this computer's own address", async () => {
  const app = await start();
  try {
    const page = await ask(app, `127.0.0.1:${app.port}`);
    assert.equal(page.status, 200);
    assert.ok(page.text.includes(app.sessionToken));
    for (const host of [`127.0.0.1:${app.port}`, `localhost:${app.port}`, `LOCALHOST:${app.port}`, `[::1]:${app.port}`, 'localhost']) {
      assert.equal((await ask(app, host, tool(app))).status, 200, host);
    }
    // The address bar of a harmful website, also when it is dressed up as this computer
    for (const host of ['harmful-site.test', `harmful-site.test:${app.port}`, '127.0.0.1.harmful-site.test', 'localhost.harmful-site.test', 'harmful-site.test#localhost', 'localhost@harmful-site.test', '127.0.0.1:80:80', '192.168.1.20', '0.0.0.0']) {
      const page = await ask(app, host);
      assert.equal(page.status, 403, host);
      assert.ok(!page.text.includes(app.sessionToken) && !page.text.includes('folder'), 'nothing of theirs is in it: ' + host);
      assert.ok(page.text.includes(`href="http://127.0.0.1:${app.port}/"`), 'and there is a way to the right address');
      for (const request of [tool(app), { url: '/manifest.webmanifest' }, { url: '/icon.svg' }, { method: 'POST', url: '/api/pair' }, { method: 'POST', url: '/api/unpair' }, { method: 'OPTIONS' }]) {
        assert.equal((await ask(app, host, request)).status, 403, `${host} ${request.url || '/'}`);
      }
    }
    for (const lines of [['GET / HTTP/1.1', 'Host: ', 'Connection: close'], ['GET / HTTP/1.1', 'Connection: close'], ['GET / HTTP/1.0'],
      ['GET http://localhost/ HTTP/1.1', 'Host: harmful-site.test', 'Connection: close'], ['GET / HTTP/1.1', 'Host: harmful-site.test', 'X-Forwarded-Host: localhost', 'Connection: close']]) {
      const text = await raw(app, lines);
      assert.match(text, /^HTTP\/1\.1 40[03] /, lines.join(' | '));
      assert.ok(!text.includes(app.sessionToken));
    }
  } finally {
    app.server.close();
  }
});

test('with remote-auth another address works, but shows and does nothing before the device is paired', async () => {
  const app = await start({ remoteAuth: true });
  try {
    const page = await ask(app, 'my-council.example.com');
    assert.equal(page.status, 200);
    assert.match(page.text, /Pair this device/);
    assert.ok(!page.text.includes(app.sessionToken));
    assert.equal((await ask(app, 'my-council.example.com', tool(app))).status, 401);
  } finally {
    app.server.close();
  }
});
