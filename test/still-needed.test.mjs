import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sortWork, whatIsLeft } from '../src/left-to-do.mjs';
import { chatPointKey, pointsOf, samePoint, stillNeeded } from '../src/still-needed.mjs';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-still-needed-')));
after(() => fs.rmSync(own, { recursive: true, force: true }));

const day = (n) => new Date(Date.UTC(2026, 11, n)).toISOString();
const now = Date.parse(day(25));
const step = (headline, type = 'do_work') => ({ type, headline });
const high = (point, more = {}) => ({ severity: 'high', reviewer: 'Codex', point, ...more });

test('what a question still needs: finished work first, then a fix, then the step nobody took', () => {
  assert.equal(whatIsLeft({}), null);
  assert.equal(whatIsLeft({ work: { kept: true }, next: step('x') }), null, 'kept means done');
  assert.deepEqual(whatIsLeft({ work: { status: 'done', copies: ['a'], summary: { changed: 'Faster' }, step: 's' } }), { state: 'keep', step: 'Faster' });
  assert.equal(whatIsLeft({ work: { status: 'done', copies: [], step: 's' }, next: step('s') }), null, 'discarded is an answer too');
  assert.deepEqual(whatIsLeft({ work: { status: 'done', next: 'Fix the total', copies: ['a'] } }), { state: 'fix', step: 'Fix the total' });
  assert.equal(whatIsLeft({ work: { status: 'failed', step: 's' } }).state, 'stuck');
  assert.deepEqual(whatIsLeft({ next: step('Ship it') }), { state: 'yes', step: 'Ship it' });
  assert.equal(whatIsLeft({ next: step('Which one?', 'reconvene') }).state, 'split');
});

test('the list on the left: begun work, the newest open answers, then goals; the rest stays findable', () => {
  const STEPS = { a: 'Print fresh menus', b: 'Repair the oven', c: 'Hire a baker', d: 'Paint the window', e: 'Order green tea', f: 'Clean the terrace', g: 'Email every supplier', w: 'Check the totals' };
  const run = (id, d, more = {}) => ({ runId: id, createdAt: day(d), title: `Question ${id}`, next: step(STEPS[id]), ...more });
  const same = sortWork({ runs: [{ runId: 'r9', createdAt: new Date().toISOString(), next: { type: 'do_work', headline: 'Save orders' } }], goals: [{ id: 'g', title: 'Save orders', stage: 'proposed', runIds: ['r9'] }, { id: 'h', title: 'Open in spring', stage: 'observed' }] });
  assert.deepEqual(same.waiting.map((w) => [w.state, w.ideaId || w.goalId]), [['yes', 'g'], ['goal', 'h']], 'a goal whose answer waits is listed once, as that next step');
  const { waiting, earlier, needed } = sortWork({
    now, done: { e: day(24) },
    runs: [run('g', 24), run('f', 23, { parentRunId: 'd' }), run('e', 22), run('d', 21), run('c', 20), run('b', 19), run('a', 1), run('w', 2, { work: { status: 'done', copies: ['x'], summary: { changed: 'Totals add up' } } })],
    goals: [{ id: 'g1', stage: 'proposed', title: 'Open before spring' }, { id: 'g2', stage: 'performed', title: 'Old goal' }],
    chats: [{ id: 'chat-1', at: day(18), turns: [{ ask: 'Gift cards?', answer: 'Yes', next: '' }], open: [] }],
  });
  assert.deepEqual(waiting.map((w) => [w.runId || w.goalId, w.state]), [['w', 'keep'], ['g', 'yes'], ['f', 'yes'], ['c', 'yes'], ['g1', 'goal']]);
  assert.deepEqual(earlier.map((r) => r.runId || r.chatId), ['e', 'd', 'b', 'chat-1', 'a']);
  assert.equal(earlier[0].state, 'done');
  // "d" was followed up by "f" and "e" was ticked off; "b" and "a" are older, and their steps were never taken
  assert.deepEqual(needed.map((s) => s.runId), ['b', 'a']);
  assert.deepEqual(earlier.map((r) => r.needs || 0), [0, 0, 1, 0, 1]);
});

