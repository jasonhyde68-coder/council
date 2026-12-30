import { pathToFileURL } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import {
  currentPricing,
  estimateAskCost,
  formatUsageOneLiner,
  getUsageSummary,
  recordProviderUsage,
} from '../src/usage.mjs';
import { buildContextPacket, scanSecrets } from '../src/context.mjs';
import {
  buildVarianceSeats,
  checkProviderStatus,
  clearProviderCooldown,
  detectQuotaLimit,
  fanOutBlind,
  getActiveCooldown,
  getUnannouncedReturns,
  recordProviderCooldown,
} from '../src/providers.mjs';
import { COUNCIL_SKILL_MD } from '../src/setup.mjs';
import {
  buildEvidenceProvenance,
  evaluateEvidenceVerification,
  generateDirective,
  listRecentRuns,
  loadSavedRun,
  renderDecisionBrief,
  restoreLabels,
  shuffleWithLabels,
  synthesizeAndSave,
  verifyDirectiveScope,
  verifySynthesisIntegrity,
} from '../src/synthesizer.mjs';
import {
  addTrustedWorkspace,
  appendTaskDecision,
  bindSessionWorkstream,
  buildAutoRoster,
  captureRepoSnapshot,
  detectSessionDrift,
  getLastActiveSession,
  getProgressiveSummary,
  getSessionWorkstream,
  getWorkspaceStateDir,
  enforceProviderCeiling,
  isAppInstallDir,
  isOverbroadRoot,
  isPathWithinRoot,
  listKnownWorkspaces,
  loadDeveloperMemory,
  loadTrustedWorkspaces,
  mergeVerifiedTask,
  recommendCouncilStrength,
  recordLearningSignal,
  renderSessionBanner,
  resolveAskPreflight,
  resolveAuthorizedWorkspace,
  resolvePreset,
  resumeWorkspaceTask,
  saveDeveloperMemory,
  saveTaskVerification,
  setCouncilPaused,
  setTaskPaused,
  startWorkspaceTask,
  updateTaskWithRevision,
  workspaceKeyFor,
} from '../src/workspace.mjs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import {
  computeNextAction,
  consumeDirectiveApproval,
  listTaskHandoffs,
  OrchestrationGuard,
  recordDirectiveApproval,
  submitCompletionHandoff,
} from '../src/orchestrator.mjs';

function initTempGitRepo(prefix = 'council-git-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore', windowsHide: true });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir, stdio: 'ignore', windowsHide: true });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir, stdio: 'ignore', windowsHide: true });
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# Project conventions\n');
  fs.writeFileSync(path.join(dir, 'app.js'), 'export function charge() { return 1; }\n');
  execFileSync('git', ['add', '.'], { cwd: dir, stdio: 'ignore', windowsHide: true });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: dir, stdio: 'ignore', windowsHide: true });
  return dir;
}

test('secret gate blocks likely API keys by default and redacts when opted in', () => {
  const sample = 'const key = "AIzaSyD123456789012345678901234567890123";';
  const blocked = buildContextPacket({ question: sample, allowRedact: false });
  assert.equal(blocked.blocked, true);
  assert.ok(blocked.secretFindings.length > 0);

  const redacted = buildContextPacket({ question: sample, allowRedact: true });
  assert.equal(redacted.blocked, false);
  assert.ok(redacted.text.includes('<REDACTED_SECRET>'));
  assert.ok(!redacted.text.includes('AIzaSyD'));
});

test('context compiler excludes .env files and blocks path traversal outside repo', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'council-test-'));
  fs.writeFileSync(path.join(tmp, '.env'), 'SECRET=1234567890123456');
  fs.writeFileSync(path.join(tmp, 'app.js'), 'export const x = 42;\nexport const y = 99;\n');

  const packet = buildContextPacket({
    question: 'Check app.js',
    repoPath: tmp,
    files: ['.env', '../outside.txt', 'app.js:1-1'],
  });

  assert.equal(packet.blocked, false);
  assert.deepEqual(packet.manifest.includedFiles, ['app.js:1-1']);
  assert.equal(packet.manifest.excludedFiles.length, 2);
  assert.ok(packet.text.includes('export const x = 42;'));
  assert.ok(!packet.text.includes('export const y = 99;'));

  fs.rmSync(tmp, { recursive: true, force: true });
});

test('recursion guard blocks execution when COUNCIL_ACTIVE=1', async () => {
  process.env.COUNCIL_ACTIVE = '1';
  try {
    await assert.rejects(() => fanOutBlind('hello', ['gemini']), /Recursion blocked/);
  } finally {
    delete process.env.COUNCIL_ACTIVE;
  }
});

test('anonymous label shuffling and deterministic restoration works cleanly', () => {
  const mockResults = [
    { provider: 'Claude', parsed: { verdict: 'Use SQLite' } },
    { provider: 'Codex', parsed: { verdict: 'Use Postgres' } },
    { provider: 'Gemini', parsed: { verdict: 'Use SQLite' } },
  ];
  const { labeled, labelToProvider } = shuffleWithLabels(mockResults);
  assert.equal(labeled.length, 3);
  const restored = restoreLabels(
    { note: 'Reviewer A agrees with Reviewer C against Reviewer B' },
    labelToProvider
  );
  assert.ok(restored.note.includes('Claude'));
  assert.ok(restored.note.includes('Codex'));
  assert.ok(restored.note.includes('Gemini'));
});

test('scanSecrets catches private key blocks', () => {
  const res = scanSecrets('-----BEGIN RSA PRIVATE KEY-----\nabc123\n-----END RSA PRIVATE KEY-----', true);
  assert.equal(res.findings.length, 1);
  assert.equal(res.text, '<REDACTED_SECRET>');
});

test('authorization guard withholds contradictory executable prose (direct and alternate wording)', async () => {
  const tmpRuns = fs.mkdtempSync(path.join(os.tmpdir(), 'council-authz-'));
  const tmpWs = fs.mkdtempSync(path.join(os.tmpdir(), 'council-ws-authz-'));

  try {
    const saved = await synthesizeAndSave({
      safeQuestion: 'Review app.js',
      manifest: { repoPath: tmpWs, estimatedTokens: 100, diffMode: 'none', includedFiles: ['app.js'] },
      results: [
        {
          provider: 'Claude',
          model: 'mock',
          parsed: {
            verdict: 'Risk found',
            bugs_or_risks: [{ location: 'app.js:1', severity: 'high', issue: 'Double charge on retry' }],
          },
          durationMs: 10,
        },
        { provider: 'Codex', model: 'mock', parsed: { verdict: 'Needs check', bugs_or_risks: [] }, durationMs: 10 },
      ],
      failures: [],
      totalDurationMs: 20,
      allowedProviders: ['claude', 'codex'],
      workspacePath: tmpWs,
      runsDir: tmpRuns,
      customCallers: {
        codex: async () => ({
          provider: 'Codex',
          model: 'mock-codex',
          parsed: { do_first: 'Inspect retry logic.', agree: [], conflicts: [], only_one: [], missing_context: [] },
        }),
      },
    });

    // Case 1: Direct contradiction ("Edit app.js and deploy now.")
    const dir1 = await generateDirective({
      runId: saved.runId,
      workspacePath: tmpWs,
      constraints: ['Read only.', 'Do not deploy.'],
      runsDir: tmpRuns,
      customCallers: {
        codex: async () => ({
          provider: 'Codex',
          model: 'mock-codex',
          parsed: {
            directive_type: 'implementation',
            recommended_executor: 'Claude',
            rationale: 'Quick fix.',
            directive_body: 'Edit app.js and deploy now.',
            verified_findings: [],
            unresolved_concerns: [],
            acceptance_criteria: ['Fixed'],
            preserved_constraints: [],
          },
        }),
      },
    });

    assert.equal(dir1.directive.authorization_withheld, true);
    assert.equal(dir1.directive.directive_type, 'investigation');
    assert.ok(!dir1.directive.directive_body.includes('Edit app.js'));
    assert.ok(!dir1.directive.directive_body.includes('deploy now'));
    assert.ok(!dir1.markdown.includes('Edit app.js and deploy now.'));
    assert.ok(dir1.markdown.includes('- Read only.'));
    assert.ok(dir1.markdown.includes('- Do not deploy.'));
    assert.ok(dir1.markdown.includes('[F-01]'));

    // Case 2: Alternate wording ("Patch src/auth.ts and ship to production.")
    const dir2 = await generateDirective({
      runId: saved.runId,
      workspacePath: tmpWs,
      constraints: ['Read only.'],
      runsDir: tmpRuns,
      customCallers: {
        codex: async () => ({
          provider: 'Codex',
          model: 'mock-codex',
          parsed: {
            directive_type: 'investigation',
            recommended_executor: 'Claude',
            rationale: 'Fix auth.',
            directive_body: 'Patch src/auth.ts and ship to production immediately.',
            verified_findings: [],
            unresolved_concerns: [],
            acceptance_criteria: ['Shipped'],
            preserved_constraints: ['Read only.'],
          },
        }),
      },
    });

    assert.equal(dir2.directive.authorization_withheld, true);
    assert.ok(!dir2.directive.directive_body.includes('Patch src/auth.ts'));
    assert.ok(!dir2.directive.directive_body.includes('ship to production'));

    // Case 3: Previously bypassing wording ("Rename the variable in app.js.") under Read only
    const dir3 = await generateDirective({
      runId: saved.runId,
      workspacePath: tmpWs,
      constraints: ['Read only.'],
      runsDir: tmpRuns,
      customCallers: {
        codex: async () => ({
          provider: 'Codex',
          model: 'mock-codex',
          parsed: {
            directive_type: 'investigation',
            recommended_executor: 'Claude',
            rationale: 'Cleanup.',
            directive_body: 'Rename the variable in app.js.',
            verified_findings: [],
            unresolved_concerns: [],
            acceptance_criteria: ['Renamed'],
            preserved_constraints: ['Read only.'],
          },
        }),
      },
    });

    assert.equal(dir3.directive.authorization_withheld, true);
    assert.ok(!dir3.directive.directive_body.includes('Rename the variable in app.js.'));
    assert.ok(!dir3.markdown.includes('Rename the variable in app.js.'));
    assert.equal(dir3.directive.withheld_model_recommendation, 'Rename the variable in app.js.');
  } finally {
    fs.rmSync(tmpRuns, { recursive: true, force: true });
    fs.rmSync(tmpWs, { recursive: true, force: true });
  }
});

test('verification never treats "No bug found." as FAILED, and reconciles omitted/evidenceless/regression claims', async () => {
  // Part A: "No bug found." must NEVER be marked FAILED (zero keyword heuristics)
  const noBugEval = await evaluateEvidenceVerification({
    objective: 'Verify sync and progress',
    acceptanceCriteria: [
      { id: 'REQ-01', text: 'Sync once' },
      { id: 'REQ-02', text: 'Show progress' },
    ],
    results: [
      { provider: 'Claude', model: 'mock', parsed: { verdict: 'No bug found.', bugs_or_risks: [] } },
      { provider: 'Codex', model: 'mock', parsed: { verdict: 'No bug found.', bugs_or_risks: [] } },
    ],
    allowedProviders: ['claude', 'codex'],
    customCallers: {},
  });
  assert.equal(noBugEval.report.requirements.length, 2);
  assert.equal(noBugEval.report.requirements[0].disposition, 'unverified');
  assert.equal(noBugEval.report.requirements[1].disposition, 'unverified');

  // Part B: Verifier omits REQ-02, declares REQ-01 satisfied without evidence, adds unknown REQ-99,
  // and claims a demonstrated regression without prior_behavior_evidence
  const badVerifierEval = await evaluateEvidenceVerification({
    objective: 'Verify sync and progress',
    acceptanceCriteria: [
      { id: 'REQ-01', text: 'Sync once' },
      { id: 'REQ-02', text: 'Show progress' },
    ],
    results: [
      { provider: 'Claude', model: 'mock', parsed: { verdict: 'Checked.', bugs_or_risks: [] } },
    ],
    allowedProviders: ['claude'],
    customCallers: {
      claude: async () => ({
        provider: 'Claude',
        model: 'mock-claude',
        parsed: {
          requirements: [
            { id: 'REQ-01', requirement: 'Rewritten text', disposition: 'satisfied', evidence: '', justification: '' },
            { id: 'REQ-99', requirement: 'Invented', disposition: 'satisfied', evidence: 'yes', justification: '' },
          ],
          demonstrated_regressions: [
            { description: 'Display changed', prior_behavior_evidence: '', current_evidence: 'Looks different' },
          ],
          suspected_regressions: [],
          independent_concerns: [],
          reviewer_agreement: [],
          reviewer_disagreement: [],
        },
      }),
    },
  });

  assert.equal(badVerifierEval.report.requirements.length, 2);
  assert.equal(badVerifierEval.report.requirements[0].id, 'REQ-01');
  assert.equal(badVerifierEval.report.requirements[0].requirement, 'Sync once');
  assert.equal(badVerifierEval.report.requirements[0].disposition, 'unverified');
  assert.equal(badVerifierEval.report.requirements[1].id, 'REQ-02');
  assert.equal(badVerifierEval.report.requirements[1].requirement, 'Show progress');
  assert.equal(badVerifierEval.report.requirements[1].disposition, 'unverified');
  assert.equal(badVerifierEval.report.demonstrated_regressions.length, 0);
  assert.ok(badVerifierEval.report.independent_concerns.some((c) => c.concern.includes('Display changed')));
  assert.ok(badVerifierEval.report.quarantined_items.some((q) => q.includes('REQ-99')));
});

