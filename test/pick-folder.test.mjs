import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-pick-')));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
delete process.env.COUNCIL_ALLOWED_WORKSPACES;
test.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

const { startStandaloneWebApp } = await import('../src/web-app.mjs');
const { listProjectFiles } = await import('../src/context.mjs');
const { addTrustedWorkspace, isOverbroadRoot, listKnownWorkspaces, loadTrustedWorkspaces } = await import('../src/workspace.mjs');
const { renderInteractiveFlightCard } = await import('../src/card-ui.mjs');
const { pageWords } = await import('./helpers/page-words.mjs');

const write = (file, text = 'x') => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
const recipes = path.join(own, "Mom's recipes é");
write(path.join(recipes, 'bread.txt'), 'Bread: 500 g flour, 300 g water.');
write(path.join(recipes, 'plans', 'may.md'), 'Open the bakery in May.');
for (const no of ['.hidden/a.txt', '.env', 'node_modules/x/a.js', 'photo.jpg', 'letter.docx', 'secrets.json', 'shop/.git/HEAD', 'shop/private.txt']) write(path.join(recipes, no));

/** A Council of its own, with someone at the folder window who picks what `picks` says. */
async function council(picks, options = {}) {
  let asked = 0;
  const app = await startStandaloneWebApp({ port: 0, councilHome: process.env.COUNCIL_HOME, chooseFolder: async () => { asked += 1; return picks.shift(); }, ...options });
  const send = (pathName, { host = `127.0.0.1:${app.port}`, body } = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: app.port, path: pathName, method: body ? 'POST' : 'GET', headers: { host, 'x-council-token': app.sessionToken } }, (res) => {
      let text = '';
      res.on('data', (d) => (text += d)).on('end', () => resolve(text));
    });
    req.on('error', reject);
    req.end(body && JSON.stringify(body));
  });
  const call = async (name, args = {}, more = {}) => JSON.parse(await send('/api/tool', { ...more, body: { name, arguments: args } }));
  return { app, send, call, asked: () => asked, close: () => new Promise((r) => { app.server.closeAllConnections?.(); app.server.close(r); }) };
}

test('only the folder a person picks in the window is allowed, and it stays in the list', async () => {
  const c = await council([recipes, '']);
  try {
    const before = await c.call('council_workspace_view', { scope: 'repo', repo_path: recipes });
    assert.match(before.error, /authorization denied/, 'an address alone is not enough');
    const sneaky = await c.call('council_browse_folder', { path: os.tmpdir(), repo_path: os.tmpdir() });
    assert.equal(sneaky.result.structuredContent.path, recipes, 'what a caller sends along is ignored');
    assert.deepEqual(loadTrustedWorkspaces(process.env.COUNCIL_HOME), [recipes]);
    assert.ok((await c.call('council_workspace_view', { scope: 'repo', repo_path: recipes })).ok);
    assert.deepEqual((await c.call('council_browse_folder')).result.structuredContent, { cancelled: true });
    assert.deepEqual(loadTrustedWorkspaces(process.env.COUNCIL_HOME), [recipes], 'closing the window changes nothing');
    assert.ok(listKnownWorkspaces(process.env.COUNCIL_HOME).some((w) => w.path === recipes), 'also after a restart, without Git');
  } finally {
    await c.close();
  }
});

test('Council can read an ordinary folder, and leaves out what is hidden, private or a project of its own', async () => {
  assert.deepEqual(listProjectFiles(recipes), ['bread.txt', 'plans/may.md']);
  const c = await council([], { allowedWorkspaces: [recipes] });
  try {
    const ask = async (args) => (await c.call('council_preview', { repo_path: recipes, ...args })).result.structuredContent;
    assert.deepEqual(await ask({ work_only: true }), { work: null, readable: 2 });
    assert.deepEqual((await ask({ suggest: true, question: 'How much flour goes in the bread?' })).suggested, ['bread.txt']);
    assert.deepEqual((await ask({ suggest: true, question: 'What is in this folder?' })).suggested, ['bread.txt', 'plans/may.md']);
    assert.deepEqual((await ask({ suggest: true, question: 'Should I move to Spain?' })).suggested, [], 'a question about something else takes nothing along');
  } finally {
    await c.close();
  }
  // With Git, only Git knows what is meant to stay out
  const repo = path.join(own, 'repo');
  write(path.join(repo, 'a.md'));
  write(path.join(repo, 'mine.md'));
  write(path.join(repo, '.gitignore'), 'mine.md\n');
  execFileSync('git', ['init', '-q'], { cwd: repo });
  assert.deepEqual(listProjectFiles(repo), ['a.md']);
  fs.writeFileSync(path.join(repo, '.git', 'HEAD'), 'broken');
  assert.deepEqual(listProjectFiles(repo), [], 'and when it cannot say, nothing is offered');
});

