import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-spot-')));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
delete process.env.COUNCIL_ALLOWED_WORKSPACES;
test.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

const { findDropped } = await import('../src/find-folder.mjs');
const { startStandaloneWebApp } = await import('../src/web-app.mjs');
const { copyNow } = await import('../src/do-work.mjs');
const { renderInteractiveFlightCard } = await import('../src/card-ui.mjs');
const { loadTrustedWorkspaces } = await import('../src/workspace.mjs');

const write = (file, text = 'x') => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
const home = path.join(own, 'person');
const site = path.join(home, 'Desktop', 'Work', 'Holiday site');
write(path.join(site, 'readme.md'));
write(path.join(site, 'pages', 'a.html'));
write(path.join(home, 'Desktop', 'Recipes', 'bread.txt'));
write(path.join(home, 'Documents', 'Recipes', 'soup.txt'));
write(path.join(home, 'OneDrive', 'Desktop', 'Cloudy', 'a.txt'));

test('a dropped folder is found by its name and what is in it, and never guessed', async () => {
  const find = (name, inside, more = {}) => findDropped({ name, inside }, { home, giveUpMs: 20_000, ...more });
  assert.equal(await find('Holiday site', ['readme.md', 'pages']), site);
  assert.equal(await find('Cloudy', ['a.txt']), path.join(home, 'OneDrive', 'Desktop', 'Cloudy'));
  assert.equal(await find('Recipes', ['soup.txt']), path.join(home, 'Documents', 'Recipes'));
  assert.equal(await find('Recipes', []), '', 'two that fit: the person picks');
  assert.equal(await find('Holiday site', ['something else']), '');
  for (const name of ['..', '../Desktop', 'Desktop\\Work', 'C:', '', null]) assert.equal(await find(name, []), '', String(name));
  const far = path.join(own, 'disk', 'mine', 'Far away');
  write(path.join(far, 'x.md'));
  assert.equal(await find('Far away', ['x.md']), '');
  assert.equal(await find('Far away', ['x.md'], { known: [path.join(own, 'disk', 'mine', 'known one')] }), far, 'next to a project that is known already');
});

test('dropping only decides where the window opens: the person still lets Council in, and Council opens there next time', async () => {
  const opened = [], answers = ['', site], before = process.cwd();
  write(path.join(own, 'elsewhere', 'a.txt'));
  process.chdir(path.join(own, 'elsewhere')); // a project it starts in already
  const app = await startStandaloneWebApp({ port: 0, councilHome: process.env.COUNCIL_HOME, appsHome: home, chooseFolder: async (at) => { opened.push(at); return answers.shift(); } });
  const base = `http://127.0.0.1:${app.port}`;
  const call = async (name, args) => (await fetch(base + '/api/tool', { method: 'POST', headers: { 'x-council-token': app.sessionToken }, body: JSON.stringify({ name, arguments: args }) })).json();
  try {
    const near = { name: 'Holiday site', inside: ['readme.md', 'pages'] };
    assert.deepEqual((await call('council_browse_folder', { near })).result.structuredContent, { cancelled: true });
    assert.deepEqual([opened, loadTrustedWorkspaces(process.env.COUNCIL_HOME)], [[site], []], 'found, but closing the window lets nobody in');
    assert.equal((await call('council_browse_folder', { near })).result.structuredContent.path, site);
    assert.doesNotMatch(await (await fetch(base + '/')).text(), /"repoName":"Holiday site"/);
    assert.ok((await call('council_workspace_view', { scope: 'repo', repo_path: site, attach: true })).ok);
    assert.match(await (await fetch(base + '/')).text(), /"repoName":\s*"Holiday site"/);
  } finally {
    process.chdir(before);
    await new Promise((r) => { app.server.closeAllConnections?.(); app.server.close(r); });
  }
});

