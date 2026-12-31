import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { scanSecrets } from './context.mjs';
import { designGuideFor, withGuide } from './design-taste.mjs';
import { snapshotLens } from './lenses.mjs';
import { attachCodeChecks, CHECK_LEGEND } from './code-check.mjs';
import { callClaude, callCodex, callGemini, callGrok, getActiveCooldown, parseJsonLoose } from './providers.mjs';
import { actualRunCost, normalizeUsage, recordProviderUsage } from './usage.mjs';
import { detectTaskTopic, pickTopicModels, TIER_MODELS_BY_PROVIDER } from './model-intel.mjs';
import { whoAnswered, whoSaid } from './own-service.mjs';
import { getPlanModels } from './plan-models.mjs';
import { forComparing, heldStep, notUsed, openQuestions, sameStep, stepParts, touchesOf } from './put-together.mjs';

const DEFAULT_RUNS_DIR = path.join(os.homedir(), '.council', 'runs');

export function getDefaultRunsDir() {
  return process.env.COUNCIL_RUNS_DIR || DEFAULT_RUNS_DIR;
}

const RefsSchema = z.array(z.string()).catch([]).default([]);

const SynthesisSchema = z.object({
  do_first: z.string().default(''),
  step_by: z.enum(['member', 'person']).optional().catch(undefined),
  against_step: z.array(z.string()).optional().catch(undefined),
  step_from: z.array(z.object({ part: z.string(), reviewers: z.array(z.string()).catch([]).default([]) })).optional().catch(undefined),
  deliverable: z.string().catch('').default(''),
  case_against: z
    .object({ reviewer: z.string().default(''), point: z.string().default('') })
    .nullable()
    .catch(null)
    .default(null),
  agree: z
    .array(
      z.object({
        point: z.string(),
        refs: RefsSchema,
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
        refs: RefsSchema,
        reviewer: z.string(),
        severity: z.string().default('medium'),
        point: z.string(),
        short: z.string().optional().catch(undefined),
      })
    )
    .default([]),
  missing_context: z.array(z.string()).default([]),
  changed_minds: z.array(z.object({ reviewer: z.string(), why: z.string() })).optional().catch(undefined),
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
- "do_first" is at most 30 words and never holds a command to type.
- Translate jargon into plain everyday impact (never use phrases like "typed adapter", "optimistic UI state", "abstraction boundary", or "partial-quorum harness" — say what the user actually sees or avoids).
- Keep "only_one" and "agree" to the top 4-5 highest-impact items so the user is never overwhelmed.`;

const SECOND_ROUND_SYNTH_ADDON = `

SECOND ROUND: these reviewers have now seen each other's points, without names, and kept or changed their own position.
"BEFORE THIS ROUND" lists what was agreed and disputed then. "Reviewer A" is the same reviewer there and in the reviews.
Put in "conflicts" only what is still disputed after these answers.
Also add this to the JSON, with one entry for each reviewer:
  "changed_minds": [{ "reviewer": "Reviewer A", "why": "one full sentence, max 25 words: what this reviewer thinks now, and its reason" }]
Write "why" for someone who is not an engineer: everyday words, no code and no file names. Do not say in it whether the reviewer changed its mind.`;

const SYNTHESIZER_SYSTEM_PROMPT = `You are an anonymous, neutral technical synthesizer.
You receive blind structured JSON reviews labeled Reviewer A, Reviewer B, Reviewer C.
Do NOT guess which company built which reviewer. Do NOT pick a winner by majority vote.
A concrete, evidence-backed minority finding (1/3) is MORE important than an unsupported majority opinion.
Silence from a reviewer does NOT mean disagreement.
A conflict needs at least two reviewers whose positions cannot both be right. Give one position for each reviewer who took one.
"refs" lists the "ref" values of the reviewer findings an item came from. Copy them exactly, and use [] when it came from anywhere else.
"case_against" is the strongest argument against "do_first" that any reviewer gave. A reviewer's own "case_against" field argues against that reviewer's own answer, so it only counts here when that reviewer supports "do_first". From a reviewer in "against_step", take the reason for its own answer instead. Keep its force. Never soften it and never add your own.
Whoever does "do_first" can open every file in the project and look things up. When the user asked for a change, "do_first" is that whole change, done completely. Never only the looking-up that comes before it, and never asking the user to send, open or run something that can be read in the project.
"step_by" is "person" only when no AI could do "do_first": trying something on a real device, talking to someone, paying, or a choice only they can make. Otherwise it is "member".
"against_step" lists every reviewer whose own next step cannot go together with "do_first", and is [] when there is none. A different view on a detail is a conflict and does not belong here.
"step_from" shows how "do_first" was put together. Copy each part of it word for word, in order, and name every reviewer who proposed that part. Use [] for a part that no reviewer proposed. Together the parts are all of "do_first".

Return ONLY valid JSON matching:
{
  "do_first": "the one concrete next step, as a whole job (or if a deliverable was requested, 1 sentence on how to use the deliverable)",
  "step_by": "member|person",
  "against_step": ["Reviewer B"],
  "step_from": [{ "part": "words copied from do_first", "reviewers": ["Reviewer A"] }],
  "deliverable": "if the user asked for a ready-to-use prompt, script, draft, spec, or copyable artifact, write the SINGLE BEST merged, ready-to-copy deliverable here combining the strongest parts from every reviewer; otherwise \"\"",
  "case_against": { "reviewer": "Reviewer B", "point": "strongest reason the advice could be wrong (max 30 words)" },
  "agree": [{ "point": "crisp consensus claim", "reviewers": ["Reviewer A", "Reviewer B"], "refs": ["A1", "B2"] }],
  "conflicts": [{ "topic": "concrete technical disagreement", "positions": [{ "reviewer": "Reviewer A", "stance": "short stance" }], "settle_check": "cheapest check" }],
  "only_one": [{ "reviewer": "Reviewer C", "severity": "high|medium|low", "point": "concrete bug, risk, or insight only this reviewer caught", "short": "that point in at most 5 everyday words and 32 characters, without file names", "refs": ["C1"] }],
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

const COMMON_WORDS = new Set(['that', 'this', 'with', 'from', 'when', 'then', 'than', 'even', 'only', 'into', 'could', 'would', 'should', 'there', 'their', 'which', 'without', 'after', 'before', 'have', 'been', 'does', 'will', 'your', 'code', 'line', 'file']);
export const wordStems = (text) =>
  new Set((String(text || '').toLowerCase().match(/\p{L}{4,}/gu) || []).filter((w) => !COMMON_WORDS.has(w)).map((w) => w.slice(0, 5)));

/** The words of a text with every sign in them, because "< 5" and "> 5" are two different faults. Only the mark that ends a word goes. */
const partsOf = (text) => String(text || '').normalize('NFC').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").split(/\s+/u).filter((raw) => raw && !/^[–—]$/.test(raw))
  .map((raw) => ({ raw, word: raw.replace(/^\*\*|\*\*$/g, '').replace(/[.,;:!?…。，；：！？]+(["'`)]*)$/u, '$1') || raw }));
const lowerFirst = (word) => word.charAt(0).toLowerCase() + word.slice(1);
/**
 * True when someone's whole finding stands in this text, as a sentence of its own. How it begins proves nothing, and neither does
 * finding it inside a longer sentence, which can say the opposite.
 */
export function saysAll(text, finding) {
  const all = partsOf(finding), said = partsOf(text);
  return all.length > 0 && said.some((_, i) => i + all.length <= said.length
    && (i === 0 || /[.:;!?…\]]["'”’)]*$/.test(said[i - 1].raw))
    && (i + all.length === said.length || /[.;:!?…]["'”’)]*$/.test(said[i + all.length - 1].raw))
    && all.every((p, j) => (j ? p.word === said[i + j].word : lowerFirst(p.word) === lowerFirst(said[i].word))));
}
/**
 * What sets a text apart from another one that is much like it: the words and signs only this one has. Null when they are not alike.
 * Alike means the same opening, or more than half of the longer one's words. The second only within one reviewer: from two people
 * it is mostly the same point in other words.
 */
export function apart(text, other, openingOnly = false, always = false) {
  const [a, b] = [text, other].map((t) => partsOf(t).map((p) => p.word.toLowerCase()));
  let same = 0;
  while (same < a.length && same < b.length && a[same] === b[same]) same++;
  const own = a.filter((w) => !b.includes(w));
  return always || same >= 3 || !openingOnly && a.length - own.length > Math.max(a.length, b.length) / 2 ? own : null;
}
/**
 * True when what sets a finding apart from another one is in what was said. A longer word may stand there in another form, unless the
 * other finding has that form too. Then, and for signs and numbers, it has to be there as it is.
 */
function hasWords(words, other, said) {
  const taken = wordStems(other), own = [...wordStems(words.join(' '))].filter((w) => !taken.has(w));
  const there = new Set(partsOf(said).map((p) => p.word.toLowerCase())), stems = wordStems(said);
  const exact = own.length ? words.filter((w) => /[^\p{L}\p{M}]/u.test(w) && ![...wordStems(w)].some((x) => own.includes(x))) : words;
  return exact.every((w) => there.has(w)) && own.filter((w) => stems.has(w)).length >= Math.min(2, own.length);
}

/**
 * Notes which serious findings the comparison already tells the user about, so they are not listed twice.
 * An item only counts when it points back at the finding, names the reviewer who made it, and shares
 * wording with it, or for a shared point with another reviewer's finding that it covers: the same worry in
 * three people's words. Anything less and the finding is put back in full: a repeat is better than a loss.
 */
export function creditCoveredFindings(synthesis, highFindings, refs = {}) {
  const findingFor = (ref, names, pointed) => {
    const entry = refs[ref];
    if (!entry || !names.includes(entry.reviewer)) return null;
    const issue = entry.risk?.issue;
    const high = highFindings.find((hf) => hf.reviewer === entry.reviewer && hf.issue === issue);
    // Next to a finding of the same reviewer that is much like it, only what sets it apart counts
    const own = Object.entries(refs).filter(([, r]) => r.reviewer === entry.reviewer && r.risk?.issue !== issue)
      .map(([id, r]) => ({ other: r.risk?.issue, pointedAt: pointed.includes(id) }));
    return { id: high?.id, by: entry.reviewer, issue, own };
  };
  const tells = (said, { issue, own }) => {
    if (saysAll(said, issue)) return true;
    const stems = wordStems(issue), there = wordStems(said);
    return [...stems].filter((w) => there.has(w)).length >= Math.min(2, stems.size || 2) && own.every(({ other, pointedAt }) => {
      const whole = saysAll(said, other), words = apart(issue, other, false, whole); // also when the other one is told in full and they have little in common
      if (!words || (words.length > 0 && hasWords(words, other, said))) return true;
      // The other one has more to it, or was not pointed at: then this one is meant, unless the other one's words are there
      const others = apart(other, issue, false, whole);
      return !whole && (!words.length || !pointedAt) && !(others.length > 0 && hasWords(others, issue, said));
    });
  };
  const credit = (item, names) => {
    const said = [{ by: '', issue: item.point }];
    const covers = [];
    let left = (item.refs || []).map((ref) => findingFor(ref, names, item.refs)).filter(Boolean);
    for (let found = left; found.length;) {
      found = left.filter((f) => said.some((s) => s.by !== f.by && tells(s.issue, f)));
      left = left.filter((f) => !found.includes(f));
      covers.push(...found.map((f) => f.id).filter(Boolean));
      said.push(...found); // never through someone's own words: one reviewer's findings are different things
    }
    return covers.length ? { ...item, covers: [...new Set(covers)] } : item;
  };
  return {
    ...synthesis,
    agree: synthesis.agree.map((a) => credit(a, a.reviewers || [])),
    // The comparing model is never told the F-numbers, so any it writes are invented and could hide a real one.
    only_one: synthesis.only_one.map(({ id, ...o }) => {
      const item = credit(o, [o.reviewer]);
      return item.covers ? { ...item, id: item.covers[0] } : item;
    }),
  };
}

export const isSerious = (item) => Boolean(item?.id || item?.covers?.length || String(item?.severity).toLowerCase() === 'high');
/** Keeps the first few items plus every serious one, however long the list is. */
export const keepSerious = (items, limit) => items.filter((item, i) => i < limit || isSerious(item));

/**
 * Puts back every serious finding the comparison does not cover. `putBack` means that nobody compared it: others may
 * have said the same, so it is never shown as seen by only one.
 */
export function enforceSynthesisIntegrity(synthesis, highFindings) {
  const agree = synthesis.agree || [], conflicts = synthesis.conflicts || [];
  const augmentedOnlyOne = [...(synthesis.only_one || [])];
  for (const hf of highFindings) {
    // A number counts only where Council itself put it. In a sentence it can be anything, like someone's own requirement F-01
    if ([...augmentedOnlyOne, ...agree].some((item) => item.id === hf.id || item.covers?.includes(hf.id))) continue;
    const told = augmentedOnlyOne.find((o) => o.reviewer === hf.reviewer && saysAll(o.point, hf.issue))
      || agree.find((a) => a.reviewers?.includes(hf.reviewer) && saysAll(a.point, hf.issue));
    if (told) {
      if (!told.id && !agree.includes(told)) told.id = hf.id;
      else told.covers = [...(told.covers || []), hf.id];
    } else if (!conflicts.some((c) => (c.positions || []).some((p) => p.reviewer === hf.reviewer && saysAll(p.stance, hf.issue)))) {
      augmentedOnlyOne.unshift({
        id: hf.id,
        reviewer: hf.reviewer,
        severity: 'high',
        point: `${hf.location ? `[${hf.location}] ` : ''}${hf.issue}`,
        putBack: true,
      });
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
    const tag = o.putBack ? 'put_back' : 'minority_finding';
    claimLedger.push({
      claim: cleanPoint,
      tag,
      supporters: o.reviewer ? [o.reviewer] : [],
      severity: o.severity || 'medium',
      respondedCount,
      totalSeats,
    });
    return { ...o, point: cleanPoint, provenanceTag: tag };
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

const namesOf = (results) => [...new Set((results || []).map((r) => r.seatLabel || r.provider).filter(Boolean))];

/** True only when two different reviewers are on record with a position. */
export function isTwoSided(conflict) {
  const sides = (conflict?.positions || []).filter((p) => p?.reviewer && p?.stance);
  return new Set(sides.map((p) => p.reviewer)).size >= 2;
}

/**
 * Whether the answers were really compared. When the comparing model fails, Council only has separate
 * answers, and must not present them as agreement or as a disagreement.
 */
export function comparisonState(run) {
  if ((run?.results?.length || 0) < 2) return 'single';
  return run?.judgeModel === 'deterministic' ? 'not_compared' : 'compared';
}

/** Each model's own answer to the question, in its own words. */
const answersOf = (results) =>
  (results || []).map((r) => ({
    reviewer: r.seatLabel || r.provider,
    stance: r.parsed?.verdict || String(r.rawText || '').slice(0, 160),
  }));

/** Without a comparison, the recommendation is one model's own. Says whose, so it is never read as Council's. */
function soleAdviser(run) {
  if (comparisonState(run) === 'compared') return '';
  const from = run?.results?.find((r) => r.parsed?.recommended_action) || run?.results?.[0];
  return from?.seatLabel || from?.provider || '';
}

/**
 * Who would do something else than the recommended step. Differing on a detail is not the same as being against the step.
 * The comparison may name nobody because the steps could all be done, one after the other. That is not taken for a yes: whoever is
 * not among those the step came from, and has another step of their own, would do that first.
 * Null when it is not known, as in answers from before this was asked.
 */
export function againstStep(run) {
  const { against_step: said, step_from: from, do_first: step } = run?.synthesis || {};
  if (comparisonState(run) !== 'compared' || !Array.isArray(said)) return null;
  const proposed = new Set((Array.isArray(from) ? from : []).flatMap((p) => p?.reviewers || []));
  let unknown = false;
  const against = (run.results || []).filter((r) => {
    const name = r.seatLabel || r.provider, own = r.parsed?.recommended_action;
    if (said.includes(name)) return true;
    if (proposed.has(name) || sameStep(step, own)) return false;
    if (proposed.size && String(own || '').trim()) return true;
    unknown = true;
    return false;
  }).map((r) => r.seatLabel || r.provider);
  return against.length || !unknown ? [...new Set(against)] : null;
}

/**
 * Two or more members answered, their answers were compared, and every one of them is behind the step. Only then is it called a
 * consensus decision. Members can still share a blind spot, so what speaks against it stands under it like always.
 */
export const isConsensus = (run) => Boolean(run?.synthesis?.do_first) && (run.results || []).length > 1 && againstStep(run)?.length === 0;

function listDisagreements(run) {
  if (comparisonState(run) !== 'compared') return [];
  const names = namesOf(run?.results);
  return (run?.synthesis?.conflicts || []).filter(isTwoSided).map((c) => {
    const sides = c.positions.filter((p) => p?.reviewer && p?.stance);
    return {
      topic: c.topic,
      sides: sides.map((p) => ({ reviewer: p.reviewer, stance: p.stance })),
      silent: names.filter((n) => !sides.some((p) => p.reviewer === n)),
      settleCheck: c.settle_check || '',
    };
  });
}

/**
 * The strongest objection to the step that a reviewer really made. Falls back to a reviewer's own words, never to an invented one.
 * Someone who is against the step argued the other side too, and that speaks for the step. Its own case is the objection.
 */
export function pickCaseAgainst(synthesis, results = []) {
  const opposed = new Set(synthesis?.against_step || []);
  const made = results
    .map((r) => {
      const reviewer = r.seatLabel || r.provider || '', own = opposed.has(reviewer);
      return { reviewer, own, point: String((own ? r.parsed?.my_case || r.parsed?.verdict : r.parsed?.case_against) || '').trim() };
    })
    .filter((c) => c.point && !/^(?:none|n\/?a|null|nothing)\.?$/i.test(c.point))
    .sort((a, b) => b.own - a.own)
    .map(({ own, ...c }) => c);
  const chosen = synthesis?.case_against;
  if (opposed.has(chosen?.reviewer)) return made.find((c) => c.reviewer === chosen.reviewer) || made[0] || null;
  const point = stripInventedConfidence(chosen?.point || '');
  if (point && made.some((c) => c.reviewer === chosen.reviewer)) return { reviewer: chosen.reviewer, point };
  return made[0] || null;
}

const PROVIDER_BILLING_LINKS = {
  gemini: { label: 'Add credits in AI Studio', url: 'https://aistudio.google.com/projects' },
  claude: { label: 'Add credits in Anthropic Console', url: 'https://console.anthropic.com/settings/billing' },
  codex: { label: 'Check Codex / OpenAI billing', url: 'https://platform.openai.com/settings/organization/billing/overview' },
  claudeCredits: { label: 'Add usage credits in Claude', url: 'https://claude.ai/settings/usage' },
  openrouter: { label: 'Add credits in OpenRouter', url: 'https://openrouter.ai/settings/credits' },
  deepseek: { label: 'Add credits in DeepSeek', url: 'https://platform.deepseek.com/top_up' },
  grok: { label: 'Add credits in xAI Console', url: 'https://console.x.ai/' },
  qwen: { label: 'Check Qwen billing', url: 'https://dashscope.console.aliyun.com/' },
};

/** What went wrong with a member, in plain words, and the one thing that fixes it: ask, credit, swap or signin. */
export function explainMiss(f) {
  const seat = f.seatLabel || f.label || f.provider || f.id || 'Seat';
  const provKey = String(f.id || f.provider || seat).toLowerCase().replace(/[^a-z]/g, '');
  const known = Object.keys(PROVIDER_BILLING_LINKS).find((k) => provKey.includes(k)) || '';
  const raw = String(f.error || f.note || f.reason || 'Did not respond');
  // Claude can be paid for in three places. The message says which one ran out.
  const seller = /^OpenRouter/i.test(raw) ? 'openrouter' : /^Claude CLI/i.test(raw) ? 'claudeCredits' : known;
  const billing = seller ? { actionUrl: PROVIDER_BILLING_LINKS[seller].url, actionLabel: PROVIDER_BILLING_LINKS[seller].label } : {};
  const is = (re) => re.test(raw);
  const [reason, fix, link = {}] =
    is(/\b402\b|credit|billing|prepayment|depleted|insufficient_quota|balance/i) ? ['Out of prepaid credits or billing balance', 'credit', billing]
    : f.isQuota || f.status === 'cooldown' || is(/usage limit|quota|rate.?limit|cooldown|\b429\b/i) ? ['Hit usage limit or cooldown', 'swap', billing]
    : f.timedOut || is(/timeout|timed out|out of time|abort/i) ? ['Timed out before finishing', 'ask']
    : is(/ does not know /) ? [raw, 'swap']
    : is(/not logged in|log ?in\b|sign.?in|unauthori[sz]ed|authenticat|credential|api.?key|_KEY\b|\b40[13]\b/i) ? ['Needs sign-in or a valid API key', 'signin']
    : is(/JSON|couldn't read/i) ? ['My answer came back garbled', 'ask', { unread: true }]
    : is(/empty text/i) ? ['My answer came back garbled', 'ask']
    : is(/CLI failed|exited|ENOENT|ECONN|fetch failed|HTTP 5\d\d/i) ? ['My app stopped before I could answer', 'ask']
    : [raw.length > 140 ? raw.slice(0, 137) + '…' : raw, 'ask'];
  return { seat, seatKey: f.seatKey || f.id || '', provider: known || provKey, reason, fix, detail: raw.slice(0, 400), actionUrl: '', actionLabel: '', ...link };
}

/**
 * Renders one canonical Council run for different audiences (zero extra LLM calls):
 * - 'founder' (default): concise Plain English decision brief (What happened, Next step, Risks, Decision)
 * - 'developer': evidence provenance matrix, traceable findings, missing context, disagreements
 */
export function computeActionCertainty(run = {}) {
  const results = Array.isArray(run?.results) ? run.results : [];
  const failures = Array.isArray(run?.failures) ? run.failures : [];
  const responded = results.length;
  const totalSeats = Math.max(responded + failures.length, responded);
  const syn = run?.synthesis || {};
  const agreements = Array.isArray(syn.agree) ? syn.agree : [];
  const conflicts = Array.isArray(syn.conflicts) ? syn.conflicts : [];
  const prov = run?.evidenceProvenance || buildEvidenceProvenance(run?.manifest || {});
  const comparison = comparisonState(run);
  // Someone who would do something else is an open disagreement, also when the comparison listed no conflict
  const against = againstStep(run)?.length || 0, open = conflicts.length || (against ? 1 : 0);

  const whyMissing = failures.map(explainMiss);

  if (responded === 0) {
    return {
      pct: 0,
      band: 'none',
      singleVoice: true,
      label: 'No response',
      responded,
      totalSeats,
      shortReason: 'No seated members returned an answer.',
      whyMissing,
    };
  }

  if (responded === 1) {
    const pct = prov.summaryOnly ? 18 : 25;
    const soleName = results[0]?.seatLabel || results[0]?.provider || 'One member';
    if (whyMissing.length === 0 && totalSeats <= 1) {
      whyMissing.push({ seat: 'Other seats', reason: 'Only 1 seat was configured for this review.' });
    }
    return {
      pct,
      band: 'low',
      singleVoice: true,
      label: 'Single voice — no consensus',
      responded,
      totalSeats,
      shortReason: totalSeats > 1
        ? `Only ${soleName} responded (${responded} of ${totalSeats} seated). This is one opinion, not council consensus.`
        : `Only ${soleName} was seated for this review. Add at least one more chair for real consensus.`,
      whyMissing,
    };
  }

  // Nobody laid the answers side by side, so nothing is known about who agrees, and the step is one member's own advice
  if (comparison === 'not_compared') {
    return {
      pct: prov.summaryOnly ? 18 : 25,
      band: 'low',
      singleVoice: false,
      label: 'Answers not compared',
      responded,
      totalSeats,
      shortReason: `${responded} of ${totalSeats} seated members responded, answers could not be cross-compared, ${prov.summaryOnly ? 'without reading source files' : 'after inspecting your code'}.`,
      whyMissing,
    };
  }

  const quorumPts = Math.round((responded / Math.max(1, totalSeats)) * 45);
  const base = agreements.length > 0 ? 32 : 20;
  const agreementPts = Math.max(5, base + (open === 0 ? 8 : 0) - open * 10);
  const evidencePts = prov.summaryOnly ? 5 : 15;
  const hasOpenDisagreement = open > 0;
  const rawPct = Math.max(15, Math.min(96, quorumPts + agreementPts + evidencePts));
  const pct = hasOpenDisagreement ? Math.min(rawPct, 72) : rawPct;
  const band = (!hasOpenDisagreement && pct >= 78) ? 'high' : pct >= 55 ? 'medium' : 'low';
  // Only what isConsensus calls one is said to be one. Points they share are an agreement on those points, not on the step
  const word = isConsensus(run) ? 'consensus' : 'agreement';
  const label = against ? `No consensus — ${against} of ${responded} would do something else` : hasOpenDisagreement
    ? (band === 'medium' ? `Moderate ${word} — open disagreement` : 'Low certainty — split or partial')
    : band === 'high'
      ? `Strong ${word}`
      : band === 'medium'
        ? `Moderate ${word}`
        : 'Low certainty — split or partial';

  const parts = [`${responded} of ${totalSeats} seated members responded`];
  if (conflicts.length > 0) {
    parts.push(`${conflicts.length} open ${conflicts.length === 1 ? 'disagreement remains' : 'disagreements remain'}`);
  } else if (agreements.length > 0 && !against) {
    parts.push('with aligned reasoning');
  }
  if (against) parts.push(`${against} of ${responded} would do something else`);
  parts.push(prov.summaryOnly ? 'without reading source files' : 'after inspecting your code');

  return {
    pct,
    band,
    singleVoice: false,
    label,
    responded,
    totalSeats,
    shortReason: parts.join(', ') + '.',
    whyMissing,
  };
}

const FILE_PATH_EXTRACT_RE = /\b(?:src|test|scripts|lib|app|packages|config)\/[\w./-]+\.(?:mjs|cjs|js|ts|tsx|jsx|py|go|rs|java|cs|sql|json|ya?ml|css|html|sh|ps1|md)\b/gi;
const COMMIT_SHA_RE = /\bcommit\s+([0-9a-f]{7,40})\b/i;
const NEEDS_SOURCE_EVIDENCE_RE = /\b(?:attach|collect|provide|include|supply|read|inspect|missing|without)\b.{0,50}\b(?:diff|source(?:\s+files?)?|files?|code|commit|implementation)\b/i;

/** "Share the discount code so we can fix it" is a request to see code, whatever comes after it. */
const SHOW_US_RE = /^\W*(?:please\s+)?(?:share|paste|attach|(?:send|upload|show) (?:us|me|the (?:council|reviewers|members)))\b.{0,80}\b(?:code|source|files?|diff|tests?|readme|implementation)\b/i;

const WORK_STEP_RE = /\b(?:fix|write|add|implement|change|build|remove|delete|update|replace|create|refactor|rename|correct)\b/i;

const nameList = (names) => new Intl.ListFormat('en', { type: 'conjunction' }).format(names);

/** Who is behind the step, and what is still open. After a second round it starts with who kept or changed their view. */
function whereTheyStand(run, { against, disagreements }) {
  const differ = disagreements.length ? `They still differ on ${disagreements.length === 1 ? `"${disagreements[0].topic}"` : `${disagreements.length} other points`}.` : '';
  const opposed = against?.length ? `${nameList(against)} would do something else first.` : '';
  const { minds = [], notHeard = [] } = run?.blackboard?.plain || {};
  const who = (change) => nameList(minds.filter((m) => m.change === change).map((m) => m.reviewer));
  const kept = who('kept'), changed = who('changed');
  if (!kept && !changed) return opposed || (differ && against ? `Everyone who answered is behind this step. ${differ}` : '');
  return [
    changed && `${changed} saw the others' points and took a new view.`,
    kept && `${kept} saw the others' points and held on to the first view.`,
    opposed || differ,
    notHeard.length && `${nameList(notHeard)} would have done something else first, and is missing from this round.`,
  ].filter(Boolean).join(' ');
}

/**
 * Prepares one structured, executable next action from a completed Council run.
 * Distinguishes evidence collection, reconvening, directive prep, verification,
 * and human decision requests with explicit authorization boundaries.
 */
export function prepareNextAction(run, context = {}) {
  const syn = run?.synthesis || {};
  const prov = run?.evidenceProvenance || buildEvidenceProvenance(run?.manifest || {});
  const responded = run?.results?.length || 0;
  const total = responded + (run?.failures?.length || 0);
  const missing = Array.isArray(syn.missing_context) ? syn.missing_context.filter(Boolean) : [];
  const disagreements = listDisagreements(run);
  const against = againstStep(run);
  const canAskAgain = disagreements.length > 0 && Number(run?.influencedRound || 1) < 2;
  const doFirst = String(syn.do_first || '').trim();
  const question = String(run?.question || '').trim();
  const isGeneral = [run?.repoPath, run?.workspacePath].some((p) => path.basename(String(p || '')) === '__general__');
  const scope = String(context.scope || (isGeneral ? 'general' : 'repo'));
  const combinedEvidenceText = [
    question,
    doFirst,
    ...missing,
    ...(syn.only_one || []).map((o) => o?.point || ''),
    ...(syn.agree || []).map((a) => a?.point || ''),
  ].join('\n');

  const commitMatch = combinedEvidenceText.match(COMMIT_SHA_RE);
  const commitSha = commitMatch ? commitMatch[1] : '';
  const extractedFiles = [...new Set(
    (combinedEvidenceText.match(FILE_PATH_EXTRACT_RE) || []).map((f) => f.replace(/^\.\//, ''))
  )].slice(0, 12);

  const alreadyCollectedFollowUp = Boolean(run?.parentRunId) && !prov.summaryOnly;
  // Another review is the next step only when that is what the advice says. A worker can read the code itself, so files
  // the reviewers missed are no reason to go round again.
  const asksForSource =
    !alreadyCollectedFollowUp && (doFirst
      ? SHOW_US_RE.test(doFirst) || (NEEDS_SOURCE_EVIDENCE_RE.test(doFirst) && !WORK_STEP_RE.test(doFirst))
      : missing.length > 0 && (prov.summaryOnly || missing.some((m) => NEEDS_SOURCE_EVIDENCE_RE.test(String(m)))));

  // 1. No reviewers answered — cannot proceed; declare exact blocker
  if (responded === 0) {
    return {
      type: 'human_decision',
      executable: false,
      scope: 'blocked',
      modifiesCode: false,
      headline: 'Nobody could answer this time.',
      why: 'Council asked every member, but no answer came back.',
      blocker: 'Every member ran out of time, reached a limit, or needs you to sign in.',
      shortestPath: 'Open "Choose members" to sign in or pick someone else, then ask again.',
      steps: [],
      safetyNote: 'Nothing happens until someone can answer.',
      buttonLabel: 'Choose members',
      payload: { runId: run?.runId || '' },
    };
  }

  // 2. Missing source evidence — collect source/diff + Secret Gate + reconvene
  if (asksForSource) {
    if (scope === 'general') {
      return {
        type: 'human_decision',
        executable: false,
        scope: 'blocked',
        modifiesCode: false,
        headline: doFirst || 'Pick the project this is about, so members can see the files.',
        why: 'Members need to see your files to be sure, and this question is not linked to a project.',
        blocker: 'No project is picked for this question.',
        shortestPath: 'Press "Project" at the top, pick yours, and ask again.',
        steps: [],
        safetyNote: 'Nothing in your project is changed.',
        buttonLabel: 'Pick a project first',
        payload: { runId: run?.runId || '', commitSha, files: extractedFiles, missingContext: missing },
      };
    }

    const open = openQuestions(run?.results), wanted = open.find((q) => NEEDS_SOURCE_EVIDENCE_RE.test(q.what)) || open[0];
    const collectStep = commitSha
      ? `Show the members what was changed in version ${commitSha}.`
      : extractedFiles.length > 0
        ? `Show the members the ${extractedFiles.length === 1 ? 'file' : `${extractedFiles.length} files`} they asked for, and your latest changes.`
        : 'Show the members the files that matter, and your latest changes.';

    return {
      type: 'collect_and_reconvene',
      executable: true,
      scope: 'read-only',
      modifiesCode: false,
      headline: doFirst || 'Let the members see your files, so they can be sure.',
      why: prov.summaryOnly
        ? `${responded} of ${total} members answered, but none of them has seen your files yet, so this is not checked.`
        : wanted ? `${wanted.by.join(' and ')} ${wanted.by.length === 1 ? 'needs' : 'need'} to see more to be sure: ${wanted.what.replace(/\.$/, '')}.`
        : `Members need to see more before they can be sure: ${missing[0] || 'the files this is about'}.`,
      blocker: null,
      shortestPath: '',
      steps: [
        collectStep,
        'First, Council checks them for passwords and secret keys.',
        'Then everyone answers your question again.',
      ],
      safetyNote: 'Nothing in your project is changed.',
      buttonLabel: 'Show them the files →',
      payload: {
        runId: run?.runId || '',
        commitSha,
        files: extractedFiles,
        // The same changes they were shown the first time, or the latest ones
        diffMode: commitSha ? 'commit' : run?.manifest?.diffMode && run.manifest.diffMode !== 'none' ? run.manifest.diffMode : 'head',
        missingContext: missing,
        originalQuestion: question,
      },
    };
  }

  // 3. No side has most of them behind it — bounded Round-2 reconvene. With most of them behind the step it can be approved
  // right away, and whoever would do something else stays beside it: nobody has to go round again to get to a yes.
  if (canAskAgain && (!doFirst || !against || against.length * 2 >= responded)) {
    return {
      type: 'reconvene',
      executable: true,
      scope: 'read-only',
      modifiesCode: false,
      headline: doFirst || `Resolve disagreement on: ${disagreements[0].topic}`,
      why: `Members disagree on ${disagreements.length === 1 ? `"${disagreements[0].topic}"` : `${disagreements.length} points`}. A second round lets them see each other's points and answer again.`,
      blocker: null,
      shortestPath: '',
      steps: [
        'Each member sees the points they disagree on, without names.',
        'Each one keeps its answer or changes it, and says why.',
        'You get one updated answer, and who changed their mind.',
      ],
      safetyNote: 'Nothing in your project is changed.',
      buttonLabel: 'Let them respond to each other →',
      payload: {
        runId: run?.runId || '',
        originalQuestion: question,
      },
    };
  }

  // Something is still open between them. That is said, and never stands in the way.
  const stillOpen = canAskAgain ? { askAgain: true } : {};
  const behindIt = whereTheyStand(run, { against, disagreements });

  // 4. A step no member can do for them
  if (doFirst && syn.step_by === 'person') {
    return {
      type: 'your_step',
      executable: true,
      scope: 'person',
      modifiesCode: false,
      headline: doFirst,
      why: behindIt || 'This one needs you, not an AI.',
      blocker: null,
      shortestPath: '',
      steps: ['Say what you saw or decided, and your Lead turns it into the next step.'],
      safetyNote: '',
      buttonLabel: "I've done this →",
      ...stillOpen,
      payload: { runId: run?.runId || '', originalQuestion: question },
    };
  }

  // 5. Work that a member can do once it is approved
  const worker = scope === 'general' || !doFirst ? null : recommendWorker(run);
  if (worker) {
    return {
      type: 'do_work',
      executable: true,
      scope: 'separate-copy',
      modifiesCode: true,
      headline: doFirst,
      why: behindIt || (prov.summaryOnly
        ? 'None of them saw your files, so the work gets tested before you decide.'
        : `${responded} of ${total} members looked at what you sent. This is the step they recommend.`),
      ...stillOpen,
      blocker: null,
      shortestPath: '',
      worker,
      steps: [
        'The work is done on a separate copy, so your own files stay as they are.',
        "Council runs your project's own tests on it.",
        'You get three lines: what changed, how we know it works, and what you need to decide.',
        'Then you keep it or discard it.',
      ],
      safetyNote: 'Nothing is added to your project until you keep it, and nothing is published.',
      buttonLabel: 'Do it →',
      payload: {
        runId: run?.runId || '',
        originalQuestion: question,
      },
    };
  }

  // 6. No repository or no permitted worker: prepare a directive to hand over yourself (no code modified yet)
  return {
    type: 'create_directive',
    executable: true,
    scope: 'directive',
    modifiesCode: false,
    headline: doFirst || 'Turn this answer into clear instructions.',
    why: behindIt || (prov.summaryOnly
      ? `${responded} of ${total} members answered from what you typed. They have not seen any files.`
      : `${responded} of ${total} members looked at what you sent. This is the step they recommend.`),
    ...stillOpen,
    blocker: null,
    shortestPath: '',
    steps: [
      'Council turns this answer into clear instructions you can paste into any AI app.',
      'It tells you which kind of AI is good enough, so you do not pay for more than you need.',
      'You read them first, and change anything you like.',
    ],
    safetyNote: 'Nothing is changed or sent. The instructions are yours to use.',
    buttonLabel: 'Approve & write the instructions →',
    payload: {
      runId: run?.runId || '',
      originalQuestion: question,
    },
  };
}

/** What someone chose to send and what could not go along after all, with the reason. Empty when everything went. */
export function leftOutWords(manifest) {
  if (!manifest || manifest.filesTotal) return ''; // a check of the whole project says itself how much was read
  const few = (list) => list.slice(0, 4).join(', ') + (list.length > 4 ? ` and ${list.length - 4} more` : '');
  const bare = (list) => (list || []).map((f) => String(f).replace(/ \((?:~[^)]*|not found)\)$/, ''));
  const long = [...bare(manifest.droppedFiles), ...(manifest.diffLeftOut || [])];
  const gone = bare((manifest.excludedFiles || []).filter((f) => / \(not found\)$/.test(f)));
  return [
    long.length ? `Members did not get ${few(long)}: it was too much to send in one go.` : '',
    gone.length ? `Members did not get ${few(gone)}: not found in the project.` : '',
  ].filter(Boolean).join(' ');
}

export function renderDecisionBrief(run, audience = 'founder') {
  const prov = run?.evidenceProvenance || buildEvidenceProvenance(run?.manifest || {});
  const syn = run?.synthesis || {};
  const responded = run?.results?.length || 0;
  const total = responded + (run?.failures?.length || 0);
  const certainty = computeActionCertainty(run);
  // Serious findings lead, starting with the ones more than one model caught. They are never cut to three.
  const risks = [
    ...(syn.agree || []).filter((a) => a.covers?.length).map((a) => ({ ...a, severity: 'high' })),
    ...(syn.only_one || []),
  ];
  const isHigh = (r) => String(r.severity || '').toLowerCase() === 'high';
  const highRisks = risks.filter(isHigh);
  const topRisks = [...highRisks, ...risks.filter((r) => !isHigh(r))].slice(0, Math.max(3, highRisks.length));
  const conflicts = (syn.conflicts || []).slice(0, 3);
  const comparison = comparisonState(run);
  const disagreements = listDisagreements(run);
  const missing = (syn.missing_context || []).slice(0, 4);
  const nextAction = prepareNextAction(run);

  if (audience === 'developer') {
    return {
      audience: 'developer',
      provenance: prov.note,
      summaryOnly: prov.summaryOnly,
      participation: `${responded}/${total} blind reviewers`,
      certainty,
      recommendedNext: syn.do_first || 'Inspect individual verdicts.',
      nextAction,
      claimLedger: run?.claimLedger || [],
      disagreements: conflicts,
      minorityCatches: syn.only_one || [],
      missingContext: missing,
      integrityNotes: run?.integrityNotes || [],
    };
  }

  // Default: Founder / Decision-Maker brief (scannable in 15 seconds)
  const decisionNeeded = comparison === 'not_compared'
    ? 'Council could not compare the answers this time. Read each one before you decide.'
    : disagreements.length > 0 && againstStep(run)?.length !== 0
    ? `Choose direction on: ${disagreements[0].topic}`
    : prov.summaryOnly
      ? 'Attach source files or git diff if you want code-level verification before acting.'
      : 'Approve the recommended next step or click Show details to inspect individual findings.';

  return {
    audience: 'founder',
    summaryOnly: prov.summaryOnly,
    provenanceBadge: prov.summaryOnly
      ? 'Summary-only review (no source files attached)'
      : `Reviewers were sent ${[
          prov.includedFilesCount > 0 && `${prov.includedFilesCount} ${prov.includedFilesCount === 1 ? 'file' : 'files'}`,
          prov.diffHunks > 0 && `${prov.diffHunks} code ${prov.diffHunks === 1 ? 'change' : 'changes'}`,
        ].filter(Boolean).join(' and ') || 'your code'}`,
    participation: `${responded} of ${total} reviewers`,
    certainty,
    conclusion: syn.do_first || 'Review the key findings below.',
    topRisks: topRisks.map((r) => ({
      reviewer: r.reviewer || (r.reviewers || []).join(' and '),
      reviewers: r.reviewers || [r.reviewer],
      severity: r.severity || 'medium',
      point: r.point,
      codeCheck: r.codeCheck,
      checkNote: r.checkNote,
    })),
    comparison,
    adviceFrom: soleAdviser(run),
    disagreements,
    againstStep: againstStep(run),
    // How the step was put together, to check the one who did it
    putTogetherBy: comparison === 'compared' ? run.judgeModel : null,
    stepParts: comparison === 'compared' ? stepParts(run) : null,
    notUsed: run?.notUsed || [],
    touches: touchesOf(run?.results),
    openQuestions: openQuestions(run?.results),
    heldStep: run?.heldStep || null,
    leftOut: leftOutWords(run?.manifest),
    answers: answersOf(run?.results),
    caseAgainst: pickCaseAgainst(syn, run?.results || []),
    missing: (syn?.missing_context || []).map((m) => String(m || '').trim()).filter(Boolean).slice(0, 6),
    cost: run?.cost || null,
    uncertain: missing,
    decisionNeeded,
    nextAction,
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

export function shuffleWithLabels(results, labelOf = null) {
  const copy = [...results];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const labels = ['Reviewer A', 'Reviewer B', 'Reviewer C', 'Reviewer D', 'Reviewer E', 'Reviewer F', 'Reviewer G'];
  const labelToProvider = {};
  const refs = {};
  const usedNames = new Map();
  const labeled = copy.map((r, idx) => {
    const label = labelOf?.(r) || labels[idx] || `Reviewer ${idx + 1}`;
    let display = r.seatLabel || r.provider || `Seat ${idx + 1}`;
    const prevCount = usedNames.get(display) || 0;
    usedNames.set(display, prevCount + 1);
    if (prevCount > 0) {
      display = `${display} #${prevCount + 1}`;
    }
    labelToProvider[label] = display;
    const risks = r.parsed?.bugs_or_risks;
    if (!Array.isArray(risks)) return { label, review: r.parsed };
    const letter = label.slice('Reviewer '.length);
    return {
      label,
      review: {
        ...r.parsed,
        bugs_or_risks: risks.map((risk, i) => {
          if (!risk || typeof risk !== 'object') return risk;
          const ref = `${letter}${i + 1}`;
          refs[ref] = { reviewer: display, risk };
          const { quote, ...rest } = risk;
          return { ref, ...rest };
        }),
      },
    };
  });
  return { labeled, labelToProvider, refs };
}

export function restoreLabels(obj, labelToProvider) {
  const entries = Object.entries(labelToProvider || {});
  if (entries.length === 0) return obj;
  const walk = (val) => {
    if (typeof val === 'string') {
      let out = val;
      for (const [label, provider] of entries) {
        out = out.replaceAll(label, provider);
      }
      return out;
    }
    if (Array.isArray(val)) return val.map(walk);
    if (val && typeof val === 'object') {
      const next = {};
      for (const [k, v] of Object.entries(val)) {
        next[k] = walk(v);
      }
      return next;
    }
    return val;
  };
  return walk(obj);
}

function recordJudgeUsage(provider, res, systemPrompt, payload) {
  try {
    const used = normalizeUsage(res.usage);
    recordProviderUsage({
      provider,
      model: res.model || '',
      promptTokens: used?.promptTokens ?? Math.ceil((systemPrompt.length + payload.length) / 4),
      completionTokens: used?.completionTokens ?? Math.ceil(JSON.stringify(res.parsed || {}).length / 4),
      costUsd: used?.costUsd ?? null,
    });
  } catch {
    // Never fail a review on local usage ledger write errors
  }
}

// A real two-answer comparison took 29s (2026-12-24), so the old 30s limits threw away work already paid for. On 2026-12-30 the first
// one asked used up all 90s that everyone shared, and nobody else got a turn. Then 60s each cut Gemini off just before it was done: it
// took 64 to 75s. So the first gets most of the time, the others were never that slow, and the last has all that is left.
const COMPARE_TIME_MS = 180_000;
const COMPARE_TURNS_MS = [100_000, 50_000];

/** Tries one model after another, starting with those that just answered: one that stalled would only stall again. */
async function callAuthorizedSynthesizer(
  payload,
  systemPrompt,
  allowedProviders,
  signal,
  customCallers = null,
  results = [],
  onTry = null
) {
  if (!Array.isArray(allowedProviders) || allowedProviders.length === 0) return null;
  const callers = customCallers || { gemini: callGemini, codex: callCodex, claude: callClaude, grok: callGrok };
  // A quick question gets a quick comparison too
  const quick = results.length > 0 && results.every((r) => r.reasoningEffort === 'low');
  const answered = (p) => results.some((r) => String(r.id || r.provider).toLowerCase() === p);
  const order = ['gemini', 'codex', 'claude', 'grok']
    .filter((p) => allowedProviders.includes(p) && typeof callers[p] === 'function')
    .sort((a, b) => answered(b) - answered(a))
    .filter((p) => customCallers || !getActiveCooldown(p))
    .slice(0, COMPARE_TURNS_MS.length + 1); // there is no time for a fourth
  for (const [turn, id] of order.entries()) {
    const attemptCtrl = new AbortController();
    const attemptTimer = setTimeout(() => attemptCtrl.abort(), order[turn + 1] ? COMPARE_TURNS_MS[turn] : COMPARE_TIME_MS);
    const onParentAbort = () => attemptCtrl.abort();
    if (signal) {
      if (signal.aborted) { clearTimeout(attemptTimer); break; }
      signal.addEventListener('abort', onParentAbort, { once: true });
    }
    try { onTry?.(id); } catch { /* news about it never stops it */ }
    try {
      const res = await callers[id](payload, { signal: attemptCtrl.signal, systemPrompt, ...(quick ? { reasoningEffort: 'low' } : {}) });
      clearTimeout(attemptTimer);
      if (signal) signal.removeEventListener('abort', onParentAbort);
      if (!customCallers) recordJudgeUsage(id, res, systemPrompt, payload);
      return { parsed: res.parsed, judgeModel: `${res.provider} (${res.model})`, model: res.model, usage: res.usage ?? null, billing: res.billing || null };
    } catch {
      clearTimeout(attemptTimer);
      if (signal) signal.removeEventListener('abort', onParentAbort);
      // try next authorized provider
    }
  }
  return null;
}

function deterministicFallbackSynthesis(results, highFindings) {
  const base = SynthesisSchema.parse({
    do_first: results.map((r) => r.parsed?.recommended_action).find(Boolean) || 'Inspect individual verdicts below.',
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
  return enforceSynthesisIntegrity({ ...base, only_one: base.only_one.map((o) => ({ ...o, putBack: true })) }, highFindings);
}

export function renderCompactCard({
  runId,
  synthesis,
  results,
  failures,
  manifest,
  totalDurationMs,
  judgeModel,
  cost = null,
  held = null,
}) {
  const comparison = comparisonState({ results, judgeModel });
  const asked = results.length + failures.length;
  const lines = [`### Council: ${results.length} of ${asked} answered`, ''];
  if (failures.length > 0) {
    lines.push(`*⚠ No answer from ${failures.map((f) => `${f.label || f.id}: ${f.error}`).join('; ')}*`, '');
  }

  // The one thing to do comes first, then what speaks against it. Everything after that is what it rests on.
  const adviser = soleAdviser({ results, judgeModel });
  if (synthesis.do_first) lines.push(`**${isConsensus({ results, judgeModel, synthesis }) ? 'Consensus decision' : 'Next step'}${adviser ? `, from ${adviser} alone` : ''}:** ${synthesis.do_first}`, '');
  if (held) lines.push(`**What ${held.by || 'the Lead'} suggested before:** ${held.text} *(no member was told)*`, '');
  const against = againstStep({ results, judgeModel, synthesis });
  if (against && (against.length || synthesis.conflicts.length)) lines.push(against.length ? `*Would do something else first: ${against.join(', ')}.*` : '*Everyone is behind this step. They differ on the points below.*', '');
  const caseAgainst = pickCaseAgainst(synthesis, results);
  lines.push(caseAgainst ? `**What could be wrong, says ${caseAgainst.reviewer}:** ${caseAgainst.point}` : '**What could be wrong:** no member named anything', '');
  if (synthesis.deliverable && String(synthesis.deliverable).trim()) {
    lines.push('**Ready to use**', '```text', String(synthesis.deliverable).trim(), '```', '');
  }

  if (comparison === 'compared' && synthesis.conflicts.length > 0) {
    lines.push('**They differ on**');
    for (const c of synthesis.conflicts.slice(0, 4)) {
      lines.push(`- **${c.topic}**`);
      for (const p of c.positions) lines.push(`  - ${p.reviewer}: ${p.stance}`);
      if (c.settle_check) lines.push(`  - *What would settle it:* ${c.settle_check}`);
    }
    const more = synthesis.conflicts.slice(4);
    if (more.length) lines.push(`- And on: ${more.map((c) => c.topic).join('; ')}`);
    lines.push('');
  }

  // "Not checked" beside every single point says nothing. When it holds for all of them, it is said once.
  const points = [...synthesis.only_one, ...synthesis.agree];
  const noneChecked = points.length > 0 && points.every((f) => !f.checkNote || f.checkNote === 'Not checked');
  const about = (f) => `${(f.covers?.length || String(f.severity).toLowerCase() === 'high') ? ' *(serious)*' : ''}${f.checkNote && !noneChecked ? ` *[${f.checkNote}]*` : ''}`;
  for (const [title, found] of [["Serious, in one member's words", synthesis.only_one.filter((o) => o.putBack)], ['Only one member saw this', synthesis.only_one.filter((o) => !o.putBack)]]) {
    if (!found.length) continue;
    lines.push(`**${title}**`, ...keepSerious(found, 6).map((o) => `- **${o.reviewer}**: ${o.point}${about(o)}`), '');
  }
  if (synthesis.agree.length > 0) {
    lines.push('**More than one member said this**', ...keepSerious(synthesis.agree, 4).map((a) => `- ${a.point}${a.reviewers.length ? ` (${a.reviewers.join(', ')})` : ''}${about(a)}`), '');
  }
  if (noneChecked) lines.push('*None of these points has been checked.*', '');
  if (points.some((f) => f.codeCheck?.status === 'found')) lines.push(`*${CHECK_LEGEND}*`, '');

  const heading = {
    compared: '**What each one said**',
    single: '**One answer only** (nothing to compare it with)',
    not_compared: '**Not compared** (that step failed, so these are the separate answers)',
  }[comparison];
  lines.push(heading, ...answersOf(results).map((a) => `- **${a.reviewer}**: ${a.stance}`), '');

  const open = openQuestions(results);
  if (open.length > 0) {
    lines.push('**What they still wanted to know**', ...open.slice(0, 6).map((q) => `- **${q.by.join(', ')}**: ${q.what}`), ...(open.length > 6 ? [`- and ${open.length - 6} more`] : []), '');
  }

  const model = (r) => (!r.model || /-cli$/.test(r.model) ? 'model unconfirmed' : whoAnswered(r));
  const meta = [
    results.map((r) => `${whoSaid(r)} (${model(r)})`).join(' · '),
    `${Math.max(1, Math.round(totalDurationMs / 1000))} s`,
    `about ${manifest.estimatedTokens.toLocaleString('en-US')} tokens to each`,
  ];
  if (cost) meta.push(`cost ${cost.label}`);
  lines.push(`*${meta.join(' | ')} | review ${runId}*`);
  return lines.join('\n');
}

/** For the AI in someone's editor, beside the answer it shows them: how to show it, and how to go on from it. */
export const forTheChat = (runId) => `For you, the AI in this chat, not to be shown: you are the Lead here. You pass on what came back and carry on from it with the user; you never decide which member was right. Show the Council answer above as it is, next step first, and do not sum it up or weigh it again. If the user can already see it in a Council panel, do not repeat it. End with one short line offering to do the next step. On a yes, call council_direct with run_id "${runId}" and work from what it returns. If they ask for the evidence or details, call council_inspect with the same run_id. Do not show these names or the id.`;

export async function synthesizeAndSave({
  lens = null,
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
  sentCode = [],
  asked = null,
  replaces = '',
  leadStep = null, // what the Lead suggested before anyone was asked: kept with the answer, never sent
  onCompare = null, // told who compares, how many answers, and how many serious warnings have to survive it
  secondRound = null, // { before, labelOf, names }: every reviewer keeps the label the others know it by
}) {
  const runId = `${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}-${crypto.randomBytes(2).toString('hex')}`;
  const highFindings = extractTraceableHighFindings(results);
  const answeredAt = Date.now();

  let synthesis;
  let judgeModel = 'deterministic';
  let judgeUse = null;
  let refs = {};

  if (results.length >= 2) {
    const shuffled = shuffleWithLabels(results, secondRound?.labelOf);
    const { labeled, labelToProvider } = shuffled;
    refs = shuffled.refs;
    const payload = `# ORIGINAL QUESTION\n${safeQuestion}\n\n${secondRound ? `# BEFORE THIS ROUND\n${secondRound.before}\n\n` : ''}# ANONYMOUS REVIEWS\n${JSON.stringify(labeled.map(({ label, review }) => ({ label, review: forComparing(review) })), null, 2)}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), COMPARE_TIME_MS);
    const synthPrompt = SYNTHESIZER_SYSTEM_PROMPT
      + (detailLevel === 'plain' ? PLAIN_ENGLISH_SYNTH_ADDON : '')
      + (secondRound ? SECOND_ROUND_SYNTH_ADDON : '');
    try {
      const judged = await callAuthorizedSynthesizer(
        payload,
        withGuide(synthPrompt, '', lens, 'combining'),
        allowedProviders,
        ctrl.signal,
        customCallers,
        results,
        onCompare && ((by) => onCompare({ by, answers: results.length, warned: highFindings.length }))
      );
      clearTimeout(timer);
      if (judged) judgeUse = { model: judged.model, usage: judged.usage };
      if (judged?.parsed) {
        const restored = restoreLabels(judged.parsed, labelToProvider);
        synthesis = enforceSynthesisIntegrity(
          creditCoveredFindings(SynthesisSchema.parse(restored), highFindings, refs),
          highFindings
        );
        judgeModel = judged.judgeModel;
      }
    } catch {
      clearTimeout(timer);
    }
  }

  if (!synthesis) synthesis = deterministicFallbackSynthesis(results, highFindings);
  totalDurationMs += Date.now() - answeredAt; // the person waits for the comparing as well

  // 0ms Deterministic Self-Verification Gate
  const verified = verifySynthesisIntegrity({
    synthesis,
    results,
    failures,
    manifest,
  });
  synthesis = attachCodeChecks(verified.synthesis, { refs, results, sources: sentCode });
  if (secondRound) {
    // Reviewers wrote "Reviewer B" in their own answers too
    synthesis = restoreLabels(synthesis, secondRound.names);
    results = results.map((r) => ({ ...r, parsed: restoreLabels(r.parsed, secondRound.names) }));
  }
  const cost = actualRunCost([...results, ...failures.filter((f) => f.usage || f.timedOut)], judgeUse);
  const held = heldStep(leadStep);

  const card = renderCompactCard({
    held,
    runId,
    synthesis,
    results,
    failures,
    manifest,
    totalDurationMs,
    judgeModel,
    cost,
  });

  const normalizedWorkspace = workspacePath === '__general__' ? workspacePath : workspacePath // General is not a folder
    ? fs.existsSync(workspacePath)
      ? fs.realpathSync(path.resolve(workspacePath))
      : path.resolve(workspacePath)
    : manifest?.repoPath || '';

  const runRecord = {
    ...(lens ? { lens } : {}),
    runId,
    createdAt: new Date().toISOString(),
    workspacePath: normalizedWorkspace,
    taskId: taskId || undefined,
    workstreamId: workstreamId || taskId || undefined,
    sessionId: sessionId || undefined,
    parentRunId: parentRunId || undefined,
    replaces: replaces || undefined,
    influencedRound: secondRound ? 2 : undefined,
    asked: asked || undefined,
    heldStep: held || undefined,
    question: safeQuestion,
    allowedProviders,
    highFindings,
    evidenceProvenance: verified.evidenceProvenance,
    claimLedger: verified.claimLedger,
    integrityNotes: verified.integrityNotes,
    manifest,
    sentCode: Array.isArray(sentCode) && sentCode.length ? sentCode : undefined,
    judgeModel,
    cost,
    totalDurationMs,
    synthesis,
    notUsed: judgeModel === 'deterministic' ? undefined : notUsed({ synthesis, results, refs }),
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
    totalDurationMs,
  };
}

/**
 * A step from the chat with the Lead, saved the way an answer is, so its work can be followed, kept and found again like
 * any other. It stays plain that one member said it: nothing was compared.
 */
export function saveLeadStep({ turn, said, chatId, workspacePath, allowedProviders, runsDir = getDefaultRunsDir() }) {
  const createdAt = new Date().toISOString();
  const runId = `${createdAt.slice(0, 16).replace(/[-:T]/g, '')}-${crypto.randomBytes(2).toString('hex')}`;
  const run = {
    ...(turn.lens ? { lens: turn.lens } : {}), runId, createdAt, workspacePath, chatId, from: 'lead', question: turn.ask, said, allowedProviders, manifest: null, failures: [], highFindings: [],
    synthesis: { do_first: turn.next, step_by: 'member', agree: [], conflicts: [], only_one: [], missing_context: [] },
    results: [{ id: turn.provider, provider: turn.by, seatLabel: turn.by, model: turn.model, parsed: { verdict: turn.answer, recommended_action: turn.next } }],
  };
  const dir = path.join(runsDir, runId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify(run, null, 2));
  return { run, undo: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

/**
 * Something found earlier that someone pressed "Fix it" for, saved like an approved step, so doing it, looking at it and
 * keeping it work the same. `points` are what was found, in the words of whoever found it.
 */
export function saveFix({ points, workspacePath, allowedProviders, runsDir = getDefaultRunsDir() }) {
  const createdAt = new Date().toISOString();
  const runId = `${createdAt.slice(0, 16).replace(/[-:T]/g, '')}-${crypto.randomBytes(2).toString('hex')}`;
  const told = (p) => `${p.what}${p.where ? ` (seen at ${p.where})` : ''}`;
  const step = points.length === 1 ? `Fix: ${told(points[0])}` : `Fix these ${points.length} things: ${points.map((p, i) => `${i + 1}) ${told(p)}`).join(' ')}`;
  const run = {
    runId, createdAt, workspacePath, from: 'fix', question: points[0].question, allowedProviders, manifest: null, failures: [], highFindings: [],
    fixes: points.map(({ key, what }) => ({ key, what })), foundIn: points[0].runId,
    synthesis: { do_first: step, step_by: 'member', agree: [], conflicts: [], only_one: [], missing_context: [] },
    results: [{ id: points[0].by || 'Council', provider: points[0].by || 'Council', seatLabel: points[0].by || 'Council', parsed: { verdict: points.map((p) => p.what).join(' '), recommended_action: step } }],
  };
  const dir = path.join(runsDir, runId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify(run, null, 2));
  return { run, undo: () => fs.rmSync(dir, { recursive: true, force: true }) };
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

function truncateWords(text, max) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (!s || s.length <= max) return s;
  const cut = s.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  const clean = (lastSpace > Math.floor(max * 0.5) ? cut.slice(0, lastSpace) : cut).replace(/[,;:\-–—]+$/, '').trim();
  return clean + '…';
}

export function listRecentRuns({ limit = 15, runsDir = getDefaultRunsDir() } = {}) {
  if (!fs.existsSync(runsDir)) return [];
  const entries = fs.readdirSync(runsDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  const runs = [];
  const replaced = new Set();
  for (const ent of entries) {
    const file = path.join(runsDir, ent.name, 'run.json');
    if (!fs.existsSync(file)) continue;
    try {
      const r = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (r.replaces && comparisonState(r) === 'compared') replaced.add(r.replaces);
      const total = (r.results?.length || 0) + (r.failures?.length || 0);
      runs.push({
        runId: r.runId || ent.name,
        createdAt: r.createdAt || '',
        title: makeShortRunTitle(r.from ? '' : r.question, r.synthesis?.do_first || r.runId), // a step from the chat, or a fix, is known by what it does
        question: truncateWords(r.question || '', 180),
        doFirst: truncateWords(r.synthesis?.do_first || '', 260),
        workspacePath: r.workspacePath || '',
        parentRunId: r.parentRunId || r.foundIn || '',
        replaces: r.replaces || '',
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
    .filter((r) => !replaced.has(r.runId))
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
          title: makeShortRunTitle(r.from ? '' : r.question, r.synthesis?.do_first || r.runId),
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
  // An answer always opens, also when its lens can no longer be read
  if (run.lens) try { run.lens = snapshotLens(run.lens); } catch { delete run.lens; }
  return run;
}

const EXECUTION_TIERS = {
  fast: {
    tier: 'fast',
    label: 'Fast & Cheap',
    models: Object.values(TIER_MODELS_BY_PROVIDER.fast),
  },
  balanced: {
    tier: 'balanced',
    label: 'Balanced',
    models: Object.values(TIER_MODELS_BY_PROVIDER.balanced),
  },
  flagship: {
    tier: 'flagship',
    label: 'Keep Flagship',
    models: Object.values(TIER_MODELS_BY_PROVIDER.flagship),
  },
};

const HIGH_RISK_EXEC_RULES = [
  { re: /\b(?:security|auth(?:entication|orization)?|csrf|xss|injection|traversal|secret|token|credential|permission|sandbox)\b/i, label: 'security/auth scope' },
  { re: /\b(?:billing|payment|stripe|charge|invoice|quota|pricing)\b/i, label: 'billing/payment impact' },
  { re: /\b(?:race condition|concurren(?:t|cy)|deadlock|atomic|file lock|mutex)\b/i, label: 'concurrency/locking risk' },
  { re: /\b(?:migration|schema|drop table|rollback|data loss)\b/i, label: 'schema/migration risk' },
];

const STATEFUL_EXEC_RE = /\b(?:refactor|state machine|orchestrat|lifecycle|persistence|worktree|sync|protocol|multi-file)\b/i;

/**
 * 0ms deterministic execution-model recommendation for a generated Directive.
 * Advises when a cheaper/faster model can safely execute the bounded fix under
 * Council's Drift Detection + Verification gate, vs. when to keep a flagship model.
 */
export function recommendExecutionModel(directive = {}, context = {}) {
  const body = String(directive.directive_body || '');
  const findings = Array.isArray(directive.verified_findings) ? directive.verified_findings : [];
  const unresolved = Array.isArray(directive.unresolved_concerns) ? directive.unresolved_concerns : [];
  const conflicts = Array.isArray(context.synthesis?.conflicts) ? context.synthesis.conflicts : [];
  const protectedPaths = Array.isArray(context.protectedPaths) ? context.protectedPaths : [];
  const failedVerifyCount = Math.max(0, Number(context.failedVerifyCount || 0));
  const certaintyBand = String(context.certaintyBand || '').toLowerCase();

  const combinedText = [body, ...findings, ...unresolved].join('\n');
  const fileMatches = combinedText.match(/\b[\w./-]+\.(?:mjs|cjs|js|ts|tsx|jsx|py|go|rs|java|cs|sql|json|ya?ml|css|html|sh|ps1)\b/gi) || [];
  const uniqueFiles = [...new Set(fileMatches.map((f) => f.replace(/^\.\//, '').toLowerCase()))];
  const fileCount = uniqueFiles.length;

  const highRiskReasons = [];
  for (const rule of HIGH_RISK_EXEC_RULES) {
    if (rule.re.test(combinedText)) highRiskReasons.push(rule.label);
  }
  const touchesProtected = protectedPaths.length > 0 && uniqueFiles.some((f) =>
    protectedPaths.some((p) => {
      const norm = String(p || '').replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
      return norm && (f === norm || f.startsWith(norm.endsWith('/') ? norm : `${norm}/`));
    })
  );
  if (touchesProtected) highRiskReasons.push('touches protected paths');
  if (directive.authorization_withheld) highRiskReasons.push('authorization withheld');
  if (directive.scope_expansion_detected) highRiskReasons.push('scope expansion detected');

  const unresolvedCount = Math.max(unresolved.length, conflicts.length, (context.against || []).length ? 1 : 0);
  if (unresolvedCount > 0) highRiskReasons.push(`${unresolvedCount} unresolved disagreement${unresolvedCount === 1 ? '' : 's'}`);
  if (certaintyBand === 'low') highRiskReasons.push('low review certainty');

  let tier = 'fast';
  let reason = '';

  if (highRiskReasons.length > 0 || findings.length >= 3 || fileCount >= 7) {
    tier = 'flagship';
    const why = highRiskReasons.length > 0
      ? highRiskReasons.slice(0, 2).join(' + ')
      : findings.length >= 3
        ? `${findings.length} high-severity findings`
        : `wide scope (${fileCount} files)`;
    reason = `Do not downgrade (${why}) — cheaper models risk subtle regressions here.`;
  } else if (fileCount >= 3 || certaintyBand === 'medium' || findings.length >= 1 || STATEFUL_EXEC_RE.test(combinedText)) {
    tier = 'balanced';
    const why = fileCount >= 3
      ? `${fileCount} files involved`
      : findings.length >= 1
        ? `${findings.length} high-severity finding to fix cleanly`
        : certaintyBand === 'medium'
          ? 'medium consensus certainty'
          : 'stateful/logic changes';
    reason = `Well-bounded fix (${why}) — balanced tier handles multi-step coherence without flagship burn.`;
  } else {
    tier = 'fast';
    const scopeNote = fileCount > 0 ? `${fileCount} file${fileCount === 1 ? '' : 's'}` : 'narrow scope';
    reason = `Safe, well-scoped fix (${scopeNote}, high consensus, no security paths) — save flagship inference.`;
  }

  let bumpedFromFailure = false;
  if (failedVerifyCount > 0 && tier !== 'flagship') {
    tier = tier === 'fast' ? 'balanced' : 'flagship';
    bumpedFromFailure = true;
    reason = `Bumped to ${EXECUTION_TIERS[tier].label} after ${failedVerifyCount} prior verification failure${failedVerifyCount === 1 ? '' : 's'} to avoid a retry loop.`;
  }

  const topic = detectTaskTopic(combinedText, uniqueFiles);
  const picked = pickTopicModels({
    topic,
    tier,
    readyProviders: context.readyProviders || null,
    verifyStats: context.verifyStats || null,
  });
  const preset = EXECUTION_TIERS[tier];
  const models = picked.models.length > 0 ? picked.models : [...preset.models];
  const calNote = picked.calibratedNote ? ` · Calibrated: ${picked.calibratedNote}` : '';

  return {
    tier: preset.tier,
    label: preset.label,
    models,
    topic: { id: topic.id, label: topic.label, note: topic.note },
    filteredToConnected: picked.filteredToConnected,
    calibratedNote: picked.calibratedNote || '',
    reason: `${reason}${calNote}`,
    supervision: 'Council will check the diff with Drift Detection + Verify before merge.',
    bumpedFromFailure,
    signals: { fileCount, highRiskReasons, unresolvedCount, failedVerifyCount, topicId: topic.id },
  };
}

const PLAIN_RISKS = {
  'security/auth scope': 'it touches sign-in or security',
  'billing/payment impact': 'it touches payments',
  'concurrency/locking risk': 'timing problems are easy to get wrong',
  'schema/migration risk': 'it could affect saved data',
};

/**
 * Recommends one member to do the approved step. Only the step itself is sized, not every remark in the review: a
 * well-scoped job is a cheaper job. Never reaches a provider the review was not allowed to use.
 */
/** The exact version, once the Claude app has said which one it is. The app comes first: that is the name people know from their members. */
const exactClaude = (also, name) => ('Claude ' + (getPlanModels().claude.planModels.find((m) => m.also === also)?.name || name)).replace(/^Claude Claude /, 'Claude ');

/**
 * Who looks at finished work: somebody the answer could use, and never the one who did it. Another company's AI comes first,
 * because two models of one maker share more blind spots. With one plan only, it is the other Claude model.
 */
export function recommendChecker(run, worker, { ready = () => true } = {}) {
  const usable = (provider) => (run?.allowedProviders || []).includes(provider) && ready(provider);
  if (!worker) return null;
  if (worker.provider !== 'codex' && usable('codex')) return { id: 'codex', provider: 'codex', model: '', name: 'Codex' };
  if (!usable('claude')) return null;
  return worker.model === 'sonnet' ? { id: 'opus', provider: 'claude', model: 'opus', name: exactClaude('opus', 'Opus') } : { id: 'sonnet', provider: 'claude', model: 'sonnet', name: exactClaude('sonnet', 'Sonnet') };
}

export function recommendWorker(run, { ready = () => true } = {}) {
  const usable = (provider) => (run?.allowedProviders || []).includes(provider) && ready(provider);
  if (usable('claude')) {
    const exact = exactClaude;
    const { tier, signals } = recommendExecutionModel({ directive_body: run?.synthesis?.do_first || '' });
    if (tier !== 'flagship') {
      return { id: 'sonnet', provider: 'claude', model: 'sonnet', name: exact('sonnet', 'Sonnet'), reason: 'This is one clear job, so a cheaper model can handle it.' };
    }
    const why = PLAIN_RISKS[signals.highRiskReasons[0]] || 'it touches many files';
    return { id: 'opus', provider: 'claude', model: 'opus', name: exact('opus', 'Opus'), reason: `Worth the stronger model: ${why}.` };
  }
  if (usable('codex')) {
    return { id: 'codex', provider: 'codex', model: '', name: 'Codex', reason: "Claude can't take this one right now." };
  }
  return null;
}

export async function generateDirective({
  runId,
  constraints = [],
  targetExecutor = '',
  workspacePath = '',
  taskId = '',
  taskProviderCeiling = null,
  protectedPaths = [],
  failedVerifyCount = 0,
  readyProviders = null,
  verifyStats = null,
  allowRedact = false,
  step = '', // the step in the words its owner gave it
  runsDir = getDefaultRunsDir(),
  customCallers = null,
}) {
  const run = loadSavedRun(runId, { runsDir, workspacePath });
  if (step && run.synthesis) run.synthesis = { ...run.synthesis, do_first: step };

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
  const designGuide = designGuideFor(run.question, run.synthesis?.do_first);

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
    const timer = setTimeout(() => ctrl.abort(), COMPARE_TIME_MS);
    try {
      const res = await callAuthorizedSynthesizer(
        payload,
        withGuide(DIRECTIVE_SYSTEM_PROMPT, designGuide, run.lens, 'combining'),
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
  if (designGuide) directive.design_guide = designGuide; // whoever does the work reads it as well
  directive.execution_recommendation = recommendExecutionModel(directive, {
    synthesis: run.synthesis,
    against: againstStep(run),
    protectedPaths,
    failedVerifyCount,
    readyProviders,
    verifyStats,
    certaintyBand: run.decisionBrief?.certainty?.band || '',
  });

  const execRec = directive.execution_recommendation;
  const mdLines = [
    `### Council Directive — \`${directive.directive_type.toUpperCase()}\``,
    `*From run \`${runId}\` | Executor: **${safeExecutor || directive.recommended_executor}** | Authored via ${authoredBy}*`,
    '',
    `> ${directive.rationale}`,
    '',
    `- **Recommended execution model:** **${execRec.label}** (${execRec.models.join(' · ')}) — ${execRec.reason} *${execRec.supervision}*`,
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
    ...(designGuide ? ['', designGuide] : []),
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
  // The verifier is never told the F-numbers, so any it writes are invented and could hide a real one
  const independentConcerns = (rawReport?.independent_concerns || []).map(({ id, ...c }) => (id && !/^F-\d+$/i.test(id) ? { id, ...c } : c));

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
  for (const hf of highFindings) {
    const told = independentConcerns.findIndex((c) => c.reviewer === hf.reviewer && saysAll(c.concern, hf.issue));
    if (told >= 0) independentConcerns[told] = { ...independentConcerns[told], id: hf.id };
    else {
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
    const timer = setTimeout(() => ctrl.abort(), COMPARE_TIME_MS);
    try {
      const res = await callAuthorizedSynthesizer(
        payload,
        VERIFIER_SYSTEM_PROMPT,
        allowedProviders,
        ctrl.signal,
        customCallers,
        results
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