test('a whole drive, a whole user folder and everything above it are refused', async () => {
  const wide = [path.parse(os.homedir()).root, path.dirname(os.homedir()), os.homedir()];
  for (const folder of wide) assert.equal(isOverbroadRoot(folder), true, folder);
  assert.equal(isOverbroadRoot(path.join(os.homedir(), 'Documents')), false);
  const c = await council([...wide]);
  try {
    for (const folder of wide) assert.match((await c.call('council_browse_folder')).error, /Pick a folder inside it/, folder);
    assert.ok(!loadTrustedWorkspaces(process.env.COUNCIL_HOME).some((t) => wide.includes(t)));
  } finally {
    await c.close();
  }
});

test('the window is only offered on this computer, and never by a Council kept to certain folders', async () => {
  const offers = async (c, more) => /"?browse"?: true/.test((await c.send('/', more)).slice(0, 400_000).match(/__COUNCIL_STANDALONE__ = [^;]*/)?.[0] || '');
  const c = await council([recipes]);
  const kept = await council([recipes], { allowedWorkspaces: [recipes] });
  const none = await council([], { chooseFolder: null });
  try {
    assert.deepEqual([await offers(c), await offers(c, { host: 'my-council.example.com' }), await offers(kept), await offers(none)], [true, false, false, false]);
    const away = await c.call('council_browse_folder', {}, { host: 'my-council.example.com' });
    assert.match(away.error, /only opens on the computer/);
    assert.match((await kept.call('council_browse_folder')).error, /only opens on the computer/);
    assert.deepEqual([c.asked(), kept.asked()], [0, 0], 'no window opened');
  } finally {
    await Promise.all([c.close(), kept.close(), none.close()]);
  }
});

test('a settings file that cannot be read is never replaced', () => {
  const home = path.join(own, 'other-home');
  write(path.join(home, 'config.json'), '{ "openrouterKey": "still here", ');
  assert.throws(() => addTrustedWorkspace(recipes, home), /can't be read/);
  assert.match(fs.readFileSync(path.join(home, 'config.json'), 'utf8'), /still here/);
});

test('Browse says what is going on, takes a typed question along, and a refused address offers it', async () => {
  const page = renderInteractiveFlightCard();
  const js = page.slice(page.indexOf('let browsing = false;'), page.indexOf('async function selectFolder('));
  const run = (answer, over = {}) => {
    const state = { view: 'start', objective: '', knownWorkspaces: [], ...over };
    const said = [], opened = [];
    const { browseFolder } = runInNewContext(js + '\n({ browseFolder })', {
      state, ...pageWords(state), renderRepoSelector() {}, setToast: (...a) => said.push(a), selectFolder: (...a) => opened.push(a), callMcpTool: async () => answer,
    });
    return { browseFolder, state, said, opened };
  };
  const list = [{ name: 'Recipes', path: '/r' }];
  const ok = { ok: true, result: { structuredContent: { path: '/r', knownWorkspaces: list } } };
  const typed = run(ok, { objective: 'How much flour?' });
  const twice = [typed.browseFolder(), typed.browseFolder()];
  await Promise.all(twice);
  assert.deepEqual([typed.opened, typed.state.knownWorkspaces], [[['/r', '', true]], list]);
  assert.deepEqual(typed.said.map((s) => s[0]), ['Pick a folder in the window that opens.', 'The folder window is already open.']);
  const closed = run({ ok: true, result: { structuredContent: { cancelled: true } } });
  await closed.browseFolder();
  assert.deepEqual([closed.opened, closed.said.at(-1)], [[], ['No folder picked. Nothing has changed.']]);
  const refused = run({ ok: false, error: 'That is a whole drive or a whole user folder. Pick a folder inside it.' });
  await refused.browseFolder();
  assert.equal(refused.said.at(-1)[1][0], 'Browse again');
  assert.match(page, /else if \(!found\.projectFiles\?\.length\) add\('p',say\('Git changes unavailable/, 'a folder with files to read is not called a dead end');
  assert.match(page, /'Council may not read that folder yet\. Pick it yourself to allow it\.'\), \['Browse', browseFolder\]/);
});
