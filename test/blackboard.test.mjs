import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { executeReconvene, prepareReconvenePreview } from '../src/reconvene.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { runInNewContext } from 'node:vm';

// Own home folder, so a real usage limit on this computer can't change the result
const own = fs.mkdtempSync(path.join(os.tmpdir(), 'council-bb-own-'));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
after(() => fs.rmSync(own, { recursive: true, force: true }));

const FAKE_KEY = 'AKIA' + 'ABCDEFGHIJKLMNOP'; // in two parts, so secret scanners don't flag this file
let nr = 0;
/** A saved first round in which Claude and Gemini disagree about storing passwords. */
function firstRound(t, { runsDir = fs.mkdtempSync(path.join(own, 'runs-')), said = {} } = {}) {
  const runId = '202612251200-bb' + String(++nr).padStart(2, '0');
  const answer = (id, name, verdict) => ({ id, seatKey: id + '-1', provider: name, seatLabel: name, model: 'mock', parsed: { verdict } });
  fs.mkdirSync(path.join(runsDir, runId), { recursive: true });
  fs.writeFileSync(path.join(runsDir, runId, 'run.json'), JSON.stringify({
    runId, workspacePath: '__general__', allowedProviders: ['claude', 'gemini'], question: 'Should the shop store passwords?', failures: [],
    results: [answer('claude', 'Claude', said.claude || 'Send an email link instead.'), answer('gemini', 'Gemini', said.gemini || 'Store them, but scrambled.')],
    synthesis: { do_first: 'Pick one.', only_one: [], agree: [{ point: 'Never store them as plain text.', reviewers: ['Claude', 'Gemini'] }],
      conflicts: [{ topic: 'Passwords or email links', settle_check: '', positions: [{ reviewer: 'Claude', stance: 'links' }, { reviewer: 'Gemini', stance: 'passwords' }] }] },
  }));
  return { runId, runsDir };
}
/** Members and the write-up, without any AI. Keeps what each was sent. */
function cast({ claude, gemini, writeUp }) {
  const sent = { claude: [], gemini: [], writeUp: [] };
  const member = (id, verdict) => async (text, { systemPrompt }) => {
    if (/neutral technical synthesizer/.test(systemPrompt)) {
      sent.writeUp.push({ text, systemPrompt });
      if (!writeUp) throw new Error('no write-up today');
      return { provider: id, model: 'mock', parsed: writeUp };
    }
    sent[id].push({ text, systemPrompt });
    if (!verdict) throw new Error('not signed in');
    return { provider: id, model: 'mock', parsed: { verdict, bugs_or_risks: [] } };
  };
  return { sent, customCallers: { claude: member('claude', claude), gemini: member('gemini', gemini) } };
}
const WRITE_UP = {
  do_first: 'Send email links.', agree: [{ point: 'Email links are safer.', reviewers: ['Reviewer A', 'Reviewer B'] }], only_one: [],
  conflicts: [{ topic: 'How long a link should work', positions: [{ reviewer: 'Reviewer A', stance: 'ten minutes' }, { reviewer: 'Reviewer B', stance: 'a day' }] }],
  changed_minds: [{ reviewer: 'Reviewer A', why: 'A leaked list of passwords would hurt customers.' }, { reviewer: 'Reviewer B', why: 'It now sides with Reviewer A, because there is nothing to steal.' }],
};

