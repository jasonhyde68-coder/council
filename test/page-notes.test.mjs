// "Leave a note" on the page: off for everyone, on for whoever switched it on, and kept on this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { saveDeveloperMemory } from '../src/workspace.mjs';

test('notes are off until they are switched on, and two windows keep each other\'s', async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-notes-')), was = { ...process.env };
  Object.assign(process.env, { COUNCIL_HOME: home, COUNCIL_RUNS_DIR: path.join(home, 'runs') });
  const app = await startStandaloneWebApp({ port: 0, openBrowser: false, councilHome: home, allowedWorkspaces: [] });
  t.after(() => {
    app.server.close();
    app.server.closeAllConnections();
    process.env = was;
    fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  const page = async () => (await fetch(app.url)).text();
  const call = async (args = {}) => (await fetch(app.url + '/api/tool', { method: 'POST', headers: { 'content-type': 'application/json', 'x-council-token': app.sessionToken }, body: JSON.stringify({ name: 'council_page_notes', arguments: args }) })).json();
  assert.doesNotMatch(await page(), /Leave a note/);
  assert.equal((await call({ save: { at: '1', note: 'x' } })).ok, false);

  saveDeveloperMemory({ pageNotes: true }, home);
  const html = await page();
  assert.match(html, /Leave a note/);
  assert.match(html.slice(-40), /<\/script>\s*<\/body>\s*<\/html>\s*$/, 'it stands at the very end of the page');

  await call({ save: { at: '1', note: 'First', what: 'Approve' } });
  await call({ save: { at: '2', note: 'From another window' } });
  await call({ save: { at: '1', note: 'First, in other words' } });
  assert.deepEqual((await call()).result.structuredContent.notes.map((n) => n.note), ['First, in other words', 'From another window']);
  assert.equal((await call({ save: { at: '3', note: '  ' } })).ok, false);
  assert.deepEqual((await call({ remove: '1' })).result.structuredContent.notes.map((n) => n.at), ['2']);

  const cli = (...args) => execFileSync(process.execPath, [path.resolve(import.meta.dirname, '..', 'src', 'cli.mjs'), 'notes', ...args], { env: process.env, encoding: 'utf8' });
  assert.match(cli(), /From another window[\s\S]*are on/);
  assert.match(cli('off'), /are off/);
  assert.doesNotMatch(await page(), /Leave a note/);
});
