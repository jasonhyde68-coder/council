import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { scanSecrets } from './context.mjs';
import {
  appendTaskDecision,
  captureGeneralSnapshot,
  captureRepoSnapshot,
  getCouncilHome,
  getWorkspaceStateDir,
  resumeWorkspaceTask,
} from './workspace.mjs';

export const NEXT_ACTION_SCHEMA_VERSION = '1.0';

export const NextActionSchema = z.object({
  schemaVersion: z.literal(NEXT_ACTION_SCHEMA_VERSION).default(NEXT_ACTION_SCHEMA_VERSION),
  action: z.enum([
    'start_task',
    'run_initial_review',
    'generate_directive',
    'execute_directive',
    'review_completion',
    'verify_implementation',
    'generate_corrective_directive',
    'reverify_stale',
    'request_human_decision',
    'complete',
  ]),
  label: z.string(),
  reason: z.string(),
  taskId: z.string().nullable(),
  revision: z.object({
    branch: z.string(),
    headSha: z.string(),
    diffHash: z.string(),
    snapshotComplete: z.boolean().default(true),
  }),
  relevantEvidence: z.array(z.string()).default([]),
  recommendedExecutor: z.string().default('Developer'),
  requiredPermissions: z.array(z.string()).default([]),
  blockers: z.array(z.string()).default([]),
  acceptanceCriteria: z.array(z.string()).default([]),
  permittedAlternatives: z.array(z.string()).default([]),
  completionConditions: z.array(z.string()).default([]),
  isTerminal: z.boolean().default(false),
});

/**
 * Structured Completion & Handoff Record.
 * Explicitly separates raw evidence (tagged agent_supplied vs independently_reproduced)
 * from agent claims, and scans ALL user-supplied fields for secrets.
 */
export const HandoffRecordSchema = z.object({
  schemaVersion: z.literal('1.0').default('1.0'),
  handoffId: z.string(),
  taskId: z.string(),
  directiveId: z.string().optional(),
  submittedBy: z.string(),
  submittedAt: z.string(),
  objective: z.string(),
  scope: z.string().default(''),
  authorizationBoundaries: z.array(z.string()).default([]),
  rawEvidence: z.object({
    evidenceOrigin: z
      .enum(['agent_supplied', 'independently_reproduced'])
      .default('agent_supplied'),
    changedFiles: z.array(z.string()).default([]),
    revision: z.object({
      branch: z.string(),
      headSha: z.string(),
      diffHash: z.string(),
      snapshotComplete: z.boolean().default(true),
    }),
    testCommand: z.string().default(''),
    testExitCode: z.number().nullable().default(null),
    rawTestOutput: z.string().default(''),
  }),
  agentClaims: z.object({
    implementationSummary: z.string(),
    unresolvedIssues: z.array(z.string()).default([]),
    recommendedNextAction: z.string().default(''),
  }),
});

function getTaskSubdir(repoPath, taskId, subdir, councilHome = getCouncilHome()) {
  const safeId = String(taskId || '').trim();
  if (!safeId || safeId.includes('..') || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(safeId)) {
    throw new Error(`Invalid taskId "${safeId}".`);
  }
  return path.join(getWorkspaceStateDir(repoPath, councilHome), 'tasks', safeId, subdir);
}

