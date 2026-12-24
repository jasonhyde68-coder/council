import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { startStandaloneWebApp } from '../src/web-app.mjs';

test('Slice 3B: remoteAuth locks unpaired devices, pairs via one-time code with HttpOnly cookie, and revokes on unpair', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-pair-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  execFileSync('git', ['init', '-q'], { cwd: repo });

  const app = await startStandaloneWebApp({
    port: 0,
    allowedWorkspaces: [repo],
    councilHome: path.join(dir, 'home'),
    remoteAuth: true,
  });
  try {
    assert.ok(app.pairingCode && /^[A-F0-9]{4}-[A-F0-9]{4}$/.test(app.pairingCode));

    // 1. Unpaired GET / serves Pair Device screen (not the workspace UI)
    const gateHtml = await (await fetch(app.url)).text();
    assert.match(gateHtml, /Pair this device/);
    assert.ok(!gateHtml.includes('__COUNCIL_STANDALONE__'));

    // 2. Unpaired POST /api/tool is blocked with 401
    const unauthTool = await fetch(app.url + '/api/tool', {
      method: 'POST',
      headers: { 'x-council-token': app.sessionToken },
      body: JSON.stringify({ name: 'council_journal', arguments: { op: 'meta' } }),
    });
    assert.equal(unauthTool.status, 401);

    // 3. Wrong pairing code rejected with 403
    const badPair = await fetch(app.url + '/api/pair', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: '0000-0000' }),
    });
    assert.equal(badPair.status, 403);

    // 4. Valid pairing code sets HttpOnly SameSite=Strict cookie and unlocks app + /api/tool
    const goodPair = await fetch(app.url + '/api/pair', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: app.pairingCode }),
    });
    assert.equal(goodPair.status, 200);
    const setCookie = goodPair.headers.get('set-cookie') || '';
    assert.match(setCookie, /council_device=[a-f0-9]+/i);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Strict/i);
    const cookieHeader = setCookie.split(';')[0];

    const unlockedHtml = await (await fetch(app.url, { headers: { cookie: cookieHeader } })).text();
    assert.match(unlockedHtml, /__COUNCIL_STANDALONE__/);

    const okTool = await fetch(app.url + '/api/tool', {
      method: 'POST',
      headers: { 'x-council-token': app.sessionToken, cookie: cookieHeader },
      body: JSON.stringify({ name: 'council_journal', arguments: { op: 'meta' } }),
    });
    assert.equal(okTool.status, 200);

    // 5. Unpairing revokes the device cookie immediately
    const unpair = await fetch(app.url + '/api/unpair', { method: 'POST', headers: { cookie: cookieHeader } });
    assert.equal(unpair.status, 200);
    const afterRevoke = await fetch(app.url + '/api/tool', {
      method: 'POST',
      headers: { 'x-council-token': app.sessionToken, cookie: cookieHeader },
      body: JSON.stringify({ name: 'council_journal', arguments: { op: 'meta' } }),
    });
    assert.equal(afterRevoke.status, 401);
  } finally {
    app.server.close();
  }
});
