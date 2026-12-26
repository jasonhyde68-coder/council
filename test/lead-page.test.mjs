import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { LEAD_CSS, LEAD_HTML, LEAD_JS } from '../src/lead-page.mjs';

const page = renderInteractiveFlightCard();

/** The page's own code for the Lead, with a made-up state and nothing to draw on. */
function lead(over = {}) {
  const state = { askMode: 'review', activity: 'idle', objective: '', detailLevel: 'plain', left: { waiting: [], earlier: [], needed: [], wants: [] }, seats: [], ...over };
  const opened = [];
  const page = runInNewContext(`${LEAD_JS}\n({ inChat, chatQuestion, chatNotes, askContext, costOfBoth, waitingFirst, boxHint, countNeeded, WORK_WORDS, POINT_WORDS })`, {
    state, standaloneCfg: {}, isGuided: () => state.detailLevel === 'plain', say: (words, plain) => (state.detailLevel === 'plain' ? plain ?? words : words),
    previousRecommendation: () => '', leadSeat: () => over.lead ?? { provider: 'claude', name: 'Claude' }, onPlan: (s) => !s.paid, sayCost: () => 'about $0.01', estimateAskCost: () => ({ usd: 0.01, unknown: [] }),
    selectFolder: (...a) => opened.push(a), openHistoricalRun: (id) => opened.push([id]),
  });
  return { ...page, state, opened };
}
const chat = { id: 'c', turns: [
  { ask: 'I want to open a second shop', answer: 'SECRET VIEW: do not', next: 'Wait' },
  { ask: 'Profit is 9%', answer: 'SECRET VIEW: too thin', next: 'Test the demand at a market', council: { ask: 'Lease now, or test first?', why: 'hard to undo' } },
] };

test('the Council gets what someone said, never what the Lead thinks of it', () => {
  const { askContext, chatQuestion } = lead({ chat, left: { wants: [{ what: 'never a chain' }] } });
  assert.equal(chatQuestion(), 'Lease now, or test first?', 'an empty box sends the question the Lead worded');
  const sent = askContext();
  assert.match(sent, /- I want to open a second shop\n- Profit is 9%/);
  assert.match(sent, /It may be wrong, so judge it on its merits: Test the demand at a market/);
  assert.match(sent, /in their own words:\n- never a chain$/);
  assert.doesNotMatch(sent, /SECRET VIEW/);
  assert.equal(lead().askContext(), '');
});

test('the chat has the page while it is open, and gives it back when everyone is asked', () => {
  assert.equal(lead({ chat }).inChat(), true);
  assert.equal(lead({ chatAsk: 'hi', activity: 'reviewing' }).inChat(), true, 'from the first message on');
  for (const over of [{}, { chat, activity: 'reviewing' }, { chat, askMode: 'ideas' }, { chat, tablePlayback: true }, { chat, paused: true }]) assert.equal(lead(over).inChat(), false, JSON.stringify(Object.keys(over)));
  assert.match(lead({ chat }).boxHint(), /Reply to your Lead/);
  assert.match(lead({ chat, askMode: 'ideas' }).boxHint(), /birthday surprise/);
});

test('both prices are said, and what waits for a yes comes before anything new', () => {
  assert.equal(lead().costOfBoth('Cost: about $0.05'), 'Your Lead: covered by your plan · Council: about $0.05');
  assert.equal(lead({ lead: { paid: true } }).costOfBoth('Cost: about $0.05'), 'Your Lead: about $0.01 · Council: about $0.05');
  const { waitingFirst, WORK_WORDS } = lead({ left: { waiting: [{ runId: 'b', state: 'yes', step: 'Ship it' }, { runId: 'a', state: 'keep', step: 'Totals add up' }] } });
  assert.deepEqual([...waitingFirst(['stuck', 'keep', 'fix'])].slice(0, 2), ['Done, and waiting for your yes', 'Totals add up']);
  assert.equal(waitingFirst(['stuck']), undefined);
  assert.deepEqual(Object.keys(WORK_WORDS).sort(), ['blocked', 'files', 'fix', 'goal', 'keep', 'split', 'stuck', 'working', 'yes'], 'every state has words and a button');
});

test('the page has every part it refers to, and one button that opens and closes the left side', () => {
  for (const [, id] of LEAD_JS.matchAll(/(?:byId|getElementById)\('([\w-]+)'\)/g)) assert.ok(page.includes(`id="${id}"`) || LEAD_JS.includes(`id = '${id}'`), id);
  for (const part of Object.values(LEAD_HTML)) assert.ok(page.includes(part));
  assert.ok(page.includes(LEAD_CSS.trim()) && page.includes(LEAD_JS.trim()), 'nothing was changed on the way to the page');
  assert.match(page, /id="askLeadBtn"[^]{0,900}id="copyPrompt"/, 'both ways to ask, side by side in the page');
  assert.equal(page.match(/id="railToggleBtn"/g).length, 1);
});

test('the first choice is about how someone likes to work, never about how much they know', () => {
  const pick = LEAD_JS.slice(LEAD_JS.indexOf('const cards ='), LEAD_JS.indexOf("document.body.classList.add('picking')"));
  assert.match(pick, /How do you like to work\?/);
  assert.match(pick, /Work with your Lead/);
  assert.match(pick, /Go straight to the table/);
  assert.doesNotMatch(pick, /\b(?:beginner|expert|experienced|new to|simple|easy|advanced|just|don't worry)\b/i);
});
