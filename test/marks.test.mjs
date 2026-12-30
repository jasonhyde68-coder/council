import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { MARKS_JS } from '../src/marks-page.mjs';

const { checksOf, allWell } = runInNewContext(`${MARKS_JS};({ checksOf, allWell })`, {});
const work = (details, more = {}) => ({ status: 'done', details: { changedFiles: ['a.js'], tests: 'passed', ...details }, ...more });
const tones = (w) => Array.from(checksOf(w), (c) => `${c.id} ${c.tone} ${c.word}`);

test('green is only for what the tests proved, and a member that found nothing gets its own mark', () => {
  const w = work({}, { look: { name: 'Claude Opus', by: 'claude', found: [] } });
  assert.deepEqual(tones(w), ['tests proved Tests', 'look seen Claude Opus']);
  assert.equal(allWell(w), true);
});

test('what was not proven never looks proven', () => {
  for (const [details, more, tone] of [[{ tests: 'none' }, {}, 'open'], [{ tests: 'setup' }, {}, 'open'], [{ tests: 'already_failing' }, {}, 'open'], [{ tests: 'rewired' }, {}, 'open'], [{ tests: 'failed' }, {}, 'bad'], [{ editedTests: true }, {}, 'flag'], [{ testedAsKept: false }, { kept: true }, 'open']]) {
    const w = work(details, { ...more, look: { name: 'Codex', by: 'codex', found: [] } });
    assert.equal(checksOf(w)[0].tone, tone, JSON.stringify(details));
    assert.equal(allWell(w), false, 'the words about it stay on the page');
  }
});

test('a finding, a look that did not finish, and work without a change', () => {
  assert.deepEqual(tones(work({}, { look: { name: 'Codex', found: [{ what: 'x' }, { what: 'y' }] } })), ['tests proved Tests', 'look flag Codex']);
  assert.deepEqual(tones(work({}, { look: { name: 'Codex', problem: 'Codex ran out of time.' } })), ['tests proved Tests', 'look open Codex']);
  assert.deepEqual(tones(work({ changedFiles: [] })), []);
  assert.deepEqual(tones({ status: 'working', details: {} }), []);
});