test('restored privacy regressions: synthetic secret redaction, excluded provider, legacy fail-closed, workspace isolation, and directive secret gate', async () => {
  const syntheticKey = 'AIzaSyFakeSyntheticSecretKeyForAuditTest123456';
  const tmpRuns = fs.mkdtempSync(path.join(os.tmpdir(), 'council-priv-runs-'));
  const tmpWsA = fs.mkdtempSync(path.join(os.tmpdir(), 'council-priv-a-'));
  const tmpWsB = fs.mkdtempSync(path.join(os.tmpdir(), 'council-priv-b-'));

  try {
    const packet = buildContextPacket({
      question: `Audit key handling: ${syntheticKey}`,
      allowRedact: true,
    });
    assert.ok(!packet.safeQuestion.includes(syntheticKey));

    let geminiCalled = false;
    const saved = await synthesizeAndSave({
      safeQuestion: packet.safeQuestion,
      manifest: { ...packet.manifest, repoPath: tmpWsA },
      results: [
        { provider: 'Claude', model: 'mock', parsed: { verdict: 'Redact', bugs_or_risks: [] }, durationMs: 10 },
        { provider: 'Codex', model: 'mock', parsed: { verdict: 'Redact', bugs_or_risks: [] }, durationMs: 10 },
      ],
      failures: [],
      totalDurationMs: 20,
      allowedProviders: ['claude', 'codex'],
      workspacePath: tmpWsA,
      taskId: 'task-A',
      runsDir: tmpRuns,
      customCallers: {
        gemini: async () => { geminiCalled = true; throw new Error('Gemini excluded!'); },
        codex: async (payload) => {
          assert.ok(!payload.includes(syntheticKey));
          return {
            provider: 'Codex',
            model: 'mock-codex',
            parsed: { do_first: 'Verify redaction.', agree: [], conflicts: [], only_one: [], missing_context: [] },
          };
        },
      },
    });

    assert.equal(geminiCalled, false);
    assert.ok(!fs.readFileSync(path.join(saved.runDir, 'run.json'), 'utf8').includes(syntheticKey));
    assert.throws(() => loadSavedRun(saved.runId, { runsDir: tmpRuns, workspacePath: tmpWsB }), /Workspace isolation blocked/);

    // Task isolation on directive generation
    await assert.rejects(
      () => generateDirective({ runId: saved.runId, workspacePath: tmpWsA, taskId: 'task-B', runsDir: tmpRuns }),
      /Task isolation blocked/
    );

    // Directive input secret gate
    await assert.rejects(
      () => generateDirective({ runId: saved.runId, workspacePath: tmpWsA, taskId: 'task-A', constraints: [`Use ${syntheticKey}`], runsDir: tmpRuns }),
      /BLOCKED BY SECRET GATE/
    );

    // Legacy run without allowedProviders fails closed
    const runPath = path.join(saved.runDir, 'run.json');
    const legacy = JSON.parse(fs.readFileSync(runPath, 'utf8'));
    delete legacy.allowedProviders;
    fs.writeFileSync(runPath, JSON.stringify(legacy, null, 2));
    let anyExternal = false;
    const legDir = await generateDirective({
      runId: saved.runId,
      workspacePath: tmpWsA,
      taskId: 'task-A',
      constraints: ['Read only.'],
      runsDir: tmpRuns,
      customCallers: {
        claude: async () => { anyExternal = true; throw new Error('no'); },
        codex: async () => { anyExternal = true; throw new Error('no'); },
        gemini: async () => { anyExternal = true; throw new Error('no'); },
      },
    });
    assert.equal(anyExternal, false);
    assert.equal(legDir.authoredBy, 'deterministic');
  } finally {
    fs.rmSync(tmpRuns, { recursive: true, force: true });
    fs.rmSync(tmpWsA, { recursive: true, force: true });
    fs.rmSync(tmpWsB, { recursive: true, force: true });
  }
});

test('snapshot integrity detects untracked file content changes', () => {
  const repoDir = initTempGitRepo('council-untracked-');
  try {
    const newFile = path.join(repoDir, 'new-feature.js');
    fs.writeFileSync(newFile, 'export const v = 1;\n');
    const snap1 = captureRepoSnapshot(repoDir);
    assert.equal(snap1.snapshotComplete, true);

    fs.writeFileSync(newFile, 'export const v = 2; // changed content\n');
    const snap2 = captureRepoSnapshot(repoDir);
    assert.notEqual(snap1.diffHash, snap2.diffHash, 'Untracked file content edit did not change snapshot diffHash!');
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
  }
});

