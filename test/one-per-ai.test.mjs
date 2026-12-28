import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOW_JS } from '../src/flow-page.mjs';
import { LEAD_JS } from '../src/lead-page.mjs';

/** One function of the page, on its own. */
const take = (js, name, given = {}) => {
  const from = js.indexOf('function ' + name + '('), to = js.indexOf('\n}', from) + 2;
  assert.ok(from >= 0, name);
  return new Function(...Object.keys(given), js.slice(from, to) + '; return ' + name)(...Object.values(given));
};

test('what is left stands at the member as one number, and nothing stands there while nobody knows it', () => {
  const here = (left) => take(FLOW_JS, 'leftHere', { leftNow: () => left })({});
  assert.deepEqual(here({ parts: [['', '63%', 'warn', 'left']] }), ['63%', 'warn']);
  assert.deepEqual(here({ parts: [['', '~40%', '', 'left']] }), ['~40%', ''], 'an older number says so');
  assert.deepEqual(here({ parts: [['', '$4.20', '', 'left']] }), ['$4.20', '']);
  assert.equal(here({ parts: [['Plan', '']] }), null, 'the line under the question box says it is a plan');
  assert.equal(here({ parts: [['', 'Not checked', '', 'yet']] }), null);
  assert.equal(here({ needs: true, signIn: true, parts: [['', 'Sign in', 'do']] }), null, 'what to do stands under the name');
});

test('the light of an answer runs once per member, and not where someone wants no movement', () => {
  assert.match(FLOW_JS, /mode === 'work'\) flow\.now\.forEach\(\(n, i\) => \{ if \(n\.came && before\?\.\[i\] && !before\[i\]\.came\) sendLight\(i\)/);
  let made = 0;
  const way = { getTotalLength: () => 100, getPointAtLength: () => ({ x: 1, y: 2 }) };
  const svg = { children: [{ querySelector: () => way, style: { getPropertyValue: () => 'red' } }], append: () => { made += 1; } };
  const document = { hidden: false, createElementNS: () => ({ setAttribute() {}, style: {}, remove() {}, animate: () => ({ finished: Promise.resolve() }) }) };
  const page = (rests) => take(FLOW_JS, 'sendLight', { document, restsNow: () => rests, boxOf: () => ({ x: 0, y: 0, w: 10, h: 10 }), flowEl: (id) => (id === 'flowLines' ? svg : { querySelector: () => ({}) }) });
  page(true)(0);
  assert.equal(made, 0);
  page(false)(0);
  assert.equal(made, 2, 'the light, and the stage that takes it up');
});

test('an answer opens on the main screen from every page, and its question does not go back into the box', () => {
  const line = FLOW_JS.match(/const hasFlow = .*\nconst opensOn = .*/)[0];
  const opens = (open, search) => new Function('appLook', 'flowEl', 'state', line + ' return opensOn({});')(true, (id) => (id === 'flow' ? {} : { open }), { activeSearchMatch: search });
  assert.deepEqual(opens(false, null), { view: 'start', tablePlayback: true, playbackStep: 0 }, 'also when the page of a commit was open');
  assert.equal(opens(true, null), null);
  assert.equal(opens(false, {}), null, 'a search hit opens where the words are');
  assert.match(LEAD_JS, /view: 'review', objective: typed, activeGoalId/);
});

test('the number at "Your work" turns yellow for work that did not finish, not for everything that waits', () => {
  const line = LEAD_JS.match(/const workNeeds = .*/)[0];
  const count = (...states) => new Function('state', line + ' return workNeeds();')({ left: { waiting: states.map((state) => ({ state })) } });
  assert.equal(count('yes', 'keep', 'working'), 0);
  assert.equal(count('yes', 'stuck', 'stuck'), 2);
});
