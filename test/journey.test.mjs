import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { keepWork, readWork } from '../src/do-work.mjs';
import { closingBrief, isFinished, journeyOf } from '../src/journey.mjs';
import { addLabel, project, write } from './helpers/work-project.mjs';

const states = (q) => journeyOf(q).stages.map((s) => s.state).join(' ');
const answer = (work, extra = {}) => ({ runId: 'r1', work, conflicts: [], agree: [], onlyOne: [], decisionBrief: { againstStep: [] }, ...extra });
const breakIt = (cwd) => write(cwd, 'price.txt', '6\n');

test('a question that needs no work ends after its next step, without empty stages', () => {
  assert.equal(states({ next: 'your_step' }), 'done done you');
  assert.equal(states({ next: 'do_work' }), 'done done you later later later');
  assert.equal(states({ asking: 'hold' }), 'you later later');
  assert.equal(states({ asking: 'answers' }), 'done now later');
  assert.equal(states({ asking: 'joining' }), 'done done now');
});

test('a clean finish: only passed tests earn a checkmark, and only kept work is done', async (t) => {
  const { start, choice } = project(t);
  const { work, done } = start(addLabel);
  assert.equal(states({ work }), 'done done done now later later');
  assert.equal(states({ work: { ...work, trying: true } }), 'done done done done now later');
  const finished = await done;
  assert.equal(states({ work: finished }), 'done done done done proved you');
  assert.equal(isFinished(answer(finished)), false, 'nothing is done before somebody kept it');
  const kept = await keepWork(choice);
  assert.equal(states({ work: kept }), 'done done done done proved proved');
  assert.deepEqual(closingBrief(answer(kept)), []);
  assert.equal(isFinished(answer(kept)), true);
});

test('a failed check goes back to the work, stays in sight, and is still there once it is solved', async (t) => {
  const { start, runsDir, choice } = project(t);
  const failed = await start(breakIt).done;
  assert.deepEqual([journeyOf({ work: failed }).at, states({ work: failed })], ['work', 'done done done you bad later']);
  const [group] = closingBrief(answer(failed));
  assert.deepEqual([group.id, group.items[0].needed, group.items[0].act], ['more', true, 'again']);

  const again = start(addLabel);
  assert.equal(states({ work: again.work }), 'done done done now bad later', 'the failed check stays while it is worked on again');
  await again.done;
  const work = readWork(choice.runId, { runsDir });
  assert.equal(states({ work }), 'done done done done proved you');
  assert.equal(work.tries.length, 1);
  assert.deepEqual([work.tries[0].tests, work.tries[0].worker], ['failed', 'Sonnet']);
  assert.match(work.tries[0].problem, /tests fail/);
  assert.equal((await keepWork(choice)).tries.length, 1, 'and after it was kept');
});

test('members who disagree: the answers ask for a look, and the brief leaves it to the person', () => {
  const r = answer(null, { conflicts: [{ topic: 'Which currency first', positions: [{ reviewer: 'Claude', stance: 'Euros' }, { reviewer: 'Codex', stance: 'Dollars' }] }], decisionBrief: { againstStep: ['Codex'] } });
  assert.equal(states({ next: 'do_work', differ: true }), 'done flag you later later later');
  assert.deepEqual(closingBrief(r).map((g) => [g.id, g.items[0].text, g.items[0].by, g.items[0].needed]), [['decide', 'Which currency first', 'Claude, Codex', true]]);
});

test('work that was cut off says so, and can be taken up again later', async (t) => {
  const { start, runsDir, choice } = project(t);
  await start(() => { throw new Error('gone'); }).done;
  const file = fs.readdirSync(path.join(runsDir, choice.runId)).find((f) => f.includes('work'));
  const at = path.join(runsDir, choice.runId, file);
  fs.writeFileSync(at, JSON.stringify({ ...JSON.parse(fs.readFileSync(at, 'utf8')), status: 'working' })); // Council was closed in the middle
  const work = readWork(choice.runId, { runsDir });
  assert.deepEqual([journeyOf({ work }).at, states({ work })], ['work', 'done done done bad later later']);
  assert.match(closingBrief(answer(work))[0].items[0].text, /closed before the work finished/);
  const later = await start(addLabel).done;
  assert.equal(states({ work: later }), 'done done done done proved you');
  assert.equal(later.tries[0].status, 'failed');
});

test('without proof it is never called done', async (t) => {
  const { start, choice } = project(t, { files: { 'package.json': '{}' } });
  assert.equal(states({ work: await start(addLabel).done }), 'done done done done flag you');
  const kept = await keepWork(choice), brief = closingBrief(answer(kept));
  assert.equal(states({ work: kept }), 'done done done done flag flag');
  assert.deepEqual([brief[0].id, brief[0].items[0].needed], ['decide', true]);
  assert.equal(isFinished(answer(kept)), false);
});

test('what is left is sorted by what it asks for, and what was dealt with is not in it', () => {
  const r = answer({ status: 'done', kept: true, copies: [], details: { tests: 'passed', changedFiles: ['a'] } }, {
    onlyOne: [{ reviewer: 'Codex', severity: 'high', point: 'No paper in the till' }, { reviewer: 'Claude', severity: 'low', point: 'Prices round down' }, { reviewer: 'Claude', severity: 'low', point: 'Not so' }, { reviewer: 'Gemini', severity: 'high', point: 'Solved' }],
    finds: { points: { 1: { holds: 'yes' }, 2: { holds: 'no' } }, added: [] }, fixers: { agreed: [], warned: [{ id: 'sonnet' }, { id: 'sonnet' }, { id: 'sonnet' }, null] },
    decisionBrief: { againstStep: [], touches: [{ reviewer: 'Gemini', point: 'A bow on the box' }] },
  });
  const brief = closingBrief(r, (key) => key === 'r1#warned3');
  assert.deepEqual(brief.map((g) => [g.id, g.items.map((i) => i.text + ' ' + i.act)]), [['small', ['Prices round down fix', 'A bow on the box keep']], ['more', ['No paper in the till fix']]]);
  assert.equal(isFinished(r), true, 'improvements do not hold it up');
});
