import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { classifyDeltaStance, executeReconvene, prepareReconvenePreview } from '../src/reconvene.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

// Own home folder, so a real usage limit on this computer can't change the result
process.env.COUNCIL_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'council-reconvene-home-'));
after(() => fs.rmSync(process.env.COUNCIL_HOME, { recursive: true, force: true }));

const FAKE_KEY = 'AKIA' + 'ABCDEFGHIJKLMNOP'; // in two parts, so secret scanners don't flag this file
const seat = (id, seatLabel, extra = {}) => ({ id, provider: id[0].toUpperCase() + id.slice(1), seatLabel, model: 'mock', parsed: { verdict: 'ok' }, ...extra });
const PAIR = [seat('claude', 'Claude'), seat('codex', 'Codex')];

/** A saved Round 1 in a throwaway repo; files are written into that repo first. */
function savedRound1(t, { synthesis, results = PAIR, files = {}, question = 'Is it safe?' }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-round2-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const repo = path.join(dir, 'repo');
  const runsDir = path.join(dir, 'runs');
  const runId = '202612251200-abcd';
  for (const d of [repo, path.join(runsDir, runId)]) fs.mkdirSync(d, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(repo, name)), { recursive: true });
    fs.writeFileSync(path.join(repo, name), text);
  }
  fs.writeFileSync(path.join(runsDir, runId, 'run.json'), JSON.stringify({
    runId, workspacePath: repo, allowedProviders: ['claude', 'codex'], question, results, failures: [],
    synthesis: { do_first: '', agree: [], only_one: [], conflicts: [], ...synthesis },
  }));
  return { dir, repo, runsDir, runId, preview: () => prepareReconvenePreview({ runId, runsDir }) };
}
const clash = (topic, settle_check = '', positions = []) => ({ conflicts: [{ topic, settle_check, positions }] });

test('Reconvene preview anonymizes reviewers, enforces bounded single-round limit, and requires explicit approval', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-reconvene-'));
  const runsDir = path.join(dir, 'runs');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const r1Id = '202612241600-aaaa';
  fs.mkdirSync(path.join(runsDir, r1Id), { recursive: true });
  fs.writeFileSync(
    path.join(runsDir, r1Id, 'run.json'),
    JSON.stringify({
      runId: r1Id,
      workspacePath: '/repo/council',
      allowedProviders: ['claude', 'gemini'],
      question: 'Should we use FTS5 or literal scan first?',
      synthesis: {
        do_first: 'Start with literal scan.',
        conflicts: [{ topic: 'FTS5 timing', settle_check: 'Benchmark scan latency.' }],
        only_one: [{ reviewer: 'Claude', point: 'Claude warns FTS5 adds delete-sync complexity.' }],
        agree: [],
      },
      results: [
        { id: 'claude', seatKey: 'claude-1', provider: 'Claude', model: 'anthropic/claude-sonnet-5.6', parsed: { verdict: 'Literal scan first.' } },
        { id: 'gemini', seatKey: 'gemini-1', provider: 'Gemini', model: 'gemini-3.8-flash', parsed: { verdict: 'Use FTS5 now.' } },
      ],
      failures: [],
    })
  );

  // 1. Preview anonymizes "Claude" -> "Reviewer A" and shows recipients & estimated cost
  const preview = prepareReconvenePreview({ runId: r1Id, runsDir });
  assert.equal(preview.eligible, true);
  assert.deepEqual(preview.allowedProviders, ['claude', 'gemini']);
  assert.ok(!/\bClaude\b/i.test(preview.anonymizedBrief), 'Anonymized brief must not leak provider names');
  assert.match(preview.anonymizedBrief, /Reviewer A/);
  assert.match(preview.disclosure, /NEVER counted as independent/i);

  // 2. Execution fails closed without approved: true
  await assert.rejects(() => executeReconvene({ runId: r1Id, approved: false, runsDir }), /explicit user approval/i);

  // 3. Approved execution preserves blind Round 1 and marks Round 2 as influenced (not independent consensus)
  const mockCallers = {
    claude: async () => ({ provider: 'Claude', model: 'anthropic/claude-sonnet-5.6', parsed: { verdict: 'Keep literal scan first.', bugs_or_risks: [] } }),
    gemini: async () => ({ provider: 'Gemini', model: 'gemini-3.8-flash', parsed: { verdict: 'Agree to benchmark first.', bugs_or_risks: [] } }),
  };
  const r2 = await executeReconvene({ runId: r1Id, approved: true, runsDir, customCallers: mockCallers });
  assert.equal(r2.influencedRound, 2);
  assert.equal(r2.independentConsensus, false);
  assert.equal(r2.blindOriginalsRunId, r1Id);

  // 4. Attempting a Round 3 on the Round-2 run is blocked (strictly bounded to 1 second round)
  const r3Preview = prepareReconvenePreview({ runId: r2.runId, runsDir });
  assert.equal(r3Preview.eligible, false);
  assert.equal(r3Preview.alreadyReconvened, true);

  // 5. UI wires Reconvene button + clickable finding actions + valid inline JS
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));
  assert.match(html, /id="reconveneBtn"/);
  assert.match(script, /council_reconvene/);
  assert.match(script, /Investigate/);
  assert.match(script, /Prepare fix/);
  assert.match(script, /Defer to Ideas/);
});

