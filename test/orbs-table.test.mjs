import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const own = fs.mkdtempSync(path.join(os.tmpdir(), 'council-orbs-'));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
test.after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

const { BADGE_CSS, ORBS_TABLE_CSS, ORBS_TABLE_JS, PANEL_SEATS_CSS } = await import('../src/orbs-table.mjs');
const { renderInteractiveFlightCard } = await import('../src/card-ui.mjs');
const page = renderInteractiveFlightCard({ snapshot: { repoName: 'demo', branch: 'main', dirtyFiles: [] } }, {}, []);

/** The table's own page code, with stand-ins for the parts of the page it asks. */
function table({ body = ['one-screen'], size = [1100, 600], state = {}, chat = false, guided = false } = {}) {
  const document = {
    body: { classList: { contains: (name) => body.includes(name) } },
    getElementById: () => ({ parentElement: { clientWidth: size[0], clientHeight: size[1] } }),
  };
  const all = { activity: 'idle', askMode: 'review', tablePlayback: false, ...state };
  return new Function('document', 'state', 'inChat', 'mascotUidSeq', 'isGuided', 'longFits',
    `${ORBS_TABLE_JS}; return { orbsFit, orbsSnug, orbsChanged, fitOrbs, buildOrbSvg, orbKind, RIM_SEATS, ORB_STEPS };`)(document, all, () => chat, 1, () => guided, () => chat && size[0] >= 1180);
}