test('serious warnings are kept, small remarks are not, and what several members saw comes first', () => {
  const run = { runId: 'r1', synthesis: {
    agree: [{ point: '[src/pay.mjs:4] A failed payment still empties the cart', reviewers: ['Claude', 'Codex'], covers: ['F-01'] }, { point: 'The layout is fine', reviewers: ['Claude'] }],
    only_one: [{ severity: 'low', reviewer: 'Gemini', point: 'Rename a thing' }, high('Nobody limits how often a code can be tried'), high('Orders are lost on restart', { codeCheck: { status: 'found', where: 'src/save.mjs:9', quote: 'const orders = []' } })],
  } };
  assert.deepEqual(pointsOf(run).map((p) => [p.key, p.kind, p.what, p.where]), [
    ['r1#agreed0', 'agreed', 'A failed payment still empties the cart', 'src/pay.mjs:4'],
    ['r1#warned2', 'warned', 'Orders are lost on restart', 'src/save.mjs:9'],
    ['r1#warned1', 'warned', 'Nobody limits how often a code can be tried', ''],
  ]);
  assert.deepEqual(pointsOf({ runId: 'x' }), []);
});

test('a warning goes away once the line it quoted has changed, and only then', () => {
  const repo = path.join(own, 'shop');
  fs.mkdirSync(repo);
  fs.writeFileSync(path.join(own, 'outside.mjs'), 'nothing');
  const file = path.join(repo, 'save.mjs');
  const about = (where, more = {}) => pointsOf({ runId: 'r', synthesis: { only_one: [high('Orders are lost on restart', { codeCheck: { status: 'found', where, quote: 'const orders = [];', ...more } })] } }, repo).length;
  fs.writeFileSync(file, 'let a = 1;\n  const   orders = [];\n');
  assert.equal(about('save.mjs:2'), 1, 'still there, spaces aside');
  fs.writeFileSync(file, 'let a = 1;\nconst orders = await load();\n');
  assert.equal(about('save.mjs:2'), 0);
  assert.equal(about('gone.mjs:2'), 1, 'a missing file proves nothing');
  assert.equal(about(''), 1);
  assert.equal(about('../outside.mjs:1'), 1, 'files outside the project are never opened');
  assert.equal(about('save.mjs:2', { removed: true }), 1);
});

test('every session gets a short list, a point that comes back is listed once, and ticking one off keeps it off', () => {
  const chat = {
    id: 'chat-1', at: day(20), turns: [{ ask: 'Should I sell gift cards?', next: 'Old step' }, { ask: 'And online?', next: 'Ask three regulars first' }, { runId: 'r9', step: 'x' }],
    open: [{ what: 'Let regulars pay for a coffee for a stranger', by: 'them' }, { what: 'Check how long gift cards stay valid by law', by: 'lead' }],
  };
  const points = ['Passwords are written to the log file', 'Refunds can be paid out twice', 'Every visitor sees the admin page', 'Backups were never tested'].map((what, i) => ({ key: `r2#warned${i}`, kind: 'warned', what }));
  const all = {
    chats: [chat], ideas: [{ id: 'i1', title: 'A map of where the flour comes from' }],
    runs: [{ runId: 'r2', title: 'Is it safe?', createdAt: day(22), points }, { runId: 'r1', title: 'Is it safe yet?', createdAt: day(10), openStep: 'Turn off the test shop', points: [{ key: 'r1#warned0', kind: 'warned', what: 'The log file has passwords written in it' }] }],
  };
  const list = stillNeeded(all);
  assert.deepEqual(list.map((s) => [s.runId || s.chatId || 'ideas', s.points.map((p) => p.kind).join()]), [['r2', 'warned,warned,warned,warned'], ['chat-1', 'step,said,raised'], ['r1', 'step'], ['ideas', 'idea']]);
  assert.equal(list[1].points[0].what, 'Ask three regulars first', 'only the newest step of a chat');
  const done = { 'r2#warned0': 1, r1: 1, 'idea#i1': 1, [chatPointKey('chat-1', chat.open[0].what)]: 1 };
  assert.deepEqual(stillNeeded({ ...all, done }).map((s) => [s.runId || s.chatId, s.points.map((p) => p.what.split(' ')[0]).join()]), [['r2', 'Refunds,Every,Backups'], ['chat-1', 'Ask,Check']], 'ticked off in one session, so the older wording of it goes too');
  assert.ok(!stillNeeded({ ...all, listed: ['Turn off the test shop'] }).some((s) => s.runId === 'r1'), 'not twice on one page');
});

test('two wordings of one point count as one, and short ones have to match', () => {
  assert.ok(samePoint('Passwords are written to the log file', 'The log file has passwords written in it'));
  assert.ok(!samePoint('Refunds can be paid out twice', 'Orders can be placed twice by one customer'));
  assert.ok(samePoint('Add tea', 'add tea'));
  assert.ok(!samePoint('Add tea', 'Add cake'));
});