test('Table Blackboard builds compact settled/clashes/slices, computes token savings, and records KEPT/REVISED deltas', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-bb-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const repo = path.join(dir, 'repo');
  const runsDir = path.join(dir, 'runs');
  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  fs.mkdirSync(path.join(runsDir, 'run-bb-1'), { recursive: true });

  // Create a sample file referenced at line 4
  fs.writeFileSync(
    path.join(repo, 'src', 'auth.mjs'),
    ['export function checkToken(a, b) {', '  if (!a || !b) return false;', '  return a === b;', '  // line 4 disputed check', '}'].join('\n')
  );

  // Seed Round-1 saved run with large manifest tokens & a disagreement citing src/auth.mjs:4
  fs.writeFileSync(
    path.join(runsDir, 'run-bb-1', 'run.json'),
    JSON.stringify({
      runId: 'run-bb-1',
      question: 'Should checkToken use timingSafeEqual?',
      workspacePath: repo,
      allowedProviders: ['claude', 'gemini'],
      manifest: { estimatedTokens: 4200, files: [{ path: 'src/auth.mjs' }], diffHunks: 1 },
      results: [
        { id: 'claude', provider: 'Claude', seatLabel: 'Claude', model: 'claude-opus-5-6', parsed: { conclusion: 'Use timingSafeEqual at src/auth.mjs:4' } },
        { id: 'gemini', provider: 'Gemini', seatLabel: 'Gemini', model: 'gemini-4-neon', parsed: { conclusion: 'Strict equality is enough for loopback' } },
      ],
      failures: [],
      synthesis: {
        do_first: 'Decide token comparison method.',
        agree: [{ point: 'Empty tokens must return false.', reviewers: ['Claude', 'Gemini'] }],
        conflicts: [
          {
            topic: 'Constant-time comparison at src/auth.mjs:4',
            positions: [
              { reviewer: 'Claude', stance: 'Use timingSafeEqual' },
              { reviewer: 'Gemini', stance: 'Use === for local only' },
            ],
            settle_check: 'Inspect src/auth.mjs:4',
          },
        ],
        only_one: [],
      },
    })
  );

  const preview = prepareReconvenePreview({ runId: 'run-bb-1', runsDir });
  assert.equal(preview.eligible, true);
  assert.equal(preview.blackboard.settled.length, 1);
  assert.equal(preview.blackboard.clashes.length, 1);
  assert.equal(preview.blackboard.evidenceSlices.length, 1);
  assert.equal(preview.blackboard.evidenceSlices[0].file, 'src/auth.mjs');
  assert.ok(preview.blackboard.tokenStats.savedPct > 50, 'expected >50% token savings');
  assert.match(preview.anonymizedBrief, /TARGETED EVIDENCE SLICES/);
  assert.doesNotMatch(preview.anonymizedBrief, /\bClaude\b|\bGemini\b/);

  const customCallers = {
    claude: async () => ({
      provider: 'Claude',
      model: 'claude-opus-5-6',
      durationMs: 420,
      parsed: { conclusion: 'I keep my Round-1 position: use timingSafeEqual.', bugs_or_risks: [] },
    }),
    gemini: async () => ({
      provider: 'Gemini',
      model: 'gemini-4-neon',
      durationMs: 380,
      parsed: { conclusion: 'I revise my position and agree with Reviewer A on timingSafeEqual.', bugs_or_risks: [] },
    }),
  };

  const out = await executeReconvene({ runId: 'run-bb-1', approved: true, runsDir, customCallers });
  assert.equal(out.influencedRound, 2);
  assert.equal(out.blackboard.deltas.length, 2);
  assert.equal(out.blackboard.deltas.find((d) => d.reviewer === 'Claude')?.stance, 'KEPT');
  assert.equal(out.blackboard.deltas.find((d) => d.reviewer === 'Gemini')?.stance, 'REVISED');
  assert.ok(fs.existsSync(path.join(runsDir, out.runId, 'blackboard.json')));
});

test('Blackboard UI dialog and Developer Inspector Blackboard tab render cleanly with valid script', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));
  assert.match(html, /id="blackboardDialog"/);
  assert.match(html, /id="watchBlackboardBtn"/);
  assert.match(html, /data-insp-tab="blackboard"/);
  assert.match(script, /function renderBlackboardInto\(/);
});

