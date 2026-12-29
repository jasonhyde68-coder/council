import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DESIGN_GUIDE, designGuideFor, soundsLikeDesign, withGuide } from '../src/design-taste.mjs';
import { buildContextPacket, formatPreviewManifest } from '../src/context.mjs';
import { buildWorkPrompt } from '../src/do-work.mjs';
import { askForIdeas } from '../src/ideas.mjs';
import { talkToLead } from '../src/lead-chat.mjs';
import { fanOutBlind } from '../src/providers.mjs';
import { generateDirective, synthesizeAndSave } from '../src/synthesizer.mjs';
import { runInNewContext } from 'node:vm';
import { appWith } from './helpers/stand-ins.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

const DESIGN = 'Build me a website for my dog walking business';
const OTHER = 'Is this auth change safe to merge?';
const temp = (t) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-guide-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };
/** A member who writes down what it was told. */
const listener = (parsed) => { const heard = []; return { heard, callers: { claude: async (packet, { systemPrompt }) => { heard.push(systemPrompt); return { provider: 'Claude', model: 'made-up', parsed }; } } }; };
const REVIEW = { verdict: 'Fine', recommended_action: 'Go on', bugs_or_risks: [] };

test('work on a design is recognized, and the design of code is something else', () => {
  for (const ask of [DESIGN, 'Redesign the checkout page', 'make a landing page for a café', 'Can you design a poster for our school play?', 'Is this layout too busy?',
    'Evaluate the interface please', 'How do I make my shop look more professional?', 'Which color palette fits a bakery?', 'Make an app that tracks my plants']) assert.ok(soundsLikeDesign(ask), ask);
  for (const ask of [OTHER, 'Design a database schema for orders', 'Should the price page show euros?', 'Make the app faster', 'Fix the crash when I press the button',
    'Review the design of our payments API', 'What should I do first to open a café?', 'Help me write an email to my landlord', '', undefined]) assert.ok(!soundsLikeDesign(ask), ask);
});

test('every member reads the guide before a question about a design, and only then', async () => {
  const { heard, callers } = listener(REVIEW);
  const seats = [{ seatId: 'a', provider: 'claude', model: 'x', label: 'Claude' }];
  await fanOutBlind(`# QUESTION\n${DESIGN}`, ['claude'], 'quick', callers, seats);
  await fanOutBlind(`# QUESTION\n${OTHER}\n\n# FILE: page.css\nRedesign the landing page`, ['claude'], 'quick', callers, seats);
  assert.ok(heard[0].startsWith(DESIGN_GUIDE), 'it comes first');
  assert.match(heard[0].slice(DESIGN_GUIDE.length), /Return ONLY valid JSON/, 'and how to answer comes last');
  assert.ok(!heard[1].includes('DESIGN GUIDE'), 'what a file says never decides it');
});

test('ideas get it too', async () => {
  const { heard, callers } = listener({ ideas: [{ angle: 'bold', title: 'A photo of each dog', idea: 'Show the dogs', why: 'It is about them', first_step: 'Take one photo' }] });
  await askForIdeas({ want: DESIGN, cast: [{ provider: 'claude', model: 'x', name: 'Claude', angles: ['bold'] }], callers });
  assert.ok(heard.length && heard[0].startsWith(DESIGN_GUIDE));
});

test('the Lead keeps it in mind while the chat is about a design', async (t) => {
  const { heard, callers } = listener({ answer: 'Green, like the park.' });
  const seat = { provider: 'claude', model: 'x', name: 'Claude' }, repoPath = temp(t);
  await talkToLead({ question: 'Yes, make it green', seat, turns: [{ ask: DESIGN, answer: 'Which color?' }], repoPath, callers });
  await talkToLead({ question: 'And fix that bug as well', seat, turns: [{ ask: DESIGN, answer: 'Which color?' }], repoPath, callers });
  assert.ok(heard.pop().startsWith(DESIGN_GUIDE), 'one other word does not switch it off');
  await talkToLead({ question: 'Yes, do that', seat, turns: [{ ask: OTHER, answer: 'Shall I look?' }], repoPath, callers });
  assert.equal(heard[0].split('DESIGN GUIDE.').length, 2, 'once');
  assert.ok(!heard[1].includes('DESIGN GUIDE'));
});

