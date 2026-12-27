import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { soundsLikeReview } from '../src/ideas.mjs';
import { PLAIN_WORDS } from '../src/plain-words.mjs';

const html = renderInteractiveFlightCard();
const between = (from, to) => { const at = html.indexOf(from); assert.ok(at > 0, from); return html.slice(at, html.indexOf(to, at)); };

// What people see in Guided must make sense to someone who has never written code.
const TECHNICAL = /\b(repo(?:sitory)?|git|diff|hunks?|worktree|commit|roster|quorum|seats?|seated|telemetry|artifact|directive|provenance|orchestrat\w*|synthes\w*|converg\w*|consensus|deliberat\w*|CLI|MCP|IDE|tokens?|shiplist|cooldown|variance|flagship|reconvene|payload|preflight|dissent)\b/i;

test('Guided words have no technical terms in them', () => {
  const bad = Object.entries(PLAIN_WORDS).filter(([, plain]) => TECHNICAL.test(plain.replace(/\S+-cli:\S+/g, ''))); // exact model names have to stay exact
  assert.deepEqual(bad, []);
  assert.ok(Object.keys(PLAIN_WORDS).length > 250);
});

test('Developer keeps its own words, and Guided gets the plain ones', () => {
  const state = { detailLevel: 'technical' };
  const { say } = runInNewContext(`${between('const isGuided =', '// The words that are part of the page itself')}; ({ say })`, { state, PLAIN_WORDS, Object });
  for (const words of Object.keys(PLAIN_WORDS)) assert.equal(say(words), words);
  assert.equal(say('3/7 seated', '3 of 7 places filled'), '3/7 seated');
  state.detailLevel = 'plain';
  for (const [words, plain] of Object.entries(PLAIN_WORDS)) assert.equal(say(words), plain);
  assert.equal(say('3/7 seated', '3 of 7 places filled'), '3 of 7 places filled');
  assert.equal(say('A name the person typed'), 'A name the person typed', 'anything else is left alone');
  assert.equal(say('constructor'), 'constructor');
});

test('Guided speech bubbles leave out code details, and never lose letters', () => {
  const tidy = runInNewContext(`${between('function stripDevJargon(', 'function stopTablePlaybackTimer(')}; stripDevJargon`, { state: { detailLevel: 'plain' }, RegExp, String });
  assert.equal(tidy('Customers must reset passwords  in src/login.mjs:12 first'), 'Customers must reset passwords in your code first');
  assert.equal(tidy('Is this basket total less than expected?'), 'Is this basket total less than expected?');
});

test('it says plainly how sure Council is', () => {
  const howSure = runInNewContext(`${between('function howSure(', 'function renderGuidedGovernance(')}; howSure`, { state: { review: null } });
  assert.equal(howSure({ label: 'No response' }, {}), 'Nobody could answer');
  assert.equal(howSure({ singleVoice: true }, { respondedCount: 1 }), 'Only one member answered');
  assert.equal(howSure({}, { respondedCount: 2, conflicts: [{}] }), "They don't all agree");
  assert.equal(howSure({}, { respondedCount: 2, conflicts: [{}], decisionBrief: { comparison: 'not_compared' } }), 'Answers not compared', 'nobody compared them, so nobody knows whether they agree');
  assert.equal(howSure({}, { respondedCount: 2, conflicts: [] }), 'Council has an answer');
});

const CHECKS = [
  'lets evaluate council and check for user blind spots', 'Review my checkout page', 'Is this contract safe to sign?', 'can you check my code for mistakes',
  'What are the pros and cons of renting?', 'compare these two plans', 'Should I hire someone now?', 'What did I miss in my budget?',
];
const IDEAS = [
  'A name for my bakery', 'Ways to get more customers', 'ideas for a birthday party', 'How do I find more customers for my shop?',
  'A checkout page for my shop', 'gifts for someone who likes to review films', 'What should I cook tonight?', '',
];

