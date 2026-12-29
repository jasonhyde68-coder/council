import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { addToTrail, dropTrail } from '../src/trail.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { appWith } from './helpers/stand-ins.mjs';

const temp = (t) => { const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-trail-'))); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
const rows = (home) => { const dir = path.join(home, 'trail'); return fs.existsSync(dir) ? fs.readdirSync(dir).flatMap((f) => fs.readFileSync(path.join(dir, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l))) : []; };

test('nothing is noted until someone switches it on, and it can be deleted', async (t) => {
  const repo = temp(t), home = temp(t), { call } = await appWith(t, { repo, home }), events = [{ kind: 'press', what: 'Home', id: 'cardHome', box: [1, 2, 3, 4] }];
  await call('council_trail', { op: 'add', events });
  assert.deepEqual(rows(home), []);
  assert.equal((await call('council_trail', { op: 'on' })).trail, true);
  await call('council_trail', { op: 'add', events });
  assert.deepEqual(rows(home).map((r) => [r.kind, r.what, r.box]), [['press', 'Home', [1, 2, 3, 4]]]);
  await call('council_trail', { op: 'off' });
  await call('council_trail', { op: 'add', events });
  assert.equal(rows(home).length, 1);
  await call('council_trail', { op: 'drop' });
  assert.deepEqual(rows(home), []);
});

test('only what belongs in it is kept: no typed words, no keys, nothing it does not know', (t) => {
  const councilHome = temp(t), secret = 'sk-ant-' + 'api03-' + 'a1B2c3D4'.repeat(12);
  assert.equal(addToTrail([{ kind: 'typed', id: 'northStar', letters: 12, value: 'my secret plan' }, { kind: 'press', what: 'Copy ' + secret }, { kind: 'other', what: 'x' }, null,
    { kind: 'screen', mode: 'answer', size: '375x740', up: [{ what: 'Menu', box: [0, 0, 10, 'x'] }], off: [{ what: 'Home', is: 'is cut off', box: [1.4, 2, 3, 4] }] }], { councilHome }), 3);
  const all = JSON.stringify(rows(councilHome));
  assert.ok(!all.includes('secret plan') && !all.includes(secret));
  assert.deepEqual(rows(councilHome)[2].off, [{ what: 'Home', is: 'is cut off', box: [1, 2, 3, 4] }]);
});

test('the page knows after a reload that the trail is on', () => {
  const on = (trail) => /"trail":\s*true/.test(renderInteractiveFlightCard({ trail }));
  assert.deepEqual([on(true), on(false)], [true, false]);
});

test('it keeps two weeks and never deletes anything that is not a trail', (t) => {
  const councilHome = temp(t), dir = path.join(councilHome, 'trail');
  fs.mkdirSync(dir);
  for (let d = 1; d <= 20; d++) fs.writeFileSync(path.join(dir, '2025-01-' + String(d).padStart(2, '0') + '.jsonl'), '{}\n');
  fs.writeFileSync(path.join(dir, 'mine.txt'), 'keep');
  addToTrail([{ kind: 'press', what: 'Home' }], { councilHome });
  assert.equal(fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')).length, 14);
  dropTrail({ councilHome });
  assert.deepEqual(fs.readdirSync(dir), ['mine.txt']);
});
