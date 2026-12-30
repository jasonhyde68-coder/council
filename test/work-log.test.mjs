import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readsIn, readWork, startApprovedWork } from '../src/do-work.mjs';
import { SONNET, addLabel, project, review } from './helpers/work-project.mjs';

// Own folders, so nothing here touches the real Council on this computer
const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-work-log-')));
Object.assign(process.env, { COUNCIL_HOME: path.join(own, 'home'), COUNCIL_RUNS_DIR: path.join(own, 'runs') });
after(() => fs.rmSync(own, { recursive: true, force: true }));

test('what the worker really read is told while it works, and a try that failed does not count', () => {
  const read = [], line = readsIn((file) => read.push(file)), say = (type, content) => line(JSON.stringify({ type, message: { content } }));
  say('assistant', [{ type: 'text', text: 'I look first' }, { type: 'tool_use', id: '1', name: 'Read', input: { file_path: 'C:/copy/a.js' } }, { type: 'tool_use', id: '2', name: 'Read', input: { file_path: 'C:/copy/gone.js' } }, { type: 'tool_use', id: '3', name: 'Edit', input: { file_path: 'C:/copy/b.js' } }]);
  assert.deepEqual(read, [], 'asking for a file is not reading it');
  say('user', [{ type: 'tool_result', tool_use_id: '1', content: '...' }, { type: 'tool_result', tool_use_id: '2', is_error: true, content: 'no such file' }, { type: 'tool_result', tool_use_id: '3', content: 'ok' }]);
  line('{"type":"result","result":"no tool_ here"}');
  assert.deepEqual(read, ['C:/copy/a.js']);
});

test('the work keeps a short record of what was done, one entry for each step, and nothing from outside the copy', async (t) => {
  const b = project(t);
  const run = review('Fix it');
  let during;
  const { done } = startApprovedWork({ run, repoPath: b.repo, worker: SONNET, runsDir: b.runsDir, doWork: async (_, { cwd, onRead }) => {
    for (const file of [path.join(cwd, 'package.json'), path.join(cwd, 'package.json'), path.join(os.tmpdir(), 'private.txt')]) onRead(file);
    during = structuredClone(readWork(run.runId, { runsDir: b.runsDir }));
    addLabel(cwd);
    return { code: 0, out: '{}', err: '' };
  } });
  const end = await done;
  assert.deepEqual(during.log.map((x) => [x.id, x.files]), [['copy', undefined], ['read', ['package.json']]], 'it can be seen while the work runs');
  assert.deepEqual(end.log.map((x) => x.id), ['copy', 'read', 'tests']);
  assert.equal(end.log[2].ok, end.details.tests === 'passed');
  assert.ok(end.log[2].end);
});
