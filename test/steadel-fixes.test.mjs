import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { leftOutWords, listRecentRuns } from '../src/synthesizer.mjs';
import { appWith } from './helpers/stand-ins.mjs';
import { git, write } from './helpers/work-project.mjs';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-steadel-')));
Object.assign(process.env, { COUNCIL_HOME: path.join(own, 'home'), COUNCIL_RUNS_DIR: path.join(own, 'runs') });
after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));

const script = renderInteractiveFlightCard().split('<script>')[1].split('</script>')[0];
const slice = (from, to) => { const at = script.indexOf(from); assert.ok(at >= 0, from); return script.slice(at, script.indexOf(to, at)); };

/** A small project with notes that are out of date, and one saved version. */
function farm(name) {
  const repo = path.join(own, name);
  fs.mkdirSync(repo);
  write(repo, 'HANDOFF.md', '# Handoff\nNothing is built yet.\n');
  write(repo, 'barn.mjs', 'export const barn = 1;\n');
  git(repo, 'init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Test'], ['user.email', 'test@council.local'], ['core.autocrlf', 'false']]) git(repo, 'config', k, v);
  git(repo, 'add', '-A'); git(repo, 'commit', '-q', '-m', 'The barn is built');
  return repo;
}
const seats = [{ provider: 'claude', model: 'claude-cli' }, { provider: 'codex', model: 'codex-cli' }];
const finished = async (call, run_id) => { for (;;) { const { work } = await call('council_work_status', { run_id }); if (work?.status !== 'working') return work; await new Promise((r) => setTimeout(r, 60)); } };

test('a small change the Lead suggests is done with one press, and what comes of it belongs to the saved step', async (t) => {
  const repo = farm('press');
  let job;
  const say = { lead: { answer: 'The notes are behind. Write: "The barn is built."', next: 'Correct HANDOFF.md so it says the barn is built', can_do: true }, work: (cwd, prompt) => { job = prompt; write(cwd, 'HANDOFF.md', '# Handoff\nThe barn is built.\n'); return { changed: 'Your notes now say the barn is built.', decide: '' }; } };
  const { call, ask } = await appWith(t, { repo, home: path.join(own, 'press-home'), say });
  const { chat } = await call('council_lead', { question: 'Are my notes right?', seats, diff_mode: 'none', files: ['HANDOFF.md'] });
  const turn = chat.turns.at(-1);
  assert.equal(turn.worker.name, 'Claude Sonnet', 'who does it is known before saying yes');
  const { item } = await call('council_shiplist', { op: 'upsert', title: turn.next, originalIntent: turn.ask, chat_id: chat.id });

  const wrong = await call('council_lead', { op: 'do', chat_id: chat.id, at: turn.at, worker_id: 'opus', goal_id: item.id });
  assert.match(wrong.blocker, /^Claude Sonnet is the one who can do this now/, 'nobody else takes over unseen');
  const go = await call('council_lead', { op: 'do', chat_id: chat.id, at: turn.at, worker_id: 'sonnet', goal_id: item.id });
  assert.equal(go.chat.turns.at(-1).workRunId, go.runId);
  const again = await call('council_lead', { op: 'do', chat_id: chat.id, at: turn.at, worker_id: 'sonnet' });
  assert.equal(again.runId, undefined, 'pressing twice starts nothing twice');
  const work = await finished(call, go.runId);
  assert.equal(work.summary.changed, 'Your notes now say the barn is built.');
  assert.match(job, /THE STEP:\nCorrect HANDOFF\.md[^]*THE CHAT IT CAME FROM[^]*Lead: The notes are behind\. Write: "The barn is built\."[^]*The barn is built\n/);
  assert.equal(fs.readFileSync(path.join(repo, 'HANDOFF.md'), 'utf8').includes('Nothing is built'), true, 'their own file is untouched until they keep it');

  const { left } = await call('council_left', {});
  assert.deepEqual(left.waiting.map((w) => [w.runId, w.state]), [[go.runId, 'keep']], 'once, and not a second time as a goal');
  const { review } = await call('council_open_run', { run_id: go.runId });
  assert.deepEqual([review.fromLead, review.doFirst, review.respondedCount], [true, turn.next, 1]);
  const kept = await call('council_finish_work', { run_id: go.runId, choice: 'keep', visit: 'v1' });
  assert.match(fs.readFileSync(path.join(repo, 'HANDOFF.md'), 'utf8'), /The barn is built/);
  assert.deepEqual([kept.left.waiting, kept.left.checkIns.map((c) => c.title)], [[], [turn.next]], 'ticked off, and asked about once later');
  assert.match((await ask('council_lead', { op: 'do', chat_id: chat.id, at: 'made up', worker_id: 'sonnet' })).error, /cannot be started from here any more/);
});