export function listTaskHandoffs(repoPath, taskId, councilHome = getCouncilHome()) {
  if (!taskId) return [];
  const dir = getTaskSubdir(repoPath, taskId, 'handoffs', councilHome);
  if (!fs.existsSync(dir)) return [];
  const log = path.join(dir, '..', 'decisions.jsonl');
  const order = new Map();
  if (fs.existsSync(log)) {
    fs.readFileSync(log, 'utf8').split('\n').forEach((line, i) => {
      if (!line.trim()) return;
      try {
        const event = JSON.parse(line);
        if (event.type === 'handoff') order.set(event.handoffId, i);
      } catch {
        // Ignore malformed JSONL line so a single bad line never bricks the workspace
      }
    });
  }
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => {
      try {
        const fullPath = path.join(dir, f);
        return [{ ...JSON.parse(fs.readFileSync(fullPath, 'utf8')), _path: fullPath }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => (order.get(a.handoffId) ?? -1) - (order.get(b.handoffId) ?? -1)
      || String(a.submittedAt).localeCompare(String(b.submittedAt)));
}

/* --- Persistent Approval Records (bound to exact taskId + directiveId + diffHash, single-use across restarts) --- */
function approvalsFilePath(repoPath, taskId, councilHome = getCouncilHome()) {
  return path.join(getWorkspaceStateDir(repoPath, councilHome), 'tasks', taskId, 'approvals.json');
}

export function loadTaskApprovals(repoPath, taskId, councilHome = getCouncilHome()) {
  if (!taskId) return [];
  const file = approvalsFilePath(repoPath, taskId, councilHome);
  if (!fs.existsSync(file)) return [];
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return [];
  }
}

export function recordDirectiveApproval({
  repoPath,
  taskId,
  directiveId,
  diffHash,
  approvedBy = 'developer',
  councilHome = getCouncilHome(),
}) {
  if (!taskId || !directiveId || !diffHash) {
    throw new Error('Approval requires exact taskId, directiveId, and diffHash.');
  }
  const file = approvalsFilePath(repoPath, taskId, councilHome);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const existing = loadTaskApprovals(repoPath, taskId, councilHome);
  const record = {
    approvalId: `appr-${crypto.randomBytes(4).toString('hex')}`,
    taskId,
    directiveId,
    diffHash,
    approvedBy,
    approvedAt: new Date().toISOString(),
    consumed: false,
  };
  existing.push(record);
  fs.writeFileSync(file, JSON.stringify(existing, null, 2));
  appendTaskDecision(
    repoPath,
    taskId,
    {
      type: 'approval',
      approvalId: record.approvalId,
      directiveId,
      diffHash,
      summary: `Explicit developer approval granted for directive ${directiveId} at revision ${diffHash}.`,
    },
    councilHome
  );
  return record;
}

export function consumeDirectiveApproval({
  repoPath,
  taskId,
  directiveId,
  currentDiffHash,
  councilHome = getCouncilHome(),
}) {
  const file = approvalsFilePath(repoPath, taskId, councilHome);
  const existing = loadTaskApprovals(repoPath, taskId, councilHome);
  const idx = existing.findIndex(
    (a) => a.taskId === taskId && a.directiveId === directiveId && a.diffHash === currentDiffHash
  );
  if (idx === -1) {
    throw new Error(
      `Authorization denied: no matching approval found for task="${taskId}", directive="${directiveId}", revision="${currentDiffHash}".`
    );
  }
  if (existing[idx].consumed) {
    throw new Error(
      `Approval reuse blocked: approval "${existing[idx].approvalId}" for directive "${directiveId}" was already consumed.`
    );
  }
  existing[idx].consumed = true;
  existing[idx].consumedAt = new Date().toISOString();
  fs.writeFileSync(file, JSON.stringify(existing, null, 2));
  return existing[idx];
}

export function submitCompletionHandoff({
  repoPath,
  taskId = '',
  directiveId = '',
  submittedBy,
  scope = '',
  changedFiles = [],
  testCommand = '',
  testExitCode = null,
  rawTestOutput = '',
  evidenceOrigin = 'agent_supplied',
  implementationSummary,
  unresolvedIssues = [],
  recommendedNextAction = '',
  allowRedact = false,
  councilHome = getCouncilHome(),
}) {
  // Bind to active task or verify explicit taskId exists in this workspace
  const state = resumeWorkspaceTask({ repoPath, taskId, councilHome });
  if (!state.task) throw new Error('Cannot submit handoff without an active task.');
  if (taskId && state.task.taskId !== taskId) {
    throw new Error(`Task isolation blocked: handoff taskId "${taskId}" does not match "${state.task.taskId}".`);
  }

  // Scan ALL persisted user-supplied fields for secrets (including testCommand, scope, paths, submittedBy)
  const allUserFields = [
    submittedBy,
    scope,
    directiveId,
    testCommand,
    rawTestOutput,
    implementationSummary,
    recommendedNextAction,
    ...changedFiles,
    ...unresolvedIssues,
  ]
    .filter(Boolean)
    .join('\n');
  const scan = scanSecrets(allUserFields, allowRedact);
  if (scan.findings.length > 0 && !allowRedact) {
    const found = scan.findings.map((s) => `${s.type} (${s.count})`).join(', ');
    throw new Error(`BLOCKED BY SECRET GATE: Detected ${found} in handoff record.`);
  }

  const clean = (v) => scanSecrets(String(v || ''), allowRedact).text;
  const isGeneral = repoPath === '__general__' || state.task.scope === 'general';
  const snapshot = isGeneral
    ? captureGeneralSnapshot(councilHome)
    : captureRepoSnapshot(repoPath);
  const handoffId = `hoff-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}-${crypto.randomBytes(8).toString('hex')}`;
  const record = HandoffRecordSchema.parse({
    schemaVersion: '1.0',
    handoffId,
    taskId: state.task.taskId,
    directiveId: directiveId ? clean(directiveId) : undefined,
    submittedBy: clean(submittedBy),
    submittedAt: new Date().toISOString(),
    objective: state.task.objective,
    scope: clean(scope),
    authorizationBoundaries: state.effectiveConstraints,
    rawEvidence: {
      // A submitter cannot certify its own review.
      evidenceOrigin: 'agent_supplied',
      changedFiles: changedFiles.map((f) => clean(f)),
      revision: {
        branch: snapshot.branch,
        headSha: snapshot.headSha,
        diffHash: snapshot.diffHash,
        snapshotComplete: snapshot.snapshotComplete !== false,
      },
      testCommand: clean(testCommand),
      testExitCode,
      rawTestOutput: clean(rawTestOutput),
    },
    agentClaims: {
      implementationSummary: clean(implementationSummary),
      unresolvedIssues: unresolvedIssues.map((u) => clean(u)),
      recommendedNextAction: clean(recommendedNextAction),
    },
  });

  const dir = getTaskSubdir(repoPath, state.task.taskId, 'handoffs', councilHome);
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `${handoffId}.json`);
  fs.writeFileSync(filePath, JSON.stringify(record, null, 2));

  appendTaskDecision(
    repoPath,
    state.task.taskId,
    {
      type: 'handoff',
      handoffId,
      directiveId: record.directiveId,
      submittedBy: record.submittedBy,
      diffHash: snapshot.diffHash,
      evidenceOrigin: record.rawEvidence.evidenceOrigin,
      summary: `Completion handoff from ${record.submittedBy} (${record.rawEvidence.changedFiles.length} file(s), ${record.rawEvidence.evidenceOrigin}, test exit=${testExitCode ?? 'n/a'}).`,
    },
    councilHome
  );

  return { ...record, _path: filePath };
}