test('each member is told which position was its own, and only that one', async (t) => {
  const { runId, runsDir } = firstRound(t, { said: { gemini: 'Unlike Claude, I would store them. Key: ' + FAKE_KEY } });
  const { sent, customCallers } = cast({ claude: 'KEEP: links.', gemini: 'KEEP: passwords.', writeUp: WRITE_UP });
  const preview = prepareReconvenePreview({ runId, runsDir });
  await executeReconvene({ runId, approved: true, runsDir, customCallers });
  const [claude, gemini] = [sent.claude[0].systemPrompt, sent.gemini[0].systemPrompt];
  assert.match(claude, /you were Reviewer A and your position was: "Send an email link instead\."/);
  assert.match(gemini, /you were Reviewer B and your position was: "Unlike Reviewer A, I would store them/);
  assert.ok(!gemini.includes(FAKE_KEY) && !gemini.includes('Send an email link'), 'no secrets, and nobody else\'s words under its name');
  assert.doesNotMatch(claude + gemini, /\bClaude\b|\bGemini\b/);
  assert.equal(sent.claude[0].text, preview.anonymizedBrief);
  for (const [i, prompt] of [claude, gemini].entries()) assert.ok(prompt.includes(preview.reminders[i].said), 'the preview shows it before anything is sent');
});

test('the plain version says who changed their mind, with real names and everyday reasons', async (t) => {
  const { runId, runsDir } = firstRound(t);
  const { sent, customCallers } = cast({ claude: 'KEEP: links, Reviewer B is wrong.', gemini: 'REVISE: I agree with Reviewer A.', writeUp: WRITE_UP });
  const out = await executeReconvene({ runId, approved: true, runsDir, customCallers, detailLevel: 'plain' });
  assert.deepEqual(out.blackboard.plain, {
    minds: [
      { reviewer: 'Gemini', change: 'changed', why: 'It now sides with Claude, because there is nothing to steal.' },
      { reviewer: 'Claude', change: 'kept', why: 'A leaked list of passwords would hurt customers.' },
    ],
    agreed: ['Email links are safer.'], open: ['How long a link should work'], compared: true, missed: [],
  });
  const [{ text, systemPrompt }] = sent.writeUp;
  assert.equal(sent.writeUp.length, 1, 'the write-up that happens anyway, not one more');
  assert.match(systemPrompt, /PLAIN ENGLISH MODE[\s\S]*changed_minds/);
  assert.match(text, /BEFORE THIS ROUND[\s\S]*Reviewer A: links vs Reviewer B: passwords/);
  assert.doesNotMatch(text, /\bClaude\b|\bGemini\b/);
  const reviews = JSON.parse(text.split('# ANONYMOUS REVIEWS\n')[1]);
  assert.match(reviews.find((r) => r.label === 'Reviewer B').review.verdict, /^REVISE/, 'the same letter as in the first round');

  const saved = JSON.parse(fs.readFileSync(path.join(runsDir, out.runId, 'run.json'), 'utf8'));
  assert.deepEqual(saved.blackboard.plain, out.blackboard.plain);
  assert.equal(saved.question, 'Second round: Should the shop store passwords?');
  assert.deepEqual(saved.results.map((r) => r.parsed.verdict).sort(), ['KEEP: links, Gemini is wrong.', 'REVISE: I agree with Claude.']);
  assert.deepEqual(saved.blackboard.clashes[0].positions.map((p) => p.reviewer), ['Claude', 'Gemini']);
  assert.equal(saved.influencedRound, 2);
  assert.equal(saved.workspacePath, '__general__', 'not a folder of that name, which could not be opened again');
  assert.notEqual(saved.decisionBrief.nextAction.type, 'reconvene', 'there is no third round to suggest');
});

test('who changed comes from their own reply, and nothing is made up when the answers could not be compared', async (t) => {
  const { runId, runsDir } = firstRound(t);
  const noWriteUp = await executeReconvene({ runId, approved: true, runsDir, customCallers: cast({ claude: 'REVISE: **store** them.', gemini: 'Both can work.' }).customCallers });
  assert.deepEqual(noWriteUp.blackboard.plain, {
    minds: [{ reviewer: 'Claude', change: 'changed', why: 'store them.' }, { reviewer: 'Gemini', change: 'unclear', why: 'Both can work.' }],
    agreed: ['Never store them as plain text.'], open: ['Passwords or email links'], compared: false, missed: [],
  });
  const oneLeft = await executeReconvene({ runId, approved: true, runsDir, customCallers: cast({ claude: 'KEEP: links.' }).customCallers });
  assert.deepEqual([oneLeft.blackboard.plain.missed, oneLeft.blackboard.plain.compared, oneLeft.blackboard.plain.minds.length], [['Gemini'], false, 1]);
});

test('a reopened first round can still have a second one, and a reopened second round still says who changed', async (t) => {
  const { runId } = firstRound(t, { runsDir: process.env.COUNCIL_RUNS_DIR });
  const app = await startStandaloneWebApp({ port: 0, councilHome: process.env.COUNCIL_HOME });
  try {
    const res = await fetch(app.url + '/api/tool', { method: 'POST', headers: { 'x-council-token': app.sessionToken }, body: JSON.stringify({ name: 'council_open_run', arguments: { run_id: runId } }) });
    const { review } = (await res.json()).result.structuredContent;
    assert.ok(!review.influencedRound, 'the button is hidden for any round that has been influenced');
    assert.equal(review.decisionBrief.nextAction.type, 'reconvene');
    assert.doesNotMatch(JSON.stringify(review.decisionBrief.nextAction), /anonymized|cross-examination|Synthesize|bounded/);

    // Saved where the app keeps its reviews, without being told where that is
    const { runId: secondId } = await executeReconvene({ runId, approved: true, customCallers: cast({ claude: 'KEEP: links.', gemini: 'REVISE: links.', writeUp: WRITE_UP }).customCallers });
    const again = await fetch(app.url + '/api/tool', { method: 'POST', headers: { 'x-council-token': app.sessionToken }, body: JSON.stringify({ name: 'council_open_run', arguments: { run_id: secondId } }) });
    const second = (await again.json()).result.structuredContent.review;
    assert.deepEqual(second.blackboard.plain.minds.map((m) => [m.reviewer, m.change]), [['Gemini', 'changed'], ['Claude', 'kept']]);
    assert.equal(second.influencedRound, 2);
  } finally {
    app.server.close();
  }
});

test('Guided shows the second round in plain words', () => {
  const script = renderInteractiveFlightCard().split('<script>')[1].split('</script>')[0];
  const el = (tag) => ({ tag, kids: [], className: '', textContent: '', set innerHTML(_) { this.kids = []; }, appendChild(k) { this.kids.push(k); }, append(...k) { this.kids.push(...k); } });
  const words = (n) => typeof n === 'string' ? n : n.textContent + n.kids.map(words).join('|');
  const from = script.indexOf('/** The second round in plain words');
  const render = runInNewContext(script.slice(from, script.indexOf('function openBlackboardDialog(')) + ';renderPlainBlackboardInto', { document: { createElement: el } });
  const show = (plain) => { const box = el('div'); render(box, { agreed: [], open: [], compared: true, missed: [], ...plain }); return words(box); };
  const mind = (reviewer, change) => ({ reviewer, change, why: 'Because.' });
  assert.equal(show({ minds: [mind('Gemini', 'changed'), mind('Claude', 'kept')], agreed: ['Links are safer.'] }),
    '1 of 2 changed their mind|Gemini changed its mind.| Because.|Claude kept its answer.| Because.|What they agree on|Links are safer.|Still open|Nothing that needs settling.');
  assert.match(show({ minds: [mind('Claude', 'kept')], missed: ['Codex'] }), /^Nobody changed their mind.*Codex did not come through this time\./);
  assert.match(show({ minds: [mind('Claude', 'unclear')] }), /^Not everyone said if they changed their mind\|Claude answered again\./);
  const old = show({ minds: [mind('Claude', 'kept')], open: ['Links or passwords'], compared: false });
  assert.match(old, /could not compare.*first round.*Still open\|Links or passwords/);
  assert.doesNotMatch(old, /needs settling/);
});

test('a second round says who has answered, and can be stopped with the first answers left as they are', async (t) => {
  const { runId, runsDir } = firstRound(t), seen = [];
  await executeReconvene({ runId, approved: true, runsDir, customCallers: cast({ claude: 'KEEP: links.', gemini: 'REVISE: links.', writeUp: WRITE_UP }).customCallers, onProgress: (p) => seen.push(p.seats.filter((s) => s.status === 'complete').length) });
  assert.deepEqual([seen[0], seen.at(-1)], [0, 2]);
  const before = fs.readdirSync(runsDir).length, stop = new AbortController();
  const never = () => new Promise((_, no) => { setTimeout(no, 300, new Error('too late')); });
  const going = executeReconvene({ runId, approved: true, runsDir, customCallers: { claude: never, gemini: never }, stop: stop.signal });
  stop.abort();
  await assert.rejects(going, /You stopped this question/);
  assert.equal(fs.readdirSync(runsDir).length, before, 'nothing was saved for it');
});

test('every serious warning reaches the second round, however long the list is', (t) => {
  const { runId, runsDir } = firstRound(t);
  const file = path.join(runsDir, runId, 'run.json'), run = JSON.parse(fs.readFileSync(file, 'utf8'));
  // What Council puts back stands at the end of the list, so it was the first to be cut
  run.synthesis.only_one = [
    ...['one', 'two', 'three', 'four', 'five', 'six'].map((n) => ({ reviewer: 'Claude', severity: 'medium', point: `Ordinary point ${n}` })),
    { reviewer: 'Claude', severity: 'high', point: 'The reset page has no limit on tries' },
    { reviewer: 'Gemini', severity: 'high', id: 'F-02', putBack: true, point: 'Card numbers are written to the log' },
  ];
  run.synthesis.agree = [
    ...['one', 'two', 'three', 'four', 'five', 'six'].map((n) => ({ reviewers: ['Claude', 'Gemini'], point: `Settled point ${n}` })),
    { reviewers: ['Claude', 'Gemini'], covers: ['F-01'], point: 'The backups were never restored' },
  ];
  fs.writeFileSync(file, JSON.stringify(run));
  const preview = prepareReconvenePreview({ runId, runsDir }), sent = JSON.stringify(preview);
  assert.deepEqual(preview.blackboard.uniqueCatches.filter((o) => o.severity === 'high').map((o) => o.point), ['The reset page has no limit on tries', 'Card numbers are written to the log']);
  for (const said of ['no limit on tries', 'written to the log', 'never restored', 'Ordinary point five', 'Settled point five']) assert.ok(sent.includes(said), said);
  for (const cut of ['Ordinary point six', 'Settled point six']) assert.ok(!sent.includes(cut), 'what is not serious stays short');
});