test('whoever does the work gets it along: in Council, and in the instructions for another app', async (t) => {
  assert.ok(buildWorkPrompt({ question: DESIGN, synthesis: { do_first: 'Make the first page' } }).includes(DESIGN_GUIDE));
  assert.ok(!buildWorkPrompt({ question: OTHER, synthesis: { do_first: 'Add a test' } }).includes('DESIGN GUIDE'));
  const runsDir = temp(t);
  for (const [question, goes] of [[DESIGN, true], [OTHER, false]]) {
    const { heard, callers } = listener({ do_first: 'Make the first page', agree: [], conflicts: [], only_one: [], missing_context: [] });
    const saved = await synthesizeAndSave({
      safeQuestion: question, manifest: { includedFiles: [], excludedFiles: [], estimatedTokens: 10 }, results: [{ id: 'claude', provider: 'Claude', model: 'x', parsed: REVIEW, durationMs: 1 }],
      failures: [], totalDurationMs: 1, allowedProviders: ['claude'], runsDir, customCallers: callers,
    });
    heard.length = 0;
    const { directive, markdown } = await generateDirective({ runId: saved.runId, runsDir, customCallers: callers });
    assert.equal(heard[0].startsWith(DESIGN_GUIDE), goes);
    assert.equal(directive.design_guide === DESIGN_GUIDE, goes);
    assert.equal(markdown.includes(DESIGN_GUIDE), goes);
  }
});

test('in the app: the answer, then the instructions, and only the members at the table are asked', async (t) => {
  const repo = temp(t), home = temp(t), was = process.env.COUNCIL_RUNS_DIR;
  process.env.COUNCIL_RUNS_DIR = path.join(home, 'runs');
  t.after(() => (was === undefined ? delete process.env.COUNCIL_RUNS_DIR : (process.env.COUNCIL_RUNS_DIR = was)));
  const { sent, call } = await appWith(t, { repo, home });
  const { review } = await call('council_ask', { question: DESIGN });
  assert.equal(review.manifest.designGuide, true);
  const { directive } = await call('council_direct', { run_id: review.runId });
  assert.equal(directive.directive_body, 'Show the price in euros in price.txt.');
  assert.equal(directive.design_guide, DESIGN_GUIDE);
  assert.equal(sent.filter((s) => s.job === 'instructions').length, 1, 'written by the stand-in, so a test copy never reaches a real AI');
  assert.ok(sent.filter((s) => s.job !== 'compare').every((s) => s.prompt.startsWith(DESIGN_GUIDE)));
  assert.equal(fs.readFileSync(new URL('../src/web-app.mjs', import.meta.url), 'utf8').match(/await (?:generateDirective|evaluateEvidenceVerification)\(\{[^]*?\n {6}\}\);/g).filter((c) => c.includes('customCallers: callers')).length, 2);
});

test('without a project, "Approve & write the instructions" writes them', async (t) => {
  const repo = temp(t), home = temp(t), was = process.env.COUNCIL_RUNS_DIR;
  process.env.COUNCIL_RUNS_DIR = path.join(home, 'runs');
  t.after(() => (was === undefined ? delete process.env.COUNCIL_RUNS_DIR : (process.env.COUNCIL_RUNS_DIR = was)));
  const { call } = await appWith(t, { repo, home });
  const none = { scope: 'general', repo_path: undefined };
  const { review } = await call('council_ask', { question: DESIGN, ...none });
  assert.equal(review.decisionBrief.nextAction.type, 'create_directive');
  const out = await call('council_authorize_next_action', { run_id: review.runId, action_type: 'create_directive', ...none });
  assert.equal(out.view, 'direct');
  assert.equal(out.directive.design_guide, DESIGN_GUIDE);
  assert.equal((await call('council_direct', { run_id: review.runId, ...none })).view, 'direct', 'and the button in Developer');
  await assert.rejects(call('council_direct', { run_id: review.runId }), /different workspace/, 'a project still does not get what belongs elsewhere');
});

