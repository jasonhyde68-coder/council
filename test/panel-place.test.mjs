// A chat with Council in it is left and opened again, over the real connection. The members are a made-up service on this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

test('a panel that is opened again is where it was', async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-panel-place-')), held = [], clients = [];
  let holds = false, fails = false;
  const service = http.createServer(async (req, res) => {
    for await (const part of req) void part;
    if (holds && !req.url.endsWith('/models')) await new Promise((go) => held.push(go));
    res.writeHead(fails ? 500 : 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(req.url.endsWith('/models') ? { data: [{ id: 'one' }, { id: 'two' }] }
      : { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ verdict: 'Fine.', recommended_action: 'Open the side door' }) } }] }));
  });
  await new Promise((done) => service.listen(0, '127.0.0.1', done));
  t.after(async () => {
    for (const c of clients) await c.close().catch(() => {});
    service.close();
    service.closeAllConnections();
    fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  const start = async () => {
    const client = new Client({ name: 'claude-code', version: '1' }, { capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } } });
    await client.connect(new StdioClientTransport({
      command: process.execPath, args: [path.resolve(import.meta.dirname, '..', 'src', 'server.mjs')], cwd: home, stderr: 'ignore',
      env: { ...process.env, COUNCIL_HOME: home, COUNCIL_RUNS_DIR: path.join(home, 'runs'), COUNCIL_CUSTOM_BASE_URL: `http://127.0.0.1:${service.address().port}/v1`, COUNCIL_CUSTOM_MODEL: 'one' },
    }));
    clients.push(client);
    return (name, args = {}) => client.callTool({ name, arguments: args });
  };
  const seats = ['one', 'two'].map((model) => ({ id: model, provider: 'custom', model })), general = { repo_path: '__general__' };
  let call = await start();
  const open = async () => (await call('council_open_panel', general)).structuredContent.panelId;
  const ask = (panel_id, more = {}) => call('council_ask', { question: 'Which entrance should be open?', ...general, seats, panel_id, ...more });
  const back = async (panel_id) => (await call('council_panel_place', { panel_id, ...general })).structuredContent;

  const mine = await open(), other = await open();
  assert.notEqual(mine, other, 'every panel has a number of its own');
  assert.equal((await back(mine)).place.runId, '', 'a new one starts at the start');

  // Left while the members were at it, and opened again before and after the answer
  holds = true;
  const asked = ask(mine);
  while (held.length < 2) await new Promise((next) => setTimeout(next, 20));
  const during = await back(mine);
  assert.equal(during.place.going, true);
  assert.equal(during.liveProgress.question, 'Which entrance should be open?');
  await call('council_panel_place', { panel_id: mine, keep: { run_id: '' } });
  holds = false;
  held.splice(0).forEach((go) => go());
  const { review } = (await asked).structuredContent;
  assert.equal((await back(mine)).review.runId, review.runId);
  assert.equal((await back(mine)).review.doFirst, review.doFirst);
  assert.equal((await back(other)).review, null, 'another chat keeps its own');

  // Words nobody sent, on the way to a follow-up
  await call('council_panel_place', { panel_id: mine, keep: { run_id: review.runId, typed: 'And at night?', follow_up: true, lens: { id: 'x', name: 'X' } } });
  const half = await back(mine);
  assert.deepEqual([half.place.typed, half.place.followUp, half.place.lens.name, half.review.runId], ['And at night?', true, 'X', review.runId]);
  assert.doesNotMatch(fs.readFileSync(path.join(home, 'panels.json'), 'utf8'), /at night/, 'they never reach the disk');

  // Nobody answered: the words are back, until they are changed
  fails = true;
  assert.ok((await ask(other)).isError);
  const none = (await back(other)).place;
  assert.deepEqual([none.unanswered, none.typed], [true, 'Which entrance should be open?']);
  await call('council_panel_place', { panel_id: other, keep: { typed: none.typed } });
  assert.equal((await back(other)).place.unanswered, true, 'looking at it changes nothing');
  await call('council_panel_place', { panel_id: other, keep: { typed: '' } });
  assert.deepEqual([(await back(other)).place.unanswered, (await back(other)).place.typed], [false, '']);
  fails = false;

  // The app closed halfway, and Council with it
  holds = true;
  ask(other).catch(() => {});
  while (!held.length) await new Promise((next) => setTimeout(next, 20));
  await clients[0].close();
  holds = false;
  held.splice(0).forEach((go) => go());
  call = await start();
  const cut = (await back(other)).place;
  assert.deepEqual([cut.going, cut.unanswered, cut.typed], [false, true, 'Which entrance should be open?']);
  assert.equal((await back(mine)).review.runId, review.runId, 'the answer is still there');
  assert.ok((await call('council_panel_place', { panel_id: '../x' })).isError);
});