test('the button is only there for a change to a project that can be copied', async (t) => {
  const repo = path.join(own, 'loose');
  fs.mkdirSync(repo); write(repo, 'a.md', 'Milk\n');
  const { call } = await appWith(t, { repo, home: path.join(own, 'loose-home'), say: { lead: { next: 'Correct a.md', can_do: true } } });
  assert.equal((await call('council_lead', { question: 'Check a.md', seats, diff_mode: 'none', files: ['a.md'] })).chat.turns[0].worker, undefined);
  assert.equal((await call('council_lead', { question: 'Which name?', seats, scope: 'general' })).chat.turns[0].worker, undefined);
});

test('the page says who agrees on the step, and only calls it a disagreement when it is about the step', () => {
  const state = { review: null };
  const { howSure } = runInNewContext(`${slice("function howSure(", "function renderGuidedGovernance(")}; ({ howSure })`, { state, say: (dev, plain) => plain });
  const split = { respondedCount: 2, conflicts: [{ topic: 'wording' }] };
  assert.equal(howSure({}, { ...split, decisionBrief: { againstStep: [] } }), 'Consensus decision \u00b7 both agree');
  assert.equal(howSure({}, { ...split, decisionBrief: { againstStep: ['Codex'] } }), 'Next step \u00b7 1 of 2 would do this');
  assert.equal(howSure({}, { ...split, respondedCount: 2, failures: [{}, {}], decisionBrief: { againstStep: [] } }), 'Consensus decision \u00b7 the 2 who answered agree', 'nobody who is missing counts as agreeing');
  assert.equal(howSure({ singleVoice: true }, { fromLead: true, respondedCount: 1 }), 'From your chat with your Lead');
  assert.equal(howSure({}, split), "They don't all agree", 'an answer from before says no more than it knows');
});

test('everyone behind the step, a detail open: the yes comes first, and asking again is still there', async (t) => {
  const repo = farm('agree');
  const positions = [{ reviewer: 'Reviewer A', stance: 'short' }, { reviewer: 'Reviewer B', stance: 'long' }];
  const say = { compare: { do_first: 'Correct HANDOFF.md.', step_by: 'member', against_step: [], step_from: [{ part: 'Correct HANDOFF.md', reviewers: ['Reviewer A', 'Reviewer B'] }], conflicts: [{ topic: 'How long it should be', positions }] } };
  const { call, sent } = await appWith(t, { repo, home: path.join(own, 'agree-home'), say });
  const { review } = await call('council_ask', { question: 'Correct my notes', seats, diff_mode: 'none', files: ['HANDOFF.md'], kept_back: [] });
  assert.deepEqual([review.decisionBrief.nextAction.type, review.decisionBrief.nextAction.askAgain, [...review.decisionBrief.againstStep]], ['do_work', true, []]);
  const looked = await call('council_preview', { question: 'What about the cows?', suggest: true, for_members: ['claude', 'codex'] });
  assert.deepEqual([looked.seen, looked.about, looked.suggested], [true, 0, ['HANDOFF.md']], 'each of them got it, so the next question has no window');
  const round = await call('council_authorize_next_action', { run_id: review.runId, action_type: 'reconvene' });
  assert.equal(round.review.influencedRound, 2);
  assert.match(sent.find((s) => s.job === 'compare').prompt, /that whole change, done completely[^]*"step_by"[^]*"against_step"/);

  say.compare = { do_first: 'Call the farmer.', step_by: 'person', against_step: [], conflicts: [] };
  const mine = (await call('council_ask', { question: 'Who feeds the cows?', seats })).review;
  assert.equal(mine.decisionBrief.nextAction.type, 'your_step');
  assert.equal((await call('council_left', {})).left.waiting.find((w) => w.runId === mine.runId).state, 'yours');
});

