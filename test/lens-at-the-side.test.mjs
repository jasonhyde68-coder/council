// A lens picked in the panel of an AI app, over the real connection. The members are a made-up service on this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { OUR_LENSES } from '../src/our-lenses.mjs';

test('a lens picked in the panel goes along with the question, shows on the answer, and is never chosen for them', async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-lens-side-')), heard = [];
  const service = http.createServer(async (req, res) => {
    let text = '';
    for await (const part of req) text += part;
    if (text) heard.push(JSON.stringify(JSON.parse(text).messages));
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(req.url.endsWith('/models') ? { data: [{ id: 'one' }, { id: 'two' }] }
      : { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ verdict: 'Fine.', recommended_action: 'Open the side door' }) } }] }));
  });
  await new Promise((done) => service.listen(0, '127.0.0.1', done));
  const client = new Client({ name: 'claude-code', version: '1' }, { capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } } });
  t.after(async () => {
    await client.close();
    service.close();
    service.closeAllConnections();
    fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.resolve(import.meta.dirname, '..', 'src', 'server.mjs')], cwd: home, stderr: 'ignore',
    env: { ...process.env, COUNCIL_HOME: home, COUNCIL_RUNS_DIR: path.join(home, 'runs'), COUNCIL_CUSTOM_BASE_URL: `http://127.0.0.1:${service.address().port}/v1`, COUNCIL_CUSTOM_MODEL: 'one' },
  }));
  const seats = ['one', 'two'].map((model) => ({ id: model, provider: 'custom', model }));
  const ask = (more) => client.callTool({ name: 'council_ask', arguments: { question: 'Which entrance should be open?', repo_path: '__general__', seats, ...more } });
  const { structuredContent: { lenses } } = await client.callTool({ name: 'council_lenses', arguments: {} });
  assert.deepEqual(lenses.map((l) => l.id), OUR_LENSES.map((l) => l.id));
  const lens = OUR_LENSES.find((l) => l.form !== 'lead-chat'), says = (part) => heard.filter((m) => m.includes(JSON.stringify(JSON.stringify(part).slice(1, -1)).slice(1, -1)) || m.includes(JSON.stringify(part).slice(1, -1))).length;

  const plain = await ask({});
  assert.ok(!plain.isError, plain.content[0].text);
  assert.equal(says(lens.everyone), 0, 'nothing goes along that nobody picked');
  assert.equal(plain.structuredContent.review.lens, null);

  heard.length = 0;
  const { review } = (await ask({ lens_id: lens.id })).structuredContent;
  assert.equal(says(lens.members), 2, 'both members got it');
  assert.equal(review.lens.name, lens.name);
  assert.equal((await client.callTool({ name: 'council_open_run', arguments: { run_id: review.runId } })).structuredContent.review.lens.name, lens.name, 'an earlier answer still says it');

  heard.length = 0;
  assert.equal((await ask({ parent_run_id: review.runId })).structuredContent.review.lens.name, lens.name, 'a follow-up keeps it');
  assert.equal((await ask({ parent_run_id: review.runId, lens_id: null })).structuredContent.review.lens, null, 'and can take it off');

  heard.length = 0;
  for (const [id, why] of [['socratic-teacher', /talk with your Lead/], ['gone-lens', /This lens is gone/]]) {
    const no = await ask({ lens_id: id });
    assert.ok(no.isError);
    assert.match(no.content[0].text, why);
  }
  assert.equal(heard.length, 0, 'a lens that cannot go along sends nothing');
  const { tools } = await client.listTools();
  assert.match(tools.find((x) => x.name === 'council_ask').inputSchema.properties.lens_id.description, /never chosen for them/);
  assert.deepEqual(tools.find((x) => x.name === 'council_lenses')._meta.ui.visibility, ['app'], 'the AI in the chat is not offered the list');
});