test('Ideas can tell when someone really wants something checked', () => {
  for (const want of CHECKS) assert.equal(soundsLikeReview(want), true, want);
  for (const want of IDEAS) assert.equal(soundsLikeReview(want), false, want);
  const inPage = runInNewContext(`${between('function soundsLikeReview(', '\n}')}\n}; soundsLikeReview`, { RegExp, String });
  for (const want of [...CHECKS, ...IDEAS]) assert.equal(inPage(want), soundsLikeReview(want), `the page agrees: ${want}`);
});

function ideasPage({ want, detailLevel = 'plain' }) {
  const made = () => { const classes = new Set(); return { textContent: '', onclick: null, style: {}, classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), contains: (c) => classes.has(c) } }; };
  const [words, button, line] = [made(), made(), made()];
  Object.assign(line, { firstElementChild: words, lastElementChild: button });
  const went = [];
  const state = { objective: want, detailLevel, ideaProblem: '', providers: {} };
  runInNewContext(`${between('function renderIdeaCast(', '\n}')}\n}; renderIdeaCast({ style: {} })`, {
    state, soundsLikeReview, guideGoesAlong: () => false, document: { getElementById: () => line }, isGuided: () => state.detailLevel !== 'technical', say: (x) => x,
    castForIdeas: () => ({ cast: [{ provider: 'claude', angles: [1, 2, 3], model: 'claude-cli:sonnet' }], why: 'Council will ask just one: Claude Sonnet.' }),
    setAskMode: (mode) => went.push(mode), openModelsConfigurator: () => went.push('members'), estimateAskCost: () => ({}), pricing: {}, memberName: () => 'Claude',
  });
  return { says: words.textContent, button, went, state };
}

test('a question that needs checking is pointed to a review before anything is sent', () => {
  const { says, button, went, state } = ideasPage({ want: CHECKS[0] });
  assert.match(says, /sounds like something to check/);
  assert.equal(button.textContent, 'Ask for a review instead');
  assert.equal(button.classList.contains('hidden'), false);
  button.onclick();
  assert.deepEqual([went, state.objective], [['review'], CHECKS[0]], 'one click, and the words are kept');
  const idea = ideasPage({ want: 'A name for my bakery' });
  assert.match(idea.says, /just one/);
  assert.equal(idea.button.classList.contains('hidden'), true);
  assert.match(ideasPage({ want: CHECKS[0], detailLevel: 'technical' }).says, /just one/, 'Developer stays as it was');
});

test('going with an idea saves it and gets the next question ready, without sending it', async () => {
  const calls = []; const saved = { ok: true };
  const state = { ideaBoard: { want: 'A name for my bakery' }, ideasList: [] };
  const go = runInNewContext(`${between('async function goWithIdea(', 'async function saveIdea(')}; goWithIdea`, {
    state, saveIdea: async (i) => { calls.push(['save', i.id]); return saved.ok; }, askAbout: (q) => calls.push(['ask', q]), setToast: (t) => calls.push(['toast', t]),
  });
  const idea = { id: 'i1', title: 'Morning Crumb', idea: 'A warm name.' };
  await go(idea);
  assert.deepEqual(calls.map((c) => c[0]), ['save', 'ask', 'toast']);
  assert.match(calls[1][1], /^I want to go with this idea: Morning Crumb\nA warm name\.\n\nIt is for: A name for my bakery\n\nWhat should I do first/);
  assert.match(calls[2][1], /^Idea saved\. .*in the box, ready to change or ask/);
  calls.length = 0; state.ideasList = [{ id: 'i1' }];
  await go(idea);
  assert.deepEqual(calls.map((c) => c[0]), ['ask', 'toast'], 'an idea is only saved once');
  calls.length = 0; state.ideasList = []; saved.ok = false;
  await go(idea);
  assert.doesNotMatch(calls.at(-1)[1], /Idea saved/, 'it never says saved when it was not');
});
