import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const own = fs.mkdtempSync(path.join(os.tmpdir(), 'council-one-table-'));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
test.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

const { renderInteractiveFlightCard } = await import('../src/card-ui.mjs');
const { smallPage } = await import('./helpers/small-page.mjs');
const page = renderInteractiveFlightCard({ snapshot: { repoName: 'demo', branch: 'main', dirtyFiles: [] } }, {}, []);
const part = (from, to) => { const at = page.indexOf(from); assert.ok(at > 0, from); return page.slice(at, page.indexOf(to, at + from.length)); };
const guided = (dev, plain) => plain ?? dev;

test('one of the two ask buttons is the main one: the Lead, or the Council where the question is for everyone', () => {
  const show = (over = {}) => {
    const { document } = smallPage();
    const here = { drawSlimBar() {}, standaloneCfg: {}, state: { askMode: 'review', objective: 'Euros?', chat: null }, forTheCouncil: () => false, inChat: () => false, isIdle: () => true, hasQuestion: () => true, chatQuestion: () => '', leadNow: () => ({}), lastSaid: () => null, say: guided, document, ...over };
    new Function(...Object.keys(here), part('function renderAskPair() {', '/** What one message to the Lead costs') + ';renderAskPair()')(...Object.values(here));
    return ['askLeadBtn', 'copyPrompt'].filter((id) => document.getElementById(id).classList.contains('primary'));
  };
  assert.deepEqual(show(), ['askLeadBtn']);
  assert.deepEqual(show({ inChat: () => true }), ['askLeadBtn'], 'and the same in the chat, where Enter asks the Lead too');
  assert.deepEqual(show({ forTheCouncil: () => true }), ['copyPrompt'], 'a follow-up on what the Council said goes to the Council');
  assert.deepEqual(show({ state: { askMode: 'ideas' } }), ['copyPrompt']);
  // The look follows that, in every style. Painting one of them by its name is how both ended up strong.
  const painted = [...page.matchAll(/([^{}]*#(?:copyPrompt|askLeadBtn)[^{}]*)\{([^{}]*)\}/g)].filter(([, who, how]) => /background:var\(--(?:blaze|main|chosen)/.test(how) && !/\.primary/.test(who));
  assert.deepEqual(painted.map(([, who]) => who.trim()), []);
});

const quota = (now, week, more) => ({ fiveHourPct: now, weeklyPct: week, lowLimit: week !== null && week <= 5 ? 'week' : now !== null && now <= 20 ? 'session' : null, ...more });
/** The page's own code for what is left, with these members and AIs. */
function whatIsLeft(seats, providers, { say = guided, today = {}, signs = {} } = {}) {
  const small = smallPage();
  const opened = [];
  const state = { activity: 'idle', seats: seats.map((s) => (typeof s === 'string' ? { provider: s } : s)), providers, usage: { today: { byProvider: today } } };
  const plan = (s) => providers[s.provider]?.cliSignedIn !== undefined && !s.key;
  const here = { document: small.document, window: { addEventListener() {} }, state, say, isGuided: () => say === guided, standaloneCfg: {}, carry: { on: false, done: 0 }, innerWidth: 1280, innerHeight: 720, chooseChair: (...at) => opened.push(at), memberFace: () => '<svg></svg>', formatChairLabels: (s) => ({ providerLabel: s.provider }),
    paidBy: (s) => (s.credits ? 'credits' : plan(s) ? 'plan' : 'key'), onPlan: (s) => plan(s) && !s.credits, planLeft: (s) => (plan(s) && !s.credits ? providers[s.provider].planQuota || null : null), creditLeft: (s) => providers[s.provider]?.balance || null,
    jobWords: (job) => (job === 'red_team' ? 'Checks risks' : ''), effortWords: () => 'Thinks hard', ORB_COLORS: { lead: 'gold', codex: 'green' }, orbKind: (p) => p, boxOf: () => ({ x: 0, y: 0, w: 10, h: 10 }),
    signing: new Map(), signWord: (id) => signs[id] || null, signChip: () => null, placeSignIn() {}, firstSignIn() {}, pressSignIn: (...at) => opened.push(['sign in', ...at]) };
  small.document.addEventListener = () => {};
  const js = part('function fuelTone(', '/** Members at the table that are nearly out') + part('function seatFuel(', 'function renderCouncilTable() {') + part('function memberHealth(', 'function renderMemberPulseGrid() {') + part('/** What is left with one AI in as few words', '/* ---- Picking up an orb');
  const page = new Function(...Object.keys(here), js + ';return { drawPlanRow, leftTag, memberHealth, bubble, openBubble, shutBubble }')(...Object.values(here));
  return { ...page, ...small, state, opened, row: small.document.getElementById('planRow') };
}
const app = (planQuota, more) => ({ cliAvailable: true, cliSignedIn: true, ready: true, planQuota, ...more });
const chips = (row) => row.children.map((b) => b.textContent);

test('one row says what is left: one number per plan, of this session, always in the same order', () => {
  const providers = { claude: app(quota(91, 87)), codex: app(quota(24, 63)), gemini: app(quota(74, 18)) };
  const { drawPlanRow, row, state, opened } = whatIsLeft(['gemini', 'codex', 'claude', 'codex'], providers);
  drawPlanRow(true);
  assert.deepEqual(chips(row), ['claude91% left', 'codex24% left', 'gemini74% left'], 'two members on one plan are one number, whoever is the Lead');
  assert.deepEqual(row.children.map((chip) => chip.querySelector('b').className), ['', 'low', ''], 'a week that gets lower does not color what you work with now');
  assert.equal(row.dataset.count, '3');
  assert.match(row.children[1].attrs['aria-label'], /codex: 24% left for now · 63% left this week/, 'read aloud it is complete');
  state.seats = [{ provider: 'codex' }];
  drawPlanRow(true);
  assert.deepEqual(chips(row), ['codex24% left', '+ claude91% left', '+ gemini74% left'], 'who this computer has but does not sit there comes last');
  row.children[1].onclick();
  assert.deepEqual(opened, [[1, 'claude']], 'and is one press from the table');
  drawPlanRow(false);
  assert.deepEqual(chips(row), [], 'before there is a table there is nothing to say');
});

test('a sign-in shows at the name of its AI, and whoever is signed in finds another account there', () => {
  const signs = { claude: ['', 'Signing in…', 'warn'] };
  const { drawPlanRow, row, opened } = whatIsLeft(['claude', 'codex', { provider: 'gemini', key: true }], { claude: app(null, { cliSignedIn: false }), codex: app(quota(24, 63)), gemini: { apiAvailable: true } }, { signs });
  drawPlanRow(true);
  assert.deepEqual(chips(row), ['claudeSigning in…', 'codex24% left', 'geminiAPI']);
  row.children[0].onclick();
  row.children[1].onclick();
  assert.deepEqual(opened.map((o) => o.slice(0, 2)), [['sign in', 'claude'], ['sign in', 'codex']]);
  assert.match(opened[1][2].map((line) => line.textContent).join(' '), /24% left.*63% left this week/, 'with what is left of the plan');
  Object.assign(row.children[2], { matches: () => true, closest: () => null }).onclick();
  assert.equal(opened.length, 2, 'a key has no account to change here');
});

test('the week only takes the place of the session when it is what stops you, or all there is to know', () => {
  const look = (pq, say) => { const { drawPlanRow, row, memberHealth } = whatIsLeft(['claude'], { claude: app(pq) }, { say }); drawPlanRow(true); const h = memberHealth({ provider: 'claude' }); return [row.children[0].textContent, row.children[0].querySelector('b').className, h.words, h.details.map((d) => d.textContent).filter(Boolean).join(' | ')]; };
  assert.deepEqual(look(quota(74, 18, { fiveHourResetLabel: '8:50 PM', weeklyResetLabel: 'Tuesday' })), ['claude74% left', '', 'Ready', 'Session74% left | Starts fresh 8:50 PM | 18% left this week, until Tuesday']);
  assert.deepEqual(look(quota(74, 4, { weeklyResetLabel: 'Tuesday' })), ['claudeWeek 4%', 'low', 'Running low', 'Week4% left | New week Tuesday | Not used yet today']);
  assert.deepEqual(look(quota(12, 60)), ['claude12% left', 'low', 'Running low', 'Session12% left | 60% left this week']);
  assert.deepEqual(look(quota(null, 60)), ['claudeWeek 60%', '', 'Ready', 'Week60% left | Not used yet today'], 'named, so nobody takes it for the session');
  assert.deepEqual(look(quota(null, 60, { sessionOverLabel: '8:50 PM' })), ['claudeNot checked yet', '', 'Ready', 'Not checked since the last five hours ended at 8:50 PM | Claude only says it along with an answer · 60% left this week'], 'a new session is not called full before the app says so');
  assert.equal(look(quota(100, 90, { seenLabel: '7:47 AM' }))[0], 'claude~100% left', 'an older number is not exact; from when it is stands in the bubble');
});

test('an AI that is not a member yet says as much when someone points at it', () => {
  const { drawPlanRow, row, bubble, openBubble } = whatIsLeft(['claude'], { claude: app(quota(78, 91)), gemini: app(quota(96, 30, { seenLabel: '6:48 AM', fiveHourResetLabel: '10:36 AM' })) });
  drawPlanRow(true);
  assert.deepEqual(chips(row), ['claude78% left', '+ gemini~96% left']);
  Object.assign(row.children[1], { matches: () => false, closest: () => null });
  openBubble(row.children[1]);
  assert.match(bubble.el.textContent, /Ready.*96% left.*Starts fresh 10:36 AM.*30% left this week.*as of 6:48 AM/);
});

test('the row never makes up a number, and someone who cannot answer leads to what helps', () => {
  const { drawPlanRow, row, opened, leftTag } = whatIsLeft(['claude', 'codex', { provider: 'openrouter' }, { provider: 'gemini', key: true }, { provider: 'claude', credits: true }], {
    claude: app(null), codex: app(null, { cliSignedIn: false }), openrouter: { apiAvailable: true, balance: { left: 4, low: 1 } }, gemini: { apiAvailable: true, cooldownUntil: '5:00 PM' } });
  drawPlanRow(true);
  assert.deepEqual(chips(row), ['claude', 'claudeCredits', 'codexSign in', 'geminiBack at 5:00 PM', 'openrouter$4.00 left']);
  row.children[2].onclick();
  row.children[3].onclick();
  assert.deepEqual(opened, [['sign in', 'codex'], [3]], 'signing in is done right there');
  const tag = (seat) => { const t = leftTag(seat); return [t.textContent, t.className.trim()]; };
  assert.deepEqual([tag({ provider: 'claude' }), tag({ provider: 'claude', credits: true }), tag({ provider: 'openrouter' }), tag({ provider: 'gemini', key: true })], [['Plan', 'chair-left'], ['Credits', 'chair-left'], ['$4.00', 'chair-left warn'], ['Back at 5:00 PM', 'chair-left low worded']]);
});

test('no member carries a gauge: the rest is in a bubble at the orb, and in Health', () => {
  const seats = part('function renderCouncilTable() {', 'function memberHealth(') + part('function drawSeatMap() {', '\n}\n');
  assert.doesNotMatch(seats, /seatFuel|minPct|chair-fuel/);
  assert.doesNotMatch(page, /near-limit|orbsBench/);
  const { drawPlanRow, row, bubble, openBubble, shutBubble, document } = whatIsLeft([{ provider: 'codex', roleLens: 'red_team', reasoningEffort: 'high' }, 'codex'], { codex: app(quota(18, 94, { weeklyResetLabel: 'Tuesday' })) }, { today: { codex: { calls: 3 } } });
  const orb = document.createElement('button');
  orb.dataset.seat = '0';
  orb.closest = () => null;
  orb.matches = () => false;
  openBubble(orb);
  assert.equal(orb.attrs['aria-describedby'], 'orbBubble');
  assert.equal(bubble.el.textContent, 'Running lowSession18% left94% left this week, until TuesdayOn your plan · Checks risks · Thinks hard');
  assert.match(bubble.el.className, /low.*open/);
  shutBubble();
  assert.doesNotMatch(bubble.el.className, /open/);
  orb.closest = (where) => (where.includes('.sidebar-table') ? {} : null);
  openBubble(orb);
  assert.match(bubble.el.textContent, /^codex · .+Running low/, 'where the seat has no room for words, the bubble starts with who it is and the exact model');
  orb.closest = () => null;
  shutBubble();
  drawPlanRow(true);
  row.children[0].closest = () => null;
  row.children[0].matches = () => true;
  openBubble(row.children[0]);
  assert.match(bubble.el.textContent, /^Running low.*2 members use it · Counts all you do on this plan, also outside Council$/, 'at the plan it is about everyone who uses it, and what the number counts');
  assert.match(page, /#orbBubble\{[^}]*pointer-events:none/, 'it is never in the way of what is under it');
});

test('how a member is doing has one state, in the color of its gauge', () => {
  const health = (seat, info, today) => { const h = whatIsLeft([seat], { [seat.provider]: info }, { today }).memberHealth(seat); return [h.tone, h.words, h.details.map((d) => d.textContent).filter(Boolean).join(' | ')]; };
  assert.deepEqual(health({ provider: 'codex' }, app(quota(94, 63))), ['', 'Ready', 'Session94% left | 63% left this week']);
  assert.deepEqual(health({ provider: 'codex' }, app(null, { cooldownUntil: '5:00 PM' })), ['cooldown', 'At its limit', 'Paused until 5:00 PM | Not used yet today']);
  assert.deepEqual(health({ provider: 'codex' }, app(null, { cliSignedIn: false })), ['cooldown', 'Sign in needed', '']);
  assert.deepEqual(health({ provider: 'claude' }, app(null)), ['', 'Ready', 'Usage after next reply | Not used yet today'], 'no number, no gauge');
  assert.deepEqual(health({ provider: 'gemini', key: true }, { ready: true }, { gemini: { calls: 2, costUsd: 0.1, billing: 'api' } }), ['', 'Ready', '$0.10 spent today | Used 2 times today']);
  const paid = (balance, today) => health({ provider: 'openrouter', key: true }, { ready: true, balance }, today);
  assert.deepEqual(paid({ left: 9.5, low: 0 }), ['', 'Ready', '$9.50 left on OpenRouter']);
  assert.deepEqual(paid({ left: 0.42, low: 1 }, { openrouter: { calls: 1, costUsd: 0.03 } }), ['warn', '$0.42 left', 'On OpenRouter | $0.03 spent today'], 'the amount is said once');
});

/** Picking up an orb, with four members at the table. */
function hands(seats = ['claude', 'codex', 'gemini', 'claude']) {
  const saved = [];
  const state = { quorum: 2, seats: seats.map((provider, i) => ({ provider, chair: i + 1 })) };
  const here = { document: { addEventListener() {} }, window: {}, state, say: guided, isGuided: () => true, renderAll() {}, setToast() {}, prevTableSeatSigs: [], formatChairLabels: (s) => ({ providerLabel: s.provider }), callMcpTool: async (tool, input) => { saved.push([tool, input.preferred_seats.length]); } };
  const js = part('function swapTableChairs(', '/** One seat: who sits there') + part('/* ---- Picking up an orb', 'setUpCarry();');
  return { state, saved, ...new Function(...Object.keys(here), js + ';return { takeChair, swapTableChairs, nearestPlace }')(...Object.values(here)), sits: () => state.seats.map((s) => s.provider + s.chair) };
}
test('an orb can be put on a free place or change places, and the Lead keeps the head of the table', () => {
  const { takeChair, swapTableChairs, sits, saved } = hands();
  takeChair(1, 6);
  assert.deepEqual(sits(), ['claude1', 'codex6', 'gemini3', 'claude4'], 'nobody else moves');
  takeChair(0, 7);
  takeChair(2, 4);
  takeChair(2, 9);
  assert.deepEqual(sits(), ['claude1', 'codex6', 'gemini3', 'claude4'], 'not the Lead, not on someone, not outside the room');
  swapTableChairs(1, 0);
  assert.deepEqual(sits(), ['codex1', 'claude6', 'gemini3', 'claude4'], 'whoever takes the head of the table is the Lead');
  assert.deepEqual(saved, [['council_set_prefs', 4], ['council_set_prefs', 4]], 'and it stays that way');
});

test('an orb goes to the nearest place, and back when there is none near', () => {
  const { nearestPlace } = hands();
  const places = [{ at: 'a', x: 100, y: 100, reach: 52 }, { at: 'b', x: 160, y: 100, reach: 52 }];
  assert.equal(nearestPlace(places, 135, 100)?.at, 'b');
  assert.equal(nearestPlace(places, 105, 90)?.at, 'a');
  assert.equal(nearestPlace(places, 400, 400), null);
  const code = part('function setUpCarry() {', 'setUpCarry();');
  assert.match(code, /'pointercancel'/);
  assert.match(code, /'Escape' && carry\.on/, 'Escape puts it back');
  assert.match(part('async function refreshPlans(', '  const before ='), /if \(carry\.on \|\|/, 'and new numbers wait until it sits');
});

test('in a chat the table grows long and everyone stays, and it only moves when a chat opens or closes', () => {
  const run = ({ chat = false, was = false, calm = false, wide = false, size = 1300 } = {}) => {
    const { document } = smallPage();
    document.getElementById('viewStart').className = was ? 'chatting' : '';
    document.getElementById('viewStart').getClientRects = () => [1];
    document.body.className = 'one-screen';
    document.getElementById = ((get) => (id) => (id === 'opening' ? null : get(id)))(document.getElementById);
    const here = { document, standaloneCfg: {}, inChat: () => chat, pageSize: () => [size, 700], noMotion: () => calm, wideBox: { layer: wide }, boxOf: () => ({}), SPRINGS: {}, springPlay() {}, orbShine() {}, socketColor() {} };
    const js = part('const longFits =', '/** The orbs along the sides throw') + part('const stretch = {', '/** After it: the way from there to here.').replace('function tableShape() {', 'function tableShape() { return { held: true };');
    return new Function(...Object.keys(here), js + ';holdTable(); return [longFits(), Boolean(stretch.from)]')(...Object.values(here));
  };
  assert.deepEqual(run({ chat: true }), [true, true], 'it opens');
  assert.deepEqual(run({ was: true }), [false, true], 'it closes');
  assert.deepEqual(run({ chat: true, was: true }), [true, false], 'the next message moves nothing');
  assert.deepEqual(run({ chat: true, calm: true }), [true, false], 'nor does anything for someone who wants it calm');
  assert.deepEqual(run({ chat: true, wide: true }), [true, false]);
  assert.equal(run({ chat: true, size: 1100 })[0], false, 'without room at the sides everyone sits in a row above it');
  assert.match(page, /const parent = rim \? rim : i >= places \? bench : \(\(chat \|\| i === 0\) && document\.querySelector\('\.lead-side'\)\)/);
  assert.match(page, /\.chatting\{max-width:1640px/);
});

test('no name is used twice in the page: the second one would silently replace the first', () => {
  const seen = {};
  for (const [, name] of page.matchAll(/^(?:async )?(?:function\*?|const|let|var|class) ([\w$]+)/gm)) seen[name] = (seen[name] || 0) + 1;
  assert.ok(Object.keys(seen).length > 400);
  assert.deepEqual(Object.keys(seen).filter((name) => seen[name] > 1), []);
});

const CATALOG = [{ provider: 'codex', value: 'codex-cli:gpt-6.3-astra', label: 'Codex Plan · GPT-6.3 Astra' }, { provider: 'codex', value: 'codex-cli:gpt-6.2-sol', label: 'Codex Plan · GPT-6.2 Sol' }];
/** The window of one seat, with three members at the table. */
function seatWindow(index, { say = guided, limitNote = null, more = {} } = {}) {
  const small = smallPage();
  const saved = [];
  const state = { repoPath: '', scope: 'general', activity: 'idle', quorum: 2, temperature: 0.2, catalog: CATALOG, seats: [
    { provider: 'claude', model: 'claude-cli', chair: 1 }, { provider: 'codex', model: 'codex-cli:gpt-6.3-astra', chair: 2, roleLens: 'neutral', reasoningEffort: 'medium' }, { provider: 'gemini', model: 'gemini-cli', chair: 3 }],
    providers: { claude: { cliAvailable: true, cliSignedIn: true }, codex: { cliAvailable: true, cliSignedIn: true, limitNote }, gemini: { cliAvailable: true, cliSignedIn: true } },
    lenses: [{ value: 'neutral', label: 'Neutral' }, { value: 'red_team', label: 'Red-Team' }] };
  const here = { document: small.document, innerHeight: 800, addEventListener() {}, state, say, isGuided: () => say === guided, standaloneCfg: {}, renderAll() {}, setToast: (words) => saved.push(words), questionPrice: () => '',
    planLeft: () => null, planLeftWords: () => '', paidBy: () => 'plan', memberHealth: () => ({}), pressSignIn() {}, whoPays: () => 'plan', planReady: () => '', copyReviewText() {}, copySetUp() {}, signInTo() {}, flow: {}, isIdle: () => true, drawFlow() {}, shutBubble() {}, announceAccessible() {}, flowEl: () => ({ querySelector: () => null }), ...more, buildOrbSvg: () => '<svg></svg>', buildMascotSvg: () => '<svg></svg>',
    memberChoices: (key) => ({ plan: 'Pro', covered: CATALOG.filter((c) => c.provider === key).map((c) => ({ value: c.value, name: c.label.split(' · ')[1] })), extra: [], more: [] }),
    callMcpTool: async (tool, input) => { saved.push([tool, structuredClone(input.seats || input.preferred_seats)]); return { ok: true }; }, formatChairLabels: (s) => ({ providerLabel: s.provider, modelLabel: s.model }) };
  const js = part('function swapTableChairs(', '/** "claude-opus-5-6" as people say it') + part('function memberFace(', '/** The table seen from above') + part('let wentOut = null;', 'function flowFree(');
  const outs = new Function(...Object.keys(here), js + ';chooseChair(' + index + '); return { removeMember, putBack, undoOut, forget: () => clearTimeout(wentOut?.timer) }')(...Object.values(here));
  return { outs, state, saved, dialog: small.dialogs[0], ...small, ...here };
}

test("a seat's window has the model, the job and the thinking, and each choice counts at once", () => {
  const { state, saved, dialog, focused } = seatWindow(1);
  assert.match(focused?.textContent || dialog.querySelector('[aria-current]').textContent, /GPT-6.3 Astra/, 'it opens on the model they have');
  assert.deepEqual(dialog.pressed(), ['Neutral', 'Normal']);
  dialog.press('Checks risks');
  dialog.press('Think hard');
  dialog.press('GPT-6.2 Sol');
  assert.equal(dialog.open, true, 'the window stays, so one change can follow another');
  assert.deepEqual(state.seats[1], { id: 'chair-2', provider: 'codex', model: 'codex-cli:gpt-6.2-sol', chair: 2, roleLens: 'red_team', reasoningEffort: 'high', temperature: 0.2 });
  assert.deepEqual(dialog.pressed(), ['Checks risks', 'Think hard'], 'and still shows them after another model');
  assert.deepEqual(saved.map(([tool, seats]) => [tool, seats[1].roleLens, seats[1].reasoningEffort, seats[1].model.split('-').at(-1)]),
    [['council_set_prefs', 'red_team', 'medium', 'astra'], ['council_set_prefs', 'red_team', 'high', 'astra'], ['council_set_prefs', 'red_team', 'high', 'sol']]);
  assert.equal(dialog.querySelectorAll('.main').length, 1, 'one main button');
  dialog.press('Done');
  assert.equal(dialog.open, false);
});

test('another AI, another Lead and an empty seat are one press away in that window, without dragging', () => {
  const other = seatWindow(1);
  other.dialog.press('Choose another AI');
  other.dialog.press('Claude');
  assert.equal(other.dialog.querySelector('.pick-habits'), null, 'someone they only look at has no job yet');
  other.dialog.press('← ');
  other.dialog.press('← Back to Codex');
  assert.ok(other.dialog.querySelector('.pick-habits'));
  assert.equal(other.saved.length, 0, 'looking around changes nothing');

  const lead = seatWindow(2);
  lead.dialog.press('Make this the Lead');
  assert.deepEqual(lead.state.seats.map((s) => [s.provider, s.chair]), [['gemini', 1], ['codex', 2], ['claude', 3]]);
  const top = seatWindow(0);
  assert.throws(() => top.dialog.press('Make this the Lead'), /no button/, 'the Lead already is');
  assert.throws(() => top.dialog.press('Remove member'), /no button/, 'and the table always has one');

  assert.match(top.dialog.textContent, /once another member is the Lead/, 'and it says why');

  const out = seatWindow(2);
  out.dialog.press('Remove member');
  assert.deepEqual([out.state.seats.length, out.dialog.open], [2, false]);
  assert.equal(out.outs.undoOut().name, 'gemini', 'it can come back');
  out.outs.putBack();
  assert.deepEqual([out.state.seats.map((s) => s.provider), out.outs.undoOut()], [['claude', 'codex', 'gemini'], null]);
  out.outs.removeMember(0);
  assert.equal(out.state.seats.length, 3, 'the Lead stays');
  out.outs.removeMember(1);
  assert.deepEqual(out.state.seats.map((s) => [s.provider, s.chair]), [['claude', 1], ['gemini', 3]], 'everyone else keeps their place');
  out.outs.removeMember(1);
  assert.equal(out.state.seats.length, 2, 'two is the least');
  out.state.seats = [...out.state.seats, { provider: 'codex', chair: 2 }];
  assert.equal(out.outs.undoOut(), null, 'after another change there is nothing to undo');
  out.outs.forget();
  const empty = seatWindow(3);
  empty.dialog.press('Codex');
  empty.dialog.press('GPT-6.2 Sol');
  assert.deepEqual([empty.state.seats.length, empty.state.seats[3].model, empty.dialog.open], [4, 'codex-cli:gpt-6.2-sol', false]);
});

test('a member at its limit has one next step, and any model can be typed by its exact name', () => {
  const { dialog } = seatWindow(1, { limitNote: 'At its limit until 5 PM' });
  assert.deepEqual(dialog.querySelectorAll('.main').map((b) => b.textContent), ['Choose another AI']);
  assert.equal(dialog.querySelectorAll('button').filter((b) => b.textContent === 'Choose another AI').length, 1);
  const more = seatWindow(1).dialog;
  more.press('More models');
  assert.ok(more.querySelector('input'), 'for everyone, also when the list has all of them');
});

test('signing in is done in the header: the window makes room, and whoever was adding an AI comes back for its model', async () => {
  const asked = [];
  let finish;
  const signInTo = (id) => { asked.push(id); return new Promise((done) => { finish = done; }); };
  const soon = () => new Promise((r) => setTimeout(r, 0));
  const press = async (index, how) => {
    const win = seatWindow(index, { more: { signInTo } });
    win.state.providers.codex.cliSignedIn = false;
    if (index < 3) win.dialog.press('Choose another AI');
    win.dialog.press(index < 3 ? '✓ Codex' : 'Codex');
    win.dialog.press('Sign in to Codex');
    assert.equal(win.dialog.open, false);
    win.state.providers.codex.cliSignedIn = how === 'done';
    finish(how);
    await soon();
    return win.dialogs.filter((d) => d.open).length;
  };
  assert.equal(await press(1, 'done'), 0, 'who already sits here is ready');
  assert.equal(await press(3, 'done'), 1);
  assert.equal(await press(3, 'cancelled'), 0);
  assert.deepEqual(asked, ['codex', 'codex', 'codex']);
});

test('the page of who answers has every member, each a press away, and one free place', () => {
  const { document } = smallPage();
  const opened = [];
  const state = { activity: 'idle', seats: [{ provider: 'claude', model: 'claude-cli:x', chair: 1 }, { provider: 'gemini', model: 'gemini-cli', chair: 5, roleLens: 'security', reasoningEffort: 'high' }] };
  const here = { document, state, standaloneCfg: {}, say: guided, chooseChair: (i) => opened.push(i), formatChairLabels: (s) => ({ providerLabel: s.provider, modelLabel: s.model }), paidBy: () => 'plan', buildOrbSvg: () => '<svg></svg>', buildMascotSvg: () => '<svg></svg>' };
  const js = part('function chairNumbers(', '/** One seat: who sits there') + part('const MEMBER_JOBS', '/** "claude-opus-5-6" as people say it') + part('function memberFace(', 'function openModelsConfigurator(');
  const draw = new Function(...Object.keys(here), js + ';return drawSeatMap')(...Object.values(here));
  draw();
  draw();
  const seats = document.getElementById('seatList').children;
  assert.equal(seats.length, 7, 'drawn again, not added to');
  assert.deepEqual(seats.map((b) => b.dataset.chair), ['1', '5', '2', '3', '4', '6', '7']);
  assert.match(seats[0].textContent, /Leadclaudeclaude-cli:x$/, 'nothing was chosen for it, so nothing is said about it');
  assert.match(seats[1].textContent, /gemini.*Checks security · Think hard/);
  seats[1].onclick();
  seats[2].onclick();
  assert.deepEqual(opened, [1, 2], 'a member opens its seat, a free seat takes a new one');
  // Under each other, as on the main screen, and only the first of the free places
  assert.match(page, /\.one-screen #seatList \.seat-card\{grid-area:auto;grid-column:1/);
  assert.match(page, /\.one-screen #seatList \.vacant-slot~\.vacant-slot\{display:none\}/);
  const screen = part('<details id="advancedPanel"', '<!-- VIEW 2');
  assert.equal(screen.split('btn primary').length - 1, 1, 'one main button');
  for (const id of ['variancePresetBtn', 'refreshModelsBtn', 'tempSelect', 'quorumSelect', 'newBoundary', 'copyCmd']) assert.ok(screen.includes(`id="${id}"`), `${id} is still there`);
});

test('Health opens as a small panel under its button, with one card per plan', () => {
  assert.match(page, /\.one-screen #memberPulseGrid\{position:fixed/);
  assert.doesNotMatch(page, /has\(>#memberPulseGrid/, 'the table stays on the screen');
  const body = part('function renderMemberPulseGrid() {', 'function renderTrackingStatusStrip() {');
  assert.match(page, /const samePlan = \(a, b\) => a\.provider === b\.provider && paidBy\(a\) === paidBy\(b\)/);
  assert.match(body, /samePlan\(s, seat\)\) < idx\) return/);
  assert.match(body, /chooseChair\(idx\)/, 'a press opens the seat');
});

test('the numbers stay in the middle of the bar: they lose their words first, then get their own row', () => {
  const js = part('function fitPageBar() {', 'const bubble = {');
  const fit = (room) => {
    const names = new Set(['two']);
    const need = () => (names.has('own') ? 100 : names.has('two') && names.has('tight') ? 200 : names.has('two') ? 300 : names.has('tight') ? 400 : 500);
    const left = { scrollWidth: 0, clientWidth: 0 };
    const bar = { id: 'pageBar', clientWidth: room, get scrollWidth() { return Math.max(room, need()); }, firstElementChild: left, classList: { add: (...n) => n.forEach((x) => names.add(x)), remove: (...n) => n.forEach((x) => names.delete(x)) }, getBoundingClientRect: () => ({ left: 0, right: room }) };
    const row = { parentElement: bar, scrollWidth: 0, clientWidth: 0, getBoundingClientRect: () => ({ left: 10, right: room - 10, width: room - 20 }) };
    new Function('document', js + ';fitPageBar()')({ getElementById: (id) => (id === 'pageBar' ? bar : row) });
    return [...names].join(' ');
  };
  assert.deepEqual([600, 450, 350, 250, 120].map(fit), ['', 'tight', 'two', 'two tight', 'two tight own']);
});
