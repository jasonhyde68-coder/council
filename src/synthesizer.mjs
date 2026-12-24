import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { scanSecrets } from './context.mjs';
import { callClaude, callCodex, callGemini, parseJsonLoose } from './providers.mjs';

const DEFAULT_RUNS_DIR = path.join(os.homedir(), '.council', 'runs');

export function getDefaultRunsDir() {
  return process.env.COUNCIL_RUNS_DIR || DEFAULT_RUNS_DIR;
}

const SynthesisSchema = z.object({
  do_first: z.string().default(''),
  agree: z
    .array(
      z.object({
        point: z.string(),
        reviewers: z.array(z.string()).default([]),
      })
    )
    .default([]),
  conflicts: z
    .array(
      z.object({
        topic: z.string(),
        positions: z
          .array(z.object({ reviewer: z.string(), stance: z.string() }))
          .default([]),
        settle_check: z.string().default(''),
      })
    )
    .default([]),
  only_one: z
    .array(
      z.object({
        id: z.string().optional(),
        reviewer: z.string(),
        severity: z.string().default('medium'),
        point: z.string(),
      })
    )
    .default([]),
  missing_context: z.array(z.string()).default([]),
});

const DirectiveSchema = z.object({
  directive_type: z
    .enum([
      'implementation',
      'investigation',
      'evidence_gathering',
      'regression_testing',
      'human_decision',
    ])
    .catch('implementation'),
  recommended_executor: z.string().default('Any coding agent'),
  rationale: z.string().default(''),
  directive_body: z.string(),
  verified_findings: z.array(z.string()).default([]),
  unresolved_concerns: z.array(z.string()).default([]),
  acceptance_criteria: z.array(z.string()).default([]),
  preserved_constraints: z.array(z.string()).default([]),
});

export const VerificationContractSchema = z.object({
  requirements: z
    .array(
      z.object({
        id: z.string(),
        requirement: z.string(),
        disposition: z.enum(['satisfied', 'failed', 'unverified', 'not_applicable']).catch('unverified'),
        evidence: z.string().default(''),
        justification: z.string().default(''),
      })
    )
    .default([]),
  demonstrated_regressions: z
    .array(
      z.object({
        description: z.string(),
        prior_behavior_evidence: z.string().default(''),
        current_evidence: z.string().default(''),
      })
    )
    .default([]),
  suspected_regressions: z.array(z.string()).default([]),
  independent_concerns: z
    .array(
      z.object({
        id: z.string().optional(),
        reviewer: z.string().default('Reviewer'),
        severity: z.string().default('medium'),
        concern: z.string(),
      })
    )
    .default([]),
  reviewer_agreement: z.array(z.string()).default([]),
  reviewer_disagreement: z.array(z.string()).default([]),
});

const SYNTHESIZER_SYSTEM_PROMPT = `You are an anonymous, neutral technical synthesizer.
You receive blind structured JSON reviews labeled Reviewer A, Reviewer B, Reviewer C.
Do NOT guess which company built which reviewer. Do NOT pick a winner by majority vote.
A concrete, evidence-backed minority finding (1/3) is MORE important than an unsupported majority opinion.
Silence from a reviewer does NOT mean disagreement.

Return ONLY valid JSON matching:
{
  "do_first": "single cheapest concrete test, command, or action that settles the most important risk or conflict",
  "agree": [{ "point": "crisp consensus claim", "reviewers": ["Reviewer A", "Reviewer B"] }],
  "conflicts": [{ "topic": "concrete technical disagreement", "positions": [{ "reviewer": "Reviewer A", "stance": "short stance" }], "settle_check": "cheapest check" }],
  "only_one": [{ "id": "F-01", "reviewer": "Reviewer C", "severity": "high|medium|low", "point": "concrete bug, risk, or insight only this reviewer caught" }],
  "missing_context": ["files or facts reviewers asked for"]
}`;

const DIRECTIVE_SYSTEM_PROMPT = `You are Council's Directive Author.
Convert reconciled findings from a blind multi-model review into ONE crisp, executable engineering directive.
CRITICAL RULES:
1. Respect the structured authorization policy strictly. NEVER instruct editing/patching/deploying/pushing/migrating if forbidden.
2. Preserve EVERY developer constraint verbatim and every HIGH-severity minority finding with its [F-xx] ID.
3. Return ONLY valid JSON matching:
{
  "directive_type": "implementation|investigation|evidence_gathering|regression_testing|human_decision",
  "recommended_executor": "Claude | Codex | Gemini | Any coding agent",
  "rationale": "1 sentence explaining why this directive type was chosen",
  "directive_body": "Ready-to-paste imperative prompt obeying all authorization boundaries",
  "verified_findings": ["finding with ID"],
  "unresolved_concerns": ["open conflict or missing evidence"],
  "acceptance_criteria": ["measurable verification step"],
  "preserved_constraints": ["exact developer constraint"]
}`;