test('the table is on the page, and the page still reads as one script', () => {
  assert.ok(page.includes(ORBS_TABLE_CSS.trim().slice(0, 200)));
  assert.ok(page.includes('function dressTable(orbs, numbers, places)'));
  assert.doesNotMatch(ORBS_TABLE_CSS, /@@/);
  const scripts = [...page.matchAll(/<script(?![^>]*(?:json|src=))[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(scripts.length > 0);
  for (const script of scripts) assert.doesNotThrow(() => new Function(script));
});

test('every rule for the table stays on the one-screen page', () => {
  const rules = ORBS_TABLE_CSS.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{(?:[^{}]+\{[^{}]*\})+\}/g, '');
  const selectors = [...rules.matchAll(/([^{}]+)\{[^{}]*\}/g)].map((m) => m[1].trim());
  assert.ok(selectors.length > 40);
  assert.deepEqual(selectors.filter((s) => !s.startsWith('.one-screen')), []);
});

test('there are always seven seats, the Lead at the head, and as many on the right as on the left', () => {
  const { RIM_SEATS } = table();
  assert.equal(new Set(RIM_SEATS).size, 7);
  assert.equal(RIM_SEATS[0], 'top');
  assert.equal(RIM_SEATS.filter((at) => at.includes('right')).length, 3);
  assert.equal(RIM_SEATS.filter((at) => at.includes('left')).length, 3);
});

test('a member sits where someone pressed, nobody else moves, and only the next free seat says so in words', () => {
  const slots = Array.from({ length: 7 }, () => {
    const on = new Set();
    return { on, dataset: {}, style: { setProperty() {} }, classList: { contains: (name) => on.has(name), toggle: (name, want) => { if (want) on.add(name); else on.delete(name); } } };
  });
  const stage = { dataset: {}, classList: { remove() {}, toggle() {} }, parentElement: { clientWidth: 1100, clientHeight: 600 }, querySelector: () => null };
  const document = {
    body: { classList: { contains: () => true } }, querySelector: () => null,
    getElementById: (id) => slots[Number(id.match(/^tableChairSlot(\d)$/)?.[1])] || stage,
  };
  const code = ORBS_TABLE_JS.replace('function placeOrbs() {', 'function placeOrbs() { return;');
  const { dressTable } = new Function('document', 'state', 'isGuided', 'longFits', `${code}; return { dressTable };`)(document, { seats: [] }, () => false, () => false);
  // Seats 1, 2 and 7 are taken: the slots hold the members first, then the free seats in order
  dressTable(true, [1, 2, 7, 3, 4, 5, 6], 3);
  assert.deepEqual(slots.map((s) => s.dataset.at), ['top', 'high right', 'low left', 'high left', 'under right', 'under left', 'low right']);
  assert.deepEqual(slots.map((s) => s.on.has('next')), [false, false, false, true, false, false, false]);
  assert.equal(stage.dataset.low, 'seat', 'the words of a member at the lower edge get their room');
  slots[2].on.add('resting');
  dressTable(true, [1, 2, 7, 3, 4, 5, 6], 3);
  assert.equal(stage.dataset.low, '', 'someone who is not asked for ideas needs none');
  dressTable(false, [1, 2, 3, 4, 5, 6, 7], 3);
  assert.ok(slots.every((s) => !s.on.has('on-rim') && !s.dataset.at), 'the cards have no seats on a rim');
});

test('the table shows where there is room for it, and the cards everywhere else', () => {
  assert.equal(table().orbsFit(), true);
  assert.equal(table({ size: [375, 640] }).orbsFit(), true, 'portrait glass table');
  assert.equal(table({ size: [1100, 400] }).orbsFit(), false, 'a low window');
  assert.equal(table({ chat: true }).orbsFit(), false, 'talking with the Lead');
  assert.equal(table({ body: [] }).orbsFit(), false, 'the card inside another app');
});

test('between two open sides the table gets narrower and stays a table', () => {
  const both = table({ size: [831, 608] });
  assert.equal(both.orbsFit(), true, 'both sides open in a window of 1396');
  assert.equal(both.orbsSnug(), true);
  assert.equal(table({ size: [744, 553] }).orbsFit(), true, 'both sides open in a window of 1280');
  assert.equal(table({ size: [1061, 608] }).orbsSnug(), false, 'one side open');
  assert.equal(table({ size: [700, 608] }).orbsFit(), true, 'compact labels beside chat');
  const view = (...on) => ({ classList: { contains: (name) => on.includes(name) } });
  assert.equal(both.orbsChanged(view('orbs')), true, 'a side opened, so it is drawn again');
  assert.equal(both.orbsChanged(view('orbs', 'snug')), false);
});

test('a gauge shows the limit people work against, yellow from half and red under 30%', () => {
  const tone = new Function(page.match(/function fuelTone\(left\) \{[\s\S]*?\n\}/)[0] + '; return fuelTone;')();
  assert.deepEqual([100, 51, 50, 30, 29, 0].map(tone), ['', '', 'warn', 'warn', 'low', 'low']);
  assert.match(page, /const limit = pq && workLimit\(pq\);\n  if \(limit\) limitRow\(limit\.name, limit\.left\);/);
  assert.match(page, /\.fuel-row \{ display:grid; grid-template-columns:36px minmax\(56px,1fr\) auto/, 'name, bar and number');
  assert.ok(page.includes('0 0/10% 100% repeat-x'), 'in ten parts');
  assert.doesNotMatch(ORBS_TABLE_CSS, /fuel/, 'and none of it at the seats');
});

test('a badge stands still at rest, moves like a voice while its member works, and is quiet and grey at a limit', () => {
  const on = new Set();
  const heard = {};
  let later;
  const parts = new Function('document', 'window', 'state', 'performance', 'setTimeout', 'clearTimeout', `${ORBS_TABLE_JS}; return { voiceAt, restOrbs };`)(
    { body: { classList: { contains: (c) => on.has(c), add: (c) => on.add(c), remove: (c) => on.delete(c) } } }, { addEventListener: (name, act) => { heard[name] = act; } }, {}, { now: () => 65_430 }, (act) => { later = act; }, () => {});
  assert.equal(parts.voiceAt(2), '--at:-65.43s;--seat:2', 'it starts where the clock is, so a table that is drawn again does not jump');

  parts.restOrbs();
  assert.equal(on.has('orbs-rest'), false);
  later();
  assert.equal(on.has('orbs-rest'), true, 'nobody touched the page for a while');
  heard.pointermove();
  assert.equal(on.has('orbs-rest'), false, 'the first touch wakes it');

  const css = BADGE_CSS + ORBS_TABLE_CSS;
  const moving = css.split('\n').filter((line) => line.includes('animation:voiceWave'));
  assert.equal(moving.length, 1);
  assert.match(moving[0], /^:is\(body,\.one-screen\) \.speaking \.voice-bar\{/, 'only a member who works moves');
  assert.match(moving[0], /var\(--seat,0\)/, 'and no two in step');
  assert.match(css, /\.cooldown \.orb\{--orb-shine:saturate\(\.1\)/);
  assert.match(css, /\.cooldown \.voice-bar\{transform:scaleY\(\.26\)/);
  assert.doesNotMatch(css.match(/@keyframes orbHalo\{.*/)[0], /scale/, 'the ring lights up and dims, it does not grow');
  assert.doesNotMatch(css, /\.table-chair[^{}]*::before/, 'no halo behind a member');
  assert.match(css, /calm-mode :is\([^)]*\.voice-bar/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.one-screen :is\([^)]*\.voice-bar/);
});

test("in an editor's side panel the members stand free too, and none of it reaches the app", () => {
  assert.match(PANEL_SEATS_CSS, /\.table-chair\.occupied\{[^}]*border:0;[^}]*background:none;box-shadow:none/);
  assert.match(PANEL_SEATS_CSS, /#vacantChairs \.vacant\{[^}]*border:0;background:none/);
  // One row with the Lead in the middle, then the chamber
  const order = (seat) => Number(PANEL_SEATS_CSS.match(new RegExp('#councilTableStage \\.' + seat + '\\{order:(\\d+)'))[1]);
  assert.deepEqual([6, 4, 2, 0, 1, 3, 5].map((seat) => order('table-slot-' + seat)), [1, 2, 3, 4, 5, 6, 7]);
  assert.ok(order('table-center-surface') > 12);
  const rules = PANEL_SEATS_CSS.replace(/\/\*[^]*?\*\//g, '').replace(/@(container|media)[^{]*\{/g, '').split('}').map((rule) => rule.trim()).filter(Boolean);
  assert.deepEqual(rules.filter((rule) => !rule.startsWith('body[data-surface="companion"]')), []);
});

test('nobody at the table has bigger words than the Lead', () => {
  const size = (rule) => [...ORBS_TABLE_CSS.matchAll(rule)].map((m) => Number(m[1]));
  const lead = size(/\.on-rim\[data-side="lead"\] \.chair-name\{font-size:([\d.]+)px/g);
  const others = size(/#councilTableStage \.on-rim \.chair-name\{(?:[^}]*;)?font-size:([\d.]+)px/g);
  assert.deepEqual([lead.length, others.length], [3, 2], 'an ordinary window, a big one, and the Lead in a very low one');
  assert.ok(lead[0] > others[0] && lead[1] > others[1] && lead[2] > others[0], `${lead} against ${others}`);
});

test('the right side shows every seat before there is an answer, and one button opens and closes it', () => {
  const made = () => {
    const parts = {};
    return { parts, children: [], attrs: {}, classList: { contains: () => true }, setAttribute(k, v) { this.attrs[k] = v; }, append(...c) { this.children.push(...c); }, appendChild(c) { this.children.push(c); }, querySelector: (tag) => (parts[tag] ??= {}) };
  };
  const button = made();
  const opened = [];
  const state = { activity: 'idle', providers: { claude: { usualModel: 'opus' } },
    seats: [{ provider: 'claude', model: 'claude-cli', chair: 1 }, { provider: 'openrouter', model: 'moonshotai/kimi-k3', roleLens: 'security', reasoningEffort: 'high', chair: 4 }] };
  const { drawSeatSetup, wordInspectorButton } = new Function('document', 'state', 'chairNumbers', 'formatChairLabels', 'planLeft', 'planLeftWords', 'onPlan', 'chooseChair', 'getWorkspaceChronicleRuns', 'openHistoricalRun', 'mascotUidSeq',
    `${ORBS_TABLE_JS}; return { drawSeatSetup, wordInspectorButton };`)({ createElement: made, getElementById: () => button }, state, (seats) => seats.map((s) => s.chair),
    (s) => ({ providerLabel: s.provider }), (s) => s.provider === 'claude', () => '5h 92% left · Weekly 71% left', (s) => s.provider === 'claude', (i) => opened.push(i), () => [{ runId: 'r1', doFirst: 'Add a limit' }], (id) => opened.push(id), 1);
  const box = made();
  drawSeatSetup(box);
  const words = (row) => ['strong', 'em', 'code', 'small'].map((tag) => row.parts[tag].textContent);
  assert.deepEqual(words(box.children[0]), ['claude', 'Orchestrator', 'claude-cli → opus', 'effort medium · 5h 92% left · Weekly 71% left']);
  assert.deepEqual(words(box.children[1]), ['openrouter', 'Seat 4', 'moonshotai/kimi-k3', 'lens security · effort high · API key']);
  box.children[1].onclick();
  box.children[2].children[1].onclick();
  assert.deepEqual(opened, [1, 'r1'], 'a seat opens its settings, and the last review is one press away');

  state.activity = 'reviewing';
  state.liveProgress = { seats: [{ status: 'complete' }, { status: 'running' }] };
  const live = made();
  drawSeatSetup(live);
  assert.deepEqual(live.children.map((row) => row.parts.em.textContent), ['Answered', 'Answering…']);

  wordInspectorButton(true);
  assert.deepEqual([button.attrs['aria-expanded'], button.parts.span.textContent], ['true', 'Close']);
  wordInspectorButton(false);
  assert.deepEqual([button.attrs['aria-expanded'], button.parts.span.textContent], ['false', 'Inspector']);
});

test('a table that is too full draws in first, and only then makes way for the cards', () => {
  const view = () => {
    const on = new Set();
    const more = [];
    return { on, more, clientHeight: 600, style: { setProperty: (_, value) => more.push(value) }, classList: { add: (name) => on.add(name), contains: (name) => on.has(name), remove: (...names) => names.forEach((name) => on.delete(name)) } };
  };
  const fits = table();
  const some = view();
  assert.equal(fits.fitOrbs(some, () => (some.on.size < 2 ? -1 : 40)), true);
  assert.deepEqual([...some.on], ['orb-1', 'orb-2']);
  assert.deepEqual(some.more, ['0px'], 'it only grows when nothing had to be drawn in');
  const roomy = view();
  fits.fitOrbs(roomy, () => 100);
  assert.deepEqual(roomy.more, ['0px', '62px'], 'a table with room to spare grows into it');
  assert.equal(fits.orbsFit(), true);

  const never = view();
  assert.equal(fits.fitOrbs(never, () => -1), false);
  assert.equal(never.on.size, 0, 'the cards start clean');
  assert.equal(fits.orbsFit(), false, 'it does not try again while nothing changed');
});

test('only the Lead has the gold ring, whichever AI it is, and every AI has a voice of its own', () => {
  const { buildOrbSvg, orbKind } = table();
  const face = (...who) => buildOrbSvg(...who).match(/ orb-([a-z]+)/)[1];
  const voice = (...who) => [...buildOrbSvg(...who).matchAll(/class="voice-bar"[^>]* height="(\d+)"/g)].map((m) => m[1]).join();
  const all = ['claude', 'codex', 'gemini', 'openrouter', 'cursor', 'something new'];
  assert.deepEqual(['claude', 'codex', 'openrouter'].map((who) => face(who, 'high', '', 'architect', true)), ['lead', 'lead', 'lead']);
  assert.deepEqual(all.map((who) => face(who, 'medium', '', '', false)), ['claude', 'codex', 'gemini', 'openrouter', 'cursor', 'other']);
  assert.equal(new Set(all.map((who) => voice(who, 'medium', '', '', false))).size, 6, 'told apart without color too');
  assert.equal(new Set(all.map((who) => buildOrbSvg(who, 'medium', '', '', false).match(/--voice:(#\w+)/)[1])).size, 6);
  assert.equal(voice('codex', 'high', '', '', true), voice('codex', 'low', '', '', false), 'a Lead keeps the voice of its AI');
  assert.match(BADGE_CSS, /\.orb-lead \.voice-body\{stroke:var\(--badge-lead\)/);
  assert.match(BADGE_CSS, /:not\(\.dark\) \.orb\{--badge:#fff/, 'light on a light table');
  assert.ok(!page.includes('data:image/webp'), 'drawn, not a picture');
  assert.deepEqual(['claude', 'openai', 'gemini', 'openrouter', 'something new', undefined].map(orbKind), ['claude', 'codex', 'gemini', 'openrouter', 'other', 'other']);
});

test('while the left side is closed, its button lights up for what waits there and moves once for something new', () => {
  const code = page.slice(page.indexOf('let seenThere = null;'), page.indexOf('function waitingFirst('));
  const els = {};
  const el = (id) => (els[id] ??= { on: new Set(), open: 'false', getAttribute() { return this.open; }, setAttribute() {}, classList: { toggle(name, want) { if (want) els[id].on.add(name); else els[id].on.delete(name); } } });
  const state = {};
  const word = new Function('document', 'state', 'standaloneCfg', 'say', 'allOpen', 'doneIn', `${code}; return wordRailButton;`)(
    { getElementById: el }, state, {}, (dev, plain) => plain, () => [], (s) => s.done);
  const lit = () => { word(); return [...els.railToggleBtn.on].sort(); };
  assert.deepEqual(lit(), [], 'nothing is known yet');
  state.left = { waiting: [], sessions: [{ done: [] }] };
  assert.deepEqual(lit(), [], 'nothing there');
  state.left = { waiting: [{ runId: 'a' }], sessions: [{ done: [] }] };
  assert.deepEqual(lit(), ['lit', 'news'], 'something came in');
  els.railToggleBtn.open = 'true';
  assert.deepEqual(lit(), [], 'someone is looking at it');
  els.railToggleBtn.open = 'false';
  assert.deepEqual(lit(), ['lit'], 'still waiting, but no longer new');
  state.left = { waiting: [], sessions: [{ done: [{ hash: '1234567' }] }] };
  assert.deepEqual(lit(), ['news'], 'something got done');
});

test('what someone needs is at the table: both numbers, the Lead, the cost and one way to add a member', () => {
  // While members answer nothing can be asked, so the button for it may make room then
  const hidden = ORBS_TABLE_CSS.split('}').filter((rule) => /display:\s*none|visibility:\s*hidden/.test(rule) && !/\.live #copyPrompt\{/.test(rule)
    // A side pane shows the cost before a question is asked. While members answer, and beside an answer, the height is for those
    && !/\.sidebar-table:has\(#councilTableStage\.live,#tablePlaybackCard:not\(\.hidden\)\)>\.meta-row\{/.test(rule) && !/#copyPrompt \.ico\{/.test(rule)).join('\n');
  assert.doesNotMatch(hidden, /#askLeadBtn|#copyPrompt|#estMeta|\.meta-row|\.orb-left|\.fuel-pct/);
  assert.match(page, /id="askLeadBtn"/);
  assert.match(page, /id="ctxGoalBtn"/);
  assert.match(page, /getElementById\('ctxGoalBtn'\)\.onclick/);
  assert.doesNotMatch(page, /Edit layout|STADIUM_LAYOUTS/, 'nobody has to drag seats around');
});

test('switching between a chat sidebar and wide table reuses the seven seats', () => {
  const classes = new Set(['orbs','snug']);
  const view = { classList: { contains: c => classes.has(c) } };
  const narrow = table({ size: [442, 710] });
  assert.ok(narrow.orbsFit());
  assert.ok(narrow.orbsChanged(view));
  classes.add('sidebar-table');
  assert.equal(narrow.orbsChanged(view), false);
  assert.ok(table({ size: [800, 710] }).orbsChanged(view));
  assert.equal(table({ size: [280, 630] }).orbsFit(), true, 'the narrowest side pane has the same table');
  assert.equal(table({ size: [250, 640] }).orbsFit(), false);
  assert.equal(table({ size: [442, 420] }).orbsFit(), false);
  assert.equal(table({ size: [320, 600] }).orbsFit(), true);
});

test('both switches stand in the bar under the header, and in the menu of a side pane, on every page but the very first screens', () => {
  const code = page.slice(page.indexOf('function dockViewSwitch()'), page.indexOf('new MutationObserver(dockViewSwitch)'));
  const header = {}, home = { after(el) { el.parentElement = header; el.previousSibling = home; } };
  const box = () => ({ append(el) { el.parentElement = this; el.previousSibling = null; }, prepend(el) { el.parentElement = this; } });
  const bar = box(), menu = box(), pane = { matches: false }, control = { parentElement: header, previousSibling: home };
  const does = { parentElement: bar, after(el) { el.parentElement = this.parentElement; el.previousSibling = this; } };
  let first = true;
  const sync = new Function('document', 'pageBar', 'viewSwitch', 'viewHome', 'pageDoes', 'headerMenu', 'sidePane', code + ';return dockViewSwitch')({ body: { matches: () => first } }, bar, control, home, does, menu, pane);
  sync();
  assert.equal(control.parentElement, header);
  first = false;
  sync();
  assert.equal(control.parentElement, bar);
  pane.matches = true;
  sync();
  assert.equal(control.parentElement, menu, 'a side pane has them in the menu');
  assert.equal(does.parentElement, menu);
  pane.matches = false;
  sync();
  assert.equal(control.parentElement, bar);
  assert.equal(does.parentElement, bar);
  first = true;
  sync();
  assert.equal(control.parentElement, header);
  assert.ok(ORBS_TABLE_CSS.includes('.on-rim:not(.next,[data-side="below"])'));
});

test('a thin line leads from each label to its seat, and leaves vacant seats clickable', () => {
  assert.ok(ORBS_TABLE_CSS.includes('.occupied:not(.free-place) .orb-words::after'));
  assert.ok(ORBS_TABLE_CSS.includes('background:var(--table-wire);pointer-events:none'));
  for (const edge of ['left','right','below','lead']) {
    assert.ok(ORBS_TABLE_CSS.includes('[data-side="'+edge+'"] .occupied .orb-words::after'));
  }
});

test('a narrow window keeps its first screen readable, its + menu whole and what is left per plan in sight', () => {
  assert.match(page, /\.no-table #viewStart\.orbs\.sidebar-table #leadRow \.work-start\{width:min\(330px,calc\(100% - 130px\)\)\}/);
  assert.match(page, /\.sidebar-table #councilTableStage #composerCard #contextMenu\{left:0;right:auto;max-width:none\}/, 'the menu is not as narrow as its button');
  assert.match(page, /\.plan-chip :is\(\.word,\.more\),\.plan-row\[data-count="4"\] \.plan-chip \.name/, 'the row with the numbers gets shorter, and stays');
});

test('a side pane keeps its height for what is said: the switches are in the menu, and the box has the same few tools in a chat', () => {
  assert.match(page, /\.sidebar-table \.playback-body\{height:calc\([^}]*var\(--more,0px\)\)\}/, 'the answer grows into the height that is left');
  assert.match(page, /\.chatting #councilTableStage #composerCard #copyPrompt\{[^}]*justify-self:center/);
  assert.match(page, /\.sidebar-table \.table-slot\.on-rim:not\(\.resting\):has\(\.vacant\)\{transition:opacity/, 'a free place does not slide across the answer');
  assert.match(page, /\.chatting #composerCard #askLeadText\{position:absolute;[^}]*clip-path:inset\(50%\)\}/, 'the arrow still says its name to a screen reader');
  assert.match(page, /@media \(max-width:480px\)\{\s*body\.one-screen header\.topbar\{/, 'the motto has a line of its own, so it is never cut off');
});

test('a lower window keeps the table for the answer: the Lead takes fewer lines and the answer scrolls sooner', () => {
  assert.match(page, /:is\(\.orb-1,\.orb-2,\.orb-3\) #councilTableStage \[data-side="lead"\] \.orb-who\{flex-flow:row wrap/);
  assert.match(page, /\.orb-2 \.playback-action\{max-height:7em\}/);
  assert.match(page, /\.orb-3 \.playback-action\{max-height:5\.6em\}/);
});

test('Ideas has no button for how deep a review goes', () => {
  assert.match(page, /#viewStart\.ideas-mode :is\(\.ctx-wrap,#depthSelect,\.depth-trigger,/);
});