test('the copy tells which files were really written, and is quiet once the work is only being tried', async () => {
  const folder = path.join(own, 'copy');
  write(path.join(folder, 'price.txt'), '5');
  write(path.join(folder, '.gitignore'), 'left-out/\n');
  const git = (...args) => execFileSync('git', args, { cwd: folder, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  git('init', '-q'); git('config', 'user.name', 'T'); git('config', 'user.email', 't@council.local'); git('add', '-A'); git('commit', '-qm', 'start');
  const work = { status: 'working', copy: { folder, base: git('rev-parse', 'HEAD') } };
  assert.equal(await copyNow({ status: 'working' }), null, 'not there yet');
  assert.deepEqual(await copyNow(work), { files: [] });
  write(path.join(folder, 'price.txt'), '5 euro');
  write(path.join(folder, 'pages', 'new.html'));
  write(path.join(folder, 'left-out', 'x.js'));
  const { files } = await copyNow(work);
  assert.deepEqual(files.map((f) => f[0]).sort(), ['pages/new.html', 'price.txt']);
  assert.ok(files.every((f) => f[1] > 0));
  assert.deepEqual(await copyNow({ ...work, trying: true }), { trying: true });
  assert.equal(await copyNow({ ...work, status: 'done' }), null);
});

test('one dot for each file that was written, none for a look that finds nothing new, and the copy leaves when it is kept', () => {
  const page = renderInteractiveFlightCard();
  const js = page.slice(page.indexOf('/** The latest about one piece of work.'), page.indexOf('/** After a yes the work itself'));
  const copies = new Map(), dots = [], between = [];
  const { copySeen, copyGone } = runInNewContext(js + '; ({ copySeen, copyGone })', { copies, Map, bringPiece: (c) => dots.push(c.last), drawFlow() {}, drawCopy() {}, drawPulse() {}, copyHere: () => copies.get('r1'), copyBox: { classList: { add: (c) => between.push(c), remove() {} } }, setTimeout() {}, clearTimeout() {} });
  const see = (now, work = { status: 'working', worker: 'Sonnet', by: 'claude' }) => { dots.length = 0; copySeen('r1', { work, folder: '/shop', now }); assert.equal(between.splice(0).length, dots.length ? 1 : 0, 'the dots between the folders blink only when a file really went across'); return [copies.get('r1')?.at, copies.get('r1')?.count, dots.length]; };
  assert.deepEqual(see(null), ['making', 0, 0]);
  assert.deepEqual(see({ files: [] }), ['open', 0, 0]);
  assert.deepEqual(see({ files: [['a.js', 1], ['b/c.js', 2]] }), ['open', 2, 2]);
  assert.equal(copies.get('r1').last, 'c.js');
  assert.deepEqual(see({ files: [['a.js', 1], ['b/c.js', 2]] }), ['open', 2, 0], 'nothing moves for show');
  assert.deepEqual(see({ files: [['a.js', 9], ['b/c.js', 2]] }), ['open', 2, 1], 'written again counts');
  assert.deepEqual(see({ trying: true }), ['trying', 2, 0]);
  const done = { status: 'done', worker: 'Sonnet', by: 'claude', copies: [{}], details: { changedFiles: ['a.js', 'b/c.js'] } };
  assert.deepEqual(see(null, done), ['done', 2, 0]);
  copyGone('r1', true);
  assert.equal(copies.get('r1').at, 'kept', 'stays until it was seen going into the project');
  copyGone('r1', false);
  copySeen('r1', { work: done, folder: '/shop', now: null });
  assert.equal(copies.size, 0, 'work that was finished before stays under "Your work"');
});

test('on a narrow page the threads end on the edge of the folder, and only while the folder stands there alone', () => {
  const page = renderInteractiveFlightCard();
  assert.match(page, /const docks = tall && page\.classList\.contains\('docks'\)/);
  assert.match(page, /toggle\('docks', flowEl\('flowTop'\)\.firstElementChild\?\.id === 'folderSpot' && !flowEl\('flowTop'\)\.querySelector\('\.copy-box'\)\)/);
});

test('the place for a folder says what it is, and what was picked any other way', () => {
  const page = renderInteractiveFlightCard();
  const js = page.slice(page.indexOf('const canAddFolder ='), page.indexOf('function folderSpot('));
  const says = (state, browse = true, browsing = false, over = {}) => [...runInNewContext(js + '; folderWords()', { state, browsing, folderLoading: false, folderNote: null, standaloneCfg: { browse }, ...over })];
  assert.deepEqual(says({ scope: 'general' }), ['Add a folder', 'or drop it here']);
  assert.deepEqual(says({ scope: 'general' }, false), ['Add a folder', '']);
  assert.deepEqual(says({ scope: 'repo', repoName: 'STEADY' }), ['STEADY', '']);
  assert.deepEqual(says({ scope: 'repo', repoName: 'STEADY' }, true, true), ['Say yes in the folder window', '']);
  const steady = (files, over) => says({ scope: 'repo', repoName: 'STEADY', files }, true, false, over)[1];
  assert.equal(steady(undefined, { folderLoading: true }), 'Opening…');
  assert.equal(steady(undefined, { folderNote: { kind: 'in', busy: true } }), 'Open · looking at its files…');
  assert.equal(steady(404, { folderNote: { kind: 'in' } }), 'Open · 404 files to read');
  assert.equal(steady(1, { folderNote: { kind: 'in' } }), 'Open · 1 file to read');
  assert.equal(steady(0, { folderNote: { kind: 'in' } }), 'Open · nothing Council can read');
  assert.equal(steady(undefined, { folderNote: { kind: 'in' } }), 'Open', 'files that could not be counted never look like still counting');
  assert.equal(steady(404), '', 'said once, then the name is enough');
  assert.match(page, /e\.preventDefault\(\); \/\/ without this the browser opens the file and Council is gone/);
});

test('the folder shows a hash with what the tests said, and Dev shows where the project stands', () => {
  const page = renderInteractiveFlightCard();
  const js = page.slice(page.indexOf('let folderGit = null;'), page.indexOf('const folderWords ='));
  const says = (facts, details = false) => runInNewContext(js + '; folderGit = facts; gitWords()', { facts, state: { details } });
  const tests = { state: 'passed', rewrote: false, same: true };
  const facts = (more = {}, top = {}) => ({ git: true, hash: '28a0186', branch: 'main', changed: 0, landed: [{ hash: '28a0186', council: { tests: { ...tests, ...more } }, ...top }] });
  assert.equal(says(facts()), '28a0186 · tests passed');
  assert.equal(says(facts({ state: 'none' })), '28a0186 · no tests to run');
  assert.equal(says(facts({ rewrote: true })), '28a0186 · tests passed, some were rewritten');
  assert.equal(says(facts({ same: false })), '28a0186 · tests passed before it was merged');
  assert.equal(says(facts({ state: 'failed', same: false })), '28a0186 · tests failed');
  assert.equal(says(facts({}, { council: undefined })), '', 'a version of their own is not called tested');
  assert.equal(says(facts({}, { hash: '1111111' })), '', 'the project has moved on since');
  assert.equal(says(null), '');
  assert.equal(says({ git: false }, true), '');
  assert.equal(says({ ...facts(), changed: 3 }, true), 'main · 28a0186 · 3 not committed');
  assert.equal(says({ ...facts(), branch: '' }, true), 'no branch · 28a0186');
});

test('Dev is one switch on the main screen, and the same setting as Details', () => {
  const page = renderInteractiveFlightCard();
  assert.match(page, /dev\.setAttribute\('role', 'switch'\);/);
  assert.match(page, /dev\.onclick = \(\) => showDetails\(!state\.details\);/);
  assert.match(page, /'aria-checked', String\(state\.details\)/);
});
