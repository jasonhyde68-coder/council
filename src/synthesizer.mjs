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

const PLAIN_ENGLISH_SYNTH_ADDON = `

PLAIN ENGLISH MODE (ACTIVE):
Write for a smart builder who wants clear, fast decisions WITHOUT engineering jargon.
- Keep every bullet short (max 18 words), everyday English, and concrete.
- Explain WHAT it does for the user and WHY it matters so they can decide in 5 seconds whether to keep or skip it.
- Translate jargon into plain everyday impact (never use phrases like "typed adapter", "optimistic UI state", "abstraction boundary", or "partial-quorum harness" — say what the user actually sees or avoids).
- Keep "only_one" and "agree" to the top 4-5 highest-impact items so the user is never overwhelmed.`;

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
    const provider = r.seatLabel || r.provider || 'Unknown';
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
export function buildEvidenceProvenance(manifest = {}) {
  const includedFilesCount = Array.isArray(manifest?.includedFiles) ? manifest.includedFiles.length : 0;
  const diffHunks = Number(manifest?.diffHunks || 0);
  const reviewersSawSourceFiles = includedFilesCount > 0 || diffHunks > 0;
  return {
    reviewersSawSourceFiles,
    includedFilesCount,
    diffHunks,
    summaryOnly: !reviewersSawSourceFiles,
    note: reviewersSawSourceFiles
      ? `Reviewers inspected ${includedFilesCount} file(s) and ${diffHunks} diff hunk(s).`
      : 'Summary-only review — reviewers did not inspect source files or git diffs.',
  };
}

