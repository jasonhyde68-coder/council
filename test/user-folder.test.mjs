import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// A made-up user folder with a private letter in it, and nothing added to Council yet
const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-user-')));
const docs = path.join(home, 'Documents');
fs.mkdirSync(docs);
fs.writeFileSync(path.join(docs, 'private-letter.txt'), 'dear diary');
const before = process.cwd();
Object.assign(process.env, { USERPROFILE: home, HOME: home, COUNCIL_HOME: path.join(home, '.council'), COUNCIL_RUNS_DIR: path.join(home, 'runs') });
delete process.env.COUNCIL_ALLOWED_WORKSPACES;
const { addTrustedWorkspace, resolveAuthorizedWorkspace } = await import('../src/workspace.mjs');
const { startStandaloneWebApp } = await import('../src/web-app.mjs');
process.chdir(home);
test.after(() => {
  process.chdir(before);
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

test('started from the user folder or a whole drive, Council has no project and nothing inside can be asked for', () => {
  for (const wide of [home, path.dirname(home), path.parse(home).root]) {
    process.chdir(wide);
    assert.equal(resolveAuthorizedWorkspace(''), '__general__', wide);
    assert.equal(resolveAuthorizedWorkspace('__general__'), '__general__');
    for (const asked of [home, docs, path.join(home, '.council')]) {
      assert.throws(() => resolveAuthorizedWorkspace(asked), /authorization denied.*council trust/, `${asked} from ${wide}`);
      assert.throws(() => resolveAuthorizedWorkspace(asked, null, { mcpRoots: [home] }), /authorization denied/, 'nor when the other program names the whole user folder');
    }
  }
  process.chdir(docs);
  assert.equal(resolveAuthorizedWorkspace(''), docs, 'a folder someone went into is still theirs to use');
  process.chdir(home);
});

test('the page and the command line both refuse it, and say what to do', async () => {
  const app = await startStandaloneWebApp({ port: 0, councilHome: process.env.COUNCIL_HOME });
  try {
    const ask = async (args) => (await fetch(app.url + '/api/tool', { method: 'POST', headers: { 'x-council-token': app.sessionToken }, body: JSON.stringify({ name: 'council_preview', arguments: args }) })).text();
    for (const args of [{ repo_path: docs, suggest: true, question: 'letter' }, { repo_path: docs, files: ['private-letter.txt'] }, { files: ['Documents/private-letter.txt'], question: 'letter' }]) {
      assert.doesNotMatch(await ask(args), /dear diary|"includedFiles":\["|path":"[^"]*private-letter/, JSON.stringify(args));
    }
  } finally {
    app.server.close();
  }
  const cli = (...args) => spawnSync(process.execPath, ['--no-warnings', path.join(import.meta.dirname, '../src/cli.mjs'), ...args], { cwd: home, encoding: 'utf8', env: process.env });
  for (const args of [['ask', 'is this letter good?', '--file', 'Documents/private-letter.txt', '--preview'], ['ask', 'is this good?', '--diff', 'head', '--preview'], ['ask', 'is this good?', '--repo', docs, '--preview']]) {
    const out = cli(...args);
    assert.equal(out.status, 1, args.join(' '));
    assert.match(out.stderr, /council trust/);
    assert.doesNotMatch(out.stderr, /\n\s+at /, 'one clear line, not an error dump');
  }
  assert.equal(cli('status').status, 0, 'what needs no project still works');
});

test('over MCP, files that cannot be shown are said to be missing instead of left out in silence', async () => {
  const { createCouncilMcpServer } = await import('../src/server.mjs');
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  const { InMemoryTransport } = await import('@modelcontextprotocol/sdk/inMemory.js');
  const [mine, theirs] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '1' });
  await Promise.all([createCouncilMcpServer().connect(theirs), client.connect(mine)]);
  try {
    for (const more of [{ files: ['Documents/private-letter.txt'] }, { diff_mode: 'head' }]) {
      const out = await client.callTool({ name: 'council_ask', arguments: { question: 'is this good?', preview: true, ...more } });
      assert.equal(out.isError, true);
      assert.match(out.content[0].text, /^Nothing was sent: there is no project here/);
    }
  } finally {
    await client.close();
  }
});

test('once a folder is added, that folder works and the rest stays closed', () => {
  const work = path.join(home, 'work');
  fs.mkdirSync(work);
  addTrustedWorkspace(work);
  assert.equal(resolveAuthorizedWorkspace(''), work);
  assert.equal(resolveAuthorizedWorkspace(work), work);
  assert.throws(() => resolveAuthorizedWorkspace(docs), /authorization denied/);
});