/**
 * Interface-independent, fail-closed Next-Action Engine.
 * - Never infers approval from directive generation or withheld directives.
 * - Re-verifies stale snapshots BEFORE recommending corrective work.
 * - Fails closed on completion: requires exact coverage of every expected criterion ID,
 *   valid evidence-backed dispositions, 0 failed/unverified, 0 demonstrated regressions,
 *   0 HIGH concerns, and a current complete snapshot.
 */
export function computeNextAction(state, { handoffs = [], approvals = [], maxCycles = 3 } = {}) {
  const revision = {
    branch: state.snapshot?.branch || 'no-git',
    headSha: state.snapshot?.headSha || 'none',
    diffHash: state.snapshot?.diffHash || 'none',
    snapshotComplete: state.snapshot?.snapshotComplete !== false,
  };

  if (!state.task) {
    return NextActionSchema.parse({
      action: 'start_task',
      label: 'Describe your objective to begin',
      reason: 'No active task exists in this workspace.',
      taskId: null,
      revision,
      recommendedExecutor: 'Developer',
      permittedAlternatives: ['Run an economical on-demand review via council_ask'],
      completionConditions: ['Task objective and boundaries established via council_start'],
      isTerminal: false,
    });
  }

  const taskId = state.task.taskId;
  const expectedCriteria =
    Array.isArray(state.task.acceptanceCriteria) && state.task.acceptanceCriteria.length > 0
      ? state.task.acceptanceCriteria
      : [{ id: 'REQ-01', text: state.task.objective }];
  const criteriaText = expectedCriteria.map((r) => `${r.id}: ${r.text}`);

  const decisions = state.decisions || [];
  const lastEvent = [...decisions].reverse().find((d) => d.type !== 'start') || null;
  const directiveCount = decisions.filter((d) => d.type === 'directive').length;
  const verification = state.verification || null;
  const staleReasons = state.staleReasons || [];
  const effectiveApprovals = approvals.length ? approvals : state.approvals || [];

  const isDirectiveApproved = (dirEvent) => {
    if (!dirEvent) return false;
    if (dirEvent.directiveDisposition === 'withheld') return false;
    if (!dirEvent.directiveId || !revision.snapshotComplete || revision.diffHash === 'none') return false;
    return effectiveApprovals.some((a) =>
      a.directiveId === dirEvent.directiveId && a.taskId === taskId &&
      a.consumed === false && a.diffHash === revision.diffHash
    );
  };

  // Helper to evaluate a directive event's exact disposition without ever inferring approval
  const directiveNextAction = (dirEvent) => {
    const isWithheld =
      dirEvent.directiveDisposition === 'withheld' ||
      dirEvent.authorizationWithheld === true ||
      /\bwithheld\b/i.test(String(dirEvent.summary || ''));

    if (isWithheld) {
      return NextActionSchema.parse({
        action: 'request_human_decision',
        label: 'Human decision required — directive withheld due to authorization conflict',
        reason: 'Generated model prose conflicted with active developer boundaries and was withheld.',
        taskId,
        revision,
        relevantEvidence: [dirEvent.summary],
        recommendedExecutor: 'Developer',
        requiredPermissions: ['Explicit developer decision to adjust scope or approve safe investigation'],
        blockers: ['Directive withheld by authorization guard.'],
        acceptanceCriteria: criteriaText,
        permittedAlternatives: ['Approve read-only investigation', 'Update task constraints', 'Redirect'],
        completionConditions: ['Developer authorizes next step'],
        isTerminal: false,
      });
    }

    if (isDirectiveApproved(dirEvent)) {
      return NextActionSchema.parse({
        action: 'execute_directive',
        label: 'Execute approved engineering directive',
        reason: 'An explicit developer approval matches this directive and current revision.',
        taskId,
        revision,
        relevantEvidence: [dirEvent.summary],
        recommendedExecutor: dirEvent.targetExecutor || 'Authorized coding agent',
        requiredPermissions: ['Matching persisted developer approval verified'],
        acceptanceCriteria: criteriaText,
        permittedAlternatives: ['Inspect directive', 'Revoke approval'],
        completionConditions: ['Executor submits structured completion handoff'],
        isTerminal: false,
      });
    }

    return NextActionSchema.parse({
      action: 'request_human_decision',
      label: 'Review and approve generated directive before execution',
      reason: 'A directive was generated, but no matching developer approval has been recorded yet.',
      taskId,
      revision,
      relevantEvidence: [dirEvent.summary],
      recommendedExecutor: 'Developer',
      requiredPermissions: ['Explicit developer approval bound to this task, directive, and revision'],
      blockers: ['Directive awaiting developer approval.'],
      acceptanceCriteria: criteriaText,
      permittedAlternatives: ['Inspect directive', 'Edit constraints and regenerate', 'Reject directive'],
      completionConditions: ['Developer approves directive or redirects'],
      isTerminal: false,
    });
  };

  // Guard: infinite review/directive cycle protection
  if (directiveCount > maxCycles && !verification) {
    return NextActionSchema.parse({
      action: 'request_human_decision',
      label: 'Human decision required (review cycle limit reached)',
      reason: `Task exceeded ${maxCycles} directive cycles without verification.`,
      taskId,
      revision,
      relevantEvidence: decisions.slice(-3).map((d) => d.summary),
      recommendedExecutor: 'Developer',
      requiredPermissions: ['Explicit developer direction to continue, pivot, or stop'],
      blockers: [`Cycle limit (${maxCycles}) reached.`],
      acceptanceCriteria: criteriaText,
      permittedAlternatives: ['Inspect findings', 'Narrow objective', 'Terminate task'],
      completionConditions: ['Developer chooses next path'],
      isTerminal: false,
    });
  }

  // 1. Evaluate verification state when present
  if (verification) {
    const lastVerIdx = decisions.findLastIndex((d) => d.type === 'verification');
    const lastDirIdx = decisions.findLastIndex((d) => d.type === 'directive');
    const lastHandoffIdx = decisions.findLastIndex((d) => d.type === 'handoff');

    if (lastHandoffIdx > lastVerIdx && lastHandoffIdx > lastDirIdx) {
      return NextActionSchema.parse({
        action: 'verify_implementation',
        label: 'Independently verify submitted changes',
        reason: 'A new completion handoff arrived after the previous verification.',
        taskId,
        revision,
        relevantEvidence: [decisions[lastHandoffIdx].summary],
        recommendedExecutor: 'Council (independent reviewers)',
        requiredPermissions: ['Read-only review of changed files and test output'],
        acceptanceCriteria: criteriaText,
        permittedAlternatives: ['Inspect handoff evidence directly'],
        completionConditions: ['All requirements verified on current snapshot with zero demonstrated regressions'],
        isTerminal: false,
      });
    }

    if (lastDirIdx > lastVerIdx) {
      return directiveNextAction(decisions[lastDirIdx]);
    }

    // Reverify STALE snapshots BEFORE recommending corrective work or completion!
    const isStale =
      staleReasons.length > 0 ||
      Boolean(verification.changedDuringVerification) ||
      verification.snapshot?.snapshotComplete === false ||
      revision.snapshotComplete === false;

    if (isStale) {
      const reasons = staleReasons.length
        ? staleReasons
        : ['Verification snapshot is stale or incomplete; re-verify current repository state before acting.'];
      return NextActionSchema.parse({
        action: 'reverify_stale',
        label: 'Re-verify after recent repository changes',
        reason: reasons.join(' '),
        taskId,
        revision,
        relevantEvidence: reasons,
        recommendedExecutor: 'Council (council_verify)',
        requiredPermissions: ['Read-only inspection of current snapshot'],
        blockers: reasons,
        acceptanceCriteria: criteriaText,
        permittedAlternatives: ['Inspect diff', 'Start a new task'],
        completionConditions: ['Fresh verification passes on current complete snapshot'],
        isTerminal: false,
      });
    }

    // Fail-closed requirement coverage & validity check
    const verReqs = Array.isArray(verification.requirements) ? verification.requirements : [];
    const byId = new Map(verReqs.map((r) => [r.id, r]));
    const missingCriteria = [];
    const invalidDispositions = [];
    const failed = [];
    const unverified = [];

    for (const exp of expectedCriteria) {
      const found = byId.get(exp.id);
      if (!found) {
        missingCriteria.push(`Missing verification for ${exp.id}: ${exp.text}`);
        continue;
      }
      const disp = found.disposition;
      const ev = String(found.evidence || '').trim();
      const just = String(found.justification || '').trim();
      if (disp === 'failed') {
        failed.push(found);
      } else if (disp === 'unverified') {
        unverified.push(found);
      } else if (disp === 'satisfied') {
        if (!ev) invalidDispositions.push(`${exp.id} marked satisfied without evidence`);
      } else if (disp === 'not_applicable') {
        if (!just) invalidDispositions.push(`${exp.id} marked not_applicable without justification`);
      } else {
        invalidDispositions.push(`${exp.id} has invalid disposition "${disp}"`);
      }
    }

    const regressions = verification.demonstrated_regressions || [];
    const highConcerns = (verification.independent_concerns || []).filter(
      (c) => String(c.severity || '').toLowerCase() === 'high'
    );

    if (regressions.length > 0 || failed.length > 0) {
      const blockers = [
        ...regressions.map((r) => `Demonstrated regression: ${r.description}`),
        ...failed.map((f) => `Failed ${f.id}: ${f.requirement}`),
      ];
      return NextActionSchema.parse({
        action: 'generate_corrective_directive',
        label: 'Generate corrective directive for defects/regressions',
        reason: `Sign-off blocked: ${failed.length} failed requirement(s) and ${regressions.length} demonstrated regression(s).`,
        taskId,
        revision,
        relevantEvidence: blockers,
        recommendedExecutor: 'Council (council_direct)',
        requiredPermissions: ['Developer approval for corrective directive'],
        blockers,
        acceptanceCriteria: criteriaText,
        permittedAlternatives: ['Inspect verification evidence', 'Redirect objective'],
        completionConditions: ['All failed requirements and demonstrated regressions resolved and re-verified'],
        isTerminal: false,
      });
    }

    if (missingCriteria.length > 0 || invalidDispositions.length > 0 || unverified.length > 0 || highConcerns.length > 0) {
      const blockers = [
        ...missingCriteria,
        ...invalidDispositions,
        ...unverified.map((u) => `Unverified ${u.id}: ${u.requirement}`),
        ...highConcerns.map((c) => `HIGH concern (${c.reviewer}): ${c.concern}`),
      ];
      return NextActionSchema.parse({
        action: 'verify_implementation',
        label: 'Complete missing or unverified requirement evidence',
        reason: `Sign-off blocked (fail-closed): ${blockers.length} unresolved verification gap(s).`,
        taskId,
        revision,
        relevantEvidence: blockers,
        recommendedExecutor: 'Council (council_verify)',
        requiredPermissions: ['Read-only verification or explicit developer exception'],
        blockers,
        acceptanceCriteria: criteriaText,
        permittedAlternatives: ['Inspect verification evidence', 'Accept with explicit developer exception'],
        completionConditions: ['Every expected requirement has valid evidence-backed disposition'],
        isTerminal: false,
      });
    }

    // Legitimate terminal state
    return NextActionSchema.parse({
      action: 'complete',
      label: 'Complete — ready for developer sign-off',
      reason: `All ${expectedCriteria.length} expected requirement(s) verified with evidence and zero demonstrated regressions on a current complete snapshot.`,
      taskId,
      revision,
      relevantEvidence: verReqs.map((r) => `${r.id} [${r.disposition}]: ${r.evidence || r.justification}`),
      recommendedExecutor: 'None (workflow complete)',
      requiredPermissions: [],
      blockers: [],
      acceptanceCriteria: criteriaText,
      permittedAlternatives: ['Start a new task', 'Inspect verification record'],
      completionConditions: ['All completion conditions satisfied'],
      isTerminal: true,
    });
  }

  // 2. No verification yet — inspect actual ordered task history
  if (lastEvent?.type === 'handoff') {
    const latestHandoff = state.latestHandoff || handoffs.at(-1);
    const handoffDrifted =
      latestHandoff?.rawEvidence?.revision?.diffHash &&
      latestHandoff.rawEvidence.revision.diffHash !== revision.diffHash;

    return NextActionSchema.parse({
      action: 'verify_implementation',
      label: handoffDrifted
        ? 'Inspect repository drift and verify submitted changes'
        : 'Independently verify submitted changes',
      reason: handoffDrifted
        ? `Working tree drifted since handoff from ${lastEvent.submittedBy || 'executor'}; inspect actual current files before verifying.`
        : `Completion handoff received from ${lastEvent.submittedBy || 'executor'} (${lastEvent.evidenceOrigin || 'agent_supplied'}); independent verification required.`,
      taskId,
      revision,
      relevantEvidence: [lastEvent.summary],
      recommendedExecutor: 'Council (council_verify)',
      requiredPermissions: ['Read-only inspection of changed files and test evidence'],
      blockers: handoffDrifted ? ['Repository changed after handoff submission.'] : [],
      acceptanceCriteria: criteriaText,
      permittedAlternatives: ['Inspect handoff', 'Run deterministic fixture/test checks'],
      completionConditions: ['Verification report recorded on current snapshot'],
      isTerminal: false,
    });
  }

  if (lastEvent?.type === 'approval') {
    const latestDir = [...decisions].reverse().find((d) => d.type === 'directive');
    if (latestDir) return directiveNextAction(latestDir);
  }

  if (lastEvent?.type === 'directive') {
    return directiveNextAction(lastEvent);
  }

  if (lastEvent?.type === 'review') {
    return NextActionSchema.parse({
      action: 'generate_directive',
      label: 'Generate engineering directive from review',
      reason: 'Independent review completed; reconcile findings into an authorization-checked directive.',
      taskId,
      revision,
      relevantEvidence: [lastEvent.summary],
      recommendedExecutor: 'Council (council_direct)',
      requiredPermissions: ['Developer review of generated directive'],
      acceptanceCriteria: criteriaText,
      permittedAlternatives: ['Inspect raw review answers', 'Run another review with more context'],
      completionConditions: ['Directive generated and approved'],
      isTerminal: false,
    });
  }

  return NextActionSchema.parse({
    action: 'run_initial_review',
    label: 'Independent review',
    reason: 'Task established; run blind independent review before implementation.',
    taskId,
    revision,
    relevantEvidence: [],
    recommendedExecutor: 'Council (council_ask)',
    requiredPermissions: ['Authorized providers within task ceiling'],
    acceptanceCriteria: criteriaText,
    permittedAlternatives: ['Skip directly to implementation (on-demand mode)'],
    completionConditions: ['Blind review completed and findings reconciled'],
    isTerminal: false,
  });
}

