import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareNextAction, renderDecisionBrief } from '../src/synthesizer.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

test('Acceptance Test — Gateway security review prepares executable collect_and_reconvene with commit, files & original question', () => {
  const gatewayRun = {
    runId: '202612250822-gw01',
    question: 'Perform a security review of the Remote MCP gateway in commit 766df0b before launch.',
    repoPath: '/repo/council',
    manifest: { files: [], diffHunks: 0 },
    results: [
      { provider: 'Claude #1', parsed: { conclusion: 'Cannot verify without src/remote-mcp.mjs.' } },
      { provider: 'Claude #2', parsed: { conclusion: 'Missing diff for commit 766df0b.' } },
      { provider: 'Gemini', parsed: { conclusion: 'Attach source files and rerun.' } },
    ],
    failures: [],
    synthesis: {
      do_first: 'Hold launch, attach the full git diff and source files for commit 766df0b, then rerun the review.',
      agree: [{ point: 'Source files for src/remote-mcp.mjs are required before launch sign-off.', reviewers: ['Claude #1', 'Claude #2', 'Gemini'] }],
      only_one: [],
      conflicts: [],
      missing_context: ['Source implementation in src/remote-mcp.mjs and diff for commit 766df0b'],
    },
  };

  const brief = renderDecisionBrief(gatewayRun, 'founder');
  const action = brief.nextAction;

  assert.equal(action.type, 'collect_and_reconvene');
  assert.equal(action.executable, true);
  assert.equal(action.scope, 'read-only');
  assert.equal(action.modifiesCode, false);
  assert.equal(action.buttonLabel, 'Show them the files →');
  assert.equal(action.safetyNote, 'Nothing in your project is changed.');
  assert.equal(action.payload.runId, '202612250822-gw01');
  assert.equal(action.payload.commitSha, '766df0b');
  assert.ok(action.payload.files.includes('src/remote-mcp.mjs'));
  assert.equal(action.payload.originalQuestion, gatewayRun.question);
  assert.ok(action.steps.some((s) => /766df0b/.test(s)));
  assert.ok(action.steps.some((s) => /passwords and secret keys/i.test(s)));
  assert.match(action.why, /not checked/i);
});

test('prepareNextAction declares explicit blocker instead of misleading proceed button when repo is missing or 0 reviewers answered', () => {
  const generalMissing = prepareNextAction(
    {
      runId: 'run-gen',
      question: 'Audit the gateway code',
      manifest: { files: [], diffHunks: 0 },
      results: [{ provider: 'Claude', parsed: {} }],
      failures: [],
      synthesis: {
        do_first: 'Attach the source files and rerun.',
        missing_context: ['Source files missing'],
      },
    },
    { scope: 'general' }
  );
  assert.equal(generalMissing.type, 'human_decision');
  assert.equal(generalMissing.executable, false);
  assert.match(generalMissing.blocker, /No project/i);
  assert.match(generalMissing.shortestPath, /"Project"/);

  const zeroResponded = prepareNextAction({
    runId: 'run-zero',
    question: 'Check auth',
    results: [],
    failures: [{ provider: 'claude' }],
    synthesis: {},
  });
  assert.equal(zeroResponded.type, 'human_decision');
  assert.equal(zeroResponded.executable, false);
  assert.match(zeroResponded.blocker, /ran out of time, reached a limit, or needs you to sign in/i);
});

test('prepareNextAction distinguishes reconvene (disagreements) and create_directive (code-backed consensus)', () => {
  const split = prepareNextAction({
    runId: 'run-split',
    question: 'Should we use stateless or stateful sessions?',
    manifest: { files: [{ path: 'src/remote-mcp.mjs' }], diffHunks: 2 },
    results: [
      { provider: 'Claude', parsed: {} },
      { provider: 'Gemini', parsed: {} },
    ],
    failures: [],
    synthesis: {
      do_first: 'Decide session mode.',
      conflicts: [
        {
          topic: 'Session statefulness',
          positions: [
            { reviewer: 'Claude', stance: 'Stateless' },
            { reviewer: 'Gemini', stance: 'Stateful' },
          ],
        },
      ],
      missing_context: [],
    },
  });
  assert.equal(split.type, 'reconvene');
  assert.equal(split.executable, true);
  assert.equal(split.modifiesCode, false);

  const aligned = prepareNextAction({
    runId: 'run-ok',
    question: 'Review src/remote-mcp.mjs',
    manifest: { files: [{ path: 'src/remote-mcp.mjs' }], diffHunks: 3 },
    results: [
      { provider: 'Claude', parsed: {} },
      { provider: 'Gemini', parsed: {} },
    ],
    failures: [],
    synthesis: {
      do_first: 'Add rate limiting to /mcp.',
      conflicts: [],
      missing_context: [],
    },
  });
  assert.equal(aligned.type, 'create_directive');
  assert.equal(aligned.executable, true);
  assert.equal(aligned.modifiesCode, false);
  assert.match(aligned.safetyNote, /Nothing is changed or sent/i);
});

test('Guided-mode Governance Decision Card renders single Authorize & proceed control and hides competing operational buttons', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));

  assert.match(html, /id="guidedPlanBox"/);
  assert.match(html, /id="authorizeProceedBtn"/);
  assert.match(html, /id="inspectReasoningBtn"/);
  assert.match(html, /id="challengeDecisionBtn"/);
  assert.match(html, /#viewReview\.guided-governance \.action-send-row/);
  assert.match(script, /council_authorize_next_action/);
  assert.match(script, /function renderGuidedGovernance\(/);
});

test('prepareNextAction advances to create_directive instead of looping collect_and_reconvene after evidence was already collected', () => {
  const followUpRun = {
    runId: 'run-r2',
    parentRunId: 'run-r1',
    question: 'Audit the Remote MCP gateway',
    manifest: { files: [{ path: 'src/remote-mcp.mjs' }, { path: 'src/server.mjs' }], diffHunks: 4 },
    results: [
      { provider: 'Claude #1', parsed: {} },
      { provider: 'Claude #2', parsed: {} },
      { provider: 'Gemini', parsed: {} },
    ],
    failures: [],
    synthesis: {
      do_first: 'Withhold launch; inspect cut-off src/server.mjs and fix the open tool list and default folder access.',
      conflicts: [],
      missing_context: ['Full code for src/server.mjs was cut off'],
    },
  };
  const action = prepareNextAction(followUpRun);
  assert.equal(action.type, 'create_directive');
  assert.equal(action.executable, true);
});
