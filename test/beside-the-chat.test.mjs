// Council the way an editor meets it: the real program over its real connection. No tool here asks an AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-beside-'));
const saved = path.join(home, 'developer.json');
const chosen = JSON.stringify({ preferredSeats: ['codex', 'claude', 'gemini'].map((provider) => ({ provider, model: `${provider}-cli` })) });
fs.writeFileSync(saved, chosen);
test.after(() => fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

test('an editor that shows panels keeps the chat, its AI leads, and the sidebar follows', async () => {
  const client = new Client({ name: 'claude-code', version: '1' }, { capabilities: { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } } });
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [path.resolve(import.meta.dirname, '..', 'src', 'server.mjs')], cwd: home, stderr: 'ignore',
    env: { ...process.env, COUNCIL_HOME: home, COUNCIL_RUNS_DIR: path.join(home, 'runs') },
  }));
  const call = async (name, args = {}) => {
    const res = await client.callTool({ name, arguments: args });
    assert.ok(!res.isError, res.content?.[0]?.text);
    return res;
  };
  try {
    assert.match((await call('council_open_table')).content[0].text, /call council_open_panel now/, 'no window takes them away from their chat');
    const opened = await call('council_open_panel', { working_on: 'The till' }), [said, guide] = opened.content;
    assert.ok(Math.abs(Date.now() - opened.structuredContent.besideAt) < 15000, 'Claude Code has a side pane, and Council asks for it');
    assert.deepEqual((await call('council_live_state', { since_rev: -1 })).structuredContent.chatNow, { what: 'The till', decided: '' }, 'it opens where they are');
    assert.match(said.text, /do not say where/, 'nobody checked where it stands');
    assert.deepEqual(guide.annotations, { audience: ['assistant'] });
    assert.match((await call('council_guide')).content[0].text, /You are the Lead/);
    await call('council_follow', { working_on: 'Prices', decided: 'Euros' });
    const now = (await call('council_live_state', { since_rev: -1 })).structuredContent;
    assert.deepEqual(now.chatNow, { what: 'Prices', decided: 'Euros' });
    assert.deepEqual(now.seats.map((s) => s.provider), ['claude', 'codex', 'gemini'], 'Claude Code called, so Claude leads');
    const page = (await client.readResource({ uri: 'ui://council/app.html' })).contents[0].text;
    assert.match(page, /appCapabilities: inEditor \? \{ availableDisplayModes/);
    assert.equal(fs.readFileSync(saved, 'utf8'), chosen, 'what they chose stays as it is');
  } finally {
    await client.close();
  }
});

test('a click anywhere else in the editor closes what is open in the sidebar, but nothing half written', async () => {
  const { renderMcpAppHtml } = await import('../src/card-ui.mjs');
  const page = renderMcpAppHtml(), from = page.indexOf('function closeWhenLeft() {'), code = page.slice(from, page.indexOf('\n}', from) + 2);
  const leave = ({ focus = false, waiting = false, typed = false } = {}) => {
    const did = [], field = { value: typed ? 'half a word' : '', defaultValue: '' };
    const box = { querySelectorAll: () => [field], querySelector: () => null, close: () => did.push('window') };
    const document = { hasFocus: () => focus, getElementById: () => null, querySelector: () => ({ classList: { remove: () => did.push('menu') } }), querySelectorAll: () => [box] };
    new Function('document', 'signing', 'closeOpenPanels', 'folderList', 'syncPulseGridVisibility', 'tellEditor', code + 'closeWhenLeft()')(
      document, new Map(waiting ? [['claude', { state: 'waiting' }]] : []), () => did.push('panels'), { matches: () => true, hidePopover: () => did.push('folders') }, () => {}, () => {});
    return did.join();
  };
  assert.equal(leave(), 'panels,menu,folders,window');
  assert.equal(leave({ typed: true }), 'panels,menu,folders', 'a window with something typed in it stays');
  assert.equal(leave({ waiting: true }), '', 'someone who signs in comes back to what they left');
  assert.equal(leave({ focus: true }), '', 'a list of the browser itself is not leaving');
  assert.match(page, /if \(inEditor\) window\.addEventListener\('blur'/, "Council's own window keeps what is open");
});
