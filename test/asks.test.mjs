import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { asksOf, nameAsk, noteAsk, startAsk } from '../src/asks.mjs';
import { loadNotes } from '../src/sessions.mjs';
import { appWith } from './helpers/stand-ins.mjs';

const at = (min) => new Date(Date.UTC(2026, 0, 5, 9, min)).toISOString();
const temp = (t) => { const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-asks-'))); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
const run = (runId, min, question, more = {}) => ({ runId, createdAt: at(min), question, title: question, ...more });

test('everything that came of one ask stands under it, in the words it began with', () => {
  const asks = asksOf({
    runs: [run('a', 1, 'When are we open?\nPeople call.'), run('b', 5, 'And holidays?', { parentRunId: 'a' }), run('other', 3, 'When are we open?'),
      run('f', 7, '', { from: 'a', fixes: 'Put the hours up', title: 'Fix', work: { worker: 'Claude', kept: true, step: 'Put the hours up', details: { commit: 'abc1234' } } })],
    chats: [{ id: 'c', at: at(6), aboutRun: 'b', turns: [{ at: at(6), ask: 'Where on the page?', provider: 'claude' }] }],
    goals: [{ id: 'g', title: 'Shop hours', originalIntent: 'Say when we are open', createdAt: at(0), stage: 'authorized', runIds: ['a'] }],
    waiting: [{ runId: 'b', state: 'yes' }, { runId: 'f', state: 'keep' }],
    needed: [{ runId: 'a', points: [{ key: 'a#warned0' }, { key: 'a#warned1', fixing: {} }] }],
  });
  assert.deepEqual(asks.map((a) => a.title), ['Say when we are open', 'When are we open?'], 'the same words asked apart are two asks');
  const [ask] = asks;
  assert.deepEqual(ask.parts.map((p) => p.key), ['r:a', 'r:b', 'c:c', 'r:f']);
  assert.deepEqual([ask.state, ask.open, ask.point, ask.council, ask.last], ['keep', 1, 'a#warned0', true, at(7)]);
  assert.deepEqual([ask.parts[3].kind, ask.parts[3].hash], ['work', 'abc1234']);
});

test('a follow-up on an answer too old to be listed still goes by the first ask', () => {
  const origins = [run('new', 9, 'And Sundays?', { parentRunId: 'mid' }), run('mid', 5, 'And holidays?', { parentRunId: 'first' }), run('first', 1, 'When are we open?')];
  const [ask, ...more] = asksOf({ runs: [origins[0]], origins });
  assert.equal(more.length, 0);
  assert.deepEqual([ask.title, ask.parts.length], ['When are we open?', 3]);
});

test('an ask nobody answered stays, one being answered says so, and a name someone gave is kept', () => {
  const notes = { asked: [{ id: '1', question: 'Lost?', at: at(1), pid: 1, failed: true }, { id: '2', question: 'Running?', at: at(2), pid: 2 }, { id: '3', question: 'Closed halfway?', at: at(3), pid: 3 }, { id: '4', question: 'More?', at: at(4), pid: 2, parentRunId: 'a' }], names: { 'r:a': 'Hours' } };
  const asks = asksOf({ runs: [run('a', 0, 'When are we open?')], notes, now: Date.parse(at(5)), isAlive: (pid) => pid === 2 });
  assert.deepEqual(asks.map((a) => [a.title, a.state]), [['Hours', 'asking'], ['Closed halfway?', 'unanswered'], ['Running?', 'asking'], ['Lost?', 'unanswered']]);
});

test('an ask is written down when it is sent, never with a secret, and once only', (t) => {
  const councilHome = temp(t), repo = temp(t), was = () => loadNotes(repo, councilHome).asked;
  const key = 'sk-ant-' + 'api03-' + 'a1B2c3D4'.repeat(12);
  noteAsk({ repo, councilHome, question: `Why does ${key} fail?` });
  assert.equal(was().length, 1);
  assert.doesNotMatch(JSON.stringify(was()), /a1B2c3D4a1B2/);
  const first = startAsk({ repo, councilHome, question: 'Again?' });
  first.failed();
  assert.equal(was()[0].failed, true);
  const second = startAsk({ repo, councilHome, question: 'Again?' });
  assert.equal(was().filter((a) => a.question === 'Again?').length, 1);
  second.answered();
  assert.ok(!was().some((a) => a.question === 'Again?'));
  nameAsk({ repo, councilHome, key: 'r:a', name: 'Hours' });
  assert.equal(loadNotes(repo, councilHome).names['r:a'], 'Hours');
  nameAsk({ repo, councilHome, key: 'r:a', name: '' });
  assert.ok(!('r:a' in loadNotes(repo, councilHome).names));
});

test('a chased thought is an ask of its own, and both ends say so', () => {
  const runs = [run('a', 1, 'When are we open?'), run('b', 5, 'And holidays?', { parentRunId: 'a' }), run('new', 7, 'A sign in the window.')];
  const at2 = (notes, origins = []) => asksOf({ runs, origins, notes });
  const [chased, source] = at2({ cameFrom: { 'r:new': 'r:b' } });
  assert.deepEqual([chased.title, chased.from], ['A sign in the window.', { key: 'r:b', title: 'When are we open?' }]);
  assert.deepEqual(source.chased, [{ key: 'r:new', title: 'A sign in the window.' }]);
  assert.equal(at2({ cameFrom: { 'r:b': 'r:a' } }).find((a) => a.key === 'r:a').from, undefined, 'never its own source');
  assert.equal(at2({ cameFrom: { 'r:new': 'r:gone' } })[0].from, undefined, 'nothing to go back to');
  assert.equal(at2({ cameFrom: { 'r:new': 'r:old' } }, [run('old', 0, 'Too old to be listed?')])[0].from.title, 'Too old to be listed?');
});

test('in the app: a talk about an answer stays with its ask, and a question nobody answered can be taken off', async (t) => {
  const repo = temp(t), home = temp(t), was = process.env.COUNCIL_RUNS_DIR;
  process.env.COUNCIL_RUNS_DIR = path.join(home, 'runs');
  t.after(() => (was === undefined ? delete process.env.COUNCIL_RUNS_DIR : (process.env.COUNCIL_RUNS_DIR = was)));
  const { call } = await appWith(t, { repo, home, say: { review: (id, text) => (/holiday/.test(text) ? new Error('late') : { verdict: 'Works.', recommended_action: 'Put the hours up', confidence: 'high' }), lead: () => ({ answer: 'Under the name.', next: '' }) } });
  const { review } = await call('council_ask', { question: 'When are we open?' });
  await call('council_lead', { question: 'Where on the page?', parent_run_id: review.runId });
  await Promise.resolve(call('council_ask', { question: 'What about the holiday?' })).catch(() => {});
  await call('council_lead', { question: 'A sign in the window.', came_from: 'r:' + review.runId });
  const sign = (await call('council_left', { op: 'list' })).left.asks.find((a) => a.title === 'A sign in the window.');
  assert.deepEqual([sign.from.title, sign.parts.length], ['When are we open?', 1]);
  const { left } = await call('council_left', { op: 'list' });
  left.asks = left.asks.filter((a) => a.key !== sign.key);
  assert.deepEqual(left.asks.map((a) => [a.title, a.state, a.parts.length]), [['What about the holiday?', 'unanswered', 1], ['When are we open?', 'yes', 2]]);
  const gone = await call('council_left', { op: 'forget', ask: left.asks[0].parts[0].noteId });
  assert.deepEqual(gone.left.asks.map((a) => a.title), ['A sign in the window.', 'When are we open?']);
});