test('from a chat about a design to the whole Council, and it still goes along', async () => {
  const { heard, callers } = listener(REVIEW);
  const seats = [{ seatId: 'a', provider: 'claude', model: 'x', label: 'Claude' }];
  const ask = (told) => fanOutBlind(`# QUESTION\nShall we make it green?\n\n# CONTEXT SUMMARY\nWhat they said while thinking it over:\n- ${told}\n\nA step that is on the table. Redesign the page`, ['claude'], 'quick', callers, seats);
  await ask(DESIGN);
  await ask('The traffic light in my game');
  assert.deepEqual(heard.map((h) => h.startsWith(DESIGN_GUIDE)), [true, false], 'their words count, a step someone else worded does not');
});

test('every way out to another app takes it along, in the same text people see', async () => {
  const page = renderInteractiveFlightCard().split('<script>')[1].split('</script>')[0];
  const from = page.indexOf('const DESIGN_GUIDE = ');
  const guideWith = runInNewContext(`${page.slice(from, page.indexOf('async function copyReviewText('))}; guideWith`, { soundsLikeDesign });
  assert.equal(guideWith('Do this', { question: DESIGN }), `Do this\n\n${DESIGN_GUIDE}`);
  assert.equal(guideWith('Do this', { question: 'What should I do first to open a café?', doFirst: 'Make a landing page' }), `Do this\n\n${DESIGN_GUIDE}`);
  assert.equal(guideWith('Do this', { question: OTHER, doFirst: 'Add a test' }), 'Do this');
  assert.equal(page.match(/guideWith\(/g).length, 5, 'copy next step, send or copy it, copy findings, approve');
  assert.match(page, /Copied with the design guide\. Paste it into your coding chat\./);
  assert.match(fs.readFileSync(new URL('../src/server.mjs', import.meta.url), 'utf8'), /withTeam\(team, saved\.card, fan\) \+ notAsked \+ \(packet\.manifest\.designGuide/, 'and the answer that goes back into a chat');
});

test('nothing goes along unseen: the screen says so, and it counts in the size and the cost', (t) => {
  const repoPath = temp(t);
  const plain = buildContextPacket({ question: OTHER, repoPath }).manifest, design = buildContextPacket({ question: DESIGN, repoPath }).manifest;
  assert.equal(plain.designGuide, undefined);
  assert.equal(design.designGuide, true);
  assert.ok(design.estimatedTokens > plain.estimatedTokens + 500);
  assert.match(formatPreviewManifest(design, ['claude']), /Design guide:\*\* each provider reads it/);
  const page = renderInteractiveFlightCard();
  assert.match(page, /Design guide included/);
  assert.match(page, /with the design guide/);
  assert.match(page, /if \(d\.design_guide\) promptParts\.push\('', d\.design_guide\)/, 'people can read and change it before they copy it');
  assert.match(page, /read\.designGuide \? \[\{ wh/, 'and it stands under Details of the answer');
});

test('the guide is short, and says the same as the full one', () => {
  assert.ok(DESIGN_GUIDE.length / 4 < 900, 'each member reads it, and it counts toward a plan');
  const full = fs.readFileSync(new URL('../DESIGN-TASTE.md', import.meta.url), 'utf8');
  for (const fact of ['4, 8, 12, 16, 24, 32, 48', '4.5 to 1', '3 to 1', '44 by 44', '70 to 150 ms', '150 to 250 ms', '300 to 500 ms', '14 on a 20 line', '16 on a 24 line', '75 characters']) {
    assert.ok(DESIGN_GUIDE.includes(fact), 'short: ' + fact);
    assert.ok(full.includes(fact), 'full: ' + fact);
  }
  assert.equal(designGuideFor(OTHER), '');
  assert.equal(withGuide(withGuide('Do this', DESIGN_GUIDE), DESIGN_GUIDE), withGuide('Do this', DESIGN_GUIDE), 'never twice');
});