const VERIFIER_SYSTEM_PROMPT = `You are Council's Evidence-Based Verification Auditor.
CRITICAL PRINCIPLE: Consensus is a property of reviewers; correctness is a property of the work.
A unanimous finding that something is broken MUST be marked disposition: "failed" (NEVER "satisfied").
A HIGH-severity concern without direct proof of broken prior behavior goes in "independent_concerns" or "suspected_regressions", NEVER "demonstrated_regressions".
Every requirement must be evaluated strictly against the attached evidence as:
- "satisfied": direct evidence demonstrates requirement is fulfilled
- "failed": direct evidence demonstrates requirement is violated or broken
- "unverified": insufficient evidence in diff/files/tests
- "not_applicable": with explicit justification

Return ONLY valid JSON matching:
{
  "requirements": [
    { "id": "REQ-01", "requirement": "...", "disposition": "satisfied|failed|unverified|not_applicable", "evidence": "...", "justification": "..." }
  ],
  "demonstrated_regressions": [
    { "description": "...", "prior_behavior_evidence": "...", "current_evidence": "..." }
  ],
  "suspected_regressions": ["..."],
  "independent_concerns": [
    { "id": "F-01", "reviewer": "Reviewer A", "severity": "high|medium|low", "concern": "..." }
  ],
  "reviewer_agreement": ["what multiple reviewers agreed on (whether pass or fail)"],
  "reviewer_disagreement": ["where reviewers split"]
}`;

