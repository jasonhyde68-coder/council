import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  linkIdeaArtifact,
  loadShiplist,
  recordIdeaCheckIn,
  upsertShiplistItem,
} from '../src/shiplist.mjs';
import { sortWork } from '../src/left-to-do.mjs';
import { HOW_TO } from '../src/how-to.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { checkInDue } from '../src/your-work.mjs';
import { runInNewContext } from 'node:vm';
import { appWith } from './helpers/stand-ins.mjs';
import { git } from './helpers/work-project.mjs';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-idea-app-')));
Object.assign(process.env, { COUNCIL_HOME: path.join(own, 'home'), COUNCIL_RUNS_DIR: path.join(own, 'runs') });
after(() => fs.rmSync(own, { recursive: true, force: true }));

function makeTmpHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'council-idea-path-'));
}

test('upsertShiplistItem preserves existing stage when stage is omitted', () => {
  const home = makeTmpHome();
  const repo = path.join(home, 'repo');
  fs.mkdirSync(repo, { recursive: true });
  try {
    const created = upsertShiplistItem({
      repoPath: repo,
      title: 'Plain summaries',
      originalIntent: 'People should not have to read jargon.',
      stage: 'authorized',
      councilHome: home,
    });
    assert.equal(created.stage, 'authorized');

    // Updating without passing stage must NOT reset stage to "observed"
    const updated = upsertShiplistItem({
      repoPath: repo,
      id: created.id,
      nextAction: 'Review diff',
      councilHome: home,
    });
    assert.equal(updated.stage, 'authorized');
    assert.equal(updated.nextAction, 'Review diff');
    assert.equal(updated.originalIntent, 'People should not have to read jargon.');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('full idea path: Lead chat -> Council answer -> approved -> kept -> Not quite -> back to Lead without losing first words', () => {
  const home = makeTmpHome();
  const repo = path.join(home, 'repo');
  fs.mkdirSync(repo, { recursive: true });
  try {
    // 1. First thought (Spark)
    const goal = upsertShiplistItem({
      repoPath: repo,
      title: 'Plain answers',
      originalIntent: 'People should not have to read jargon to know what Council decided.',
      councilHome: home,
    });
    assert.equal(goal.stage, 'observed');

    // 2. Shaped in Lead chat + revised wording (originalIntent stays immutable)
    const shaped = linkIdeaArtifact({
      repoPath: repo,
      goalId: goal.id,
      chatId: 'chat-1',
      revision: 'Add Guided mode with plain words and one clear next step.',
      councilHome: home,
    });
    assert.equal(shaped.originalIntent, 'People should not have to read jargon to know what Council decided.');
    assert.equal(shaped.revisions.length, 1);
    assert.deepEqual(shaped.chatIds, ['chat-1']);

    // 3. Challenged by Council
    const challenged = linkIdeaArtifact({
      repoPath: repo,
      goalId: goal.id,
      runId: 'run-1',
      stage: 'proposed',
      nextAction: 'Implement Guided mode toggle',
      councilHome: home,
    });
    assert.equal(challenged.stage, 'proposed');
    assert.deepEqual(challenged.runIds, ['run-1']);

    // 4. Approved & Kept (performed)
    linkIdeaArtifact({ repoPath: repo, goalId: goal.id, stage: 'authorized', councilHome: home });
    const kept = linkIdeaArtifact({
      repoPath: repo,
      goalId: goal.id,
      stage: 'performed',
      work: { runId: 'run-1', branch: 'council/guided', commit: 'abc1234', keptAt: '2026-12-26T10:00:00.000Z' },
      note: 'Kept Guided mode changes',
      councilHome: home,
    });
    assert.equal(kept.stage, 'performed');
    assert.equal(kept.work.branch, 'council/guided');

    // 5. left-to-do exposes kept goal in checkIns (separate from waiting, which hides performed goals)
    const sorted = sortWork({ goals: loadShiplist(repo, home).items });
    assert.equal(sorted.waiting.filter((w) => w.goalId === goal.id).length, 0);
    assert.equal(sorted.checkIns.length, 1);
    assert.equal(sorted.checkIns[0].goalId, goal.id);

    // 6. User answers "Not quite" -> returns to observed cleanly in stageHistory, keeps originalIntent & links
    const refined = recordIdeaCheckIn({
      repoPath: repo,
      goalId: goal.id,
      answer: 'not_quite',
      note: 'Answers still cut off on phone',
      councilHome: home,
    });
    assert.equal(refined.stage, 'observed');
    assert.equal(refined.originalIntent, 'People should not have to read jargon to know what Council decided.');
    assert.equal(refined.revisions.length, 2);
    assert.equal(refined.revisions[1].text, 'Answers still cut off on phone');
    assert.ok(refined.stageHistory.some((h) => h.stage === 'performed'));
    assert.equal(refined.stageHistory.at(-1).stage, 'observed');
    assert.deepEqual(refined.chatIds, ['chat-1']);
    assert.deepEqual(refined.runIds, ['run-1']);

    // Once answered, checkIn no longer re-appears
    const afterSort = sortWork({ goals: loadShiplist(repo, home).items });
    assert.equal(afterSort.checkIns.length, 0);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('verified check-in records user own words as evidence (never claims Council proved it), and dismissed check-in never asks again', () => {
  const home = makeTmpHome();
  const repo = path.join(home, 'repo');
  fs.mkdirSync(repo, { recursive: true });
  try {
    const g1 = upsertShiplistItem({ repoPath: repo, title: 'Ship A', originalIntent: 'Make A fast', stage: 'performed', councilHome: home });
    assert.equal(sortWork({ goals: loadShiplist(repo, home).items }).checkIns.length, 0, 'ticked off by hand is not work that was kept');
    const g2 = upsertShiplistItem({ repoPath: repo, title: 'Ship B', originalIntent: 'Make B clear', stage: 'performed', councilHome: home });

    const yes = recordIdeaCheckIn({ repoPath: repo, goalId: g1.id, answer: 'yes', note: 'Users finished in 30s', councilHome: home });
    assert.equal(yes.stage, 'verified');
    assert.ok(yes.evidence.some((e) => e.includes('User confirmed') && e.includes('Users finished in 30s')));
    assert.ok(!yes.evidence.some((e) => /council proved/i.test(e)));

    linkIdeaArtifact({ repoPath: repo, goalId: g2.id, work: { runId: 'run-2', keptAt: '2026-12-26T10:00:00.000Z' }, councilHome: home });
    assert.equal(sortWork({ goals: loadShiplist(repo, home).items }).checkIns.length, 1);
    recordIdeaCheckIn({ repoPath: repo, goalId: g2.id, dismissed: true, councilHome: home });
    const sorted = sortWork({ goals: loadShiplist(repo, home).items });
    assert.equal(sorted.checkIns.length, 0, 'dismissed check-in is never asked again');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('how-to explains following an idea from first thought to real use', () => {
  const entry = HOW_TO.find((h) => h.id === 'idea_path');
  assert.ok(entry, 'HOW_TO includes idea_path');
  assert.match(entry.say.join(' '), /first words/i);
});

test('one-screen Idea page renders first words, stage strip, linked trail, and forwards goal_id', () => {
  const html = renderInteractiveFlightCard({ detailLevel: 'plain', snapshot: { repoName: 'council', branch: 'main', repoPath: process.cwd() } }, {}, []);
  assert.ok(html.includes('function openIdeaPath('));
  assert.ok(html.includes('function renderIdeaPage('));
  assert.ok(html.includes("ideaView.id = 'viewIdea'"));
  assert.ok(html.includes('goal_id: state.activeGoalId || undefined'));
});

function shop(name) {
  const repo = path.join(own, name);
  fs.mkdirSync(repo, { recursive: true });
  git(repo, 'init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Test'], ['user.email', 'test@council.local'], ['core.autocrlf', 'false']]) git(repo, 'config', k, v);
  fs.writeFileSync(path.join(repo, 'price.txt'), '5\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'start');
  return repo;
}
const SEATS = [{ provider: 'claude', model: 'claude-cli:claude-sonnet-5-6' }, { provider: 'codex', model: 'codex-cli' }];
/** What someone does on the page, sent the way the page sends it. */
async function path_(t, name) {
  const repo = shop(name);
  let price = 5;
  const app = await appWith(t, { repo, home: process.env.COUNCIL_HOME, say: { work: (cwd) => { fs.writeFileSync(path.join(cwd, 'price.txt'), `${++price} EUR\n`); } } });
  const goal = async (id) => (await app.call('council_shiplist', { op: 'get', goal_id: id })).item;
  const askCouncil = (args) => app.call('council_ask', { question: 'How should the price look?', seats: SEATS, ...args }).then((r) => r.review);
  const approve = async (review, more = {}) => {
    const out = await app.call('council_authorize_next_action', { run_id: review.runId, action_type: 'do_work', worker_id: review.decisionBrief.nextAction.worker?.id, ...more });
    assert.equal(out.work?.status, 'working', JSON.stringify(out).slice(0, 400));
    return out;
  };
  const finished = async (runId) => {
    for (let i = 0; i < 200; i++) {
      const { work } = await app.call('council_work_status', { run_id: runId });
      if (work.status !== 'working') return work;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('the work never finished');
  };
  const finish = (runId, choice, visit) => app.call('council_finish_work', { run_id: runId, choice, visit });
  return { ...app, repo, goal, askCouncil, approve, finished, finish };
}

test('an idea goes from a chat to real use through the app itself, and every stage is one that happened', async (t) => {
  const { call, repo, goal, askCouncil, approve, finished, finish, sent } = await path_(t, 'whole');

  // Said to the Lead, and saved from that chat
  const { chat } = await call('council_lead', { question: 'People ask what the price is in.', seats: SEATS });
  const { item } = await call('council_shiplist', { op: 'upsert', title: chat.turns[0].next, originalIntent: chat.turns[0].ask, chat_id: chat.id });
  assert.deepEqual([item.stage, item.chatIds, item.originalIntent], ['observed', [chat.id], 'People ask what the price is in.'], 'the chat it came from stays with it');

  // Asked about from its page
  const first = await askCouncil({ goal_id: item.id });
  assert.equal(first.notLinked, '');
  let g = await goal(item.id);
  assert.deepEqual([g.stage, g.runIds], ['proposed', [first.runId]]);
  assert.ok(sent.filter((s) => s.job === 'review').every((s) => s.text.includes('How should the price look?')));

  // Yes to the step, the work, and keeping it
  await approve(first);
  assert.equal((await goal(item.id)).stage, 'authorized', 'saying yes is written down');
  await finished(first.runId);
  assert.equal((await goal(item.id)).stage, 'authorized', 'finished work is not kept work');
  const kept = await finish(first.runId, 'keep', 'visit-1');
  assert.equal(kept.notLinked, '');
  assert.equal(fs.readFileSync(path.join(repo, 'price.txt'), 'utf8').trim(), '6 EUR');
  g = await goal(item.id);
  assert.deepEqual([g.stage, g.work.runId, g.work.visit], ['performed', first.runId, 'visit-1']);
  assert.deepEqual(g.stageHistory.map((h) => h.stage), ['observed', 'proposed', 'authorized', 'performed']);

  // Built and kept: the chat it came from does not call it still needed
  const { left } = await call('council_left');
  assert.ok(!left.needed.some((s) => s.chatId === chat.id), JSON.stringify(left.needed));

  // Asked about on a later visit, for as long as that visit lasts, and then never again
  const due = async (visit) => (await call('council_left')).left.checkIns.filter((c) => checkInDue(c, visit)).map((c) => c.goalId);
  assert.deepEqual(await due('visit-1'), [], 'not right after keeping it');
  assert.deepEqual(await due('visit-2'), [item.id]);
  await call('council_shiplist', { op: 'check_in', goal_id: item.id, asked: true, visit: 'visit-2' });
  assert.deepEqual(await due('visit-2'), [item.id], 'a refresh does not take it away');
  assert.deepEqual(await due('visit-3'), [], 'an ignored one does not come back');

  // Not quite: back to the start with the first words, round again, and asked once more about the new work
  const back = await call('council_shiplist', { op: 'check_in', goal_id: item.id, answer: 'not_quite', note: 'The sign is missing' });
  assert.deepEqual([back.item.stage, back.item.originalIntent, back.item.revisions.at(-1).text], ['observed', 'People ask what the price is in.', 'The sign is missing']);
  const again = await askCouncil({ goal_id: item.id, question: 'How do we add the sign?' });
  await approve(again);
  await finished(again.runId);
  await finish(again.runId, 'keep', 'visit-3');
  assert.deepEqual([await due('visit-3'), await due('visit-4')], [[], [item.id]], 'reworked work is asked about once again');

  const { item: done } = await call('council_shiplist', { op: 'check_in', goal_id: item.id, answer: 'yes' });
  assert.equal(done.stage, 'verified');
  assert.match(done.evidence.at(-1), /User confirmed/);
  assert.deepEqual(await due('visit-5'), []);
});

test('what follows from an answer stays with its idea, and thrown away work is not called approved', async (t) => {
  const { call, goal, askCouncil, approve, finished, finish, say } = await path_(t, 'follow');
  const { item } = await call('council_shiplist', { op: 'upsert', title: 'Prices in euros' });
  const { item: other } = await call('council_shiplist', { op: 'upsert', title: 'Another idea' });
  const first = await askCouncil({ goal_id: item.id });
  const followUp = await askCouncil({ parent_run_id: first.runId, context_summary: 'Before: show the price in euros.' });
  say.compare = { conflicts: [{ topic: 'Where the sign goes', settle_check: '', positions: [{ reviewer: 'Claude', stance: 'before' }, { reviewer: 'Codex', stance: 'after' }] }] };
  const divided = await askCouncil({ goal_id: item.id });
  const second = (await call('council_reconvene', { op: 'run', run_id: divided.runId, approved: true })).review;
  assert.equal(second.notLinked, '', 'a second round finds its idea too');
  assert.deepEqual((await goal(item.id)).runIds, [first.runId, followUp.runId, divided.runId, second.runId]);
  assert.deepEqual((await goal(other.id)).runIds, [], 'and no other idea gets it');

  await approve(first);
  await finished(first.runId);
  await finish(first.runId, 'discard', 'visit-1');
  const g = await goal(item.id);
  assert.deepEqual([g.stage, g.work, g.stageHistory.at(-1).note], ['proposed', null, 'The work was discarded']);

  // A plain question belongs to no idea, and one about a missing idea still gets its answer
  await askCouncil({});
  assert.equal((await goal(item.id)).runIds.length, 4);
  const lost = await askCouncil({ goal_id: 'ship-gone' });
  assert.ok(lost.doFirst);
  assert.match(lost.notLinked, /not in this project any more/);
  assert.equal((await call('council_open_run', { run_id: first.runId, goal_id: other.id })).review.runId, first.runId);
  assert.deepEqual((await goal(other.id)).runIds, [], 'opening an answer changes nothing');
});

test('no request can call an idea approved, built or confirmed when it was not', async (t) => {
  const { call, ask, goal } = await path_(t, 'proof');
  const { item } = await call('council_shiplist', { op: 'upsert', title: 'Prices in euros' });
  for (const stage of ['authorized', 'performed', 'verified']) {
    assert.match((await ask('council_shiplist', { op: 'link', goal_id: item.id, stage })).error, /only marked/);
  }
  await call('council_shiplist', { op: 'link', goal_id: item.id, note: 'x', work: { runId: 'made-up', keptAt: '2026-12-26T10:00:00.000Z' } });
  assert.deepEqual([(await goal(item.id)).stage, (await goal(item.id)).work], ['observed', null]);
  assert.throws(() => linkIdeaArtifact({ repoPath: path.join(own, 'proof'), goalId: item.id, stage: 'verified', councilHome: process.env.COUNCIL_HOME }), /without recorded evidence/);
  assert.match((await ask('council_shiplist', { op: 'upsert', title: 'x', chat_id: 'chat-nope' })).error, /not in this project/);

  // Ticked off by hand: done, and nobody claims it was built or kept
  const { left } = await call('council_left', { op: 'done', goal_id: item.id });
  assert.deepEqual([(await goal(item.id)).stage, left.checkIns], ['performed', []]);
});

const script = renderInteractiveFlightCard().split('<script>')[1].split('</script>')[0];
const slice = (from, to) => { const at = script.indexOf(from); assert.ok(at >= 0, from); return script.slice(at, script.indexOf(to, at)); };

test('the page shows only stages that happened, and does not call a ticked goal built', () => {
  const { stagesOf, stageWord } = runInNewContext(`${slice('const IDEA_STAGE_WORDS', 'function openIdeaPath(')}${slice('function stagesOf(', 'function renderIdeaPage(')}; ({ stagesOf, stageWord })`, { say: (dev, plain) => plain });
  const h = (...stages) => ({ stage: stages.at(-1), stageHistory: stages.map((stage) => ({ stage })) });
  assert.deepEqual([...stagesOf(h('observed', 'performed'))], ['observed', 'performed']);
  assert.deepEqual([...stagesOf(h('observed', 'proposed', 'authorized', 'performed', 'observed', 'proposed'))], ['observed', 'proposed'], 'an idea that came back starts over');
  assert.deepEqual([stageWord({}, 'performed'), stageWord({ work: {} }, 'performed'), stageWord({}, 'authorized')], ['Done', 'Built & kept', 'Approved']);
});

test('the page of an idea waits too, and never asks about work nobody kept', () => {
  const howItWent = runInNewContext(`${slice('function howItWent(', 'function renderIdeaPage(')}; howItWent`);
  const work = { keptAt: '2026-12-26T10:00:00.000Z', visit: 'visit-1' };
  const kept = { stage: 'performed', work };
  assert.deepEqual([howItWent(kept, 'visit-1'), howItWent(kept, 'visit-2'), howItWent({ stage: 'performed' }, 'visit-2'), howItWent({ stage: 'proposed', work }, 'visit-2')], ['later', 'now', '', '']);
  assert.deepEqual([howItWent({ ...kept, checkIn: { answeredAt: 'x' } }, 'visit-2'), howItWent({ ...kept, checkIn: { dismissed: true } }, 'visit-2')], ['', '']);
});

test('after a yes, the page with the work and its buttons comes up by itself', () => {
  const html = renderInteractiveFlightCard();
  assert.match(html, /activeRawSeatIdx, workNow\(\)\]\.join\(\)\);\n\s*pagedAreas\.at\(-1\)\.startAt = \(area\) => pageWith\(area, byId\('workBox'\)\)/);
  const pageWith = runInNewContext(`${slice('function pageWith(', '/** In Guided the Lead comes first')}; pageWith`, { pageStep: () => 800, Math });
  const area = { el: { scrollLeft: 0, getBoundingClientRect: () => ({ left: 220 }) } };
  assert.equal(pageWith(area, { getClientRects: () => [{ left: 1037 }] }), 1, 'the second page');
  assert.equal(pageWith(area, { getClientRects: () => [{ left: 237 }] }), 0);
  assert.equal(pageWith(area, { getClientRects: () => [] }), 0, 'no work yet');
});

test('a phone has one header row, and everything that left it is in the menu under its own name', () => {
  const html = renderInteractiveFlightCard();
  const phone = html.match(/@media \(max-width:640px\)\{\n\.one-screen header\.topbar\{[^]*?\n\}/)[0];
  assert.match(phone, /header\.topbar\{flex-wrap:nowrap/);
  assert.match(phone, /header\.topbar \.top-right\{display:none;position:absolute/, 'the rest is away until asked for');
  assert.match(phone, /header\.topbar:is\(\.menu-open,[^{]*\.top-right\{display:flex\}/);
  assert.match(phone, /\.header-brand\{flex:1 1 0;order:0/, 'the name sits in the row, not under it');
  const inside = html.slice(html.indexOf('<div class="top-right"'), html.indexOf('</header>'));
  for (const id of ['appPill', 'modeBadge', 'healthTogglePill', 'activityBtn', 'prefsBtn']) assert.ok(inside.includes('id="' + id + '"'), id);
  const setUp = slice('function setUpPhoneMenu()', 'function setUpLead()');
  assert.match(setUp, /if \(phone\.matches\) inside\.prepend\(\.\.\.where\); else byId\('railToggleBtn'\)\.after/, 'the project choice moves there and back');
  assert.match(setUp, /'Escape'\) show\(false\)/);
  assert.match(phone, /:has\(:is\(#healthTogglePill:is\(\.alert,\.warn\),#activityBadge:not\(\.hidden\)\)\) #phoneMenuBtn::before/, 'what needs attention still shows on the closed menu');
});

test('a visit survives a refresh, and ends with the window or after four quiet hours', () => {
  const store = new Map();
  const window_ = (now) => runInNewContext(`${slice('let visitHere = null;', 'function watchVisit(')}; thisVisit`, {
    Date: { now }, JSON, Math, sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
  });
  let clock = 1e12;
  const visit = window_(() => clock);
  const first = visit();
  clock += 3 * 3600e3;
  assert.equal(visit(true), first);
  assert.equal(window_(() => clock)(), first, 'a refresh');
  clock += 5 * 3600e3;
  assert.equal(visit(), first, 'only someone coming back starts a new one');
  const later = visit(true);
  assert.notEqual(later, first);
  store.clear();
  assert.notEqual(window_(() => clock)(), later, 'a new window');
});

test('a new question, another chat, another answer or another project leaves the idea behind', () => {
  const clears = (from, to) => assert.match(slice(from, to), /activeGoalId(?: = |: ?)''/, from);
  clears("document.getElementById('railNewBtn').onclick", '};');
  clears("e.key.toLowerCase() === 'n'", 'focus()');
  clears("document.getElementById('clearFollowUpBtn').onclick", '};');
  clears("document.getElementById('sessionWrapUpBtn')", '});');
  clears('async function restartCouncilPanel(', 'renderAll()');
  clears('const empty = {', '};');
  clears('function newChat(', 'renderAll()');
  assert.match(slice('function presentAnswer(', 'state.parentRunTitle'), /activeGoalId = state\.chat \? goalOfChat\(state\.chat\.id\) : state\.activeGoalId && openGoals\(\)\.some/, 'what was saved in the open chat stays, or an idea that is still open');
  const { opened } = runInNewContext(`${slice('const openGoals =', 'function newChat(')}; ({ opened: openChat })`, Object.assign(globalThis.__page = {}, {
    state: globalThis.__state = { activeGoalId: 'ship-1' }, callMcpTool: async () => ({ result: { structuredContent: { chat: { id: 'chat-2' } } } }), ideaFolder: () => ({}),
    setToast() {}, toggleRail() {}, renderAll() {}, document: { getElementById: () => ({ focus() {} }) },
  }));
  return opened('chat-2', true).then(() => { assert.equal(globalThis.__state.activeGoalId, 'ship-1', 'coming back after a refresh keeps it'); return opened('chat-2'); })
    .then(() => { assert.equal(globalThis.__state.activeGoalId, ''); return opened('chat-2', false, 'ship-1'); })
    .then(() => assert.equal(globalThis.__state.activeGoalId, 'ship-1', 'opened from the idea itself'))
    .finally(() => { delete globalThis.__page; delete globalThis.__state; });
});
