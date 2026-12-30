import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { DOING_JS } from '../src/doing-page.mjs';
import { FORK_JS } from '../src/fork-page.mjs';

const inWords = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1));
const { doingLog, clockAt } = runInNewContext(`${DOING_JS};({ doingLog, clockAt })`, { localStorage: { getItem: () => null }, inWords, fileCount: (n) => n + (n === 1 ? ' file' : ' files'), aiName: () => 'Claude', Math, String });
const row = (name, state = 'reviewing', took = 0, note = '') => ({ name, state, took, note });
const says = (log) => Array.from(log, (l) => `${clockAt(l.at)} ${l.text}${l.small ? ` (${l.small})` : ''}`);

test('the box tells what happened in the order it happened, and what goes on now', () => {
  const p = { startedAt: 1000, sent: { count: 2, files: ['a.js', 'b.js'] } };
  const log = doingLog(p, [row('Claude', 'complete', 12000), row('Codex', 'complete', 5000), row('Gemini')], 14000);
  assert.deepEqual(says(log), [
    '0:00 Your question went to Claude, Codex and Gemini at the same moment (2 files went along)',
    '0:05 Codex answered', '0:12 Claude answered',
    '0:13 Gemini is at it (It says nothing more until it is done)',
  ]);
  assert.equal(log.at(-1).now, true);
});

test('a limit says when it ends, and nobody who failed counts as an answer', () => {
  const log = says(doingLog({ startedAt: 1000, sent: { count: 0, files: [] } }, [row('Claude', 'cooldown', 0, 'Back at 14:00'), row('Codex', 'failed', 3000, 'No connection')], 5000));
  assert.deepEqual(log, ['0:00 Your question went to Claude and Codex at the same moment (No files went along)', '0:00 Claude is at its limit (Back at 14:00)', '0:03 Codex did not answer (No connection)']);
});

test('the comparing is told once everybody is done, with who does it', () => {
  const rows = [row('Claude', 'complete', 1000), row('Codex', 'complete', 2000)];
  assert.match(says(doingLog({ startedAt: 1000, phase: 'synthesizing', compare: { by: 'claude', answers: 2 } }, rows, 9000, 4000)).at(-1), /^0:03 Claude compares the 2 answers \(It is not told whose they are\)/);
  assert.deepEqual(says(doingLog({}, rows, 9000)), [], 'without a start nothing is made up');
});

const forkWith = (r, tones) => runInNewContext(`${FORK_JS};({ forkAt, forkSays, forkLines })`, {
  state: { review: r }, answersAtSeats: () => r.rawSeats, verdictOf: (a) => ({ tone: tones[a.name] }), cleanPoint: (t) => String(t || ''), memberName: ({ seat }) => seat, inRoom: (t) => t, reasonOf: (a) => a.parsed.verdict, inWords,
});
const seat = (name, way, failed = false) => ({ name, failed, parsed: { recommended_action: way, verdict: 'Because ' + name, case_against: '' } });

test('a fork stands only where a member would have done something else, and only once the work has begun', () => {
  const rawSeats = [seat('Codex', 'Show euros'), seat('Gemini', 'Ask customers'), seat('Claude', 'Show euros')], tones = { Codex: 'agrees', Gemini: 'against', Claude: 'partly' };
  const one = forkWith({ work: { status: 'working' }, rawSeats }, tones), all = one.forkAt();
  assert.deepEqual([...all.map((x) => [x.name, x.way, x.i].join())], ['Gemini,Ask customers,1']);
  assert.equal(one.forkSays(all), 'Gemini would have gone another way');
  assert.deepEqual([...one.forkLines(all).map((l) => l.join(': '))], ['Why: Because Gemini']);
  assert.equal(forkWith({ rawSeats }, tones).forkAt().length, 0, 'before that the bands say it');
  assert.equal(forkWith({ work: {}, rawSeats }, { Codex: 'agrees', Gemini: 'partly', Claude: 'agrees' }).forkAt().length, 0);
});

test('two members who would do something else share the one fork', () => {
  const two = forkWith({ work: {}, rawSeats: [seat('Codex', 'Show euros'), seat('Gemini', 'Ask customers'), seat('Claude', 'Show dollars')] }, { Codex: 'agrees', Gemini: 'against', Claude: 'against' }), all = two.forkAt();
  assert.equal(two.forkSays(all), 'Gemini and Claude would have gone another way');
  assert.deepEqual([...two.forkLines(all).map((l) => l.join(': '))], ['Why: Because Gemini', 'Claude: Show dollars']);
});