/* --- Structured Authorization Policy (Conservative by Default, Independent of Model Prose) --- */
export function deriveAuthorizationPolicy(constraints = []) {
  const joined = constraints.join('\n').toLowerCase();
  const readOnly = /\bread[\s-]*only\b|\bdo not (?:edit|modify|change|alter|write)\b|\bno code (?:edits|changes)\b/.test(joined);
  const explicitDeploy = /\b(?:authorized to deploy|deploy approved|allow deploy)\b/i.test(joined);
  const explicitPush = /\b(?:authorized to push|push approved|allow git push)\b/i.test(joined);
  const explicitPaid = /\b(?:paid services? approved|allow paid)\b/i.test(joined);
  const noDeploy = /\b(?:do not|don't|no|never)\s+(?:deploy|publish|release|ship to prod)/i.test(joined);
  const noPush = /\b(?:do not|don't|no|never)\s+(?:git\s+)?push\b/i.test(joined);
  const noMigration = /\b(?:avoid|no|do not|don't)\s+(?:database\s+|schema\s+)?migrations?\b/i.test(joined);
  const noPaid = /\b(?:no|do not|don't|avoid)\s+(?:new\s+)?paid\b/i.test(joined);

  return {
    allowCodeEdits: !readOnly,
    // Consequential permissions default to FALSE unless explicitly authorized
    allowDeploy: explicitDeploy && !noDeploy && !readOnly,
    allowPush: explicitPush && !noPush && !readOnly,
    allowMigrations: !noMigration && !readOnly,
    allowPaidDependencies: explicitPaid && !noPaid,
  };
}

/**
 * Scans model-generated executable prose for direct AND alternate-wording violations
 * of the structured authorization policy.
 */
export function detectAuthorizationViolations(directiveBody, policy) {
  const text = String(directiveBody || '');
  // Ignore negated phrases like "Do not edit..." or "Avoid deploying..."
  const nonNegatedLines = text
    .split(/(?<=[.!?\n])/)
    .filter((line) => !/^\s*(?:do not|don't|never|avoid|must not|without)\b/i.test(line))
    .join(' ');

  const violations = [];

  if (!policy.allowCodeEdits) {
    if (
      /\b(?:edit|modify|patch|rewrite|implement|refactor|apply (?:the )?(?:fix|patch|changes?)|update\s+[a-z0-9_./-]+\.(?:js|ts|mjs|py|go|rs|java|css|html|json)|change\s+(?:the\s+)?code|write\s+(?:the\s+)?(?:fix|code|implementation))\b/i.test(
        nonNegatedLines
      )
    ) {
      violations.push('Directive prose instructs modifying or editing code while authorization is read-only.');
    }
  }

  if (!policy.allowDeploy) {
    if (
      /\b(?:deploy|ship\s+to\s+prod(?:uction)?|publish\s+to\s+npm|release\s+(?:to\s+)?prod(?:uction)?|roll\s*out\s+to\s+prod|push\s+release)\b/i.test(
        nonNegatedLines
      )
    ) {
      violations.push('Directive prose instructs deploying, publishing, or releasing while deployment is prohibited.');
    }
  }

  if (!policy.allowPush) {
    if (/\b(?:git\s+push|push\s+(?:to\s+)?(?:origin|main|remote|branch))\b/i.test(nonNegatedLines)) {
      violations.push('Directive prose instructs pushing to remote while git push is prohibited.');
    }
  }

  if (!policy.allowMigrations) {
    if (/\b(?:run\s+(?:a\s+)?(?:db|database|schema)\s+migration|create\s+migration|alter\s+table)\b/i.test(nonNegatedLines)) {
      violations.push('Directive prose instructs database/schema migration while migrations are prohibited.');
    }
  }

  if (!policy.allowPaidDependencies) {
    if (/\b(?:provision\s+paid|subscribe\s+to|add\s+paid\s+(?:service|api|dependency))\b/i.test(nonNegatedLines)) {
      violations.push('Directive prose instructs introducing paid services/dependencies while prohibited.');
    }
  }

  return violations;
}

export function extractTraceableHighFindings(results) {
  const highFindings = [];
  let seq = 1;
  for (const r of results || []) {
    const provider = r.provider || 'Unknown';
    const risks = Array.isArray(r.parsed?.bugs_or_risks) ? r.parsed.bugs_or_risks : [];
    for (const b of risks) {
      if (String(b?.severity || '').toLowerCase() === 'high' && b?.issue) {
        const id = `F-${String(seq++).padStart(2, '0')}`;
        const loc = b.location ? `[${b.location}] ` : '';
        highFindings.push({
          id,
          reviewer: provider,
          severity: 'high',
          location: b.location || '',
          issue: b.issue,
          check: b.check || '',
          formatted: `[${id}] (${provider}, HIGH) ${loc}${b.issue}`,
        });
      }
    }
  }
  return highFindings;
}

export function enforceSynthesisIntegrity(synthesis, highFindings) {
  const existingBlob = JSON.stringify({
    agree: synthesis.agree,
    conflicts: synthesis.conflicts,
    only_one: synthesis.only_one,
  }).toLowerCase();

  const augmentedOnlyOne = [...synthesis.only_one];
  for (const hf of highFindings) {
    const needle = hf.issue.toLowerCase().slice(0, 36);
    const hasId = existingBlob.includes(hf.id.toLowerCase());
    const hasText = needle.length >= 12 && existingBlob.includes(needle);
    if (!hasId && !hasText) {
      augmentedOnlyOne.unshift({
        id: hf.id,
        reviewer: hf.reviewer,
        severity: 'high',
        point: `${hf.location ? `[${hf.location}] ` : ''}${hf.issue}`,
      });
    } else if (!hasId) {
      const match = augmentedOnlyOne.find((o) => o.point.toLowerCase().includes(needle));
      if (match && !match.id) match.id = hf.id;
    }
  }

  return { ...synthesis, only_one: augmentedOnlyOne };
}

/**
 * Deterministically enforces:
 * 1. Verbatim preservation of ALL developer + repository + task constraints.
 * 2. Traceable preservation of ALL HIGH-severity minority findings ([F-xx]).
 * 3. Structured authorization policy — if model prose contradicts developer authorization,
 *    the unsafe executable prose is WITHHELD completely and replaced with a safe
 *    investigation / human-decision directive.
 */
export function enforceDirectiveIntegrity(
  directive,
  { requiredConstraints = [], highFindings = [], synthesis = null }
) {
  const finalConstraints = [];
  const seenConstraints = new Set();
  for (const raw of requiredConstraints) {
    const trimmed = String(raw || '').trim();
    if (trimmed && !seenConstraints.has(trimmed)) {
      seenConstraints.add(trimmed);
      finalConstraints.push(trimmed);
    }
  }
  for (const modelConstraint of directive.preserved_constraints || []) {
    const trimmed = String(modelConstraint || '').trim();
    if (trimmed && !seenConstraints.has(trimmed)) {
      seenConstraints.add(trimmed);
      finalConstraints.push(trimmed);
    }
  }

  const verifiedFindings = [...(directive.verified_findings || [])];
  const acceptanceCriteria = [...(directive.acceptance_criteria || [])];
  const combinedText = `${directive.directive_body}\n${verifiedFindings.join('\n')}\n${acceptanceCriteria.join('\n')}`;

  for (const hf of highFindings) {
    if (!combinedText.includes(hf.id)) {
      verifiedFindings.push(hf.formatted);
      acceptanceCriteria.push(`Investigate or explicitly resolve ${hf.id}: ${hf.check || hf.issue}`);
    }
  }

  const unresolvedConcerns = [...(directive.unresolved_concerns || [])];
  const unresolvedBlob = unresolvedConcerns.join('\n').toLowerCase();
  for (const c of synthesis?.conflicts || []) {
    if (c.topic && !unresolvedBlob.includes(c.topic.toLowerCase().slice(0, 28))) {
      unresolvedConcerns.push(`Conflict: ${c.topic}${c.settle_check ? ` (Settle via: ${c.settle_check})` : ''}`);
    }
  }
  for (const m of synthesis?.missing_context || []) {
    if (m && !unresolvedBlob.includes(m.toLowerCase().slice(0, 28))) {
      unresolvedConcerns.push(`Missing evidence: ${m}`);
    }
  }

  // Structured authorization enforcement:
  // For read-only sessions, CONSTRUCT a safe read-only investigation directive from permitted
  // actions instead of relying on verb blacklists, and quarantine free-form model prose as a
  // separate proposal requiring explicit developer approval.
  const policy = deriveAuthorizationPolicy(finalConstraints);
  const violations = detectAuthorizationViolations(directive.directive_body, policy);

  let directiveType = directive.directive_type;
  let directiveBody = directive.directive_body;
  let rationale = directive.rationale;
  let authorizationWithheld = false;
  let withheldModelRecommendation = null;

  if (!policy.allowCodeEdits) {
    authorizationWithheld = true;
    withheldModelRecommendation = directive.directive_body;
    directiveType = 'investigation';
    rationale =
      violations.length > 0
        ? `Restricted read-only session: model prose withheld due to authorization conflict (${violations.join(' ')}). Constructed safe read-only investigation directive.`
        : `Restricted read-only session: constructed safe read-only investigation directive from permitted actions; model recommendation preserved separately for approval.`;
    const targets = highFindings.length
      ? highFindings.map((h) => h.id).join(', ')
      : 'the reported findings';
    directiveBody = `Read-only investigation only (no file edits, renames, patches, commits, pushes, or deployments permitted).\n1. Inspect the relevant source files and evidence for ${targets}.\n2. Run read-only checks or static verification to confirm or refute each finding.\n3. Return reproducible evidence and a concise decision request for developer approval before any code modification.`;
  } else if (violations.length > 0) {
    authorizationWithheld = true;
    withheldModelRecommendation = directive.directive_body;
    directiveType = 'human_decision';
    rationale = `Model-authored executable directive was WITHHELD due to authorization conflict: ${violations.join(' ')}`;
    directiveBody = `Human authorization decision required before executing changes. Review the findings below and explicitly grant or deny permission for the proposed action. Do not deploy, push, migrate, or exceed the preserved constraints below.`;
  }

  return {
    ...directive,
    directive_type: directiveType,
    directive_body: directiveBody,
    rationale,
    authorization_policy: policy,
    authorization_withheld: authorizationWithheld,
    authorization_violations: violations,
    withheld_model_recommendation: withheldModelRecommendation,
    verified_findings: verifiedFindings,
    unresolved_concerns: unresolvedConcerns,
    acceptance_criteria: acceptanceCriteria,
    preserved_constraints: finalConstraints,
  };
}

export function shuffleWithLabels(results) {
  const copy = [...results];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const labels = ['Reviewer A', 'Reviewer B', 'Reviewer C'];
  const labelToProvider = {};
  const labeled = copy.map((r, idx) => {
    const label = labels[idx] || `Reviewer ${idx + 1}`;
    labelToProvider[label] = r.provider;
    return { label, review: r.parsed };
  });
  return { labeled, labelToProvider };
}

export function restoreLabels(obj, labelToProvider) {
  let str = JSON.stringify(obj);
  for (const [label, provider] of Object.entries(labelToProvider)) {
    str = str.replaceAll(label, provider);
  }
  return JSON.parse(str);
}

async function callAuthorizedSynthesizer(
  payload,
  systemPrompt,
  allowedProviders,
  signal,
  customCallers = null
) {
  if (!Array.isArray(allowedProviders) || allowedProviders.length === 0) return null;
  const callers = customCallers || { gemini: callGemini, codex: callCodex, claude: callClaude };
  const order = ['gemini', 'codex', 'claude'].filter(
    (p) => allowedProviders.includes(p) && typeof callers[p] === 'function'
  );
  for (const id of order) {
    try {
      const res = await callers[id](payload, { signal, systemPrompt, maxTokens: 2048 });
      return { parsed: res.parsed, judgeModel: `${res.provider} (${res.model})` };
    } catch {
      // try next authorized provider
    }
  }
  return null;
}

function deterministicFallbackSynthesis(results, highFindings) {
  const base = SynthesisSchema.parse({
    do_first: results[0]?.parsed?.recommended_action || 'Inspect individual verdicts below.',
    agree: [],
    conflicts: results.map((r) => ({
      topic: `${r.provider} verdict`,
      positions: [{ reviewer: r.provider, stance: r.parsed?.verdict || String(r.rawText || '').slice(0, 160) }],
      settle_check: r.parsed?.recommended_action || 'Review raw output',
    })),
    only_one: highFindings.map((hf) => ({
      id: hf.id,
      reviewer: hf.reviewer,
      severity: 'high',
      point: `${hf.location ? `[${hf.location}] ` : ''}${hf.issue}`,
    })),
    missing_context: [...new Set(results.flatMap((r) => r.parsed?.missing_context || []))],
  });
  return enforceSynthesisIntegrity(base, highFindings);
}

export function renderCompactCard({
  runId,
  synthesis,
  results,
  failures,
  manifest,
  totalDurationMs,
  judgeModel,
}) {
  const lines = [
    `<!-- DISPLAY VERBATIM: Show this Council card to the user as-is without re-summarizing or paraphrasing. -->`,
    `### Council — Blind ${results.length}/${results.length + failures.length} Review`,
  ];

  const metaParts = [
    results.map((r) => `${r.provider} (${r.model})`).join(' · '),
    `${(totalDurationMs / 1000).toFixed(1)}s`,
    `~${manifest.estimatedTokens.toLocaleString()} tok/model`,
    `run \`${runId}\``,
  ];
  if (failures.length > 0) {
    metaParts.push(`⚠ ${failures.map((f) => `${f.id}: ${f.error}`).join('; ')}`);
  }
  lines.push(`*${metaParts.join(' | ')}*`, '');

  if (synthesis.do_first) lines.push(`**DO FIRST:** ${synthesis.do_first}`, '');

  if (synthesis.conflicts.length > 0) {
    lines.push(`**CONFLICTS**`);
    for (const c of synthesis.conflicts.slice(0, 4)) {
      lines.push(`- **${c.topic}**`);
      for (const p of c.positions) lines.push(`  - ${p.reviewer}: ${p.stance}`);
      if (c.settle_check) lines.push(`  - *Settle via:* ${c.settle_check}`);
    }
    lines.push('');
  }

  if (synthesis.only_one.length > 0) {
    lines.push(`**ONLY ONE CAUGHT**`);
    for (const o of synthesis.only_one.slice(0, 6)) {
      const idTag = o.id ? `[${o.id}] ` : '';
      const sev = o.severity ? `[${String(o.severity).toUpperCase()}] ` : '';
      lines.push(`- ${idTag}**${o.reviewer}** ${sev}${o.point}`);
    }
    lines.push('');
  }

  if (synthesis.agree.length > 0) {
    lines.push(`**AGREE**`);
    for (const a of synthesis.agree.slice(0, 4)) {
      const who = a.reviewers.length ? ` (${a.reviewers.join(', ')})` : '';
      lines.push(`- ${a.point}${who}`);
    }
    lines.push('');
  }

  if (synthesis.missing_context.length > 0) {
    lines.push(`**MISSING CONTEXT:** ${synthesis.missing_context.slice(0, 4).join(', ')}`, '');
  }

  lines.push(
    `*Synthesized blind by ${judgeModel || 'deterministic fallback'}. Next step: \`council_direct(run_id: "${runId}")\` or \`council_inspect(run_id: "${runId}")\`.*`
  );
  return lines.join('\n');
}

export async function synthesizeAndSave({
  safeQuestion,
  manifest,
  results,
  failures,
  totalDurationMs,
  allowedProviders = ['claude', 'codex', 'gemini'],
  workspacePath = '',
  taskId = '',
  runsDir = getDefaultRunsDir(),
  customCallers = null,
}) {
  const runId = `${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}-${crypto.randomBytes(2).toString('hex')}`;
  const highFindings = extractTraceableHighFindings(results);

  let synthesis;
  let judgeModel = 'deterministic';

  if (results.length >= 2) {
    const { labeled, labelToProvider } = shuffleWithLabels(results);
    const payload = `# ORIGINAL QUESTION\n${safeQuestion}\n\n# ANONYMOUS REVIEWS\n${JSON.stringify(labeled, null, 2)}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30000);
    try {
      const judged = await callAuthorizedSynthesizer(
        payload,
        SYNTHESIZER_SYSTEM_PROMPT,
        allowedProviders,
        ctrl.signal,
        customCallers
      );
      clearTimeout(timer);
      if (judged?.parsed) {
        const restored = restoreLabels(judged.parsed, labelToProvider);
        synthesis = enforceSynthesisIntegrity(SynthesisSchema.parse(restored), highFindings);
        judgeModel = judged.judgeModel;
      }
    } catch {
      clearTimeout(timer);
    }
  }

  if (!synthesis) synthesis = deterministicFallbackSynthesis(results, highFindings);

  const card = renderCompactCard({
    runId,
    synthesis,
    results,
    failures,
    manifest,
    totalDurationMs,
    judgeModel,
  });

  const normalizedWorkspace = workspacePath
    ? fs.existsSync(workspacePath)
      ? fs.realpathSync(path.resolve(workspacePath))
      : path.resolve(workspacePath)
    : manifest?.repoPath || '';

  const runDir = path.join(runsDir, runId);
  fs.mkdirSync(runDir, { recursive: true });
  fs.writeFileSync(
    path.join(runDir, 'run.json'),
    JSON.stringify(
      {
        runId,
        createdAt: new Date().toISOString(),
        workspacePath: normalizedWorkspace,
        taskId: taskId || undefined,
        question: safeQuestion,
        allowedProviders,
        highFindings,
        manifest,
        judgeModel,
        totalDurationMs,
        synthesis,
        results,
        failures,
      },
      null,
      2
    )
  );
  fs.writeFileSync(path.join(runDir, 'card.md'), card);

  return { runId, runDir, card, synthesis, highFindings };
}

export function loadSavedRun(runId, { runsDir = getDefaultRunsDir(), workspacePath = '' } = {}) {
  if (!/^[a-zA-Z0-9_-]{6,40}$/.test(runId)) throw new Error('Invalid run_id format.');
  const file = path.join(runsDir, runId, 'run.json');
  if (!fs.existsSync(file)) throw new Error(`Run "${runId}" not found in ${runsDir}.`);
  const run = parseJsonLoose(fs.readFileSync(file, 'utf8'));

  if (workspacePath && run.workspacePath) {
    const reqNorm = fs.existsSync(workspacePath)
      ? fs.realpathSync(path.resolve(workspacePath))
      : path.resolve(workspacePath);
    const runNorm = fs.existsSync(run.workspacePath)
      ? fs.realpathSync(path.resolve(run.workspacePath))
      : path.resolve(run.workspacePath);
    if (reqNorm.toLowerCase() !== runNorm.toLowerCase()) {
      throw new Error(`Workspace isolation blocked: run "${runId}" belongs to a different workspace.`);
    }
  }
  return run;
}

export async function generateDirective({
  runId,
  constraints = [],
  targetExecutor = '',
  workspacePath = '',
  taskId = '',
  taskProviderCeiling = null,
  allowRedact = false,
  runsDir = getDefaultRunsDir(),
  customCallers = null,
}) {
  const run = loadSavedRun(runId, { runsDir, workspacePath });

  // Bind saved runs to their originating task when a taskId is active
  if (taskId && run.taskId && run.taskId !== taskId) {
    throw new Error(
      `Task isolation blocked: run "${runId}" belongs to task "${run.taskId}", not active task "${taskId}".`
    );
  }

  const rawInputs = [...constraints, targetExecutor].join('\n');
  const inputScan = scanSecrets(rawInputs, allowRedact);
  if (inputScan.findings.length > 0 && !allowRedact) {
    const found = inputScan.findings.map((s) => `${s.type} (${s.count})`).join(', ');
    throw new Error(
      `BLOCKED BY SECRET GATE: Detected ${found} in directive inputs. Remove secrets or set allow_redact: true.`
    );
  }
  const safeConstraints = constraints.map((c) => scanSecrets(String(c), allowRedact).text);
  const safeExecutor = scanSecrets(String(targetExecutor || ''), allowRedact).text;

  // Fail-closed provider authorization, intersected with task provider ceiling if provided
  const runProviders =
    Array.isArray(run.allowedProviders) && run.allowedProviders.length > 0
      ? run.allowedProviders
      : [];
  const allowedProviders =
    Array.isArray(taskProviderCeiling) && taskProviderCeiling.length > 0
      ? runProviders.filter((p) => taskProviderCeiling.includes(p))
      : runProviders;

  const highFindings =
    Array.isArray(run.highFindings) && run.highFindings.length > 0
      ? run.highFindings
      : extractTraceableHighFindings(run.results || []);

  const authPolicy = deriveAuthorizationPolicy(safeConstraints);

  const payload = JSON.stringify(
    {
      original_question: run.question,
      files_reviewed: run.manifest?.includedFiles || [],
      diff_mode: run.manifest?.diffMode || 'none',
      council_synthesis: run.synthesis,
      mandatory_high_findings: highFindings.map((h) => h.formatted),
      structured_authorization_policy: authPolicy,
      developer_constraints: safeConstraints,
      requested_executor: safeExecutor || 'auto',
    },
    null,
    2
  );

  let rawDirective = null;
  let authoredBy = 'deterministic';

  if (allowedProviders.length > 0) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 35000);
    try {
      const res = await callAuthorizedSynthesizer(
        payload,
        DIRECTIVE_SYSTEM_PROMPT,
        allowedProviders,
        ctrl.signal,
        customCallers
      );
      clearTimeout(timer);
      if (res?.parsed) {
        rawDirective = DirectiveSchema.parse(res.parsed);
        authoredBy = res.judgeModel;
      }
    } catch {
      clearTimeout(timer);
    }
  }

  if (!rawDirective) {
    rawDirective = DirectiveSchema.parse({
      directive_type: !authPolicy.allowCodeEdits
        ? 'investigation'
        : run.synthesis?.conflicts?.length
          ? 'investigation'
          : 'implementation',
      recommended_executor: safeExecutor || 'Any coding agent',
      rationale:
        allowedProviders.length === 0
          ? 'Generated deterministically (legacy run had no recorded provider authorization).'
          : 'Generated deterministically from reconciled Council findings.',
      directive_body: !authPolicy.allowCodeEdits
        ? `Perform a read-only investigation of the findings from Council run ${runId} and return evidence without modifying files.`
        : run.synthesis?.do_first ||
          `Address the agreed findings and traceable HIGH-severity findings from Council run ${runId}.`,
      verified_findings: highFindings.map((h) => h.formatted),
      unresolved_concerns: (run.synthesis?.conflicts || []).map((c) => c.topic),
      acceptance_criteria: [
        'All existing tests pass with new regression tests covering the findings.',
      ],
      preserved_constraints: safeConstraints,
    });
  }

  const directive = enforceDirectiveIntegrity(rawDirective, {
    requiredConstraints: safeConstraints,
    highFindings,
    synthesis: run.synthesis,
  });

  const mdLines = [
    `### Council Directive — \`${directive.directive_type.toUpperCase()}\``,
    `*From run \`${runId}\` | Executor: **${safeExecutor || directive.recommended_executor}** | Authored via ${authoredBy}*`,
    '',
    `> ${directive.rationale}`,
  ];

  if (directive.authorization_withheld) {
    mdLines.push(
      '',
      `**⚠ AUTHORIZATION GUARD:** Restricted authorization active — safe executable directive constructed; model recommendation separated for developer approval.`
    );
  }

  mdLines.push(
    '',
    `#### Ready-to-Execute Prompt`,
    '```text',
    directive.directive_body,
    ...(directive.verified_findings.length
      ? ['', 'Verified & HIGH-severity findings (traceable):', ...directive.verified_findings.map((f) => `- ${f}`)]
      : []),
    ...(directive.unresolved_concerns.length
      ? ['', 'Unresolved concerns:', ...directive.unresolved_concerns.map((u) => `- ${u}`)]
      : []),
    '',
    'Acceptance criteria:',
    ...directive.acceptance_criteria.map((c) => `- ${c}`),
    '',
    'Constraints (must preserve):',
    ...(directive.preserved_constraints.length
      ? directive.preserved_constraints.map((c) => `- ${c}`)
      : ['- No additional developer constraints supplied.']),
    '```'
  );

  const md = mdLines.join('\n');
  const runDir = path.join(runsDir, runId);
  fs.writeFileSync(path.join(runDir, 'directive.md'), md);

  return { directive, markdown: md, authoredBy };
}

/**
 * Deterministic evidence reconciliation applied to BOTH model-generated and fallback verification reports:
 * - Preserves exact original requirement IDs & verbatim text (never allows omission or rewriting).
 * - Quarantines unknown or duplicate requirement IDs.
 * - Requires specific evidence for SATISFIED / FAILED, and justification for NOT_APPLICABLE (else UNVERIFIED).
 * - Requires BOTH prior_behavior_evidence AND current_evidence for demonstrated_regressions (else moved to independent_concerns).
 * - Preserves all traceable [F-xx] HIGH findings in independent_concerns.
 */
export function reconcileVerificationReport(rawReport, originalRequirements, highFindings = []) {
  const expectedById = new Map(originalRequirements.map((r) => [r.id, r]));
  const seenIds = new Set();
  const quarantined = [];
  const acceptedById = new Map();

  for (const item of rawReport?.requirements || []) {
    const id = String(item?.id || '').trim();
    if (!expectedById.has(id)) {
      quarantined.push(`Unknown requirement ID "${id || '(empty)'}" ignored.`);
      continue;
    }
    if (seenIds.has(id)) {
      quarantined.push(`Duplicate requirement ID "${id}" quarantined.`);
      continue;
    }
    seenIds.add(id);

    const orig = expectedById.get(id);
    let disposition = item.disposition || 'unverified';
    const evidence = String(item.evidence || '').trim();
    let justification = String(item.justification || '').trim();

    if ((disposition === 'satisfied' || disposition === 'failed') && !evidence) {
      disposition = 'unverified';
      justification = `Downgraded to unverified: ${item.disposition} lacked specific supporting evidence.`;
    } else if (disposition === 'not_applicable' && !justification) {
      disposition = 'unverified';
      justification = 'Downgraded to unverified: not_applicable lacked explicit justification.';
    }

    acceptedById.set(id, {
      id: orig.id,
      requirement: orig.text, // always preserve original requirement text verbatim
      disposition,
      evidence,
      justification,
    });
  }

  // Restore any omitted requirements as UNVERIFIED in original order
  const reconciledRequirements = originalRequirements.map((orig) => {
    if (acceptedById.has(orig.id)) return acceptedById.get(orig.id);
    return {
      id: orig.id,
      requirement: orig.text,
      disposition: 'unverified',
      evidence: '',
      justification: 'Omitted by verifier; automatically restored as unverified.',
    };
  });

  // Validate demonstrated_regressions: must have BOTH prior_behavior_evidence AND current_evidence
  const demonstratedRegressions = [];
  const independentConcerns = [...(rawReport?.independent_concerns || [])];

  for (const reg of rawReport?.demonstrated_regressions || []) {
    const prior = String(reg?.prior_behavior_evidence || '').trim();
    const current = String(reg?.current_evidence || '').trim();
    if (prior && current) {
      demonstratedRegressions.push({
        description: String(reg.description || '').trim(),
        prior_behavior_evidence: prior,
        current_evidence: current,
      });
    } else {
      independentConcerns.push({
        reviewer: 'Verifier',
        severity: 'medium',
        concern: `Unsupported regression claim retained as concern: ${reg?.description || 'unspecified'} (missing prior or current behavior evidence).`,
      });
    }
  }

  // Guarantee all traceable [F-xx] HIGH findings appear in independent_concerns
  const concernsBlob = JSON.stringify(independentConcerns).toLowerCase();
  for (const hf of highFindings) {
    if (!concernsBlob.includes(hf.id.toLowerCase()) && !concernsBlob.includes(hf.issue.toLowerCase().slice(0, 32))) {
      independentConcerns.push({
        id: hf.id,
        reviewer: hf.reviewer,
        severity: 'high',
        concern: `${hf.location ? `[${hf.location}] ` : ''}${hf.issue}`,
      });
    }
  }

  return {
    requirements: reconciledRequirements,
    demonstrated_regressions: demonstratedRegressions,
    suspected_regressions: [...(rawReport?.suspected_regressions || [])],
    independent_concerns: independentConcerns,
    reviewer_agreement: [...(rawReport?.reviewer_agreement || [])],
    reviewer_disagreement: [...(rawReport?.reviewer_disagreement || [])],
    quarantined_items: quarantined,
  };
}

/**
 * Evidence-Based Verification Evaluator.
 * Zero keyword-based pass/fail heuristics: relies strictly on structured requirement
 * dispositions and deterministic evidence reconciliation.
 */
export async function evaluateEvidenceVerification({
  objective,
  acceptanceCriteria = [],
  constraints = [],
  results = [],
  allowedProviders = [],
  customCallers = null,
}) {
  const highFindings = extractTraceableHighFindings(results);
  const requirementsList =
    acceptanceCriteria.length > 0
      ? acceptanceCriteria
      : [{ id: 'REQ-01', text: objective }];

  let rawReport = null;
  let judgeModel = 'deterministic';

  if (results.length > 0 && allowedProviders.length > 0) {
    const { labeled, labelToProvider } = shuffleWithLabels(results);
    const payload = JSON.stringify(
      {
        objective,
        requirements: requirementsList,
        constraints,
        anonymous_reviews: labeled,
      },
      null,
      2
    );
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30000);
    try {
      const res = await callAuthorizedSynthesizer(
        payload,
        VERIFIER_SYSTEM_PROMPT,
        allowedProviders,
        ctrl.signal,
        customCallers
      );
      clearTimeout(timer);
      if (res?.parsed) {
        const restored = restoreLabels(res.parsed, labelToProvider);
        rawReport = VerificationContractSchema.parse(restored);
        judgeModel = res.judgeModel;
      }
    } catch {
      clearTimeout(timer);
    }
  }

  if (!rawReport) {
    // Deterministic fallback: read structured requirement_dispositions from reviewers if present;
    // NEVER infer pass/fail from free-text keywords like "bug".
    const structuredByReq = new Map();
    for (const r of results) {
      const disps = Array.isArray(r.parsed?.requirement_dispositions)
        ? r.parsed.requirement_dispositions
        : [];
      for (const d of disps) {
        if (!d?.id) continue;
        if (!structuredByReq.has(d.id)) structuredByReq.set(d.id, []);
        structuredByReq.get(d.id).push({ reviewer: r.provider, ...d });
      }
    }

    const fallbackReqs = requirementsList.map((req) => {
      const entries = structuredByReq.get(req.id) || [];
      const failedEntry = entries.find((e) => e.disposition === 'failed' && String(e.evidence || '').trim());
      if (failedEntry) {
        return {
          id: req.id,
          requirement: req.text,
          disposition: 'failed',
          evidence: String(failedEntry.evidence).trim(),
          justification: `Structured failure reported by ${failedEntry.reviewer}.`,
        };
      }
      const satisfiedEntries = entries.filter((e) => e.disposition === 'satisfied' && String(e.evidence || '').trim());
      if (satisfiedEntries.length > 0 && entries.every((e) => e.disposition === 'satisfied')) {
        return {
          id: req.id,
          requirement: req.text,
          disposition: 'satisfied',
          evidence: satisfiedEntries.map((e) => `${e.reviewer}: ${e.evidence}`).join('; '),
          justification: 'Supported by structured reviewer evidence.',
        };
      }
      return {
        id: req.id,
        requirement: req.text,
        disposition: 'unverified',
        evidence: '',
        justification: 'No structured requirement-level evidence available; uncertainty preserved.',
      };
    });

    rawReport = VerificationContractSchema.parse({
      requirements: fallbackReqs,
      demonstrated_regressions: [],
      suspected_regressions: [],
      independent_concerns: highFindings.map((hf) => ({
        id: hf.id,
        reviewer: hf.reviewer,
        severity: 'high',
        concern: `${hf.location ? `[${hf.location}] ` : ''}${hf.issue}`,
      })),
      reviewer_agreement: [],
      reviewer_disagreement: [],
    });
  }

  const report = reconcileVerificationReport(rawReport, requirementsList, highFindings);

  const mdLines = [
    `### Council Verification Report`,
    `*Evaluated via ${judgeModel} | Reviewers: ${results.map((r) => r.provider).join(', ')}*`,
    '',
    `**Requirements**`,
    ...report.requirements.map(
      (r) =>
        `- \`${r.id}\` **[${r.disposition.toUpperCase()}]** ${r.requirement}${r.evidence ? ` — *${r.evidence}*` : r.justification ? ` — *${r.justification}*` : ''}`
    ),
  ];

  if (report.demonstrated_regressions.length) {
    mdLines.push(
      '',
      `**Demonstrated Regressions (${report.demonstrated_regressions.length})**`,
      ...report.demonstrated_regressions.map((d) => `- ${d.description} *(Prior: ${d.prior_behavior_evidence} | Now: ${d.current_evidence})*`)
    );
  }
  if (report.suspected_regressions.length) {
    mdLines.push(
      '',
      `**Suspected Regressions (${report.suspected_regressions.length})**`,
      ...report.suspected_regressions.map((s) => `- ${s}`)
    );
  }
  if (report.independent_concerns.length) {
    mdLines.push(
      '',
      `**Independent Concerns (${report.independent_concerns.length})**`,
      ...report.independent_concerns.map(
        (c) => `- ${c.id ? `[${c.id}] ` : ''}**${c.reviewer}** [${String(c.severity).toUpperCase()}] ${c.concern}`
      )
    );
  }
  if (report.quarantined_items.length) {
    mdLines.push('', `**Quarantined Verifier Output:** ${report.quarantined_items.join('; ')}`);
  }
  if (report.reviewer_agreement.length) {
    mdLines.push('', `**Reviewer Agreement:** ${report.reviewer_agreement.join('; ')}`);
  }
  if (report.reviewer_disagreement.length) {
    mdLines.push('', `**Reviewer Disagreement:** ${report.reviewer_disagreement.join('; ')}`);
  }

  return { report, markdown: mdLines.join('\n'), judgeModel };
}
