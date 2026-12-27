import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

const page = renderInteractiveFlightCard();
const css = page.slice(page.indexOf('<style>'), page.indexOf('</style>'));
const script = page.split('<script>')[1].split('</script>')[0];

test('every member says next to its name whether a plan, its paid credits or a key pays, at every window size', () => {
  const build = script.slice(script.indexOf("nameEl.className = 'chair-name';"), script.indexOf("const modelEl = document.createElement('span');"));
  const tag = (id, isPlanSeat, onCredits = false) => {
    const last = { classList: { add: (c) => { last.kind = c; } } };
    const nameEl = { firstChild: {}, lastChild: last };
    runInNewContext(build, { nameEl, id, isPlanSeat, onCredits, seat: {}, chairLabels: { providerLabel: 'Claude' }, say: (dev, plain) => plain });
    return [nameEl.firstChild.textContent, last.textContent, last.kind];
  };
  assert.deepEqual(tag('claude', true), ['Claude', '', 'plan'], 'covered by the plan: nothing beside the name');
  assert.deepEqual(tag('claude', false), ['Claude', 'API', 'api']);
  assert.deepEqual(tag('claude', false, true), ['Claude', 'Credits', 'credits'], 'a model the plan leaves out');
  assert.deepEqual(tag('openrouter', false).slice(1), ['API', 'api']);
  assert.deepEqual(tag('cursor', false).slice(1), ['', 'plan'], 'Cursor is paid by its own plan');
  const hidden = css.split('}').filter((rule) => /display:\s*none/.test(rule) && /\.chair-pay/.test(rule) && !rule.includes('.chair-pay:empty'));
  assert.deepEqual(hidden.filter((rule) => !rule.includes('.chatting:not(.long) .lead-side')), []);
  assert.match(script, /inRow \? \[leftTag\(seat\)\]/, 'in the one row without it, what is left stands there: a part of a plan, an amount of money, or who pays');
});
