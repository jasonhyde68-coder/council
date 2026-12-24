import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { executeReconvene, prepareReconvenePreview } from '../src/reconvene.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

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