test('what finished work changed can be read before keeping it, without secrets', async (t) => {
  const repo = farm('read');
  const say = { lead: { next: 'Correct HANDOFF.md', can_do: true }, work: (cwd) => {
    write(cwd, 'HANDOFF.md', '# Handoff\nThe barn is built.\n');
    write(cwd, 'crème notes.md', 'password = "hunter2hunter2hunter2"\n');
    fs.rmSync(path.join(cwd, 'barn.mjs'));
  } };
  const { call, ask } = await appWith(t, { repo, home: path.join(own, 'read-home'), say });
  const { chat } = await call('council_lead', { question: 'Are my notes right?', seats, diff_mode: 'none', files: ['HANDOFF.md'] });
  const { runId } = await call('council_lead', { op: 'do', chat_id: chat.id, at: chat.turns[0].at, worker_id: 'sonnet' });
  await finished(call, runId);
  const { files } = await call('council_work_changes', { run_id: runId });
  assert.deepEqual(files.map((f) => [f.file, f.state, f.added, f.removed]).sort(), [['HANDOFF.md', 'changed', 1, 1], ['barn.mjs', 'gone', 0, 1], ['crème notes.md', 'new', 1, 0]]);
  assert.deepEqual(files.find((f) => f.file === 'HANDOFF.md').lines, [
    { kind: 'same', text: '# Handoff' }, { kind: 'removed', text: 'Nothing is built yet.' }, { kind: 'added', text: 'The barn is built.' }]);
  assert.doesNotMatch(JSON.stringify(files), /hunter2/);
  await call('council_finish_work', { run_id: runId, choice: 'discard', visit: 'v1' });
  assert.match((await ask('council_work_changes', { run_id: runId })).error, /no finished work/);
});

test('a file that did not go along is named, with the reason', () => {
  const m = { droppedFiles: ['src/big.mjs (~40000 tokens, over budget)', 'My (old) notes.md (~9000 tokens, over budget)'], excludedFiles: ['gone.md (not found)', '.env (secret or tool settings)'], diffLeftOut: ['page.css'] };
  assert.equal(leftOutWords(m), 'Members did not get src/big.mjs, My (old) notes.md, page.css: it was too much to send in one go. Members did not get gone.md: not found in the project.');
  assert.equal(leftOutWords({ droppedFiles: [], excludedFiles: [] }), '');
  assert.equal(leftOutWords(null), '');
});

test('a question for one member goes to that one only, also when two come from the same AI', () => {
  const state = { parentRunId: 'r1', seats: [{ provider: 'claude', model: 'claude-cli:sonnet' }, { provider: 'codex', model: 'codex-cli' }, { provider: 'claude', model: 'claude-cli:opus' }],
    review: { runId: 'r1', rawSeats: [{ id: 'claude-1', provider: 'Claude #1', model: 'claude-cli:sonnet' }, { id: 'codex-2', provider: 'Codex', model: 'codex-cli' }, { id: 'claude-3', provider: 'Claude #2', model: 'claude-cli:opus' }] } };
  const { whoIsAsked } = runInNewContext(`${slice('function whoIsAsked()', 'const askedSeats')}; ({ whoIsAsked })`, { state });
  const asked = (who, run = 'r1') => { state.onlyFor = who && { run, who }; return whoIsAsked().map((s) => s.model); };
  assert.deepEqual([...asked('Codex')], ['codex-cli']);
  assert.deepEqual([...asked('Claude #2')], ['claude-cli:opus']);
  assert.equal(asked('Claude #2', 'another answer').length, 3, 'only as long as it is about that answer');
  assert.equal(asked('Gemini').length, 3, 'someone who left the table cannot be asked');
  assert.equal(asked(null).length, 3);
});

test('a step from the chat is listed by what it does, not by the question before it', async (t) => {
  const repo = farm('named');
  const say = { lead: { next: 'Correct HANDOFF.md so it says the barn is built', can_do: true }, work: (cwd) => write(cwd, 'HANDOFF.md', '# Handoff\nThe barn is built.\n') };
  const { call } = await appWith(t, { repo, home: path.join(own, 'named-home'), say });
  const { chat } = await call('council_lead', { question: 'Are my notes right?', seats, diff_mode: 'none', files: ['HANDOFF.md'] });
  const { runId } = await call('council_lead', { op: 'do', chat_id: chat.id, at: chat.turns[0].at, worker_id: 'sonnet' });
  await finished(call, runId);
  const { review } = await call('council_open_run', { run_id: runId });
  assert.equal(review.question, 'Are my notes right?');
  const listed = listRecentRuns({ limit: 20 }).find((r) => r.runId === runId);
  assert.match(listed.title, /^Correct HANDOFF/);
});

test('an answer that comes in after they went on does not take their screen', () => {
  const toasts = [];
  const page = { state: { chat: null, chatAsk: '', objective: 'Something else', view: 'start' }, document: { getElementById: () => ({ value: 'Something else' }) }, setToast: (...a) => toasts.push(a), openChat: (id) => { page.opened = id; } };
  const { showLeadReply } = runInNewContext(`${slice('function showLeadReply(', '/** The step someone last saved')}; ({ showLeadReply })`, page);
  showLeadReply({ ok: true, result: { structuredContent: { chat: { id: 'chat-1' }, left: { waiting: [] } } } }, { question: 'Are my notes right?', chatId: '' }, true);
  assert.equal(page.state.chat, null);
  assert.equal(page.state.objective, 'Something else');
  toasts[0][1][1]();
  assert.equal(page.opened, 'chat-1');
});
