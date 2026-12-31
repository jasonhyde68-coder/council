import test from 'node:test';
import assert from 'node:assert/strict';
import { GLIDE_JS } from '../src/glide-page.mjs';

/** The real page code, on a page that is only pretended. What moves is checked with pictures; here it is about which stage is shown. */
function page() {
  const parts = {}, timers = [];
  const part = (id) => (parts[id] ||= { id, names: new Set(), said: [], classList: { toggle: (n, on) => (on ? parts[id].names.add(n) : parts[id].names.delete(n)), remove: (n) => parts[id].names.delete(n), contains: (n) => parts[id].names.has(n) }, replaceChildren: (...n) => { parts[id].said = n; }, animate() {} });
  const flow = { near: '', journey: {} }, state = { review: { question: 'Which price?', doFirst: 'Show euros', work: { summary: { changed: 'It shows euros now' } } } };
  const code = new Function('flow', 'state', 'flowEl', 'el', 'factRows', 'noMotion', 'LEAVE_MS', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'performance', 'everyoneAsked', 'ownName', 'cleanPoint', GLIDE_JS + '\nreturn { glide, setGlide, glideNear, lookAt };')(
    flow, state, part, (tag, name, text) => ({ tag, name, text }), (rows) => ({ rows }), () => true, 320,
    (go) => timers.push(go), (id) => { if (id) timers[id - 1] = null; }, () => 1, { now: () => 0 },
    () => [{ name: 'Claude', parsed: { recommended_action: 'Show euros' } }, { name: 'Gemini', failed: {}, parsed: {} }], (n) => n, (t) => t);
  const later = () => { const go = timers.splice(0); go.forEach((g) => g?.()); };
  const says = Object.fromEntries(['ask', 'answers', 'next', 'work', 'check', 'done'].map((id) => [id, { says: 'How ' + id + ' stands', rows: [] }]));
  return { ...code, flow, state, says, later, looks: () => part('flow').names.has('peeks'), glides: () => part('flow').names.has('glides'), said: () => part('flowPeek').said, nav: part('flowPath') };
}

test('pointing at a stage shows it, and leaving goes back to the one that is open', () => {
  const p = page();
  p.setGlide('behind', 'done', p.says);
  assert.deepEqual([p.glides(), p.looks(), p.glide.to], [true, false, 'done']);
  p.flow.near = 'work'; p.glideNear();
  assert.deepEqual([p.looks(), p.glide.to, p.said()[0].text], [true, 'work', 'How work stands']);
  p.flow.near = ''; p.glideNear();
  assert.equal(p.glide.to, 'work', 'leaving by a hair is not leaving');
  p.setGlide('behind', 'done', p.says);
  assert.equal(p.glide.to, 'work', 'and the page being drawn meanwhile changes nothing about that');
  p.later();
  assert.deepEqual([p.looks(), p.glide.to], [false, 'done']);
});

test('the shape goes along with the work, but not while somebody looks around', () => {
  const p = page();
  p.setGlide('behind', 'work', p.says);
  p.setGlide('behind', 'check', p.says);
  assert.equal(p.glide.to, 'check');
  p.flow.near = 'ask'; p.glideNear();
  p.setGlide('behind', 'done', p.says);
  assert.equal(p.glide.to, 'ask');
  p.flow.near = ''; p.glideNear(); p.later();
  assert.equal(p.glide.to, 'done');
});

test('a press keeps the stage, and without work there is no panel at all', () => {
  const p = page();
  p.setGlide('behind', 'done', p.says);
  p.flow.near = 'answers'; p.glideNear();
  p.nav.names.add('picked');
  p.setGlide('behind', 'answers', p.says);
  assert.deepEqual([p.looks(), p.glide.to], [false, 'answers']);
  p.flow.journey = null;
  p.setGlide('answer', '', {});
  assert.deepEqual([p.glides(), p.looks()], [false, false]);
  p.flow.journey = {};
  p.setGlide('work', 'answers', p.says);
  assert.equal(p.glides(), false, 'while members answer, the line of stages is the whole screen');
});

test('the panel says the thing itself: the question, the step, what each of them said', () => {
  const p = page(), r = p.state.review, look = (id, rows = []) => p.lookAt(id, { says: 'How it stands', rows }, r);
  assert.deepEqual([look('ask').head, look('ask').own, look('ask').sub], ['Which price?', true, 'How it stands']);
  assert.equal(look('next').head, 'Show euros');
  assert.equal(look('done').head, 'It shows euros now');
  assert.deepEqual(look('answers', [['\u25cf', 'Claude', 'agrees'], ['\u00d7', 'Gemini', 'did not answer']]).rows, [['\u25cf', 'Claude', 'Show euros'], ['\u00d7', 'Gemini', 'did not answer']]);
  r.question = 'word '.repeat(200);
  assert.ok(look('ask').head.length <= 261 && look('ask').head.endsWith('word\u2026'), 'a long question is cut between words here; a press shows all of it');
});
