import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';

const { renderInteractiveFlightCard } = await import('../src/card-ui.mjs');
const page = renderInteractiveFlightCard();
const part = (from, to) => { const at = page.indexOf(from); assert.ok(at > 0, from); return page.slice(at, page.indexOf(to, at + from.length)); };

test('the icon of the Lead says in short what it found, in its own words', () => {
  const brief = (turn, over = {}, read = []) => {
    const out = runInNewContext(part('function leadBrief() {', '/** The step the Lead left.') + ';leadBrief()', { inWords: (l) => l.join(' and '), state: { chatAsk: '', chat: { turns: [{ at: 1, ...turn }], context: { read } }, ...over } });
    return out && { ...out };
  };
  assert.deepEqual(brief({ answer: 'The price is a bare 5.6. Nobody knows what it means.\n\nMore.', next: 'Show euros' }, {}, ['a.md', 'b.js']), { at: 1, said: 'The price is a bare 5.6.', next: 'Show euros', read: 'Read a.md and b.js. ' });
  assert.equal(brief({ answer: '## **Short**\n\n- one' }).said, 'Short');
  assert.equal(brief({ answer: '```\ncode. here\n```\nIt runs now.' }).said, 'It runs now.', 'never a piece of code');
  assert.equal(brief({ answer: 'x.' }, {}, ['a', 'b', 'c', 'd']).read, 'Read a, b and 2 more. ');
  assert.equal(brief({ answer: 'Show euros', next: 'Show euros' }).said, '', 'the same thing is not said twice');
  assert.equal(brief({ answer: 'Old.' }, { chatAsk: 'And now?' }), null, 'nothing old while it is thinking');
  assert.equal(brief({ runId: 'r1', step: 'x' }), null, 'what the Council said is not said by the Lead');
});

test('its button can be reached and works, and nothing else asks for attention while the Lead is thinking', () => {
  assert.match(page, /#orbBubble\.brief\.open\{pointer-events:auto\}/);
  for (const when of ['pointerdown', 'focusin']) assert.match(page, new RegExp(`addEventListener\\('${when}', \\(e\\) => \\{ if \\(bubble\\.el\\?\\.contains\\(e\\.target\\)\\) return;`), 'a press inside does not shut it first');
  const busy = (state) => runInNewContext(part('const busyWith = ', '\n') + ';busyWith()', { state: { objective: '', parentRunId: '', chat: null, chatAsk: '', ...state } });
  assert.deepEqual([busy({}), busy({ chatAsk: 'My bakery?' })], [false, true], 'no "Check my project" next to a question that is being answered');
});

test('talking with the Lead is a conversation, and nothing in it says what everyone knows', () => {
  const mode = (state) => runInNewContext(part('function flowMode() {', '\n}') + '\n};flowMode()', { document: { body: { classList: { contains: () => false } } }, state, flow: {}, inChat: () => true });
  assert.deepEqual([mode({ chatAsk: 'My bakery?' }), mode({ chatAsk: '' })], ['chat', 'chat']);
  assert.doesNotMatch(part('function afterAnswer(t) {', '\n}'), /One opinion|Nobody else/);
  assert.match(part('function stepBox(t, last) {', '\n}'), /'Do it'[^]*'Save for later'/, 'what can be done now comes before keeping it');
});
