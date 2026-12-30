import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { TREE_JS } from '../src/tree-page.mjs';

const { treeOf, treeSays, treeMarks, changeRows, inHand } = runInNewContext(`${TREE_JS};({ treeOf, treeSays, treeMarks, changeRows, inHand })`, { fileWord: (n) => n + (n === 1 ? ' file' : ' files') });
const plain = (x) => JSON.parse(JSON.stringify(x));
const says = (marks, total, where = 'copy', status = 'done') => plain(treeSays({ marks, total, where }, { status }));

test('one sentence says what happened, and never more than Git shows', () => {
  assert.deepEqual(says({ a: 'changed' }, 12), ['1 file changed', 'The other 11 files are as they were']);
  assert.deepEqual(says({ a: 'changed', b: 'changed', c: 'new', d: 'gone' }, 22), ['2 files changed, 1 new, 1 deleted', 'The other 18 files are as they were']);
  assert.deepEqual(says({ a: 'new', b: 'gone' }, 3), ['1 new file, 1 deleted', 'The other file is as it was']);
  assert.deepEqual(says({}, 3, 'copy', 'working'), ['No file has changed so far', 'All 3 files']);
  assert.deepEqual(says({ a: 'changed' }, 12, 'project'), ['1 file changed', 'The other 11 files'], 'their own folder may have changed since, so nothing is said about the rest');
});

test('names become folders in folders', () => {
  const top = treeOf(['a.js', 'src/b.js', 'src/parts/c.js']);
  assert.deepEqual(plain(top.files), [['a.js', 'a.js']]);
  assert.deepEqual(plain(top.dirs.get('src').files), [['b.js', 'src/b.js']]);
  assert.equal(top.dirs.get('src').dirs.get('parts').path, 'src/parts/');
});

test('a file says who changed it and who read it, and reading is never assumed', () => {
  const log = [{ id: 'read', files: ['a.js', 'b.js'] }, { id: 'look', files: ['b.js'] }];
  const marks = treeMarks({ 'a.js': 'changed' }, { worker: 'Claude Sonnet', by: 'claude', log, look: { name: 'Codex', by: 'codex' } });
  assert.deepEqual(plain([...marks].map(([f, m]) => [f, m.mark, m.who?.name || m.readers.map((x) => x.name)])), [['a.js', 'changed', 'Claude Sonnet'], ['b.js', 'read', ['Claude Sonnet', 'Codex']]]);
  assert.equal(treeMarks({}, { worker: 'Codex', by: 'codex' }).size, 0);
});

test('what is in hand is the last file and the one before, and nothing once it is done', () => {
  const log = [{ id: 'read', files: ['a', 'b', 'c'] }, { id: 'look', files: ['x'] }], hand = (w, written = []) => plain(inHand({ status: 'working', log, ...w }, written));
  assert.deepEqual(hand({}), ['c', 'b']);
  assert.deepEqual(hand({}, ['p', 'q', 'r']), ['r', 'q']);
  assert.deepEqual(hand({ trying: true }, ['p']), [], 'the computer runs the tests: no file is in hand');
  assert.deepEqual(hand({ trying: true, looking: { name: 'Codex' } }, ['p']), ['x']);
  assert.deepEqual(hand({ status: 'done' }, ['p']), []);
});

test('a change is told as before and now, and what is left over is counted', () => {
  const line = (kind, text) => ({ kind, text }), change = (state, lines) => ({ state, lines, added: lines.filter((l) => l.kind === 'added').length, removed: lines.filter((l) => l.kind === 'removed').length });
  assert.deepEqual(plain(changeRows(change('changed', [line('same', 'x'), line('removed', '5'), line('added', '5 euros'), line('gap', ''), line('added', 'more')]))), [['Before', '5'], ['Now', '5 euros'], ['', 'and 1 more changed line']]);
  assert.deepEqual(plain(changeRows(change('new', [line('added', 'EUR')]))), [['New', 'EUR']]);
  assert.deepEqual(plain(changeRows(change('changed', [line('removed', 'old')]))), [['Before', 'old'], ['Now', 'taken out']]);
  assert.deepEqual(plain(changeRows(null)), [['', 'The lines cannot be shown any more.']]);
});
