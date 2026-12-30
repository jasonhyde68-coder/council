import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { FOLDER_SPOT_JS } from '../src/folder-spot.mjs';
import { LEAD_JS } from '../src/lead-page.mjs';

/** A page with a clock of its own, and a mouse that can be moved. */
function pointing() {
  let now = 1000, due = null, heard = null;
  const from = FOLDER_SPOT_JS.indexOf('const mouseRest'), to = FOLDER_SPOT_JS.indexOf('function peekStop');
  const page = runInNewContext(FOLDER_SPOT_JS.slice(from, to) + ';({ onceAtRest })', {
    performance: { now: () => now }, Math, Object, document: { addEventListener: (_t, go) => { heard = go; } },
    setInterval: (go) => { due = go; return 7; }, clearInterval: () => { due = null; },
  });
  return { ...page, go: (ms, by = 0) => { for (let t = 0; t < ms; t += 10) { now += 10; if (by) heard({ pointerType: 'mouse', screenX: (page.x = (page.x || 0) + by), screenY: 0 }); if (now % 30 < 10) due?.(); } } };
}

test('something opens for a mouse that came to rest on it, not for one that passes by', () => {
  const p = pointing();
  let opened = 0;
  p.onceAtRest(() => { opened += 1; });
  p.go(900, 8);
  assert.equal(opened, 0, 'it is on its way, however long that takes');
  p.go(60);
  assert.equal(opened, 0, 'one short stop is not resting');
  p.go(120);
  assert.equal(opened, 1);
  p.go(500);
  assert.equal(opened, 1, 'once');
});

test('a mouse that lies there still waits a moment, and a hand that trembles counts as resting', () => {
  const p = pointing();
  let opened = 0;
  p.go(300);
  p.onceAtRest(() => { opened += 1; });
  p.go(200);
  assert.equal(opened, 0);
  p.go(80, 0.1);
  assert.equal(opened, 1);
});

test('after asking the Lead about an answer, the next message is a reply to the Lead', () => {
  const from = LEAD_JS.indexOf('function forTheCouncil'), rule = (state) => runInNewContext(LEAD_JS.slice(from, LEAD_JS.indexOf('/** The Lead comes first', from)) + ';forTheCouncil()', { state: { objective: 'And then?', ...state }, isBroughtIn: () => false });
  assert.equal(rule({ parentRunId: 'run-1', tellLead: '' }), true, 'a follow-up on an answer is for everyone');
  assert.equal(rule({ parentRunId: 'run-1', tellLead: 'run-1' }), false);
  assert.match(LEAD_JS, /state\.tellLead = state\.parentRunId;[^\n]*\n\s*await doJob\(job, 'council_lead'/, 'asking the Lead makes it a talk with the Lead');
});