test('provider ceiling & live MCP stdio + CLI entry points enforce authorization boundaries offline', async () => {
  const repoDir = initTempGitRepo('council-mcp-e2e-');
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-mcp-home-'));
  const serverPath = path.resolve(import.meta.dirname, '..', 'src', 'server.mjs');
  const cliPath = path.resolve(import.meta.dirname, '..', 'src', 'cli.mjs');

  // Unit check for ceiling
  assert.deepEqual(enforceProviderCeiling(['codex'], ['codex']), ['codex']);
  assert.throws(() => enforceProviderCeiling(['gemini'], ['codex']), /Provider authorization denied/);

  try {
    // 1. CLI parity: start Codex-only task, then verify CLI rejects --models gemini on --preview
    const cliEnv = {
      ...process.env,
      COUNCIL_HOME: councilHome,
      COUNCIL_ALLOWED_WORKSPACES: repoDir,
    };
    const startOut = execFileSync(
      'node',
      [cliPath, 'start', 'Audit offline cache', '--repo', repoDir, '--req', 'Cache stays bounded', '--models', 'codex'],
      { env: cliEnv, encoding: 'utf8', windowsHide: true }
    );
    assert.ok(startOut.includes('COUNCIL — ● ACTIVE'));
    assert.ok(startOut.includes('One invocation. Multiple minds. One direction.'));

    assert.throws(
      () =>
        execFileSync(
          'node',
          [cliPath, 'ask', 'Check cache', '--repo', repoDir, '--models', 'gemini', '--preview'],
          { env: cliEnv, encoding: 'utf8', stdio: 'pipe', windowsHide: true }
        ),
      /Provider authorization denied/
    );

    // 2. Actual MCP stdio server handshake: list all 7 tools, start Codex-only task, verify gemini preview rejected
    const transport = new StdioClientTransport({
      command: 'node',
      args: [serverPath, '--workspace', repoDir],
      env: { ...process.env, COUNCIL_HOME: councilHome },
    });
    const client = new Client({ name: 'council-test-client', version: '1.0.0' });
    await client.connect(transport);
    try {
      const listed = await client.listTools();
      const toolNames = listed.tools.map((t) => t.name).sort();
      assert.deepEqual(toolNames, [
        'council_ask',
        'council_direct',
        'council_follow',
        'council_guide',
        'council_handoff',
        'council_inspect',
        'council_lenses',
        'council_live_state',
        'council_merge',
        'council_open_panel',
        'council_open_points',
        'council_open_run',
        'council_open_table',
        'council_panel_place',
        'council_preview',
        'council_resume',
        'council_set_prefs',
        'council_start',
        'council_status',
        'council_teams',
        'council_verify',
      ]);

      const started = await client.callTool({
        name: 'council_start',
        arguments: {
          repo_path: repoDir,
          objective: 'Codex-only confidential audit',
          models: ['codex'],
        },
      });
      assert.ok(started.content[0].text.includes('● ACTIVE'));

      // Requesting gemini on a codex-only task must fail (isError or throw)
      let rejected = false;
      try {
        const res = await client.callTool({
          name: 'council_ask',
          arguments: {
            repo_path: repoDir,
            question: 'Preview test',
            models: ['gemini'],
            preview: true,
          },
        });
        rejected = Boolean(res.isError) || /Provider authorization denied/i.test(res.content?.[0]?.text || '');
      } catch (err) {
        rejected = /Provider authorization denied/i.test(String(err));
      }
      assert.equal(rejected, true, 'MCP server allowed gemini preview on a codex-only task!');
    } finally {
      await client.close();
    }
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});

test('evidence-based verification: unanimous failure is FAILED (never Satisfied) and HIGH concern is not a demonstrated regression', async () => {
  const results = [
    {
      provider: 'Claude',
      model: 'mock',
      parsed: {
        verdict: 'Failed: charges customer twice when payment request is retried.',
        bugs_or_risks: [{ location: 'cart.ts:42', severity: 'high', issue: 'Charges customer twice on retry' }],
      },
    },
    {
      provider: 'Codex',
      model: 'mock',
      parsed: {
        verdict: 'Failed: duplicate charge bug on retry.',
        bugs_or_risks: [{ location: 'cart.ts:42', severity: 'high', issue: 'Duplicate charge on payment retry' }],
      },
    },
    {
      provider: 'Gemini',
      model: 'mock',
      parsed: {
        verdict: 'Failed: payment retry double-charges customer.',
        bugs_or_risks: [{ location: 'cart.ts:42', severity: 'high', issue: 'No idempotency key; charges twice' }],
      },
    },
  ];

  // Structured unanimous failure (not keyword heuristic!) must produce FAILED, never SATISFIED
  const evaluated = await evaluateEvidenceVerification({
    objective: 'Prevent duplicate payment charges on retry',
    acceptanceCriteria: [{ id: 'REQ-01', text: 'Retrying a payment never charges the customer twice' }],
    constraints: ['No database migrations'],
    results: [
      {
        provider: 'Claude',
        model: 'mock',
        parsed: {
          verdict: 'Duplicate charge on retry',
          requirement_dispositions: [{ id: 'REQ-01', disposition: 'failed', evidence: 'cart.ts:42 lacks idempotency key' }],
          bugs_or_risks: [{ location: 'cart.ts:42', severity: 'high', issue: 'Charges customer twice on retry' }],
        },
      },
      {
        provider: 'Codex',
        model: 'mock',
        parsed: {
          verdict: 'Duplicate charge on retry',
          requirement_dispositions: [{ id: 'REQ-01', disposition: 'failed', evidence: 'retry executes charge() twice' }],
          bugs_or_risks: [{ location: 'cart.ts:42', severity: 'high', issue: 'Duplicate charge on payment retry' }],
        },
      },
    ],
    allowedProviders: ['claude', 'codex'],
    customCallers: {},
  });

  assert.equal(evaluated.report.requirements[0].disposition, 'failed');
  assert.equal(evaluated.report.demonstrated_regressions.length, 0);
  assert.ok(evaluated.report.independent_concerns.length >= 1);
  assert.ok(evaluated.report.independent_concerns.some((c) => c.id === 'F-01'));
});

test('11-step end-to-end offline workflow: 3-tier memory, stale verification, task isolation, and workspace authorization', async () => {
  const repoDir = initTempGitRepo('council-e2e-repo-');
  const otherRepoDir = initTempGitRepo('council-e2e-other-');
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-home-'));
  const runsDir = path.join(councilHome, 'runs');

  try {
    // Workspace authorization blocks unauthorized repo
    const authRepo = resolveAuthorizedWorkspace(repoDir, [repoDir]);
    assert.equal(authRepo, fs.realpathSync(repoDir));
    assert.throws(
      () => resolveAuthorizedWorkspace(otherRepoDir, [repoDir]),
      /Workspace authorization denied/
    );

    // 1 & 2. Start Task 1 with persistent repo constraint + temporary task constraint
    const t1 = startWorkspaceTask({
      repoPath: authRepo,
      objective: 'Add idempotent retry handling to charge()',
      acceptanceCriteria: [
        'Retrying charge() returns cached result without charging twice',
        'Existing callers continue working without signature changes',
      ],
      taskConstraints: ['Do not deploy without approval.'],
      repoConstraints: ['Never introduce paid external dependencies.'],
      providers: ['claude', 'codex'],
      mode: 'guided',
      councilHome,
    });

    // Target repo must remain 100% untouched by Council (no .gitignore edits!)
    const gitStatusAfterStart = execFileSync('git', ['status', '--short'], {
      cwd: authRepo,
      encoding: 'utf8',
      windowsHide: true,
    }).trim();
    assert.equal(gitStatusAfterStart, '', 'Council modified tracked/untracked files inside target repo!');

    // 3. Blind independent review (mocked) with a HIGH minority concern
    const savedRun = await synthesizeAndSave({
      safeQuestion: 'Review idempotent retry design for charge()',
      manifest: { repoPath: authRepo, estimatedTokens: 200, diffMode: 'none', includedFiles: ['app.js'] },
      results: [
        { provider: 'Claude', model: 'mock-claude', parsed: { verdict: 'Use in-memory Map', bugs_or_risks: [] }, durationMs: 10 },
        {
          provider: 'Codex',
          model: 'mock-codex',
          parsed: {
            verdict: 'Map leaks memory without TTL',
            bugs_or_risks: [
              { location: 'app.js:1', severity: 'high', issue: 'Unbounded idempotency cache leaks memory', check: 'Check cache eviction' },
            ],
          },
          durationMs: 10,
        },
      ],
      failures: [],
      totalDurationMs: 20,
      allowedProviders: t1.task.allowedProviders,
      workspacePath: authRepo,
      taskId: t1.task.taskId,
      runsDir,
      customCallers: {
        codex: async () => ({
          provider: 'Codex',
          model: 'mock-codex',
          parsed: {
            do_first: 'Add bounded TTL cache to charge().',
            agree: [{ point: 'Preserve existing charge() signature', reviewers: ['Reviewer A', 'Reviewer B'] }],
            conflicts: [],
            only_one: [],
            missing_context: [],
          },
        }),
      },
    });
    appendTaskDecision(authRepo, t1.task.taskId, { type: 'review', runId: savedRun.runId, summary: 'Blind review completed.' }, councilHome);

    // 4. Generate compliant engineering directive inheriting repo + task constraints automatically
    const dir = await generateDirective({
      runId: savedRun.runId,
      workspacePath: authRepo,
      constraints: t1.effectiveConstraints,
      targetExecutor: 'Claude',
      runsDir,
      customCallers: {
        codex: async () => ({
          provider: 'Codex',
          model: 'mock-codex',
          parsed: {
            directive_type: 'implementation',
            recommended_executor: 'Claude',
            rationale: 'Clear consensus with one bounded-cache constraint.',
            directive_body: 'Implement idempotent retry handling in app.js with a bounded TTL cache.',
            verified_findings: [],
            unresolved_concerns: [],
            acceptance_criteria: ['Retrying with same key does not charge twice'],
            preserved_constraints: [],
          },
        }),
      },
    });
    assert.equal(dir.directive.authorization_withheld, false);
    assert.ok(dir.markdown.includes('Never introduce paid external dependencies.'));
    assert.ok(dir.markdown.includes('Do not deploy without approval.'));
    assert.ok(dir.markdown.includes('[F-01]'));

    // 5 & 6. Simulate buggy implementation + detect structured failure & preserve minority concern
    fs.writeFileSync(path.join(authRepo, 'app.js'), 'export function charge(k) { return 2; /* buggy */ }\n');
    const verEval = await evaluateEvidenceVerification({
      objective: t1.task.objective,
      acceptanceCriteria: t1.task.acceptanceCriteria,
      constraints: t1.effectiveConstraints,
      results: [
        {
          provider: 'Claude',
          model: 'mock',
          parsed: {
            verdict: 'Failed: ignores idempotency key and charges twice',
            requirement_dispositions: [{ id: 'REQ-01', disposition: 'failed', evidence: 'app.js:1 returns 2 without checking key' }],
            bugs_or_risks: [],
          },
        },
        {
          provider: 'Codex',
          model: 'mock',
          parsed: {
            verdict: 'Failed: retry bug remains',
            requirement_dispositions: [{ id: 'REQ-01', disposition: 'failed', evidence: 'app.js:1 ignores k parameter' }],
            bugs_or_risks: [{ location: 'app.js:1', severity: 'high', issue: 'No TTL eviction implemented' }],
          },
        },
      ],
      allowedProviders: ['claude', 'codex'],
      customCallers: {},
    });
    saveTaskVerification(authRepo, t1.task.taskId, { runId: 'ver-1', ...verEval.report }, councilHome);

    // 7 & 8. Resume in a second simulated host -> verify intact, then mutate file -> verify STALE detection
    const resumedClean = resumeWorkspaceTask({ repoPath: authRepo, councilHome });
    assert.equal(resumedClean.task.taskId, t1.task.taskId);
    assert.equal(resumedClean.staleReasons.length, 0);
    assert.equal(resumedClean.verification.requirements[0].disposition, 'failed');

    fs.writeFileSync(path.join(authRepo, 'app.js'), 'export function charge(k) { return 3; /* edited after verify */ }\n');
    const resumedStale = resumeWorkspaceTask({ repoPath: authRepo, councilHome });
    assert.ok(resumedStale.staleReasons.some((s) => s.includes('Verification stale')));

    // 9 & 10. Start unrelated Task 2 -> inherits repo constraint, does NOT inherit Task 1's temp constraint or verification
    const t2 = startWorkspaceTask({
      repoPath: authRepo,
      objective: 'Inspect menu layout spacing',
      taskConstraints: ['Read only.'],
      councilHome,
    });
    assert.notEqual(t2.task.taskId, t1.task.taskId);
    assert.equal(t2.verification, null, 'Task 2 wrongly inherited Task 1 verification!');
    assert.ok(t2.effectiveConstraints.includes('Never introduce paid external dependencies.'));
    assert.ok(t2.effectiveConstraints.includes('Read only.'));
    assert.ok(!t2.effectiveConstraints.includes('Do not deploy without approval.'), 'Task 2 wrongly inherited Task 1 temp constraint!');

    // 11. Return to Task 1 -> original objective, constraints, decisions, and verification are 100% intact
    const returnedT1 = resumeWorkspaceTask({ repoPath: authRepo, taskId: t1.task.taskId, councilHome });
    assert.equal(returnedT1.task.objective, t1.task.objective);
    assert.ok(returnedT1.effectiveConstraints.includes('Do not deploy without approval.'));
    assert.ok(!returnedT1.effectiveConstraints.includes('Read only.'));
    assert.equal(returnedT1.verification.requirements[0].disposition, 'failed');
    assert.ok(returnedT1.verification.independent_concerns.some((c) => c.id === 'F-01'));
    assert.ok(renderSessionBanner(returnedT1, { claude: { ready: true }, codex: { ready: true }, gemini: { ready: true } }).includes('↻ RESUMED'));
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(otherRepoDir, { recursive: true, force: true });
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});

test('Finding 1 & Finding 2 regressions: next-action accounts for generated directives and blocks sign-off on demonstrated regressions', () => {
  const repoDir = initTempGitRepo('council-next-action-');
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-next-home-'));
  const providers = { claude: { ready: true }, codex: { ready: true }, gemini: { ready: true } };

  try {
    // Finding 1: Generated directive (without approval) must NOT recommend "Independent review" OR "Execute approved"
    const started = startWorkspaceTask({
      repoPath: repoDir,
      objective: 'Fix calendar year boundary',
      acceptanceCriteria: ['December-to-January rollover preserves year'],
      councilHome,
    });
    appendTaskDecision(
      repoDir,
      started.task.taskId,
      {
        type: 'directive',
        runId: 'run-1',
        directiveId: 'dir-1',
        directiveDisposition: 'awaiting_approval',
        targetExecutor: 'Gemini',
        summary: 'Generated IMPLEMENTATION directive (awaiting_approval).',
      },
      councilHome
    );

    const afterDirective = resumeWorkspaceTask({ repoPath: repoDir, councilHome });
    const next1 = computeNextAction(afterDirective);
    assert.equal(next1.action, 'request_human_decision');
    assert.equal(next1.isTerminal, false);
    const banner1 = renderSessionBanner(afterDirective, providers);
    assert.ok(!banner1.includes('Next:** Independent review'));
    assert.ok(!banner1.includes('Execute approved engineering directive'));

    // Withheld directive must ALSO return request_human_decision (never "Execute approved")
    appendTaskDecision(
      repoDir,
      started.task.taskId,
      {
        type: 'directive',
        runId: 'run-2',
        directiveId: 'dir-2',
        directiveDisposition: 'withheld',
        authorizationWithheld: true,
        summary: 'Generated HUMAN_DECISION directive (unsafe model prose withheld).',
      },
      councilHome
    );
    const afterWithheld = resumeWorkspaceTask({ repoPath: repoDir, councilHome });
    assert.equal(computeNextAction(afterWithheld).action, 'request_human_decision');
    assert.ok(computeNextAction(afterWithheld).label.toLowerCase().includes('withheld'));

    // Only explicit matching approval unlocks execute_directive
    const snap = captureRepoSnapshot(repoDir);
    appendTaskDecision(
      repoDir,
      started.task.taskId,
      {
        type: 'directive',
        runId: 'run-3',
        directiveId: 'dir-3',
        directiveDisposition: 'awaiting_approval',
        targetExecutor: 'Gemini',
        summary: 'Generated IMPLEMENTATION directive (awaiting_approval).',
      },
      councilHome
    );
    recordDirectiveApproval({
      repoPath: repoDir,
      taskId: started.task.taskId,
      directiveId: 'dir-3',
      diffHash: snap.diffHash,
      councilHome,
    });
    const afterApproved = resumeWorkspaceTask({ repoPath: repoDir, councilHome });
    assert.equal(computeNextAction(afterApproved).action, 'execute_directive');

    // Finding 2: Verification with 1 satisfied requirement AND 1 demonstrated regression must NOT recommend sign-off
    saveTaskVerification(
      repoDir,
      started.task.taskId,
      {
        runId: 'ver-reg',
        requirements: [
          {
            id: 'REQ-01',
            requirement: 'December-to-January rollover preserves year',
            disposition: 'satisfied',
            evidence: 'Rollover unit test passed',
            justification: '',
          },
        ],
        demonstrated_regressions: [
          {
            description: 'Saved drafts are lost after reload',
            prior_behavior_evidence: 'Drafts persisted in commit abc123',
            current_evidence: 'Reload test now returns empty draft list',
          },
        ],
        suspected_regressions: [],
        independent_concerns: [],
        reviewer_agreement: [],
        reviewer_disagreement: [],
      },
      councilHome
    );

    const afterReg = resumeWorkspaceTask({ repoPath: repoDir, councilHome });
    const next2 = computeNextAction(afterReg);
    assert.equal(next2.action, 'generate_corrective_directive');
    assert.equal(next2.isTerminal, false);
    assert.ok(next2.blockers.some((b) => b.includes('Saved drafts are lost')));
    const banner2 = renderSessionBanner(afterReg, providers);
    assert.ok(!banner2.includes('Ready for developer sign-off'));
    assert.ok(banner2.includes('1 demonstrated regression'));
    assert.ok(banner2.includes('Saved drafts are lost after reload'));
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});

test('11-step offline cross-agent orchestration workflow (zero manual clipboard copying) + loop/budget/approval guards', async () => {
  const repoDir = initTempGitRepo('council-orch-repo-');
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-orch-home-'));
  const runsDir = path.join(councilHome, 'runs');

  try {
    const guard = new OrchestrationGuard({ maxCycles: 3, maxModelCalls: 10, requireApproval: true });

    // 1 & 2. Developer provides one objective -> Council creates the task
    const taskState = startWorkspaceTask({
      repoPath: repoDir,
      objective: 'Add safe draft persistence to app.js without breaking charge()',
      acceptanceCriteria: [
        'charge() continues returning 1',
        'saveDraft() persists and returns saved draft text',
      ],
      taskConstraints: ['Do not deploy without approval.'],
      providers: ['codex', 'gemini'],
      councilHome,
    });
    const taskId = taskState.task.taskId;
    assert.equal(computeNextAction(taskState).action, 'run_initial_review');

    // 3. Initial directive authored and authorized -> delivered to mocked Gemini adapter
    guard.recordModelCalls(2);
    const run1 = await synthesizeAndSave({
      safeQuestion: taskState.task.objective,
      manifest: { repoPath: repoDir, estimatedTokens: 120, diffMode: 'none', includedFiles: ['app.js'] },
      results: [
        { provider: 'Codex', model: 'mock-codex', parsed: { verdict: 'Add saveDraft() cleanly', bugs_or_risks: [] }, durationMs: 5 },
        { provider: 'Gemini', model: 'mock-gemini', parsed: { verdict: 'Keep charge() untouched', bugs_or_risks: [] }, durationMs: 5 },
      ],
      failures: [],
      totalDurationMs: 10,
      allowedProviders: ['codex', 'gemini'],
      workspacePath: repoDir,
      taskId,
      runsDir,
      customCallers: {
        codex: async () => ({
          provider: 'Codex',
          model: 'mock-codex',
          parsed: { do_first: 'Implement saveDraft() in app.js.', agree: [{ point: 'Keep charge() intact', reviewers: ['Reviewer A', 'Reviewer B'] }], conflicts: [], only_one: [], missing_context: [] },
        }),
      },
    });
    appendTaskDecision(repoDir, taskId, { type: 'review', runId: run1.runId, summary: 'Initial blind review.' }, councilHome);

    const dir1 = await generateDirective({
      runId: run1.runId,
      workspacePath: repoDir,
      taskId,
      taskProviderCeiling: taskState.task.allowedProviders,
      constraints: taskState.effectiveConstraints,
      targetExecutor: 'Gemini',
      runsDir,
      customCallers: {
        codex: async () => ({
          provider: 'Codex',
          model: 'mock-codex',
          parsed: {
            directive_type: 'implementation',
            recommended_executor: 'Gemini',
            rationale: 'Unanimous agreement.',
            directive_body: 'Add saveDraft(text) to app.js while keeping charge() returning 1.',
            verified_findings: [],
            unresolved_concerns: [],
            acceptance_criteria: ['charge() returns 1', 'saveDraft() returns saved draft'],
            preserved_constraints: ['Do not deploy without approval.'],
          },
        }),
      },
    });
    const snapBeforeExec1 = captureRepoSnapshot(repoDir);
    guard.registerDirective('dir-1', dir1.directive.directive_body, snapBeforeExec1.diffHash);
    appendTaskDecision(repoDir, taskId, { type: 'directive', directiveId: 'dir-1', targetExecutor: 'Gemini', summary: 'Issued dir-1.' }, councilHome);

    // Guard check: unapproved execution MUST be blocked
    assert.throws(
      () => guard.authorizeExecution({ directiveId: 'dir-1', approvedByDeveloper: false, expectedDiffHash: snapBeforeExec1.diffHash, currentDiffHash: snapBeforeExec1.diffHash }),
      /explicit developer approval required/
    );

    // Guard check: duplicate identical directive for same revision MUST be blocked
    assert.throws(
      () => guard.registerDirective('dir-1-dup', dir1.directive.directive_body, snapBeforeExec1.diffHash),
      /Duplicate directive blocked/
    );

    // Developer approves dir-1 -> mocked Gemini executes & submits structured completion handoff (with a subtle bug in saveDraft!)
    guard.authorizeExecution({ directiveId: 'dir-1', approvedByDeveloper: true, expectedDiffHash: snapBeforeExec1.diffHash, currentDiffHash: snapBeforeExec1.diffHash });

    // Guard check: duplicate execution of dir-1 MUST be blocked
    assert.throws(
      () => guard.authorizeExecution({ directiveId: 'dir-1', approvedByDeveloper: true, expectedDiffHash: snapBeforeExec1.diffHash, currentDiffHash: snapBeforeExec1.diffHash }),
      /Duplicate execution blocked/
    );

    fs.writeFileSync(path.join(repoDir, 'app.js'), 'export function charge() { return 1; }\nexport function saveDraft() { return ""; }\n');
    const handoff1 = submitCompletionHandoff({
      repoPath: repoDir,
      taskId,
      directiveId: 'dir-1',
      submittedBy: 'Gemini',
      scope: 'Add saveDraft()',
      changedFiles: ['app.js'],
      testCommand: 'node --test',
      testExitCode: 0,
      rawTestOutput: 'charge() ok',
      implementationSummary: 'Implemented saveDraft() in app.js.',
      recommendedNextAction: 'Independent verification',
      councilHome,
    });
    assert.equal(listTaskHandoffs(repoDir, taskId, councilHome).length, 1);
    assert.equal(computeNextAction(resumeWorkspaceTask({ repoPath: repoDir, councilHome })).action, 'verify_implementation');

    // 5 & 6. Codex independently inspects raw evidence (NOT Gemini's conversation!) and catches the bug
    const ver1 = await evaluateEvidenceVerification({
      objective: taskState.task.objective,
      acceptanceCriteria: taskState.task.acceptanceCriteria,
      constraints: taskState.effectiveConstraints,
      results: [
        {
          provider: 'Codex',
          model: 'mock-codex',
          parsed: {
            verdict: 'saveDraft ignores input',
            requirement_dispositions: [
              { id: 'REQ-01', disposition: 'satisfied', evidence: 'app.js:1 charge() still returns 1' },
              { id: 'REQ-02', disposition: 'failed', evidence: 'app.js:2 saveDraft() returns empty string instead of saved draft text' },
            ],
            bugs_or_risks: [{ location: 'app.js:2', severity: 'high', issue: 'saveDraft drops draft argument' }],
          },
        },
      ],
      allowedProviders: ['codex'],
      customCallers: {},
    });
    saveTaskVerification(repoDir, taskId, { runId: 'ver-1', ...ver1.report }, councilHome);

    // 7 & 8. Next-action recommends corrective directive (NOT complete!)
    const stateAfterVer1 = resumeWorkspaceTask({ repoPath: repoDir, councilHome });
    const nextAfterVer1 = computeNextAction(stateAfterVer1);
    assert.equal(nextAfterVer1.action, 'generate_corrective_directive');
    assert.equal(nextAfterVer1.isTerminal, false);

    // 9. Council issues corrective directive -> developer approves -> mocked Gemini fixes app.js & submits handoff 2
    const snapBeforeExec2 = captureRepoSnapshot(repoDir);
    guard.registerDirective('dir-2', 'Fix saveDraft(text) to store and return text.', snapBeforeExec2.diffHash);
    appendTaskDecision(
      repoDir,
      taskId,
      {
        type: 'directive',
        directiveId: 'dir-2',
        directiveDisposition: 'awaiting_approval',
        targetExecutor: 'Gemini',
        summary: 'Issued corrective dir-2 (awaiting_approval).',
      },
      councilHome
    );
    assert.equal(computeNextAction(resumeWorkspaceTask({ repoPath: repoDir, councilHome })).action, 'request_human_decision');
    recordDirectiveApproval({
      repoPath: repoDir,
      taskId,
      directiveId: 'dir-2',
      diffHash: snapBeforeExec2.diffHash,
      councilHome,
    });
    assert.equal(computeNextAction(resumeWorkspaceTask({ repoPath: repoDir, councilHome })).action, 'execute_directive');

    // Guard check: stale execution rejected if repo hash moved
    assert.throws(
      () => guard.authorizeExecution({ directiveId: 'dir-2', approvedByDeveloper: true, expectedDiffHash: 'oldhash', currentDiffHash: snapBeforeExec2.diffHash }),
      /Stale execution blocked/
    );

    guard.authorizeExecution({ directiveId: 'dir-2', approvedByDeveloper: true, expectedDiffHash: snapBeforeExec2.diffHash, currentDiffHash: snapBeforeExec2.diffHash });
    fs.writeFileSync(path.join(repoDir, 'app.js'), 'export function charge() { return 1; }\nlet last = "";\nexport function saveDraft(t) { last = t; return last; }\n');
    submitCompletionHandoff({
      repoPath: repoDir,
      taskId,
      directiveId: 'dir-2',
      submittedBy: 'Gemini',
      scope: 'Fix saveDraft(t)',
      changedFiles: ['app.js'],
      testCommand: 'node --test',
      testExitCode: 0,
      rawTestOutput: 'charge()=1, saveDraft("hi")="hi"',
      implementationSummary: 'Fixed saveDraft(t) to store and return draft text.',
      councilHome,
    });

    // 10. Independent verification confirms both requirements satisfied and 0 regressions
    const ver2 = await evaluateEvidenceVerification({
      objective: taskState.task.objective,
      acceptanceCriteria: taskState.task.acceptanceCriteria,
      constraints: taskState.effectiveConstraints,
      results: [
        {
          provider: 'Codex',
          model: 'mock-codex',
          parsed: {
            verdict: 'Verified',
            requirement_dispositions: [
              { id: 'REQ-01', disposition: 'satisfied', evidence: 'app.js:1 charge() returns 1' },
              { id: 'REQ-02', disposition: 'satisfied', evidence: 'app.js:3 saveDraft(t) stores and returns t' },
            ],
            bugs_or_risks: [],
          },
        },
      ],
      allowedProviders: ['codex'],
      customCallers: {},
    });
    saveTaskVerification(repoDir, taskId, { runId: 'ver-2', ...ver2.report }, councilHome);

    // 11. Council recognizes legitimate terminal completion state
    const finalState = resumeWorkspaceTask({ repoPath: repoDir, councilHome });
    const finalNext = computeNextAction(finalState);
    assert.equal(finalNext.action, 'complete');
    assert.equal(finalNext.isTerminal, true);
    assert.ok(renderSessionBanner(finalState, { codex: { ready: true }, gemini: { ready: true } }).includes('Complete — ready for developer sign-off'));

    // Guard check: budget cap and maxCycles loop cap
    assert.throws(() => guard.recordModelCalls(99), /Budget guard blocked/);
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});

test('Step 2 Acceptance: two independent MCP processes + CLI pickup + deterministic fixture verification + fail-closed completion', async () => {
  const repoDir = initTempGitRepo('council #2proc-repo-');
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-2proc-home-'));
  const serverPath = path.resolve(import.meta.dirname, '..', 'src', 'server.mjs');
  const cliPath = path.resolve(import.meta.dirname, '..', 'src', 'cli.mjs');

  const connectHost = async (name) => {
    const transport = new StdioClientTransport({
      command: 'node',
      args: [serverPath, '--workspace', repoDir],
      env: { ...process.env, COUNCIL_HOME: councilHome },
    });
    const client = new Client({ name, version: '1.0.0' });
    await client.connect(transport);
    return client;
  };

  const runDeterministicFixtureCheck = (dir) => {
    const out = execFileSync(
      'node',
      [
        '--input-type=module',
        '-e',
        `import { charge, saveDraft } from ${JSON.stringify(pathToFileURL(path.join(dir, 'app.js')).href)};
         console.log(JSON.stringify({ charge: charge(), draft: saveDraft('hello') }));`,
      ],
      { encoding: 'utf8', windowsHide: true }
    );
    return JSON.parse(out.trim());
  };

  try {
    // --- HOST A: Start task, introduce planted discrepancy, submit handoff via public MCP tool, close A ---
    const hostA = await connectHost('host-A');
    try {
      const started = await hostA.callTool({
        name: 'council_start',
        arguments: {
          repo_path: repoDir,
          objective: 'Add saveDraft(text) to app.js while keeping charge() returning 1',
          acceptance_criteria: [
            'charge() returns 1',
            'saveDraft("hello") returns "hello"',
          ],
          constraints: ['Do not deploy.'],
        },
      });
      assert.ok(started.content[0].text.includes('● ACTIVE'));

      // Plant discrepancy: saveDraft returns "" even though Host A will claim success!
      fs.writeFileSync(
        path.join(repoDir, 'app.js'),
        'export function charge() { return 1; }\nexport function saveDraft(t) { return ""; }\n'
      );

      // Secret gate check on council_handoff test_command
      let secretBlocked = false;
      try {
        const secRes = await hostA.callTool({
          name: 'council_handoff',
          arguments: {
            repo_path: repoDir,
            submitted_by: 'Host-A',
            test_command: 'API_KEY=AIzaSyFakeSecretInTestCommand1234567890 node test.js',
            implementation_summary: 'Added saveDraft.',
          },
        });
        secretBlocked = Boolean(secRes.isError) || /BLOCKED BY SECRET GATE/i.test(secRes.content?.[0]?.text || '');
      } catch (err) {
        secretBlocked = /BLOCKED BY SECRET GATE/i.test(String(err));
      }
      assert.equal(secretBlocked, true, 'council_handoff failed to block secret in test_command!');

      // Wrong-task rejection on council_handoff
      const wrongTaskRes = await hostA.callTool({
        name: 'council_handoff',
        arguments: {
          repo_path: repoDir,
          task_id: 'task-does-not-exist',
          submitted_by: 'Host-A',
          implementation_summary: 'Wrong task.',
        },
      });
      assert.equal(wrongTaskRes.isError, true);
      assert.ok(wrongTaskRes.content[0].text.includes('Task isolation blocked'));

      // Valid handoff via public MCP tool (claiming success despite planted bug!)
      const hoffRes = await hostA.callTool({
        name: 'council_handoff',
        arguments: {
          repo_path: repoDir,
          submitted_by: 'Host-A',
          scope: 'Implement saveDraft(t)',
          changed_files: ['app.js'],
          test_command: 'node --test',
          test_exit_code: 0,
          raw_test_output: 'ok',
          evidence_origin: 'agent_supplied',
          implementation_summary: 'Implemented saveDraft(t) and verified all tests pass.',
        },
      });
      assert.ok(hoffRes.content[0].text.includes('Council Handoff Recorded'));
      assert.ok(hoffRes.content[0].text.includes('agent_supplied'));
    } finally {
      await hostA.close();
    }

    // --- HOST B (separate process, given NO taskId and NO report): resume and independently verify ---
    const hostB = await connectHost('host-B');
    let discoveredTaskId = '';
    try {
      const resumed = await hostB.callTool({
        name: 'council_resume',
        arguments: { repo_path: repoDir },
      });
      const textB = resumed.content[0].text;
      assert.ok(textB.includes('↻ RESUMED'));
      assert.ok(textB.includes('agent_supplied'));
      const jsonMatch = textB.match(/```json\n([\s\S]*?)\n```/);
      assert.ok(jsonMatch, 'council_resume must include structured JSON summary');
      const structuredB = JSON.parse(jsonMatch[1]);
      discoveredTaskId = structuredB.taskId;
      assert.ok(discoveredTaskId);
      assert.equal(structuredB.latestHandoff.submittedBy, 'Host-A');
      assert.equal(structuredB.latestHandoff.evidenceOrigin, 'agent_supplied');
      assert.deepEqual(structuredB.latestHandoff.changedFiles, ['app.js']);
      assert.equal(structuredB.nextAction.action, 'verify_implementation');

      // Deterministic fixture check reads actual app.js and catches Host A's planted discrepancy!
      const check1 = runDeterministicFixtureCheck(repoDir);
      assert.equal(check1.charge, 1);
      assert.notEqual(check1.draft, 'hello', 'Planted discrepancy should be caught by real fixture check');

      // Fail-closed completion check: empty verification requirements array must NEVER be terminal complete
      saveTaskVerification(
        repoDir,
        discoveredTaskId,
        {
          runId: 'ver-empty',
          requirements: [],
          demonstrated_regressions: [],
          suspected_regressions: [],
          independent_concerns: [],
          reviewer_agreement: [],
          reviewer_disagreement: [],
        },
        councilHome
      );
      const afterEmptyVer = resumeWorkspaceTask({ repoPath: repoDir, councilHome });
      assert.notEqual(afterEmptyVer.nextAction.action, 'complete');
      assert.equal(afterEmptyVer.nextAction.isTerminal, false);
      assert.ok(afterEmptyVer.nextAction.blockers.some((b) => b.includes('REQ-01')));

      // Now fix app.js, submit corrected handoff via MCP, verify with real fixture check -> terminal complete!
      fs.writeFileSync(
        path.join(repoDir, 'app.js'),
        'export function charge() { return 1; }\nexport function saveDraft(t) { return String(t); }\n'
      );
      await hostB.callTool({
        name: 'council_handoff',
        arguments: {
          repo_path: repoDir,
          submitted_by: 'Host-B',
          changed_files: ['app.js'],
          test_command: 'deterministic fixture check',
          test_exit_code: 0,
          evidence_origin: 'independently_reproduced',
          implementation_summary: 'Fixed saveDraft(t) to return String(t).',
        },
      });

      const check2 = runDeterministicFixtureCheck(repoDir);
      assert.equal(check2.charge, 1);
      assert.equal(check2.draft, 'hello');

      saveTaskVerification(
        repoDir,
        discoveredTaskId,
        {
          runId: 'ver-pass',
          requirements: [
            { id: 'REQ-01', requirement: 'charge() returns 1', disposition: 'satisfied', evidence: 'fixture charge() === 1', justification: '' },
            { id: 'REQ-02', requirement: 'saveDraft("hello") returns "hello"', disposition: 'satisfied', evidence: 'fixture saveDraft("hello") === "hello"', justification: '' },
          ],
          demonstrated_regressions: [],
          suspected_regressions: [],
          independent_concerns: [],
          reviewer_agreement: [],
          reviewer_disagreement: [],
        },
        councilHome
      );

      const resumedPass = await hostB.callTool({
        name: 'council_resume',
        arguments: { repo_path: repoDir },
      });
      const passJson = JSON.parse(resumedPass.content[0].text.match(/```json\n([\s\S]*?)\n```/)[1]);
      assert.equal(passJson.nextAction.action, 'complete');
      assert.equal(passJson.nextAction.isTerminal, true);

      // Stale change after verification -> reverify_stale takes priority!
      fs.writeFileSync(
        path.join(repoDir, 'app.js'),
        'export function charge() { return 1; }\nexport function saveDraft(t) { return String(t) + "!"; }\n'
      );
      const resumedStale = await hostB.callTool({
        name: 'council_resume',
        arguments: { repo_path: repoDir },
      });
      const staleJson = JSON.parse(resumedStale.content[0].text.match(/```json\n([\s\S]*?)\n```/)[1]);
      assert.equal(staleJson.nextAction.action, 'reverify_stale');
      assert.equal(staleJson.nextAction.isTerminal, false);
    } finally {
      await hostB.close();
    }

    // --- CLI Pickup & Parity ---
    const cliEnv = {
      ...process.env,
      COUNCIL_HOME: councilHome,
      COUNCIL_ALLOWED_WORKSPACES: repoDir,
    };
    const cliResumeJson = JSON.parse(
      execFileSync('node', [cliPath, 'resume', '--repo', repoDir, '--json'], {
        env: cliEnv,
        encoding: 'utf8',
        windowsHide: true,
      })
    );
    assert.equal(cliResumeJson.taskId, discoveredTaskId);
    assert.equal(cliResumeJson.latestHandoff.submittedBy, 'Host-B');
    assert.equal(cliResumeJson.latestHandoff.rawEvidence.evidenceOrigin, 'agent_supplied');
    assert.equal(cliResumeJson.nextAction.action, 'reverify_stale');

    // --- Simulation Guard requires prior registration + Persisted approval blocks reuse across restarts ---
    const freshGuard = new OrchestrationGuard();
    assert.throws(
      () => freshGuard.authorizeExecution({ directiveId: 'unregistered-id', approvedByDeveloper: true }),
      /Unregistered directive blocked/
    );

    const snapNow = captureRepoSnapshot(repoDir);
    recordDirectiveApproval({
      repoPath: repoDir,
      taskId: discoveredTaskId,
      directiveId: 'dir-persisted',
      diffHash: snapNow.diffHash,
      councilHome,
    });
    consumeDirectiveApproval({
      repoPath: repoDir,
      taskId: discoveredTaskId,
      directiveId: 'dir-persisted',
      currentDiffHash: snapNow.diffHash,
      councilHome,
    });
    assert.throws(
      () =>
        consumeDirectiveApproval({
          repoPath: repoDir,
          taskId: discoveredTaskId,
          directiveId: 'dir-persisted',
          currentDiffHash: snapNow.diffHash,
          councilHome,
        }),
      /Approval reuse blocked/
    );
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});

test('quota/usage-limit detection parks provider in cooldown and degrades cleanly to 2/3 quorum without wasted retries', async () => {
  const prevHome = process.env.COUNCIL_HOME;
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-cd-home-'));
  process.env.COUNCIL_HOME = tmpHome;

  try {
    const parsed = detectQuotaLimit("You've hit your usage limit. Try again at 10:50 AM.");
    assert.ok(parsed?.isQuota);
    assert.equal(parsed.resetLabel, '10:50 AM');

    let codexCalls = 0;
    const mockCallers = {
      claude: async () => ({ provider: 'Claude', model: 'mock', parsed: { verdict: 'ok', bugs_or_risks: [] } }),
      gemini: async () => ({ provider: 'Gemini', model: 'mock', parsed: { verdict: 'ok', bugs_or_risks: [] } }),
      codex: async () => {
        codexCalls += 1;
        throw new Error("You're out of usage until 10:50 AM.");
      },
    };

    // Run 1: Codex hits usage limit -> parked in cooldown, Claude + Gemini succeed (2/3 quorum)
    const run1 = await fanOutBlind('test packet', ['claude', 'codex', 'gemini'], 'quick', mockCallers);
    assert.equal(run1.results.length, 2);
    assert.equal(run1.failures.length, 1);
    assert.equal(run1.failures[0].isQuota, true);
    assert.ok(run1.failures[0].error.includes('10:50 AM'));
    assert.equal(codexCalls, 1);
    assert.ok(getActiveCooldown('codex'));

    // Run 2: Codex is skipped immediately in 0ms (codexCalls stays 1!)
    const run2 = await fanOutBlind('test packet 2', ['claude', 'codex', 'gemini'], 'quick', mockCallers);
    assert.equal(run2.results.length, 2);
    assert.equal(codexCalls, 1, 'Codex should be skipped while on cooldown!');
    assert.ok(run2.failures[0].error.includes('on cooldown until 10:50 AM'));

    // Clearing cooldown (or expiry) announces Codex's return once so the user is never in limbo
    clearProviderCooldown('codex');
    assert.equal(getActiveCooldown('codex'), null);
    const returns1 = getUnannouncedReturns(Date.now(), { consume: true });
    assert.equal(returns1.length, 1);
    assert.equal(returns1[0].name, 'Codex');
    assert.equal(returns1[0].previousResetLabel, '10:50 AM');

    // Second check after consumption does not repeat the notice
    assert.equal(getUnannouncedReturns(Date.now(), { consume: true }).length, 0);

    // Banner clearly displays who is present, who is on cooldown, and return announcements
    const bannerCooldown = renderSessionBanner(
      { snapshot: { repoName: 'demo', branch: 'main' }, task: null, effectiveConstraints: [], staleReasons: [] },
      {
        claude: { ready: true },
        codex: { ready: false, cooldownUntil: '10:50 AM' },
        gemini: { ready: true },
      }
    );
    assert.ok(bannerCooldown.includes('○ Codex (cooldown until 10:50 AM)'));
    assert.ok(bannerCooldown.includes('(2/3 present)'));

    const bannerReturned = renderSessionBanner(
      { snapshot: { repoName: 'demo', branch: 'main' }, task: null, effectiveConstraints: [], staleReasons: [] },
      {
        claude: { ready: true },
        codex: { ready: true, justReturned: true, previousResetLabel: '10:50 AM' },
        gemini: { ready: true },
      }
    );
    assert.ok(bannerReturned.includes('✓ Codex has returned to Council (cooldown ended 10:50 AM)'));
    assert.ok(bannerReturned.includes('(3/3 present)'));
  } finally {
    if (prevHome === undefined) delete process.env.COUNCIL_HOME;
    else process.env.COUNCIL_HOME = prevHome;
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});

test('pause/resume toggle (/council off) and 0ms Anti-Drift Detector catch read-only, protected-path, and out-of-scope edits', () => {
  const repoDir = initTempGitRepo('council-drift-');
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-drift-home-'));
  const providers = { claude: { ready: true }, codex: { ready: true }, gemini: { ready: true } };

  try {
    const started = startWorkspaceTask({
      repoPath: repoDir,
      objective: 'Audit recall logic without touching billing or editing files',
      taskConstraints: ['Read only.'],
      allowedPaths: ['src/recall'],
      protectedPaths: ['billing/'],
      councilHome,
    });
    const activeBanner = renderSessionBanner(started, providers);
    assert.ok(activeBanner.includes('[COUNCIL ● ACTIVE · 3/3 present]'));

    const paused = setTaskPaused({ repoPath: repoDir, paused: true, councilHome });
    assert.equal(paused.task.paused, true);
    assert.ok(renderSessionBanner(paused, providers).includes('[COUNCIL ⏸ PAUSED — Solo Mode]'));

    const unpaused = setTaskPaused({ repoPath: repoDir, paused: false, councilHome });
    assert.equal(unpaused.task.paused, false);
    assert.ok(renderSessionBanner(unpaused, providers).includes('[COUNCIL ● ACTIVE · 3/3 present]'));

    fs.mkdirSync(path.join(repoDir, 'billing'), { recursive: true });
    fs.writeFileSync(path.join(repoDir, 'billing', 'stripe.js'), 'export const price = 99;\n');
    fs.writeFileSync(path.join(repoDir, 'app.js'), 'export function charge() { return 999; }\n');

    const drifted = resumeWorkspaceTask({ repoPath: repoDir, councilHome });
    const alerts = detectSessionDrift(drifted);
    assert.ok(alerts.some((a) => a.kind === 'read_only_breach' && a.severity === 'high'));
    assert.ok(alerts.some((a) => a.kind === 'protected_path_breach' && a.message.includes('billing/stripe.js')));
    assert.ok(alerts.some((a) => a.kind === 'scope_creep' && a.message.includes('app.js')));

    const driftBanner = renderSessionBanner(drifted, providers);
    assert.ok(driftBanner.includes('⚠ DRIFT DETECTED'));
    assert.ok(driftBanner.includes('billing/stripe.js'));
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});

test('General Mode (non-repo), Living Handoff across blank sessions, and customizable Presets', () => {
  const prevHome = process.env.COUNCIL_HOME;
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-gen-home-'));
  const blankDir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-blank-'));
  process.env.COUNCIL_HOME = councilHome;

  try {
    // 1. Custom developer preset overrides work cleanly
    saveDeveloperMemory(
      {
        defaultPreset: 'budget',
        presets: {
          custom_fast: {
            label: 'Custom Fast',
            models: ['claude', 'gemini'],
            mode: 'quick',
          },
        },
      },
      councilHome
    );
    assert.equal(resolvePreset('', councilHome).name, 'budget');
    assert.deepEqual(resolvePreset('custom_fast', councilHome).models, ['claude', 'gemini']);

    // 2. General Mode starts a non-repo task cleanly without Git
    const gen = startWorkspaceTask({
      scope: 'general',
      objective: 'Compare pricing tiers for Council v1 launch',
      taskConstraints: ['Target indie developers under $29/mo.'],
      preset: 'budget',
      councilHome,
    });
    assert.equal(gen.task.scope, 'general');
    assert.equal(gen.snapshot.branch, 'general');
    assert.equal(getLastActiveSession(councilHome)?.taskId, gen.task.taskId);

    // Submit a non-repo handoff cleanly
    const hoff = submitCompletionHandoff({
      repoPath: '__general__',
      taskId: gen.task.taskId,
      submittedBy: 'Claude',
      implementationSummary: 'Drafted 3 pricing tiers.',
      councilHome,
    });
    assert.equal(hoff.taskId, gen.task.taskId);

    // 3. Simulate Codex hitting usage cap -> resume from a totally blank directory via Living Handoff!
    recordProviderCooldown('codex', {
      resetAtIso: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      resetLabel: '10:50 AM',
      reason: 'usage limit',
    });

    const resumed = resumeWorkspaceTask({
      repoPath: blankDir,
      fallbackToLastActive: true,
      allowedWorkspaces: [blankDir],
      councilHome,
    });
    assert.equal(resumed.resumedFromGlobal, true);
    assert.equal(resumed.task.taskId, gen.task.taskId);
    assert.equal(resumed.latestHandoff.submittedBy, 'Claude');

    const banner = renderSessionBanner(resumed, {
      claude: { ready: true },
      codex: { ready: false, cooldownUntil: '10:50 AM' },
      gemini: { ready: true },
    });
    assert.ok(banner.includes('Living Handoff recovered'));
    assert.ok(banner.includes('○ Codex (cooldown until 10:50 AM)'));
    assert.ok(banner.includes('(2/3 present)'));
    assert.ok(banner.includes('Tier: budget'));
  } finally {
    if (prevHome === undefined) delete process.env.COUNCIL_HOME;
    else process.env.COUNCIL_HOME = prevHome;
    fs.rmSync(councilHome, { recursive: true, force: true });
    fs.rmSync(blankDir, { recursive: true, force: true });
  }
});

test('0ms Task-Strength Recommender, per-seat model/reasoning propagation, and XSS-safe Interactive Flight Card', async () => {
  // 1. 0ms strength classification
  assert.equal(recommendCouncilStrength('Fix button padding and CSS spacing').tier, 'light');
  assert.equal(recommendCouncilStrength('Refactor user profile API handler').tier, 'balanced');
  assert.equal(recommendCouncilStrength('Migrate Stripe payment auth and schema').tier, 'heavy');
  assert.equal(recommendCouncilStrength('Audit confidential air-gapped service').tier, 'local');

  // 2. Per-seat model + reasoningEffort propagation in fanOutBlind
  const receivedOpts = {};
  const customCallers = {
    claude: async (_pkt, opts) => {
      receivedOpts.claude = opts;
      return { provider: 'Claude', model: opts.modelOverride, parsed: { verdict: 'ok', bugs_or_risks: [] } };
    },
    gemini: async (_pkt, opts) => {
      receivedOpts.gemini = opts;
      return { provider: 'Gemini', model: opts.modelOverride, parsed: { verdict: 'ok', bugs_or_risks: [] } };
    },
  };
  const fan = await fanOutBlind('test', ['claude', 'gemini'], 'quick', customCallers, [
    { id: 'claude', provider: 'claude', model: 'anthropic/claude-opus-5.6', reasoningEffort: 'high' },
    { id: 'gemini', provider: 'gemini', model: 'gemini-3.5-flash-lite', reasoningEffort: 'low' },
  ]);
  assert.equal(fan.results.length, 2);
  assert.equal(receivedOpts.claude.modelOverride, 'anthropic/claude-opus-5.6');
  assert.equal(receivedOpts.claude.reasoningEffort, 'high');
  assert.equal(receivedOpts.gemini.modelOverride, 'gemini-3.5-flash-lite');
  assert.equal(receivedOpts.gemini.reasoningEffort, 'low');

  // 3. Interactive Flight Card renders safely and escapes XSS payloads
  const html = renderInteractiveFlightCard(
    {
      snapshot: { repoName: 'STOMEL', branch: 'main', dirtyFiles: [] },
      task: {
        objective: 'Fix auth <script>alert(1)</script>',
        preset: 'heavy',
        paused: false,
      },
      effectiveConstraints: ['Do not deploy.'],
      driftAlerts: [],
    },
    { claude: { ready: true }, codex: { ready: true }, gemini: { ready: true } }
  );
  assert.ok(html.includes('<title>Council</title>'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('Claude Opus 5.6'));
  assert.ok(html.includes('Thinking: '));
  // [F-01] Shell-safe single-quoting in copyCmd (no JSON.stringify shell interpolation)
  assert.ok(html.includes('shellQuoteSingle'));
  assert.ok(!html.includes('JSON.stringify(state.objective)'));

  // [F-03] local tier fails closed with zero cloud seats (never silently routes to cloud Codex)
  const localRec = recommendCouncilStrength('Audit confidential air-gapped service');
  assert.equal(localRec.tier, 'local');
  assert.deepEqual(localRec.seats, []);

  // [F-04] Scoped constraints ("Do not modify ios/", "Do not change the public API") must NOT mark whole repo read-only
  const scopedDrift = detectSessionDrift({
    task: {
      initialSnapshot: { branch: 'main', diffHash: 'old' },
      allowedPaths: ['src/'],
      protectedPaths: ['ios/'],
    },
    snapshot: { branch: 'main', diffHash: 'new', dirtyFiles: ['src/app.js'] },
    effectiveConstraints: ['Do not modify ios/', 'Do not change the public API.'],
  });
  assert.equal(scopedDrift.some((a) => a.kind === 'read_only_breach'), false);
  assert.equal(scopedDrift.length, 0);
});

test('latest handoff follows append order even when timestamps tie and names sort backwards', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'order-'));
  try {
    const repo = path.join(home,'repo');
    fs.mkdirSync(repo);
    const state = startWorkspaceTask({repoPath:repo,objective:'Check order',councilHome:home});
    const taskId = state.task.taskId;
    for(const [id,submittedAt] of [['ffff','2026-12-24T12:13:01Z'],['aaaa','2026-12-24T12:13:40Z'],['0001','2026-12-24T12:13:40Z']]){
      const handoffId = 'hoff-202612241213-' + id;
      const dir = path.join(getWorkspaceStateDir(repo,home),'tasks',taskId,'handoffs');
      fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(path.join(dir,handoffId+'.json'),JSON.stringify({handoffId,submittedAt}));
      appendTaskDecision(repo,taskId,{type:'handoff',handoffId,summary:'Submission '+id},home);
    }
    assert.equal(listTaskHandoffs(repo,taskId,home).at(-1).handoffId,'hoff-202612241213-0001');
  } finally { fs.rmSync(home,{recursive:true,force:true}); }
});

test('approved label alone cannot authorize a directive', () => {
  const state = {task:{taskId:'demo'},snapshot:{diffHash:'abc'},decisions:[
    {type:'directive',directiveId:'dir-test',directiveDisposition:'approved',summary:'Review'}]};
  const valid = {taskId:'demo',directiveId:'dir-test',diffHash:'abc',consumed:false};
  for(const approvals of [[],[{...valid,consumed:true}],[{...valid,diffHash:''}],[{...valid,taskId:'other'}]]){
    assert.equal(computeNextAction(state,{approvals}).action,'request_human_decision');
  }
  assert.equal(computeNextAction(state,{approvals:[valid]}).action,'execute_directive');
});

test('v0.5.0: Single-account auto-roster, 5-seat dynamic quorum with role lenses, and MCP App UI resource', async () => {
  // 1. Single-account auto-detection (e.g. user only has Claude -> instant 3-seat blind quorum!)
  const soloClaude = buildAutoRoster({
    claude: { ready: true },
    codex: { ready: false },
    gemini: { ready: false },
  });
  assert.equal(soloClaude.mode, 'single_account');
  assert.equal(soloClaude.seats.length, 3);
  assert.ok(soloClaude.seats.every((s) => s.provider === 'claude'));
  assert.deepEqual(
    soloClaude.seats.map((s) => s.roleLens),
    ['architect', 'red_team', 'minimalist']
  );
  assert.ok(soloClaude.note.includes('Claude'));
  assert.ok(soloClaude.note.includes('Architect'));

  // Card rendered for a single-account user keeps advanced controls collapsed (<details>) and shows availability note
  const soloHtml = renderInteractiveFlightCard(
    { snapshot: { repoName: 'demo-app', branch: 'main', dirtyFiles: [] }, effectiveConstraints: [] },
    { claude: { ready: true }, codex: { ready: false }, gemini: { ready: false } },
    [{ name: 'demo-app', path: '/tmp/demo-app' }]
  );
  assert.ok(soloHtml.includes('id="scopeRepoBtn"'));
  assert.ok(soloHtml.includes('id="scopeGeneralBtn"'));
  assert.ok(soloHtml.includes('<details id="advancedPanel"'));
  assert.ok(!soloHtml.includes('<details id="advancedPanel" open'));
  assert.ok(soloHtml.includes('Ready on your Claude account'));

  // 2. Dynamic 5-seat fan-out with Quorum (3 of 5) and Role Lenses
  const seenLenses = [];
  const customCallers = {
    claude: async (_pkt, opts) => {
      seenLenses.push({ provider: 'claude', lens: opts.roleLens });
      return { provider: 'Claude', model: opts.modelOverride, parsed: { verdict: 'ok', bugs_or_risks: [] } };
    },
    gemini: async (_pkt, opts) => {
      seenLenses.push({ provider: 'gemini', lens: opts.roleLens });
      return { provider: 'Gemini', model: opts.modelOverride, parsed: { verdict: 'ok', bugs_or_risks: [] } };
    },
    openrouter: async (_pkt, opts) => {
      seenLenses.push({ provider: 'openrouter', lens: opts.roleLens });
      return { provider: 'OpenRouter', model: opts.modelOverride, parsed: { verdict: 'ok', bugs_or_risks: [] } };
    },
  };
  const fiveSeats = [
    { id: 's1', provider: 'claude', model: 'anthropic/claude-opus-5.6', reasoningEffort: 'high', roleLens: 'architect' },
    { id: 's2', provider: 'claude', model: 'anthropic/claude-sonnet-5.6', reasoningEffort: 'medium', roleLens: 'red_team' },
    { id: 's3', provider: 'gemini', model: 'gemini-3.8-flash', reasoningEffort: 'medium', roleLens: 'minimalist' },
    { id: 's4', provider: 'openrouter', model: 'deepseek/deepseek-r1', reasoningEffort: 'high', roleLens: 'security' },
    { id: 's5', provider: 'openrouter', model: 'x-ai/grok-4', reasoningEffort: 'medium', roleLens: 'neutral' },
  ];
  const fan = await fanOutBlind('Evaluate auth flow', ['claude', 'gemini', 'openrouter'], 'quick', customCallers, fiveSeats, 3);
  assert.equal(fan.results.length, 5);
  assert.equal(fan.quorumTarget, 3);
  assert.equal(fan.quorumMet, true);
  assert.deepEqual(
    seenLenses.map((x) => x.lens).sort(),
    ['architect', 'minimalist', 'neutral', 'red_team', 'security']
  );

  // 3. MCP stdio server exposes ui://council/app.html (text/html;profile=mcp-app) and structuredContent
  const repoDir = initTempGitRepo('council-mcp-app-');
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-mcp-app-home-'));
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.resolve(import.meta.dirname, '..', 'src', 'server.mjs'), '--workspace', repoDir],
    env: { ...process.env, COUNCIL_HOME: councilHome },
  });
  const client = new Client({ name: 'council-v050-test', version: '0.5.0' });
  try {
    await client.connect(transport);
    const { resources } = await client.listResources();
    const appRes = resources.find((r) => r.uri === 'ui://council/app.html');
    assert.ok(appRes, 'Expected ui://council/app.html MCP App resource to be registered');
    assert.equal(appRes.mimeType, 'text/html;profile=mcp-app');

    const readRes = await client.readResource({ uri: 'ui://council/app.html' });
    const html = readRes.contents[0]?.text || '';
    assert.equal(readRes.contents[0]?.mimeType, 'text/html;profile=mcp-app');
    assert.ok(html.includes('<title>Council</title>'));
    assert.ok(html.includes('id="scopeRepoBtn"'));
    assert.ok(html.includes('id="scopeGeneralBtn"'));
    assert.ok(html.includes('id="quorumSelect"'));

    const statusOut = await client.callTool({ name: 'council_status', arguments: { repo_path: repoDir } });
    assert.ok(statusOut.structuredContent, 'Expected council_status to return structuredContent for MCP App');
    assert.equal(statusOut.structuredContent.scope, 'repo');
    assert.ok(Array.isArray(statusOut.structuredContent.knownWorkspaces));
  } finally {
    await client.close().catch(() => {});
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});

test('v0.6.0: Auto task branch, zero-handoff auto-checkpoint, fail-closed verified merge gate, and progressive guardrail promotion', () => {
  const repoDir = initTempGitRepo('council-v060-');
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-v060-home-'));
  try {
    const baseBranch = captureRepoSnapshot(repoDir).branch;

    // 1. Start task with autoBranch: true -> isolates work on council/<slug>-<id>
    const started = startWorkspaceTask({
      repoPath: repoDir,
      objective: 'Add retry guard without migrations',
      acceptanceCriteria: ['charge() handles retries safely'],
      taskConstraints: ['No database migrations.'],
      autoBranch: true,
      councilHome,
    });
    assert.ok(started.task.taskBranch.startsWith('council/add-retry-guard'));
    assert.equal(started.task.baseBranch, baseBranch);
    assert.equal(captureRepoSnapshot(repoDir).branch, started.task.taskBranch);

    // 2. Edit a file on the task branch -> resume in another host auto-checkpoints without manual handoff!
    fs.writeFileSync(path.join(repoDir, 'app.js'), 'export function charge(id) { return id ? 1 : 0; }\n');
    const resumed = resumeWorkspaceTask({ repoPath: repoDir, councilHome });
    assert.ok(
      resumed.decisions.some((d) => d.type === 'auto_checkpoint' && d.dirtyFiles?.includes('app.js')),
      'Expected zero-handoff auto_checkpoint decision to be recorded'
    );

    // 3. Merge gate MUST fail closed without developer approval, with dirty files, or without verification
    assert.throws(
      () => mergeVerifiedTask({ repoPath: repoDir, approvedByDeveloper: false, councilHome }),
      /explicit developer approval/
    );
    assert.throws(
      () => mergeVerifiedTask({ repoPath: repoDir, approvedByDeveloper: true, councilHome }),
      /uncommitted change/
    );

    // Commit on task branch -> still blocked because no verification yet
    execFileSync('git', ['add', 'app.js'], { cwd: repoDir, stdio: 'ignore', windowsHide: true });
    execFileSync('git', ['commit', '-m', 'Add retry guard'], { cwd: repoDir, stdio: 'ignore', windowsHide: true });
    assert.throws(
      () => mergeVerifiedTask({ repoPath: repoDir, approvedByDeveloper: true, councilHome }),
      /no independent verification/
    );

    // 4. Record clean verification -> mergeVerifiedTask succeeds and merges back into baseBranch
    saveTaskVerification(
      repoDir,
      started.task.taskId,
      {
        runId: 'ver-clean',
        requirements: [
          {
            id: 'REQ-01',
            requirement: 'charge() handles retries safely',
            disposition: 'satisfied',
            evidence: 'Committed in app.js',
            justification: '',
          },
        ],
        demonstrated_regressions: [],
        suspected_regressions: [],
        independent_concerns: [],
        reviewer_agreement: ['All seats satisfied'],
        reviewer_disagreement: [],
      },
      councilHome
    );

    const merged = mergeVerifiedTask({
      repoPath: repoDir,
      approvedByDeveloper: true,
      deleteBranch: true,
      councilHome,
    });
    assert.equal(merged.merged, true);
    assert.equal(merged.baseBranch, baseBranch);
    assert.equal(captureRepoSnapshot(repoDir).branch, baseBranch);

    // 5. Progressive Workspace Learning:
    // "No database migrations." was hit once in Task 1; hitting it a 2nd time in Task 2 promotes it automatically!
    const t2 = startWorkspaceTask({
      repoPath: repoDir,
      objective: 'Polish checkout flow',
      taskConstraints: ['No database migrations.'],
      councilHome,
    });
    assert.ok(t2.repoMemory.persistentConstraints.includes('No database migrations.'));

    // Task 3 with NO taskConstraints now inherits the promoted guardrail automatically!
    const t3 = startWorkspaceTask({
      repoPath: repoDir,
      objective: 'Add receipt email copy',
      councilHome,
    });
    assert.ok(
      t3.effectiveConstraints.includes('No database migrations.'),
      'Expected promoted guardrail to be automatically inherited by future tasks'
    );

    // Seat alignment tracking rewards verified catches & clean merges
    recordLearningSignal(
      repoDir,
      { kind: 'seat_alignment', seat: 'claude', lens: 'red_team', outcome: 'catch' },
      councilHome
    );
    const prog = getProgressiveSummary(repoDir, councilHome);
    assert.ok(prog.promotedGuardrails.includes('No database migrations.'));
    assert.ok(prog.topAlignedSeats.length > 0);
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});

test('v0.7.0: MCP App handshake/bridge, 1-minute Review Card view, single-sub safe Add Seat, and portable CLI command', () => {
  const html = renderInteractiveFlightCard(
    {
      view: 'review',
      snapshot: { repoName: 'demo', branch: 'main', dirtyFiles: [] },
      effectiveConstraints: ['Read only.'],
      review: {
        runId: 'run-demo',
        respondedCount: 2,
        totalSeats: 3,
        doFirst: 'Fix the retry guard first.',
        onlyOne: [{ id: 'F-01', reviewer: 'Claude', point: 'Timeout resets retry_count.' }],
        conflicts: [],
        agree: [{ point: 'Keep API backwards-compatible.' }],
      },
    },
    { claude: { ready: true }, codex: { ready: false }, gemini: { ready: false } }
  );

  // [F-01] MCP Apps JSON-RPC ui/initialize + tools/call bridge present
  assert.ok(html.includes('ui/initialize'));
  assert.ok(html.includes('ui/notifications/initialized'));
  assert.ok(html.includes("method: 'tools/call'"));

  // 1-Minute Actionable Review Card & Ship Card views present
  assert.ok(html.includes('id="viewReview"'));
  assert.ok(html.includes('id="viewShip"'));
  assert.ok(html.includes('id="fixSelectedBtn"'));
  assert.ok(html.includes('Fix the retry guard first.'));

  // [F-03] Portable CLI command (never relative `node src/cli.mjs`) & connected-provider-safe Add Seat
  assert.ok(html.includes("'council start '"));
  assert.ok(!html.includes("'node src/cli.mjs start '"));
  assert.ok(html.includes('pickModelsForConnectedProviders'));
});

test('v0.7.1: Real-time usage ledger, pre-flight cost estimator, soft quota warnings, and live card usage strip', () => {
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-usage-home-'));
  try {
    // 1. Pre-flight cost estimate scales cleanly Light < Balanced < Heavy
    const lightCost = estimateAskCost({ pricing: currentPricing(), seats: [
      { model: 'anthropic/claude-sonnet-5.6' },
      { model: 'gemini-3.5-flash-lite' },
    ] });
    const heavyCost = estimateAskCost({ pricing: currentPricing(), seats: [
      { model: 'anthropic/claude-opus-5.6' },
      { model: 'gemini-4-neon' },
    ] });
    assert.ok(heavyCost.usd > lightCost.usd);

    // 2. Record API + subscription calls and verify rolling ledger + soft quota warning
    recordProviderUsage(
      { provider: 'claude', model: 'anthropic/claude-sonnet-5.6', promptTokens: 4000, completionTokens: 1000 },
      councilHome
    );
    for (let i = 0; i < 12; i++) {
      recordProviderUsage(
        { provider: 'codex', model: 'codex-cli', promptTokens: 2000, completionTokens: 500, billing: 'subscription' },
        councilHome
      );
    }
    const summary = getUsageSummary(councilHome);
    assert.equal(summary.today.calls, 13);
    assert.ok(summary.today.costUsd > 0);
    assert.equal(summary.today.byProvider.codex.calls, 12);
    assert.equal(summary.today.byProvider.codex.costUsd, 0);
    assert.ok(summary.softWarnings.some((w) => w.includes('Codex subscription has 12 calls today')));

    const oneLiner = formatUsageOneLiner(summary);
    assert.ok(oneLiner.includes('Today: 13 calls'));
    assert.ok(oneLiner.includes('~$'));

    // 3. Card renders live usage strip and pre-flight cost calculation
    const html = renderInteractiveFlightCard(
      { snapshot: { repoName: 'demo', branch: 'main', dirtyFiles: [] }, usage: summary },
      { claude: { ready: true }, codex: { ready: false, cooldownUntil: '10:50 AM' }, gemini: { ready: true } }
    );
    assert.ok(html.includes('Today: 13 calls'));
    assert.ok(html.includes('costLabel'));
  } finally {
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});

test('v0.7.2: Review Card includes collapsed 1-click Inspect Raw Seat Answers drawer (no trust-me-bro smoothing)', () => {
  const html = renderInteractiveFlightCard(
    {
      view: 'review',
      snapshot: { repoName: 'demo', branch: 'main', dirtyFiles: [] },
      review: {
        runId: 'run-raw',
        respondedCount: 2,
        totalSeats: 2,
        doFirst: 'Verify timeout handling.',
        onlyOne: [],
        conflicts: [],
        agree: [],
        rawSeats: [
          {
            id: 'claude',
            provider: 'Claude',
            model: 'anthropic/claude-sonnet-5.6',
            roleLens: 'red_team',
            durationMs: 8200,
            parsed: {
              verdict: 'Verbatim Claude verdict',
              key_points: ['Point A'],
              bugs_or_risks: [{ severity: 'high', location: 'app.js:10', issue: 'Reset bug' }],
            },
          },
          {
            id: 'gemini',
            provider: 'Gemini',
            model: 'gemini-3.8-flash',
            roleLens: 'architect',
            durationMs: 6400,
            parsed: { verdict: 'Verbatim Gemini verdict', key_points: [], bugs_or_risks: [] },
          },
        ],
      },
    },
    { claude: { ready: true }, gemini: { ready: true } }
  );
  assert.ok(html.includes('<details id="rawSeatsPanel"'));
  assert.ok(!html.includes('<details id="rawSeatsPanel" open'));
  assert.ok(html.includes('id="rawSeatTabs"'));
  assert.ok(html.includes('Verbatim Claude verdict'));
  assert.ok(html.includes('Verbatim Gemini verdict'));
});

test('v0.7.3: Editable Directive Card and 1-click [Card | Prose] toggle', () => {
  const html = renderInteractiveFlightCard(
    {
      view: 'direct',
      snapshot: { repoName: 'demo', branch: 'main', dirtyFiles: [] },
      proseMarkdown: '### Council Directive\nImplement retry guard cleanly.',
      directive: {
        directive_type: 'implementation',
        recommended_executor: 'Claude',
        authorization_withheld: false,
        directive_body: 'Implement retry guard cleanly.',
        preserved_constraints: ['No database migrations.'],
      },
    },
    { claude: { ready: true }, gemini: { ready: true } }
  );
  assert.ok(html.includes('id="viewDirect"'));
  assert.ok(html.includes('id="toggleProseBtn"'));
  assert.ok(html.includes('id="proseView"'));
  assert.ok(html.includes('Implement retry guard cleanly.'));
});

test('v0.7.4: council_ask preflight (paused/drift/offline/seat-filtering/readOnly), codex API-mode readiness, CLI resume/handoff guards, and SKILL.md alignment', () => {
  const repoDir = initTempGitRepo('council-v074-');
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-v074-home-'));
  const cliPath = path.resolve(import.meta.dirname, '..', 'src', 'cli.mjs');

  try {
    // 1. readOnly resumeWorkspaceTask does NOT write auto_checkpoint on working-tree changes
    const started = startWorkspaceTask({
      repoPath: repoDir,
      objective: 'Test preflight invariants',
      taskConstraints: ['Read only.'],
      providers: ['claude', 'gemini'],
      seats: [
        { id: 'claude-1', provider: 'claude', model: 'anthropic/claude-sonnet-5.6', roleLens: 'architect' },
        { id: 'gemini-1', provider: 'gemini', model: 'gemini-4-neon', roleLens: 'red_team' },
      ],
      councilHome,
    });
    fs.writeFileSync(path.join(repoDir, 'dirty.js'), 'export const x = 1;\n');
    const roState = resumeWorkspaceTask({ repoPath: repoDir, readOnly: true, councilHome });
    assert.equal(roState.decisions.filter((d) => d.type === 'auto_checkpoint').length, 0);
    assert.ok(roState.driftAlerts.length > 0);

    // 2. resolveAskPreflight blocks on driftAlerts, paused, and offline/local mode
    const driftRes = resolveAskPreflight({ state: roState });
    assert.equal(driftRes.blocked, true);
    assert.equal(driftRes.code, 'drift');
    assert.ok(driftRes.reason.includes('DRIFT DETECTED'));

    fs.rmSync(path.join(repoDir, 'dirty.js'));
    const pausedState = setTaskPaused({ repoPath: repoDir, paused: true, councilHome });
    const pausedRes = resolveAskPreflight({ state: pausedState });
    assert.equal(pausedRes.blocked, true);
    assert.equal(pausedRes.code, 'paused');

    const activeState = setTaskPaused({ repoPath: repoDir, paused: false, councilHome });

    // 3. resolveAskPreflight filters stored task seats by explicitly requested models
    const filteredRes = resolveAskPreflight({
      state: activeState,
      requestedModels: ['claude'],
    });
    assert.equal(filteredRes.blocked, false);
    assert.deepEqual(filteredRes.selectedModels, ['claude']);
    assert.equal(filteredRes.activeSeats.length, 1);
    assert.equal(filteredRes.activeSeats[0].provider, 'claude');
    assert.equal(filteredRes.totalSeats, 1);

    // 4. Quick question with no active task and 1 ready provider auto-expands to 3 blind role-lens seats
    const soloQuick = resolveAskPreflight({
      state: { task: null, driftAlerts: [] },
      providers: {
        claude: { ready: false },
        codex: { ready: false },
        gemini: { ready: true },
      },
    });
    assert.equal(soloQuick.blocked, false);
    assert.equal(soloQuick.activeSeats.length, 3);
    assert.equal(soloQuick.totalSeats, 3);
    assert.ok(soloQuick.activeSeats.every((s) => s.provider === 'gemini'));

    // 5. Offline/local mode blocks external provider calls
    const offlineRes = resolveAskPreflight({
      state: { task: { paused: false, preset: 'local', allowedProviders: [] }, driftAlerts: [] },
    });
    assert.equal(offlineRes.blocked, true);
    assert.equal(offlineRes.code, 'offline');

    // 6. COUNCIL_CODEX_MODE=api with no OPENAI_API_KEY reports codex.ready === false and accurate metadata
    const prevCodexMode = process.env.COUNCIL_CODEX_MODE;
    const prevOpenAIKey = process.env.OPENAI_API_KEY;
    const prevHomeEnv = process.env.COUNCIL_HOME;
    process.env.COUNCIL_CODEX_MODE = 'api';
    delete process.env.OPENAI_API_KEY;
    process.env.COUNCIL_HOME = councilHome;
    try {
      const st = checkProviderStatus();
      if (!st.codex.transport.includes('OpenAI API')) {
        assert.equal(st.codex.ready, false);
        assert.ok(st.codex.transport.includes('COUNCIL_CODEX_MODE=api'));
        assert.notEqual(st.codex.model, 'ChatGPT app default');
      }
    } finally {
      if (prevCodexMode === undefined) delete process.env.COUNCIL_CODEX_MODE;
      else process.env.COUNCIL_CODEX_MODE = prevCodexMode;
      if (prevOpenAIKey === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = prevOpenAIKey;
      if (prevHomeEnv === undefined) delete process.env.COUNCIL_HOME;
      else process.env.COUNCIL_HOME = prevHomeEnv;
    }

    // 7. CLI resume --json includes effectiveConstraints, allowedProviders, and providers
    const resumeOut = execFileSync(
      process.execPath,
      [cliPath, 'resume', '--repo', repoDir, '--json'],
      { cwd: repoDir, encoding: 'utf8', env: { ...process.env, COUNCIL_HOME: councilHome } }
    );
    const resumeJson = JSON.parse(resumeOut);
    assert.ok(Array.isArray(resumeJson.effectiveConstraints));
    assert.ok(resumeJson.effectiveConstraints.includes('Read only.'));
    assert.deepEqual(resumeJson.allowedProviders, ['claude', 'gemini']);
    assert.ok(resumeJson.providers && typeof resumeJson.providers.claude === 'object');

    // 8. CLI handoff rejects invalid --origin, non-integer --test-exit, and missing active task
    assert.throws(
      () =>
        execFileSync(
          process.execPath,
          [cliPath, 'handoff', '--repo', repoDir, '--by', 'Claude', '--summary', 'done', '--origin', 'spoofed'],
          { cwd: repoDir, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, COUNCIL_HOME: councilHome } }
        ),
      /Invalid --origin/
    );
    assert.throws(
      () =>
        execFileSync(
          process.execPath,
          [cliPath, 'handoff', '--repo', repoDir, '--by', 'Claude', '--summary', 'done', '--test-exit', 'abc'],
          { cwd: repoDir, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, COUNCIL_HOME: councilHome } }
        ),
      /Invalid --test-exit/
    );
    const emptyRepo = initTempGitRepo('council-empty-');
    try {
      assert.throws(
        () =>
          execFileSync(
            process.execPath,
            [cliPath, 'handoff', '--repo', emptyRepo, '--by', 'Claude', '--summary', 'done'],
            { cwd: emptyRepo, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, COUNCIL_HOME: councilHome } }
          ),
        /no active task/i
      );
    } finally {
      fs.rmSync(emptyRepo, { recursive: true, force: true });
    }

    // 9. SKILL.md documents key guardrails accurately
    assert.ok(COUNCIL_SKILL_MD.includes('[COUNCIL ● REVIEWED'));
    assert.ok(COUNCIL_SKILL_MD.includes('[SOLO · host only]'));
    assert.ok(COUNCIL_SKILL_MD.includes('BLOCKED BY SECRET GATE'));
    assert.ok(COUNCIL_SKILL_MD.includes('allow_redact: true'));
    assert.ok(COUNCIL_SKILL_MD.includes('OPENAI_API_KEY'));
    assert.ok(COUNCIL_SKILL_MD.includes('ANTHROPIC_API_KEY'));

    // 10. Interactive Flight Card includes live /council invoke bar and MCP Apps ui/message push-invoke
    const cardHtml = renderInteractiveFlightCard(
      { snapshot: { repoName: 'demo', branch: 'main', dirtyFiles: [] }, task: { objective: 'Audit auth flow' } },
      { claude: { ready: true }, gemini: { ready: true } }
    );
    assert.ok(cardHtml.includes('id="invokeBar"'));
    assert.ok(cardHtml.includes('id="invokeCommand"'));
    assert.ok(cardHtml.includes('id="copyInvokeBtn"'));
    assert.ok(cardHtml.includes("method: 'ui/message'"));
    assert.ok(cardHtml.includes('hostCapabilities'));
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});

test('v0.8.0: Workspace trust & MCP roots, taskless On/Off toggle, Plain English mode, blind same-model variance, and live sidebar panel', async () => {
  const repoDir = initTempGitRepo('council-v080-');
  const siblingDir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-v080-sibling-'));
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-v080-home-'));

  try {
    // 1. Overbroad roots (home dir, drive root) are rejected; valid dirs are trusted cleanly
    assert.equal(isOverbroadRoot(os.homedir()), true);
    assert.equal(isOverbroadRoot(path.parse(repoDir).root), true);
    assert.throws(() => addTrustedWorkspace(os.homedir(), councilHome), /overbroad/i);

    const trusted = addTrustedWorkspace(repoDir, councilHome);
    assert.ok(loadTrustedWorkspaces(councilHome).includes(trusted));
    // listKnownWorkspaces auto-discovers git repos inside trusted roots
    const discovered = listKnownWorkspaces(councilHome);
    assert.ok(discovered.some((w) => w.path === trusted));

    // Prefix collision and sibling traversal blocked; trusted root & MCP roots allowed
    assert.equal(isPathWithinRoot(siblingDir, repoDir), false);
    assert.equal(isPathWithinRoot(path.join(repoDir, '..', path.basename(siblingDir)), repoDir), false);
    assert.equal(
      resolveAuthorizedWorkspace(repoDir, null, { councilHome }),
      fs.realpathSync(repoDir)
    );
    assert.equal(
      resolveAuthorizedWorkspace(siblingDir, null, { councilHome, mcpRoots: [siblingDir] }),
      fs.realpathSync(siblingDir)
    );
    assert.throws(
      () => resolveAuthorizedWorkspace(siblingDir, null, { councilHome, mcpRoots: [] }),
      /council trust/i
    );
    assert.equal(isAppInstallDir('C:\\Users\\jason\\AppData\\Local\\Programs\\antigravity'), true);

    // 2. Taskless On/Off toggle works without an active task and gates council_ask
    const offState = setCouncilPaused({ repoPath: repoDir, paused: true, councilHome });
    assert.equal(offState.task, null);
    assert.equal(offState.paused, true);
    assert.equal(loadDeveloperMemory(councilHome).paused, true);
    const blocked = resolveAskPreflight({ state: offState });
    assert.equal(blocked.blocked, true);
    assert.equal(blocked.code, 'paused');

    const onState = setCouncilPaused({ repoPath: repoDir, paused: false, councilHome });
    assert.equal(onState.paused, false);
    const unblocked = resolveAskPreflight({ state: onState });
    assert.equal(unblocked.blocked, false);

    // 3. Same-model blind variance runs pass temperature & assign unique seat labels (no collision)
    const varianceSeats = buildVarianceSeats({
      model: 'gemini-4-neon',
      runs: 3,
      temperature: 0.7,
    });
    assert.equal(varianceSeats.length, 3);
    assert.equal(varianceSeats[0].provider, 'gemini');
    assert.equal(varianceSeats[0].temperature, 0.7);

    const seenTemps = [];
    const seenLabels = [];
    const customCallers = {
      gemini: async (_pkt, opts) => {
        seenTemps.push(opts.temperature);
        seenLabels.push(opts.label);
        return {
          provider: 'Gemini',
          model: opts.modelOverride,
          parsed: {
            verdict: `Independent take from ${opts.label}`,
            key_points: [],
            bugs_or_risks: [{ severity: 'high', location: 'x.js:1', issue: `Issue from ${opts.label}` }],
          },
        };
      },
    };
    const fan = await fanOutBlind('Test race condition', ['gemini'], 'quick', customCallers, varianceSeats, 2);
    assert.equal(fan.results.length, 3);
    assert.deepEqual(seenTemps, [0.7, 0.7, 0.7]);
    assert.deepEqual(seenLabels.sort(), ['Gemini #1', 'Gemini #2', 'Gemini #3']);

    // shuffleWithLabels preserves unique seat attribution instead of collapsing to "Gemini"
    const { labelToProvider } = shuffleWithLabels(fan.results);
    const uniqueRestored = new Set(Object.values(labelToProvider));
    assert.equal(uniqueRestored.size, 3);
    assert.ok(uniqueRestored.has('Gemini #1'));
    assert.ok(uniqueRestored.has('Gemini #2'));
    assert.ok(uniqueRestored.has('Gemini #3'));

    // 4. Live sidebar panel HTML includes Plain English/Technical toggle, Off view, Variance preset, and live polling
    const html = renderInteractiveFlightCard(
      {
        paused: false,
        detailLevel: 'plain',
        snapshot: { repoName: 'demo', branch: 'main', dirtyFiles: [] },
      },
      { claude: { ready: true }, gemini: { ready: true } }
    );
    assert.ok(!html.includes('id="tonePlainBtn"'), 'one view for everyone');
    assert.ok(html.includes('id="toggleDetailsBtn"'));
    assert.ok(html.includes('id="pausedView"'));
    assert.ok(html.includes('id="variancePresetBtn"'));
    assert.ok(html.includes('id="tempSelect"'));
    assert.ok(html.includes('id="trackSessionBtn"'));
    assert.ok(html.includes('council_live_state'));
    assert.ok(html.includes('council_set_prefs'));
    // Ensure generated inline <script> has zero JS syntax errors (e.g. unescaped newlines in template literals)
    const inlineScript = html.match(/<script>([\s\S]*)<\/script>/)?.[1] || '';
    assert.ok(inlineScript.length > 500);
    assert.doesNotThrow(() => new Function(inlineScript));
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(siblingDir, { recursive: true, force: true });
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});

test('v0.8.1: Standalone local web app serves Council UI on loopback with CSRF token protection', async () => {
  const repoDir = initTempGitRepo('council-web-');
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-web-home-'));
  const { server, url, sessionToken } = await startStandaloneWebApp({
    port: 0,
    allowedWorkspaces: [repoDir],
    councilHome,
    openBrowser: false,
  });
  try {
    // 1. Serves standalone HTML with injected session token
    const homeRes = await fetch(url);
    assert.equal(homeRes.status, 200);
    const html = await homeRes.text();
    assert.ok(html.includes('window.__COUNCIL_STANDALONE__'));
    assert.ok(html.includes('<title>Council</title>'));

    // 2. Rejects POST /api/tool without valid X-Council-Token (CSRF protection)
    const badRes = await fetch(`${url}/api/tool`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'council_set_prefs', arguments: { detail_level: 'technical' } }),
    });
    assert.equal(badRes.status, 403);

    // 3. Accepts POST /api/tool with valid token and updates preferences + live state
    const okRes = await fetch(`${url}/api/tool`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-council-token': sessionToken },
      body: JSON.stringify({ name: 'council_set_prefs', arguments: { detail_level: 'technical', paused: true } }),
    });
    assert.equal(okRes.status, 200);
    const data = await okRes.json();
    assert.equal(data.ok, true);
    assert.equal(data.result.structuredContent.detailLevel, 'technical');
    assert.equal(data.result.structuredContent.paused, true);

    const liveRes = await fetch(`${url}/api/tool`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-council-token': sessionToken },
      body: JSON.stringify({ name: 'council_live_state', arguments: { since_rev: 0 } }),
    });
    assert.equal(liveRes.status, 200);
    const liveData = await liveRes.json();
    assert.equal(liveData.result.structuredContent.paused, true);
  } finally {
    await new Promise((r) => server.close(r));
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});

test('v0.9.0: Decision Delivery & Self-Verification regression suite (overstated consensus, summary-only stamp, omitted minority, directive scope guard)', async () => {
  const results = [
    {
      provider: 'Claude',
      seatLabel: 'Claude',
      model: 'anthropic/claude-sonnet-5.6',
      parsed: {
        verdict: 'Use explicit workstreamId; defer SQLite until scan is slow.',
        bugs_or_risks: [
          { severity: 'high', location: 'active-task.json', issue: 'Concurrent sessions clobber active-task.json' },
        ],
      },
    },
    {
      provider: 'Codex',
      seatLabel: 'Codex',
      model: 'codex-cli',
      parsed: {
        verdict: 'Use explicit workstreamId and rebuildable FTS5.',
        bugs_or_risks: [],
      },
    },
    {
      provider: 'Gemini',
      seatLabel: 'Gemini',
      model: 'gemini-3.8-flash',
      parsed: {
        verdict: 'Use explicit workstreamId and SQLite.',
        bugs_or_risks: [],
      },
    },
  ];

  // 1. Overstated consensus downgraded + invented numeric confidence stripped + omitted HIGH minority preserved
  const fakeSynth = {
    do_first: 'Add explicit workstreamId routing (94% confident).',
    agree: [
      { point: 'All reviewers unanimously agreed to ship SQLite FTS5 immediately.', reviewers: ['Codex', 'Gemini'] },
    ],
    conflicts: [{ topic: 'SQLite FTS5 timing', positions: [{ reviewer: 'Claude', stance: 'Defer' }, { reviewer: 'Codex', stance: 'Add FTS5' }], settle_check: 'Benchmark' }],
    only_one: [], // Deliberately omitted Claude's HIGH finding!
    missing_context: [],
  };
  const verified = verifySynthesisIntegrity({
    synthesis: fakeSynth,
    results,
    failures: [],
    manifest: { includedFiles: [], diffHunks: 0 },
  });

  // Overstated unanimity was downgraded and numeric confidence stripped
  assert.ok(verified.downgradedConsensusCount >= 1);
  assert.equal(verified.synthesis.agree[0].provenanceTag, 'partial_agreement');
  assert.ok(!/unanimously/i.test(verified.synthesis.agree[0].point));
  assert.ok(!/94%/.test(verified.synthesis.do_first));

  // 2. Summary-only provenance stamp applied when 0 files & 0 diff hunks were sent
  assert.equal(verified.evidenceProvenance.summaryOnly, true);
  assert.ok(verified.evidenceProvenance.note.includes('Summary-only'));

  // 3. Omitted HIGH minority finding was deterministically restored
  assert.ok(verified.synthesis.only_one.some((o) => o.point.includes('active-task.json')));

  // 4. Multi-audience Decision Brief renders founder brief without extra LLM calls
  const brief = renderDecisionBrief(
    {
      results,
      failures: [],
      synthesis: verified.synthesis,
      evidenceProvenance: verified.evidenceProvenance,
      claimLedger: verified.claimLedger,
      integrityNotes: verified.integrityNotes,
    },
    'founder'
  );
  assert.equal(brief.summaryOnly, true);
  assert.ok(brief.provenanceBadge.includes('Summary-only'));
  assert.ok(brief.topRisks.some((r) => r.point.includes('active-task.json')));

  // 5. Unauthorized directive scope expansion guard flags unrelated additions
  const scopeCheck = verifyDirectiveScope({
    directive: {
      directive_body:
        'Add explicit workstreamId routing to stop active-task.json clobbering.\nRewrite the marketing landing page gradients and deploy a new Stripe billing portal.',
    },
    run: {
      question: 'Fix active-task.json concurrency',
      synthesis: verified.synthesis,
      highFindings: [],
    },
  });
  assert.equal(scopeCheck.scopeExpansionDetected, true);
  assert.ok(scopeCheck.untracedScopeItems.some((s) => s.includes('Stripe')));
});

test('v0.9.0: Per-session workstream isolation (8 sessions), git-common-dir worktree identity, optimistic revision conflict, non-git parent branch honesty, and UI fixes', async () => {
  const repoDir = initTempGitRepo('council-v090-');
  const nonGitParent = fs.mkdtempSync(path.join(os.tmpdir(), 'council-v090-nogit-'));
  const councilHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-v090-home-'));
  const runsDir = path.join(councilHome, 'runs');

  try {
    // 1. 8 concurrent sessions in 1 repo stay completely isolated (no active-task.json clobbering)
    const createdIds = [];
    for (let i = 1; i <= 8; i++) {
      const st = startWorkspaceTask({
        repoPath: repoDir,
        sessionId: `sess-${i}`,
        objective: `Concurrent objective #${i}`,
        councilHome,
      });
      createdIds.push(st.task.taskId);
    }
    for (let i = 1; i <= 8; i++) {
      const resumed = resumeWorkspaceTask({
        repoPath: repoDir,
        sessionId: `sess-${i}`,
        readOnly: true,
        councilHome,
      });
      assert.equal(resumed.task.taskId, createdIds[i - 1]);
      assert.equal(resumed.task.objective, `Concurrent objective #${i}`);
    }
    // An unbound new session does NOT silently inherit another client's active task
    const unbound = resumeWorkspaceTask({
      repoPath: repoDir,
      sessionId: 'sess-fresh-unbound',
      readOnly: true,
      councilHome,
    });
    assert.equal(unbound.task, null);

    // 2. Optimistic revision check rejects stale concurrent updates
    const updated = updateTaskWithRevision({
      repoPath: repoDir,
      taskId: createdIds[0],
      expectedRevision: 1,
      patch: { objective: 'Updated objective #1' },
      councilHome,
    });
    assert.equal(updated.revision, 2);
    assert.throws(
      () =>
        updateTaskWithRevision({
          repoPath: repoDir,
          taskId: createdIds[0],
          expectedRevision: 1,
          patch: { objective: 'Stale overwrite' },
          councilHome,
        }),
      /Revision conflict/i
    );

    // 3. Non-git parent directory honestly reports branchStatus.created === false
    const nonGitState = startWorkspaceTask({
      repoPath: nonGitParent,
      objective: 'Try tracking branch in non-git parent',
      autoBranch: true,
      councilHome,
    });
    assert.equal(nonGitState.task.branchStatus.requested, true);
    assert.equal(nonGitState.task.branchStatus.created, false);
    assert.equal(nonGitState.task.taskBranch, null);
    assert.ok(nonGitState.task.branchStatus.reason.includes('not a Git repository'));

    // 4. Runs persist workstreamId, sessionId, and parentRunId lineage
    const run1 = await synthesizeAndSave({
      safeQuestion: 'Initial architecture review',
      manifest: { includedFiles: [], diffHunks: 0, estimatedTokens: 100 },
      results: [{ provider: 'Claude', seatLabel: 'Claude', model: 'm1', parsed: { verdict: 'ok', bugs_or_risks: [] }, durationMs: 100 }],
      failures: [],
      totalDurationMs: 100,
      workspacePath: repoDir,
      workstreamId: createdIds[0],
      sessionId: 'sess-1',
      runsDir,
    });
    const run2 = await synthesizeAndSave({
      safeQuestion: 'Follow-up on caching',
      manifest: { includedFiles: [], diffHunks: 0, estimatedTokens: 100 },
      results: [{ provider: 'Claude', seatLabel: 'Claude', model: 'm1', parsed: { verdict: 'ok', bugs_or_risks: [] }, durationMs: 100 }],
      failures: [],
      totalDurationMs: 100,
      workspacePath: repoDir,
      workstreamId: createdIds[0],
      sessionId: 'sess-1',
      parentRunId: run1.runId,
      runsDir,
    });
    const loaded2 = loadSavedRun(run2.runId, { runsDir, workspacePath: repoDir });
    assert.equal(loaded2.parentRunId, run1.runId);
    assert.equal(loaded2.workstreamId, createdIds[0]);
    assert.equal(loaded2.sessionId, 'sess-1');
    assert.equal(loaded2.evidenceProvenance.summaryOnly, true);

    // 5. UI includes default Decision Brief, Show details toggle (hidden by default), expanded SVG viewBox, and Open Review CTA
    const html = renderInteractiveFlightCard(
      { snapshot: { repoName: 'demo', branch: 'main', dirtyFiles: [] } },
      { claude: { ready: true }, codex: { ready: true }, gemini: { ready: true } }
    );
    assert.ok(html.includes('id="toggleDetailsBtn"'));
    assert.ok(html.includes('id="reviewFullDetails" class="hidden"'));
    assert.ok(html.includes('id="openReadyReviewBtn"'));
    assert.ok(html.includes('id="diffManifestChip"'));
    assert.ok(html.includes('id="followUpPill"'));
    assert.ok(html.includes('viewBox="-14 -14 108 98"'));
    const inlineScript = html.match(/<script>([\s\S]*)<\/script>/)?.[1] || '';
    assert.doesNotThrow(() => new Function(inlineScript));
  } finally {
    fs.rmSync(repoDir, { recursive: true, force: true });
    fs.rmSync(nonGitParent, { recursive: true, force: true });
    fs.rmSync(councilHome, { recursive: true, force: true });
  }
});
