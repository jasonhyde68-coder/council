import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { FOLDER_SPOT_JS } from '../src/folder-spot.mjs';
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

test('a change is told as before and now, and every changed line is there', () => {
  const line = (kind, text) => ({ kind, text }), change = (state, lines) => ({ state, lines, added: lines.filter((l) => l.kind === 'added').length, removed: lines.filter((l) => l.kind === 'removed').length });
  assert.deepEqual(plain(changeRows(change('changed', [line('same', 'x'), line('removed', '5'), line('added', '5 euros'), line('gap', ''), line('added', 'more')]))), [['Before', '5'], ['Now', '5 euros'], ['Now', 'more']]);
  assert.deepEqual(plain(changeRows(change('changed', [line('added', '    try {'), line('added', '      go();'), line('added', '    }')]))), [['Now', 'try {\n  go();\n}']], 'as it stands in the file');
  assert.deepEqual(plain(changeRows(change('new', Array.from({ length: 303 }, () => line('added', 'x'))))).at(-1), ['', 'and 3 more changed lines']);
  assert.deepEqual(plain(changeRows(change('new', [line('added', 'EUR')]))), [['New', 'EUR']]);
  assert.deepEqual(plain(changeRows(change('changed', [line('removed', 'old')]))), [['Before', 'old'], ['Now', 'taken out']]);
  assert.deepEqual(plain(changeRows(null)), [['', 'The lines cannot be shown any more.']]);
});

test('what is longer than its room goes on by itself near its end, and only for a mouse that moved there', () => {
  const at = FOLDER_SPOT_JS.indexOf('const follow = {'), code = FOLDER_SPOT_JS.slice(at, FOLDER_SPOT_JS.indexOf("document.addEventListener('pointermove', followMouse"));
  let next = null, now = 0;
  const node = (more) => ({ tagName: 'DIV', scrollHeight: 20, clientHeight: 20, parentElement: null, isConnected: true, closest: () => null, ...more });
  const list = node({ scrollTop: 0, scrollHeight: 900, clientHeight: 400, getBoundingClientRect: () => ({ top: 0, bottom: 400, right: 300, height: 400 }) }), row = node({ parentElement: list }), act = node({ parentElement: list, closest: () => act });
  const { followMouse } = runInNewContext(code + ';({ followMouse })', { document: { body: {}, documentElement: {} }, getComputedStyle: (n) => ({ overflowY: n === list ? 'auto' : 'visible' }), requestAnimationFrame: (go) => { next = go; return 1; }, cancelAnimationFrame: () => { next = null; } });
  const move = (clientY, more = {}) => followMouse({ target: row, pointerType: 'mouse', buttons: 0, movementX: 0, movementY: 1, clientX: 100, clientY, ...more }), run = (n) => { for (let i = 0; i < n && next; i++) { const go = next; next = null; go(now += 16); } };
  move(200); run(20);
  assert.equal(list.scrollTop, 0, 'in the middle nothing moves');
  move(395, { movementY: 0 }); run(20);
  assert.equal(list.scrollTop, 0, 'a page that changed under a mouse that lies still does not count');
  move(395, { target: act }); run(20);
  assert.equal(list.scrollTop, 0, 'a button that does something stays under the mouse');
  move(395); run(5); move(200); run(20);
  assert.equal(list.scrollTop, 0, 'only crossing the edge scrolls nothing');
  move(395); run(20);
  const low = list.scrollTop;
  assert.ok(low > 20 && low < 200, 'at reading pace: ' + low);
  move(200); run(20);
  assert.equal(list.scrollTop, low, 'it stops when the mouse goes back');
  move(395); run(9999);
  assert.equal(list.scrollTop, 500, 'and at the end');
});