test('Round 2 quotes the disputed lines of an ordinary file', (t) => {
  const { preview } = savedRound1(t, { synthesis: clash('Off by one at src/codex.mjs:2'), files: { 'src/codex.mjs': 'first\nDISPUTED\nthird\n' } });
  const { blackboard, anonymizedBrief } = preview();
  assert.deepEqual(blackboard.evidenceSlices.map((s) => [s.file, s.startLine]), [['src/codex.mjs', 1]]);
  assert.match(anonymizedBrief, /2: DISPUTED/);
  assert.match(anonymizedBrief, /Off by one at src\/codex\.mjs:2/, 'a file named after a model keeps its name');
});

test('Round 2 never sends a secret', (t) => {
  const far = 'x\n'.repeat(60);
  const { preview } = savedRound1(t, {
    synthesis: clash('See near.js:2, far.js:1', `The key is ${FAKE_KEY}`),
    question: `Is ${FAKE_KEY} safe here?`,
    files: { 'near.js': `NEAR\nconst k = "${FAKE_KEY}";\n`, 'far.js': `FAR\n${far}const k = "${FAKE_KEY}";\n` },
  });
  const { blackboard, anonymizedBrief } = preview();
  assert.ok(!anonymizedBrief.includes(FAKE_KEY));
  assert.match(anonymizedBrief, /<REDACTED_SECRET>/);
  assert.deepEqual(blackboard.evidenceSlices, [], 'a file with a secret anywhere in it is left out whole');
});

test('Round 2 never quotes a key whose start is outside the excerpt', (t) => {
  const pem = ['-----BEGIN PRIVATE' + ' KEY-----', ...Array.from({ length: 40 }, (_, i) => `KEYLINE${i}`), '-----END PRIVATE' + ' KEY-----'].join('\n');
  const { preview } = savedRound1(t, { synthesis: clash('Look at certs.js:25'), files: { 'certs.js': pem } });
  assert.doesNotMatch(preview().anonymizedBrief, /KEYLINE/);
});

test('Round 2 stays inside the repo and respects .councilignore', (t) => {
  const { dir, repo, preview } = savedRound1(t, {
    synthesis: clash('linked/a.js:1 then ../outside/a.js:1', 'src/../private/b.js:1 and ok.js:1'),
    files: { '.councilignore': 'private/\n', 'private/b.js': 'IGNORED', 'src/x.js': '', 'ok.js': 'ALLOWED' },
  });
  fs.mkdirSync(path.join(dir, 'outside'));
  fs.writeFileSync(path.join(dir, 'outside', 'a.js'), 'OUTSIDE');
  fs.symlinkSync(path.join(dir, 'outside'), path.join(repo, 'linked'), 'junction');
  assert.equal(fs.readFileSync(path.join(repo, 'linked', 'a.js'), 'utf8'), 'OUTSIDE', 'the link works, so the check below means something');
  const { blackboard, anonymizedBrief } = preview();
  assert.deepEqual(blackboard.evidenceSlices.map((s) => s.file), ['ok.js']);
  assert.doesNotMatch(anonymizedBrief, /OUTSIDE|IGNORED/);
});