function stripInventedConfidence(text) {
  return String(text || '')
    .replace(/\b\d{1,3}%\s*(?:confident|confidence|certain|sure|likely)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * 0ms Deterministic Synthesis Integrity Gate (zero extra LLM calls).
 * - Never allows overstated unanimity when fewer than all responding reviewers agreed.
 * - Preserves every HIGH-severity minority finding and unresolved conflict.
 * - Explicitly stamps summary-only reviews so code inspection is never implied.
 * - Strips invented numerical confidence percentages.
 */
export function verifySynthesisIntegrity({
  synthesis,
  results = [],
  failures = [],
  manifest = {},
}) {
  const respondedCount = Array.isArray(results) ? results.length : 0;
  const totalSeats = respondedCount + (Array.isArray(failures) ? failures.length : 0);
  const highFindings = extractTraceableHighFindings(results);
  const enforced = enforceSynthesisIntegrity(synthesis, highFindings);
  const evidenceProvenance = buildEvidenceProvenance(manifest);
  const integrityNotes = [];
  const claimLedger = [];

  if (evidenceProvenance.summaryOnly) {
    integrityNotes.push(evidenceProvenance.note);
  }
  if (failures.length > 0) {
    integrityNotes.push(`Partial participation: ${respondedCount}/${totalSeats} reviewers responded.`);
  }

  const validReviewerLabels = new Set(
    results.map((r) => String(r.seatLabel || r.provider || '').toLowerCase()).filter(Boolean)
  );

  // Verify agreement entries: downgrade any overstated unanimity
  const conflictTopicsBlob = (enforced.conflicts || [])
    .map((c) => `${c.topic} ${(c.positions || []).map((p) => p.stance).join(' ')}`)
    .join(' ')
    .toLowerCase();

  let downgradedConsensusCount = 0;
  const verifiedAgree = (enforced.agree || []).map((a) => {
    const cleanPoint = stripInventedConfidence(a.point || '');
    const rawSupporters = Array.isArray(a.reviewers) ? a.reviewers : [];
    const matchedSupporters = [...new Set(
      rawSupporters.filter((s) => {
        const low = String(s || '').toLowerCase();
        return validReviewerLabels.has(low) || [...validReviewerLabels].some((v) => v.includes(low) || low.includes(v));
      })
    )];
    const isUnanimous =
      respondedCount >= 2 &&
      failures.length === 0 &&
      matchedSupporters.length >= respondedCount &&
      !/\bunanimous\b/i.test(cleanPoint) ? true : (respondedCount >= 2 && failures.length === 0 && matchedSupporters.length >= respondedCount);

    // Check if raw point falsely claims "unanimous" or "all reviewers" when fewer agreed
    const claimsUnanimous = /\b(?:unanimous(?:ly)?|all\s+\d*\s*reviewers?|every\s+reviewer)\b/i.test(cleanPoint);
    let finalPoint = cleanPoint;
    let tag = isUnanimous ? 'independent_agreement' : matchedSupporters.length >= 2 ? 'partial_agreement' : 'minority_finding';

    if (claimsUnanimous && !isUnanimous) {
      downgradedConsensusCount += 1;
      finalPoint = cleanPoint.replace(/\b(?:unanimous(?:ly)?|all\s+\d*\s*reviewers?|every\s+reviewer)\b/gi, 'some reviewers');
      integrityNotes.push(
        `Downgraded overstated unanimity on "${cleanPoint.slice(0, 60)}" (${matchedSupporters.length}/${totalSeats} reviewers).`
      );
    }

    // Check if an explicit conflict exists on the exact same keywords
    const keyWords = cleanPoint.toLowerCase().split(/\W+/).filter((w) => w.length >= 5);
    const hasConflictOverlap = keyWords.length >= 2 && keyWords.filter((w) => conflictTopicsBlob.includes(w)).length >= 2;
    if (hasConflictOverlap && tag === 'independent_agreement') {
      tag = 'partial_agreement';
      downgradedConsensusCount += 1;
    }

    claimLedger.push({
      claim: finalPoint,
      tag,
      supporters: matchedSupporters,
      respondedCount,
      totalSeats,
    });
    return { ...a, point: finalPoint, reviewers: matchedSupporters, provenanceTag: tag };
  });

  const verifiedOnlyOne = (enforced.only_one || []).map((o) => {
    const cleanPoint = stripInventedConfidence(o.point || '');
    claimLedger.push({
      claim: cleanPoint,
      tag: 'minority_finding',
      supporters: o.reviewer ? [o.reviewer] : [],
      severity: o.severity || 'medium',
      respondedCount,
      totalSeats,
    });
    return { ...o, point: cleanPoint, provenanceTag: 'minority_finding' };
  });

  const verifiedConflicts = (enforced.conflicts || []).map((c) => {
    claimLedger.push({
      claim: c.topic || 'Disagreement',
      tag: 'unresolved_disagreement',
      supporters: (c.positions || []).map((p) => p.reviewer).filter(Boolean),
      respondedCount,
      totalSeats,
    });
    return { ...c, provenanceTag: 'unresolved_disagreement' };
  });

  const verifiedSynthesis = {
    ...enforced,
    do_first: stripInventedConfidence(enforced.do_first || ''),
    agree: verifiedAgree,
    only_one: verifiedOnlyOne,
    conflicts: verifiedConflicts,
  };

  return {
    synthesis: verifiedSynthesis,
    evidenceProvenance,
    claimLedger,
    integrityNotes,
    downgradedConsensusCount,
  };
}

/**
 * 0ms Deterministic Directive Scope Guard.
 * Verifies directive items trace back to the originating run's question, findings,
 * agreements, or explicit developer constraints — flagging untraced scope expansion.
 */
export function verifyDirectiveScope({ directive, run, requiredConstraints = [] }) {
  const sourceBlob = [
    run?.question || '',
    run?.synthesis?.do_first || '',
    ...(run?.synthesis?.agree || []).map((a) => a.point || ''),
    ...(run?.synthesis?.only_one || []).map((o) => o.point || ''),
    ...(run?.synthesis?.conflicts || []).map((c) => `${c.topic} ${c.settle_check || ''}`),
    ...(run?.highFindings || []).map((h) => `${h.issue} ${h.location || ''}`),
    ...requiredConstraints,
  ]
    .join(' ')
    .toLowerCase();

  const sourceTokens = new Set(sourceBlob.split(/[^a-z0-9_]+/).filter((w) => w.length >= 4));
  const stopWords = new Set([
    'that', 'this', 'with', 'from', 'into', 'your', 'have', 'will', 'should', 'must',
    'ensure', 'verify', 'test', 'tests', 'pass', 'existing', 'changes', 'update',
    'check', 'code', 'file', 'files', 'before', 'after', 'only', 'using', 'based',
    'review', 'council', 'findings', 'directive', 'implementation', 'all', 'none',
  ]);

  const candidates = String(directive?.directive_body || '')
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 18);

  const untracedScopeItems = [];
  for (const line of candidates) {
    const tokens = line
      .toLowerCase()
      .split(/[^a-z0-9_]+/)
      .filter((w) => w.length >= 4 && !stopWords.has(w));
    if (tokens.length < 3) continue;
    const overlap = tokens.filter((t) => sourceTokens.has(t));
    if (overlap.length === 0) {
      untracedScopeItems.push(line);
    }
  }

  return {
    scopeExpansionDetected: untracedScopeItems.length > 0,
    untracedScopeItems,
  };
}

/**
 * Renders one canonical Council run for different audiences (zero extra LLM calls):
 * - 'founder' (default): concise Plain English decision brief (What happened, Next step, Risks, Decision)
 * - 'developer': evidence provenance matrix, traceable findings, missing context, disagreements
 */
export function renderDecisionBrief(run, audience = 'founder') {
  const prov = run?.evidenceProvenance || buildEvidenceProvenance(run?.manifest || {});
  const syn = run?.synthesis || {};
  const responded = run?.results?.length || 0;
  const total = responded + (run?.failures?.length || 0);
  const topRisks = (syn.only_one || []).slice(0, 3);
  const conflicts = (syn.conflicts || []).slice(0, 3);
  const missing = (syn.missing_context || []).slice(0, 4);

  if (audience === 'developer') {
    return {
      audience: 'developer',
      provenance: prov.note,
      summaryOnly: prov.summaryOnly,
      participation: `${responded}/${total} blind reviewers`,
      recommendedNext: syn.do_first || 'Inspect individual verdicts.',
      claimLedger: run?.claimLedger || [],
      disagreements: conflicts,
      minorityCatches: syn.only_one || [],
      missingContext: missing,
      integrityNotes: run?.integrityNotes || [],
    };
  }

  // Default: Founder / Decision-Maker brief (scannable in 15 seconds)
  const decisionNeeded = conflicts.length > 0
    ? `Choose direction on: ${conflicts[0].topic}`
    : prov.summaryOnly
      ? 'Attach source files or git diff if you want code-level verification before acting.'
      : 'Approve the recommended next step or click Show details to inspect individual findings.';

  return {
    audience: 'founder',
    summaryOnly: prov.summaryOnly,
    provenanceBadge: prov.summaryOnly
      ? 'Summary-only review (no source files attached)'
      : `Verified against ${prov.includedFilesCount} file(s), ${prov.diffHunks} diff hunk(s)`,
    participation: `${responded} of ${total} reviewers`,
    conclusion: syn.do_first || 'Review the key findings below.',
    topRisks: topRisks.map((r) => ({
      reviewer: r.reviewer,
      severity: r.severity || 'medium',
      point: r.point,
    })),
    disagreements: conflicts.map((c) => ({
      topic: c.topic,
      settleCheck: c.settle_check || '',
    })),
    uncertain: missing,
    decisionNeeded,
    integrityNotes: run?.integrityNotes || [],
  };
}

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
  const labels = ['Reviewer A', 'Reviewer B', 'Reviewer C', 'Reviewer D', 'Reviewer E', 'Reviewer F', 'Reviewer G'];
  const labelToProvider = {};
  const usedNames = new Map();
  const labeled = copy.map((r, idx) => {
    const label = labels[idx] || `Reviewer ${idx + 1}`;
    let display = r.seatLabel || r.provider || `Seat ${idx + 1}`;
    const prevCount = usedNames.get(display) || 0;
    usedNames.set(display, prevCount + 1);
    if (prevCount > 0) {
      display = `${display} #${prevCount + 1}`;
    }
    labelToProvider[label] = display;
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
      topic: `${r.seatLabel || r.provider} verdict`,
      positions: [{ reviewer: r.seatLabel || r.provider, stance: r.parsed?.verdict || String(r.rawText || '').slice(0, 160) }],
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
    results.map((r) => `${r.seatLabel || r.provider} (${r.model})`).join(' · '),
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
  workstreamId = '',
  sessionId = '',
  parentRunId = '',
  detailLevel = 'technical',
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
    const synthPrompt = detailLevel === 'plain'
      ? `${SYNTHESIZER_SYSTEM_PROMPT}${PLAIN_ENGLISH_SYNTH_ADDON}`
      : SYNTHESIZER_SYSTEM_PROMPT;
    try {
      const judged = await callAuthorizedSynthesizer(
        payload,
        synthPrompt,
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

  // 0ms Deterministic Self-Verification Gate
  const verified = verifySynthesisIntegrity({
    synthesis,
    results,
    failures,
    manifest,
  });
  synthesis = verified.synthesis;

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

  const runRecord = {
    runId,
    createdAt: new Date().toISOString(),
    workspacePath: normalizedWorkspace,
    taskId: taskId || undefined,
    workstreamId: workstreamId || taskId || undefined,
    sessionId: sessionId || undefined,
    parentRunId: parentRunId || undefined,
    question: safeQuestion,
    allowedProviders,
    highFindings,
    evidenceProvenance: verified.evidenceProvenance,
    claimLedger: verified.claimLedger,
    integrityNotes: verified.integrityNotes,
    manifest,
    judgeModel,
    totalDurationMs,
    synthesis,
    results,
    failures,
  };
  const decisionBrief = renderDecisionBrief(runRecord, 'founder');
  runRecord.decisionBrief = decisionBrief;

  const runDir = path.join(runsDir, runId);
  fs.mkdirSync(runDir, { recursive: true });
  fs.writeFileSync(path.join(runDir, 'run.json'), JSON.stringify(runRecord, null, 2));
  fs.writeFileSync(path.join(runDir, 'card.md'), card);

  return {
    runId,
    runDir,
    card,
    synthesis,
    highFindings,
    evidenceProvenance: verified.evidenceProvenance,
    claimLedger: verified.claimLedger,
    integrityNotes: verified.integrityNotes,
    decisionBrief,
  };
}

function makeShortRunTitle(question = '', fallback = '') {
  let clean = String(question || '')
    .replace(/\s+/g, ' ')
    .replace(/^(?:please\s+)?(?:can you\s+)?(?:could you\s+)?(?:help me\s+)?(?:evaluate|review|audit|check|compare|design|analyze)\s+(?:this|the|my|our)?\s*/i, '')
    .trim();
  if (!clean) clean = String(fallback || 'Council review').trim();
  const sentence = clean.split(/[?!.\n]/)[0].trim() || clean;
  const titled = sentence[0] ? sentence[0].toUpperCase() + sentence.slice(1) : sentence;
  return titled.length > 44 ? titled.slice(0, 43).trimEnd() + '…' : titled;
}

export function listRecentRuns({ limit = 15, runsDir = getDefaultRunsDir() } = {}) {
  if (!fs.existsSync(runsDir)) return [];
  const entries = fs.readdirSync(runsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  const runs = [];
  for (const ent of entries) {
    const file = path.join(runsDir, ent.name, 'run.json');
    if (!fs.existsSync(file)) continue;
    try {
      const r = JSON.parse(fs.readFileSync(file, 'utf8'));
      const total = (r.results?.length || 0) + (r.failures?.length || 0);
      runs.push({
        runId: r.runId || ent.name,
        createdAt: r.createdAt || '',
        title: makeShortRunTitle(r.question, r.synthesis?.do_first || r.runId),
        question: String(r.question || '').slice(0, 120),
        doFirst: String(r.synthesis?.do_first || '').slice(0, 140),
        workspacePath: r.workspacePath || '',
        sessionId: r.sessionId || '',
        workstreamId: r.workstreamId || r.taskId || '',
        repoName: r.workspacePath && r.workspacePath !== '__general__' ? path.basename(r.workspacePath) : 'General',
        respondedCount: r.results?.length || 0,
        totalSeats: total || r.results?.length || 0,
        onlyOneCount: Array.isArray(r.synthesis?.only_one) ? r.synthesis.only_one.length : 0,
      });
    } catch {
      // skip malformed run files
    }
  }
  return runs
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, limit);
}

function extractSnippet(text, terms, maxLen = 150) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const lower = clean.toLowerCase();
  let hitIdx = -1;
  for (const t of terms) {
    const idx = lower.indexOf(t);
    if (idx >= 0 && (hitIdx < 0 || idx < hitIdx)) hitIdx = idx;
  }
  if (hitIdx < 0) return clean.slice(0, maxLen);
  const start = Math.max(0, hitIdx - 42);
  const end = Math.min(clean.length, start + maxLen);
  return (start > 0 ? '…' : '') + clean.slice(start, end).trim() + (end < clean.length ? '…' : '');
}

/**
 * Local literal + multi-term search across saved Council reviews (questions, recommendations,
 * agreements, disagreements, unique catches, and raw reviewer answers). Zero cloud calls.
 */
export function searchSavedRuns({
  query = '',
  limit = 20,
  runsDir = getDefaultRunsDir(),
  workspaceFilter = null,
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  if (!q || !fs.existsSync(runsDir)) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const entries = fs.readdirSync(runsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  const matches = [];

  for (const ent of entries) {
    const file = path.join(runsDir, ent.name, 'run.json');
    if (!fs.existsSync(file)) continue;
    try {
      const r = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (typeof workspaceFilter === 'function' && !workspaceFilter(r.workspacePath || '')) continue;
      const fields = [];
      if (r.question) fields.push({ section: 'Question', text: r.question });
      if (r.synthesis?.do_first) fields.push({ section: 'Recommendation', text: r.synthesis.do_first });
      (r.synthesis?.only_one || []).forEach((o) => {
        if (o?.point) fields.push({ section: `Catch (${o.reviewer || 'Reviewer'})`, text: o.point });
      });
      (r.synthesis?.conflicts || []).forEach((c) => {
        const txt = [c?.topic, c?.settle_check || c?.how_to_settle].filter(Boolean).join(' — ');
        if (txt) fields.push({ section: 'Disagreement', text: txt });
      });
      (r.synthesis?.agree || []).forEach((a) => {
        const txt = typeof a === 'string' ? a : a?.point;
        if (txt) fields.push({ section: 'Agreement', text: txt });
      });
      (r.results || []).forEach((seat) => {
        const who = seat.seatLabel || seat.provider || 'Reviewer';
        const p = seat.parsed || {};
        if (p.verdict) fields.push({ section: `${who} verdict`, text: p.verdict });
        (p.key_points || []).forEach((kp) => {
          if (kp) fields.push({ section: `${who} note`, text: String(kp) });
        });
        (p.bugs_or_risks || []).forEach((b) => {
          const txt = [b?.location, b?.issue].filter(Boolean).join(' — ');
          if (txt) fields.push({ section: `${who} finding`, text: txt });
        });
      });

      const snippets = [];
      let score = 0;
      const combinedLower = fields.map((f) => f.text).join(' ').toLowerCase();
      const allTermsHit = terms.every((t) => combinedLower.includes(t));
      const anyTermHit = terms.some((t) => combinedLower.includes(t));
      if (!anyTermHit) continue;

      if (combinedLower.includes(q)) score += 6;
      if (allTermsHit) score += 3;

      for (const f of fields) {
        const fl = f.text.toLowerCase();
        const exact = fl.includes(q);
        const termHits = terms.filter((t) => fl.includes(t)).length;
        if (exact || termHits > 0) {
          score += exact ? 3 : termHits;
          if (snippets.length < 4) {
            const sn = extractSnippet(f.text, terms);
            if (sn && !snippets.some((s) => s.text === sn)) {
              snippets.push({ section: f.section, text: sn });
            }
          }
        }
      }

      if (snippets.length > 0) {
        const total = (r.results?.length || 0) + (r.failures?.length || 0);
        matches.push({
          runId: r.runId || ent.name,
          createdAt: r.createdAt || '',
          title: makeShortRunTitle(r.question, r.synthesis?.do_first || r.runId),
          question: String(r.question || '').slice(0, 120),
          workspacePath: r.workspacePath || '',
          repoName: r.workspacePath && r.workspacePath !== '__general__' ? path.basename(r.workspacePath) : 'General',
          respondedCount: r.results?.length || 0,
          totalSeats: total || r.results?.length || 0,
          score,
          snippets,
        });
      }
    } catch {
      // skip malformed run files
    }
  }

  return matches
    .sort((a, b) => b.score - a.score || String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, limit);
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
  const scopeAudit = verifyDirectiveScope({
    directive,
    run,
    requiredConstraints: safeConstraints,
  });
  directive.scope_expansion_detected = scopeAudit.scopeExpansionDetected;
  directive.untraced_scope_items = scopeAudit.untracedScopeItems;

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