/**
 * SIMULATION-ONLY In-Memory Orchestration Guard.
 * Explicitly NOT a cross-restart runtime security boundary (for persisted single-use approvals
 * across restarts, use recordDirectiveApproval / consumeDirectiveApproval above).
 * Requires prior directive registration before authorization is permitted.
 */
export class OrchestrationGuard {
  constructor({ maxCycles = 3, maxModelCalls = 12, requireApproval = true } = {}) {
    this.isSimulationOnly = true;
    this.maxCycles = maxCycles;
    this.maxModelCalls = maxModelCalls;
    this.requireApproval = requireApproval;
    this.cycles = 0;
    this.modelCalls = 0;
    this.registeredDirectives = new Map();
    this.seenDirectiveFingerprints = new Set();
    this.executedDirectiveIds = new Set();
  }

  recordModelCalls(count) {
    if (this.modelCalls + count > this.maxModelCalls) {
      throw new Error(
        `Budget guard blocked: ${this.modelCalls + count} model calls exceeds cap (${this.maxModelCalls}).`
      );
    }
    this.modelCalls += count;
  }

  registerDirective(directiveId, directiveBody, diffHash) {
    if (!directiveId) throw new Error('Directive registration requires a directiveId.');
    if (this.registeredDirectives.has(directiveId)) {
      throw new Error(`Duplicate directive ID blocked: "${directiveId}" is already registered.`);
    }
    this.cycles += 1;
    if (this.cycles > this.maxCycles) {
      throw new Error(`Loop guard blocked: exceeded maximum ${this.maxCycles} directive cycles.`);
    }
    const fp = crypto
      .createHash('sha256')
      .update(`${directiveBody.trim()}|${diffHash}`)
      .digest('hex')
      .slice(0, 16);
    if (this.seenDirectiveFingerprints.has(fp)) {
      throw new Error('Duplicate directive blocked: identical directive already issued for this revision.');
    }
    this.seenDirectiveFingerprints.add(fp);
    this.registeredDirectives.set(directiveId, { fp, diffHash });
    return fp;
  }

  authorizeExecution({ directiveId, approvedByDeveloper, expectedDiffHash, currentDiffHash }) {
    if (!this.registeredDirectives.has(directiveId)) {
      throw new Error(
        `Unregistered directive blocked: "${directiveId}" must be registered before execution.`
      );
    }
    if (this.requireApproval && !approvedByDeveloper) {
      throw new Error('Authorization guard blocked: explicit developer approval required before agent execution.');
    }
    if (this.executedDirectiveIds.has(directiveId)) {
      throw new Error(`Duplicate execution blocked: directive "${directiveId}" was already executed.`);
    }
    const reg = this.registeredDirectives.get(directiveId);
    const targetHash = expectedDiffHash || reg.diffHash;
    if (targetHash && currentDiffHash && targetHash !== currentDiffHash) {
      throw new Error(
        `Stale execution blocked: repository changed (${targetHash} -> ${currentDiffHash}) since directive was authored.`
      );
    }
    this.executedDirectiveIds.add(directiveId);
  }
}