test('Round 2 hides reviewer names, also when two seats share a model', (t) => {
  const results = [seat('claude', 'Claude #1 (architect)'), seat('claude', 'Claude #2 (red_team)'), seat('codex', 'Codex')];
  const { preview } = savedRound1(t, {
    results,
    synthesis: {
      agree: [{ point: "Claude/Codex accept Claude #2's plan" }],
      conflicts: [{ topic: 'Claude and CODEX disagree', settle_check: 'Ask Claude #1', positions: [
        { reviewer: 'Claude #1 (architect)', stance: 'yes' }, { reviewer: 'Claude', stance: 'no' }, { reviewer: 'Codex', stance: 'no' },
      ] }],
      only_one: [{ reviewer: 'Claude #2 (red_team)', point: 'Claude #2 (red_team) saw a race' }, { reviewer: 'Codex', point: 'The log is open', putBack: true }],
    },
  });
  const { blackboard, anonymizedBrief } = preview();
  assert.doesNotMatch(anonymizedBrief, /claude|codex|architect|red_team/i);
  assert.deepEqual(blackboard.settled, ["a reviewer/Reviewer C accept Reviewer B's plan"]);
  assert.equal(blackboard.clashes[0].topic, 'a reviewer and Reviewer C disagree');
  assert.equal(blackboard.clashes[0].settleCheck, 'Ask Reviewer A');
  assert.deepEqual(blackboard.clashes[0].positions.map((p) => p.reviewer), ['Reviewer A', 'a reviewer', 'Reviewer C']);
  assert.deepEqual(blackboard.uniqueCatches.map((u) => [u.reviewer, u.point]), [['Reviewer B', 'Reviewer B saw a race'], ['Reviewer C', 'The log is open']]);
  assert.match(anonymizedBrief, /UNIQUE CATCHES[^\n]*\n- \[Reviewer B\] Reviewer B saw a race\n\nSERIOUS, OTHERS MAY HAVE SAID IT TOO[^\n]*\n- \[Reviewer C\] The log is open/);
});

test('Round 2 hides a custom name that two seats share', (t) => {
  const results = [seat('claude', 'Lead'), seat('codex', 'Lead')];
  const { preview } = savedRound1(t, { results, synthesis: clash('Lead #2 disagrees with Lead') });
  assert.equal(preview().blackboard.clashes[0].topic, 'a reviewer disagrees with a reviewer');
});

test('Round 2 labels say what the reviewer said about its own position', () => {
  const cases = {
    KEPT: [
      'KEEP: the scan is fast enough.', '**KEEP** — nothing new here', 'KEEP. I would not change my position.', 'keep, for the same reasons',
      "I don't see a reason to change my mind", 'I see no reason to revise my Round-1 verdict', 'Nothing here changes my view',
      'I do not agree with Reviewer B and keep my position', 'I maintain my view; the update path is still unsafe.', 'My position is unchanged',
      "I won’t change my position unless the benchmark fails", 'KEEP or REVISE: KEEP',
    ],
    REVISED: [
      'REVISE: ship the smaller fix.', 'Revised: use the lock', 'I changed my mind after the evidence', 'I now agree with Reviewer B',
      'I can no longer keep my position', 'I was wrong about the lock', 'KEEP or REVISE? REVISE',
    ],
    'WEIGHED IN': [
      '', 'Update the schema and change the default.', 'Keep-alive must stay on', 'Hold the lock while shifting rows',
      'I would change my position if the benchmark fails', 'I keep my overall view but revise my recommendation',
    ],
  };
  for (const [want, said] of Object.entries(cases)) for (const verdict of said) assert.equal(classifyDeltaStance({ verdict }), want, verdict);
  assert.equal(classifyDeltaStance({ verdict: 'Use the lock.', key_points: ['I changed my mind'] }), 'REVISED', 'falls back to the key points');
  assert.equal(classifyDeltaStance({ verdict: 'KEEP: yes', key_points: ['I changed my mind'] }), 'KEPT', 'the verdict comes first');
});

test('Round 2 sends exactly the brief that was previewed and saves the labels with the run', async (t) => {
  const { runId, runsDir, preview } = savedRound1(t, { synthesis: clash('Lock or queue?') });
  const { anonymizedBrief } = preview();
  assert.match(anonymizedBrief, /"KEEP:" or "REVISE:"/);
  const heard = [];
  const says = (verdict) => async (brief) => { heard.push(brief); return { provider: 'x', model: 'mock', parsed: { verdict, bugs_or_risks: [] } }; };
  const out = await executeReconvene({ runId, approved: true, runsDir, customCallers: { claude: says('KEEP: lock.'), codex: says('REVISE: lock is fine.') } });
  assert.deepEqual(heard.slice(0, 2), [anonymizedBrief, anonymizedBrief]);
  for (const name of ['run.json', 'blackboard.json']) {
    const saved = JSON.parse(fs.readFileSync(path.join(runsDir, out.runId, name), 'utf8'));
    const { deltas } = saved.blackboard || saved;
    assert.deepEqual(Object.fromEntries(deltas.map((d) => [d.reviewer, d.stance])), { Claude: 'KEPT', Codex: 'REVISED' }, name);
  }
});
