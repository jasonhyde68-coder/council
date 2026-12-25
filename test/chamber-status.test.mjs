import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { pageWords } from './helpers/page-words.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

const html = renderInteractiveFlightCard();
const code = html.slice(html.indexOf('function renderConvergenceChamber()'), html.indexOf('function renderViewSwitch()'));
function render(state) {
  const nodes = {};
  const element = () => ({
    children: [], classList: { toggle() {} }, style: {},
    append(...items) { this.children.push(...items); },
    appendChild(item) { this.append(item); },
  });
  const document = {
    getElementById: id => nodes[id] ??= element(),
    createElement: element, createTextNode: text => text,
  };
  runInNewContext(code + '\nrenderConvergenceChamber()', { state, document, seatToneClass: x => x, ...pageWords(state) });
  return nodes.chamberList.children.map(row => row.children[1]);
}

test('animate only pending reviewers and respect reduced motion', () => {
  const seats = ['reviewing', 'complete', 'cooldown', 'failed'].map(status => ({ provider: 'Claude', status }));
  const rows = render({ activity: 'reviewing', liveProgress: { seats } });
  assert.deepEqual(rows.map(r => r.className.includes('working')), [true,false,false,false]);
  assert.match(html, /prefers-reduced-motion: no-preference[^}]+reviewDots/);
});

test('finished results survive cleared live progress, reordered replies and duplicate providers', () => {
  const rawSeats = [2,1,3].map(i => ({ id: 'claude-'+i, provider: 'Claude', durationMs: i*1000 }));
  const state = { detailLevel: 'technical', chamberReady: true, activity: 'idle', liveProgress: null, seats: [{provider:'other'}],
    review: { rawSeats, totalSeats: 3, respondedCount: 3 } };
  const rows = render(state);
  assert.deepEqual(rows.map(r=>r.textContent), [1,2,3].map(i=>'Finished · '+i+'.0s'));
  assert.ok(rows.every(r => !r.className.includes('working')));
  assert.deepEqual(render({ ...state, detailLevel: 'plain' }).map(r=>r.textContent), ['Answered','Answered','Answered'], 'Guided leaves the timings out');
  rawSeats.pop();
  state.review.respondedCount = 2;
  state.review.failures = [{ seatKey: 'claude-3', id: 'Claude' }];
  assert.equal(render(state)[2].textContent, 'Unavailable');
});
