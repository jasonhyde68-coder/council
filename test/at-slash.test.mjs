import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import { AT_SLASH_CSS, AT_SLASH_JS } from '../src/at-slash.mjs';
import { CONNECT_JS } from '../src/connect-page.mjs';
import { appWith } from './helpers/stand-ins.mjs';

const part = (from, to) => AT_SLASH_JS.slice(AT_SLASH_JS.indexOf(from), AT_SLASH_JS.indexOf(to));
/** The part that only thinks, with the smallest page that can hold it. */
const brain = (state, more = '') => new Function('state', `const currentFolder = () => state.repoPath, formatChairLabels = (s) => ({ providerLabel: s.label, modelLabel: s.model }), tableNumber = (i) => state.seats[i].no || '';
  ${part('/** The word with a sign', '/** The tags under')} ${more} return { boxWord, boxFits, boxTop, namedChairs, namedMembers, namedFiles, namedWords, nameIt };`)(state);
const table = () => ({ scope: 'repo', repoPath: '/shop', seats: [{ id: 'a', label: 'Claude', no: ' #1', model: 'opus' }, { id: 'b', label: 'Codex', model: 'auto' }, { id: 'c', label: 'Claude', no: ' #2', model: 'sonnet' }] });

test('only a sign at the start of a word opens the list', () => {
  const { boxWord } = brain(table());
  const at = (text) => { const w = boxWord(text, text.length); return w && [w.sign, w.find, w.from]; };
  assert.deepEqual(at('@'), ['@', '', 0]);
  assert.deepEqual(at('Look at @src/pri'), ['@', 'src/pri', 8]);
  assert.deepEqual(at('Look at this /ship'), ['/', 'ship', 13]);
  for (const text of ['me@home.nl', 'this and/or', '5 / 3', '/api/users', '@claude and', '']) assert.equal(at(text), null, text);
  assert.deepEqual(boxWord('@co now', 3), { sign: '@', find: 'co', from: 0, to: 3 }, 'also in the middle of what stands there');
});

test('a name is found from its start, by one of its words, or anywhere, in that order', () => {
  const { boxTop } = brain(table());
  const files = ['src/parts/price-label.js', 'docs/enterprise.md', 'price.txt', 'README.md'];
  assert.deepEqual(boxTop('price', files, (f) => [f.split('/').at(-1), f], 9), ['src/parts/price-label.js', 'price.txt']);
  assert.deepEqual(boxTop('pri', files, (f) => [f.split('/').at(-1), f], 9), ['src/parts/price-label.js', 'price.txt', 'docs/enterprise.md']);
  assert.deepEqual(boxTop('claude2', ['Claude #1', 'Codex', 'Claude #2'], (n) => [n], 9), ['Claude #2']);
  assert.equal(boxTop('', files, (f) => [f], 2).length, 2);
});

test('who is named answers alone, until the seat changes hands or the name comes off', () => {
  const state = table(), page = brain(state), who = (i) => ({ chair: i, id: state.seats[i].id, model: state.seats[i].model });
  assert.deepEqual([page.namedMembers().length, page.namedWords()], [0, '']);
  page.nameIt('members', who(2));
  assert.deepEqual([page.namedMembers().map((s) => s.id), page.namedWords()], [['c'], 'Claude #2']);
  page.nameIt('members', who(1));
  assert.equal(page.namedWords(), '2 members');
  page.nameIt('members', who(2));
  assert.equal(page.namedWords(), 'Codex', 'naming it once more takes it off');
  state.seats[1] = { ...state.seats[1], id: 'new' };
  assert.deepEqual(page.namedMembers(), [], 'somebody else sits there now');
});

test('named files belong to the project they were named in', () => {
  const state = table(), page = brain(state);
  page.nameIt('files', 'price.txt');
  assert.deepEqual(page.namedFiles(), ['price.txt']);
  state.repoPath = '/other';
  assert.deepEqual(page.namedFiles(), []);
  page.nameIt('files', 'other.txt');
  assert.deepEqual(page.namedFiles(), ['other.txt'], 'and none of them comes along into the next one');
});

test('nothing in the list sends anything', () => {
  const rows = part('function boxRows', 'function shutBox');
  assert.doesNotMatch(rows, /copyPrompt|askLead|council_ask|doJob/);
  assert.match(AT_SLASH_CSS, /@media \(hover:none\) and \(pointer:coarse\)\{[^}]*min-height:44px/);
});

test('the names of files come only when the page asks for them, and never the ones that are kept out', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-at-')), repo = path.join(dir, 'shop');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  fs.mkdirSync(repo);
  for (const name of ['price.txt', '.env']) fs.writeFileSync(path.join(repo, name), 'x\n');
  const { ask } = await appWith(t, { repo, home: path.join(dir, 'council') });
  const names = async (more) => (await ask('council_preview', { repo_path: repo, work_only: true, ...more })).result.structuredContent.names;
  assert.equal(await names({}), undefined);
  assert.deepEqual(await names({ names: true }), ['price.txt']);
});

test('the space for a key is one and the same at a member and where everything gets connected', () => {
  assert.equal(CONNECT_JS.match(/type: 'password'/g).length, 1);
  assert.match(CONNECT_JS, /drawConnectKey\(\)/);
  assert.doesNotMatch(CONNECT_JS, /console\.|localStorage/);
});
