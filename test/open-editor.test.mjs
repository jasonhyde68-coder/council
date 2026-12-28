import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { copyToOpen, keepWork } from '../src/do-work.mjs';
import { folderFacts } from '../src/folder-facts.mjs';
import { findEditors, openInEditor } from '../src/open-editor.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { addLabel, git, project, write } from './helpers/work-project.mjs';

const save = (runsDir, runId, repo) => write(path.join(runsDir, runId), 'run.json', JSON.stringify({ runId, createdAt: '2026-01-01', workspacePath: repo, question: 'Prices?', results: [{}], synthesis: { do_first: 'Show euros' } }));

test('only editors that are really here are offered, each on its own system', () => {
  const at = path.join('L', 'Programs', 'Microsoft VS Code', 'Code.exe');
  assert.deepEqual(findEditors({ platform: 'win32', env: { LOCALAPPDATA: 'L', ProgramFiles: 'P' }, exists: (f) => f === at }), [{ id: 'vscode', name: 'VS Code', exe: at }]);
  assert.deepEqual(findEditors({ platform: 'win32', env: {}, exists: () => true }), []);
  assert.deepEqual(findEditors({ platform: 'linux', env: {}, exists: (f) => f === '/usr/bin/cursor' }).map((e) => e.id), ['cursor']);
  assert.equal(findEditors({ platform: 'darwin', env: {}, exists: () => true }).length, 3);
});

test('the editor gets a new window with only that folder, no shell, and none of Council\'s own settings', async () => {
  process.env.COUNCIL_SPOT_CHECK = 'x';
  let got;
  const start = (event) => (exe, args, options) => { got = { exe, args, options }; const child = Object.assign(new EventEmitter(), { unref() { got.free = true; } }); setImmediate(() => child.emit(event, new Error('no'))); return child; };
  const folder = path.join('x', 'a & b');
  await openInEditor({ name: 'VS Code', exe: 'code.exe' }, folder, { start: start('spawn') });
  delete process.env.COUNCIL_SPOT_CHECK;
  assert.deepEqual([got.exe, got.args, got.options.shell, got.free], ['code.exe', ['--new-window', folder], undefined, true]);
  assert.equal(got.options.env.COUNCIL_SPOT_CHECK, undefined);
  await assert.rejects(openInEditor({ name: 'VS Code', exe: 'gone.exe' }, folder, { start: start('error') }), /VS Code could not be started/);
});

test('only a finished copy that Council made can be opened', async (t) => {
  const { repo, runsDir, start, choice } = project(t);
  const going = start(addLabel);
  assert.throws(() => copyToOpen(choice), /still being worked in/);
  const end = await going.done;
  assert.equal(copyToOpen(choice), end.copies.at(-1).folder);
  const file = path.join(runsDir, choice.runId, 'work.json'), was = fs.readFileSync(file, 'utf8');
  for (const folder of [repo, path.dirname(repo), 'C:\\Windows']) {
    fs.writeFileSync(file, JSON.stringify({ status: 'done', copies: [{ folder, branch: 'main' }] }));
    assert.throws(() => copyToOpen(choice), /not there any more/, folder);
  }
  fs.writeFileSync(file, was);
  await keepWork(choice);
  assert.throws(() => copyToOpen(choice), /not there any more/);
});

test('what someone changes in the copy is told before keeping, and what they commit there goes along', async (t) => {
  const { repo, runsDir, start, choice } = project(t);
  const end = await start(addLabel).done, folder = end.copies.at(-1).folder;
  save(runsDir, choice.runId, repo);
  const look = async () => (await folderFacts({ repoPath: repo, runsDir })).waiting[0];
  assert.deepEqual([(await look()).edited, (await look()).tests.moved], [0, false]);
  write(folder, 'label.txt', 'EURO');
  assert.deepEqual([(await look()).edited, (await look()).tests.moved], [1, false]);
  git(folder, 'commit', '-qam', 'my own touch');
  const now = await look();
  assert.deepEqual([now.edited, now.tests.moved, now.hash], [0, true, git(folder, 'rev-parse', '--short=7', 'HEAD')]);
  const kept = await keepWork(choice);
  assert.equal(fs.readFileSync(path.join(repo, 'label.txt'), 'utf8'), 'EURO');
  assert.match(kept.summary.proof, /Something has changed since then, so run them once more/);
  assert.equal(kept.details.testedAsKept, false);
});

test('Council opens it only for its own page on this computer, and only in an editor it found', async (t) => {
  const { repo, runsDir, start, choice } = project(t);
  const end = await start(addLabel).done;
  save(runsDir, choice.runId, repo);
  const was = { COUNCIL_HOME: process.env.COUNCIL_HOME, COUNCIL_RUNS_DIR: process.env.COUNCIL_RUNS_DIR };
  Object.assign(process.env, { COUNCIL_HOME: path.join(path.dirname(repo), 'home'), COUNCIL_RUNS_DIR: runsDir });
  const opened = [];
  const app = await startStandaloneWebApp({ port: 0, councilHome: process.env.COUNCIL_HOME, allowedWorkspaces: [repo], standIns: { callers: {}, providers: {}, editors: [{ id: 'vscode', name: 'VS Code', exe: 'x' }], openEditor: async (editor, folder) => { opened.push([editor.id, folder]); } } });
  t.after(async () => {
    await new Promise((r) => { app.server.closeAllConnections?.(); app.server.close(r); });
    for (const [k, v] of Object.entries(was)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  });
  const call = async (args, token = app.sessionToken) => (await fetch(`http://127.0.0.1:${app.port}/api/tool`, { method: 'POST', headers: { 'x-council-token': token }, body: JSON.stringify({ name: 'council_open_copy', arguments: args }) })).json().catch(() => ({}));
  const page = await (await fetch(`http://127.0.0.1:${app.port}/`)).text();
  assert.match(page, /editors: \[\{"id":"vscode","name":"VS Code"\}\]/, 'the page knows the name, not where the program is');
  assert.match((await call({ run_id: choice.runId, editor: 'notepad' })).error, /not found/);
  assert.ok(!(await call({ run_id: choice.runId, editor: 'vscode' }, 'wrong')).ok);
  assert.deepEqual(opened, []);
  assert.equal((await call({ run_id: choice.runId, editor: 'vscode', folder: 'C:\\Windows' })).result.structuredContent.opened, 'VS Code');
  assert.deepEqual(opened, [['vscode', end.copies.at(-1).folder]]);
});
