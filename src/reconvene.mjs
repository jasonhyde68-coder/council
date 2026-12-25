import fs from 'node:fs';
import path from 'node:path';
import { estimateRunCost } from './usage.mjs';
import { fanOutBlind } from './providers.mjs';
import { isExcludedPath, loadCouncilIgnore, scanSecrets } from './context.mjs';
import { writeJsonAtomic } from './workspace.mjs';
import { loadSavedRun, synthesizeAndSave } from './synthesizer.mjs';

const ANON_LABELS = ['Reviewer A', 'Reviewer B', 'Reviewer C', 'Reviewer D', 'Reviewer E', 'Reviewer F', 'Reviewer G'];

const SOURCE_EXT = 'mjs|cjs|js|tsx|ts|jsx|py|go|rs|java|cs|css|html|json';

/**
 * Reads the few lines reviewers disagreed about. Same rules as the Round-1 packet: the real file must sit inside the
 * repo and not be excluded, and a file holding anything that looks like a secret is left out whole, because a short
 * excerpt can cut a key in half and hide it from the scan.
 */
function extractTargetedSlices(workspacePath, texts = [], maxSlices = 2, radius = 10) {
  if (!workspacePath || workspacePath === '__general__' || !fs.existsSync(workspacePath)) return [];
  const root = fs.realpathSync(path.resolve(workspacePath));
  const ignoreRules = loadCouncilIgnore(root);
  const allowed = (rel) => rel && !rel.startsWith('..') && !path.isAbsolute(rel) && !isExcludedPath(rel, ignoreRules);
  const re = new RegExp(`\\b([\\w./-]+\\.(?:${SOURCE_EXT})):(\\d{1,5})\\b`, 'g');
  const seen = new Set();
  const slices = [];
  for (const [, named, line] of texts.join('\n').matchAll(re)) {
    if (slices.length >= maxSlices) break;
    const lineNum = Number(line);
    const candidate = path.resolve(root, named);
    const key = `${candidate}:${lineNum}`;
    if (lineNum < 1 || seen.has(key)) continue;
    seen.add(key);
    if (!allowed(path.relative(root, candidate))) continue;
    try {
      const real = fs.realpathSync(candidate);
      const rel = path.relative(root, real);
      if (!allowed(rel) || !fs.statSync(real).isFile()) continue;
      const content = fs.readFileSync(real, 'utf8');
      if (scanSecrets(content).findings.length > 0) continue;
      const lines = content.split(/\r?\n/);
      const start = Math.max(0, lineNum - 1 - radius);
      const end = Math.min(lines.length, lineNum + radius);
      const snippet = lines
        .slice(start, end)
        .map((l, idx) => `${start + idx + 1}: ${l}`)
        .join('\n')
        .slice(0, 1400);
      if (snippet.trim()) {
        slices.push({ file: rel.replaceAll('\\', '/'), startLine: start + 1, endLine: end, snippet });
      }
    } catch {
      // skip missing or unreadable file
    }
  }
  return slices;
}

const POSITION = '(?:position|view|stance|verdict|conclusion|recommendation|answer|assessment|opinion|mind)';
const OWN_POSITION = `(?:my|our|the same)\\s+(?:[\\w-]+\\s+){0,3}?${POSITION}\\b`;
const KEEPS = new RegExp(
  `\\b(?:keep(?:ing)?|kept|maintain(?:ed|ing)?|stand(?:ing)? by|stick(?:ing)? (?:with|to)|hold(?:ing)?(?: to)?|reaffirm(?:ed|ing)?)\\s+${OWN_POSITION}` +
    `|\\bstill (?:believe|hold|stand by)\\b|\\b${POSITION}\\s+(?:(?:is|remains|stays)\\s+(?:unchanged|the same)|stands)\\b`,
  'gi'
);
const REVISES = new RegExp(
  `\\b(?:revis(?:e|ed|ing)|chang(?:e|ed|es|ing)|updat(?:e|ed|ing)|shift(?:ed|s|ing)?|switch(?:ed|ing)?|reconsider(?:ed|ing)?|withdraw(?:ing)?|withdrew|abandon(?:ed|ing)?|drop(?:ped|ping)?)\\s+${OWN_POSITION}` +
    '|\\bI (?:now )?concede\\b|\\bI was wrong\\b|\\bI now (?:agree|believe|think|favou?r|prefer)\\b',
  'gi'
);
const NEGATED = /(?:\b(?:not|no|never|cannot|without|nothing)|n't)(?:\s+(?!(?:and|but|so|or)\b)[\w-]+){0,5}\s*$/i;

/**
 * Whether a reviewer kept or revised its position. The brief asks for "KEEP:" or "REVISE:" first; without that, only
 * words about the reviewer's own position count ("the update path" says nothing). Mixed or unclear is WEIGHED IN.
 */
export function classifyDeltaStance(parsed = {}) {
  const points = Array.isArray(parsed?.key_points) ? parsed.key_points : [];
  for (const field of [parsed?.verdict, parsed?.conclusion, parsed?.summary, ...points]) {
    const text = String(field || '').replaceAll('’', "'").replace(/\bkeep\s*(?:\/|or)\s*revise\b\W*/gi, '').trim();
    const lead = text.match(/^[^A-Za-z]*(?:I\s+)?(KEEP|KEPT|REVISED?)\b/)
      || text.match(/^[^A-Za-z]*(keep|kept|revised?)(?:\s*[.:;,!—–]|\s+-\s|\s*$)/i);
    if (lead) return /^r/i.test(lead[1]) ? 'REVISED' : 'KEPT';

    const found = new Set();
    for (const clause of text.split(/[.;:!?\n]+/)) {
      for (const m of clause.matchAll(KEEPS)) found.add(NEGATED.test(clause.slice(0, m.index)) ? 'REVISED' : 'KEPT');
      for (const m of clause.matchAll(REVISES)) {
        if (NEGATED.test(clause.slice(0, m.index))) found.add('KEPT');
        else if (!/\b(?:if|unless|until|once)\b/i.test(clause)) found.add('REVISED'); // "I'd change my mind if…" is not a change
      }
    }
    if (found.size > 0) return found.size === 1 ? [...found][0] : 'WEIGHED IN';
  }
  return 'WEIGHED IN';
}

/**
 * Gives each seat an anonymous label and hides every name it goes by. A name two seats share can't point at one of
 * them, so it becomes "a reviewer". File paths stay readable: src/claude.mjs is a file, not a reviewer.
 */
function anonymizeReviewers(results) {
  const nameToAnon = new Map();
  results.forEach((r, idx) => {
    const anon = ANON_LABELS[idx] || `Reviewer ${idx + 1}`;
    const seat = String(r.seatLabel || r.provider || '');
    const withoutJob = seat.match(/^(.*#\d+)\s*\([^()]*\)$/)?.[1]; // "Claude #1 (architect)" is also "Claude #1"
    const names = [seat, withoutJob, r.provider, r.id].map((n) => String(n || '').trim().toLowerCase()).filter(Boolean);
    for (const name of new Set(names)) nameToAnon.set(name, nameToAnon.has(name) ? 'a reviewer' : anon);
  });
  if (nameToAnon.size === 0) return { nameToAnon, anonymize: (text) => String(text || '') };

  const names = [...nameToAnon.keys()]
    .sort((a, b) => b.length - a.length)
    .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(
    `[\\w./\\\\-]+\\.(?:${SOURCE_EXT})\\b|(?<![a-z0-9_])(${names.join('|')})(?:\\s+#\\d+)?(?![a-z0-9_])`,
    'gi'
  );
  const anonymize = (text) =>
    String(text || '').replace(re, (whole, name) => (name ? nameToAnon.get(name.toLowerCase()) : whole));
  return { nameToAnon, anonymize };
}

export function buildTableBlackboard(run, nameToAnon, anonymize) {
  const syn = run?.synthesis || {};
  const settled = (Array.isArray(syn.agree) ? syn.agree : [])
    .slice(0, 5)
    .map((a) => anonymize(a?.point || ''))
    .filter(Boolean);

  const clashes = (Array.isArray(syn.conflicts) ? syn.conflicts : []).map((c) => ({
    topic: anonymize(c?.topic || 'Split'),
    positions: (Array.isArray(c?.positions) ? c.positions : []).map((p) => ({
      reviewer: nameToAnon.get(String(p?.reviewer || '').toLowerCase()) || anonymize(p?.reviewer || 'Reviewer'),
      stance: anonymize(p?.stance || p?.position || ''),
    })),
    settleCheck: anonymize(c?.settle_check || c?.how_to_settle || ''),
  }));

  const uniqueCatches = (Array.isArray(syn.only_one) ? syn.only_one : [])
    .slice(0, 5)
    .map((o) => ({
      reviewer: nameToAnon.get(String(o?.reviewer || '').toLowerCase()) || 'A reviewer',
      severity: String(o?.severity || 'medium').toLowerCase(),
      point: anonymize(o?.point || ''),
    }))
    .filter((o) => o.point);

  // Looked up in the original wording: hiding names first could break a path like src/codex.mjs:40
  const sliceSourceTexts = [
    ...(Array.isArray(syn.conflicts) ? syn.conflicts : []).flatMap((c) => [
      c?.topic,
      c?.settle_check || c?.how_to_settle,
      ...(Array.isArray(c?.positions) ? c.positions : []).map((p) => p?.stance || p?.position),
    ]),
    ...(Array.isArray(syn.only_one) ? syn.only_one : []).slice(0, 5).map((o) => o?.point),
  ].map((t) => String(t || ''));
  const evidenceSlices = extractTargetedSlices(run?.workspacePath || '', sliceSourceTexts);

  return {
    version: 1,
    parentRunId: run?.runId || '',
    question: String(run?.question || ''),
    settled,
    clashes,
    uniqueCatches,
    evidenceSlices,
    deltas: [],
    tokenStats: { blackboardTokens: 0, estimatedFullResendTokens: 0, savedPct: 0 },
  };
}

/**
 * Prepares an anonymized, bounded Round-2 Reconvene preview using a compact Shared Table Blackboard.
 * Never counts Round 2 as independent consensus and never expands Round 1's allowedProviders ceiling.
 */
export function prepareReconvenePreview({ runId, runsDir = undefined }) {
  const run = loadSavedRun(runId, runsDir ? { runsDir } : {});
  if (run.influencedRound && run.influencedRound >= 2) {
    return {
      eligible: false,
      alreadyReconvened: true,
      reason: 'This review is already a Round-2 Reconvene. Reconvene is strictly bounded to one optional second round.',
      recipients: [],
      estimatedCostLabel: '$0.00',
    };
  }
  const conflicts = Array.isArray(run.synthesis?.conflicts) ? run.synthesis.conflicts : [];
  const onlyOne = Array.isArray(run.synthesis?.only_one) ? run.synthesis.only_one : [];
  if (conflicts.length === 0 && onlyOne.length === 0) {
    return {
      eligible: false,
      alreadyReconvened: false,
      reason: 'No consequential disagreements or unique catches require a second round.',
      recipients: [],
      estimatedCostLabel: '$0.00',
    };
  }

  const results = Array.isArray(run.results) ? run.results : [];
  const { nameToAnon, anonymize } = anonymizeReviewers(results);
  const blackboard = buildTableBlackboard(run, nameToAnon, anonymize);

  const lines = [
    'ROUND-2 TABLE BLACKBOARD (INFLUENCED DELIBERATION — BLIND ROUND 1 PRESERVED):',
    `Original question: ${run.question || ''}`,
    '',
    ...(blackboard.settled.length
      ? ['LOCKED / SETTLED FACTS (do not re-argue):', ...blackboard.settled.map((s) => `- ${s}`), '']
      : []),
    'OPEN CLASHES (anonymized):',
    ...(blackboard.clashes.length
      ? blackboard.clashes.map((c) => {
          const posStr = c.positions.length
            ? c.positions.map((p) => `${p.reviewer}: ${p.stance}`).join(' vs ')
            : '';
          return `- ${c.topic}${posStr ? ` (${posStr})` : ''}${c.settleCheck ? ` — Check: ${c.settleCheck}` : ''}`;
        })
      : ['- (none)']),
    '',
    'UNIQUE CATCHES (anonymized):',
    ...(blackboard.uniqueCatches.length
      ? blackboard.uniqueCatches.map((o) => `- [${o.reviewer}] ${o.point}`)
      : ['- (none)']),
    ...(blackboard.evidenceSlices.length
      ? [
          '',
          'TARGETED EVIDENCE SLICES (only disputed lines):',
          ...blackboard.evidenceSlices.map((s) => `--- ${s.file}:${s.startLine}-${s.endLine} ---\n${s.snippet}`),
        ]
      : []),
    '',
    'Respond concisely (max 3 sentences): (1) start your verdict with exactly "KEEP:" or "REVISE:" to say whether you keep or revise your Round-1 position, then why, (2) any unresolved dissent, and (3) the single smallest concrete check to settle it.',
  ];

  // Last gate: whatever was put together above, nothing that looks like a secret is sent
  const brief = scanSecrets(lines.join('\n'), true).text;
  const blackboardTokens = Math.max(1, Math.ceil(brief.length / 4));
  const round1ProseTokens = Math.ceil(JSON.stringify(results.map((r) => r.parsed || {})).length / 4);
  const fullResendTokens = Math.max(
    blackboardTokens,
    Number(run.manifest?.estimatedTokens || 0) + round1ProseTokens
  );
  const savedPct = fullResendTokens > blackboardTokens
    ? Math.max(0, Math.min(95, Math.round(((fullResendTokens - blackboardTokens) / fullResendTokens) * 100)))
    : 0;
  blackboard.tokenStats = {
    blackboardTokens,
    estimatedFullResendTokens: fullResendTokens,
    savedPct,
  };

  const allowedProviders = Array.isArray(run.allowedProviders) && run.allowedProviders.length > 0
    ? [...run.allowedProviders]
    : [...new Set(results.map((r) => String(r.id || r.provider || '').toLowerCase()).filter(Boolean))];
  const seats = results.map((r, idx) => ({
    id: r.seatKey || r.id || `seat-${idx + 1}`,
    provider: String(r.id || r.provider || '').toLowerCase(),
    model: r.model || '',
    roleLens: r.roleLens || 'neutral',
    ...(r.reasoningEffort ? { reasoningEffort: r.reasoningEffort } : {}),
    ...(typeof r.temperature === 'number' ? { temperature: r.temperature } : {}),
  }));
  const est = estimateRunCost(seats);

  return {
    eligible: true,
    alreadyReconvened: false,
    parentRunId: run.runId,
    recipients: seats.map((s) => ({ provider: s.provider, model: s.model })),
    allowedProviders,
    seats,
    estimatedCostLabel: est.label,
    estimatedUsd: est.estimatedUsd,
    anonymizedBrief: brief,
    blackboard,
    conflictCount: conflicts.length,
    uniqueCatchCount: onlyOne.length,
    disclosure: 'Round 2 shares a compact anonymized Table Blackboard. Influenced agreement is NEVER counted as independent blind consensus.',
  };
}

/**
 * Executes a bounded Round-2 Reconvene on the Table Blackboard after explicit user approval.
 * Preserves blind Round-1 originals, records live deltas on blackboard.json, and tags influencedRound: 2.
 */
export async function executeReconvene({
  runId,
  approved = false,
  runsDir = undefined,
  customCallers = null,
}) {
  if (!approved) {
    throw new Error('Reconvene requires explicit user approval after reviewing recipients and estimated cost.');
  }
  const preview = prepareReconvenePreview({ runId, runsDir });
  if (!preview.eligible) {
    throw new Error(preview.reason || 'Run is not eligible for Reconvene.');
  }
  const parent = loadSavedRun(runId, runsDir ? { runsDir } : {});
  const fan = await fanOutBlind(
    preview.anonymizedBrief,
    preview.allowedProviders,
    'quick',
    customCallers,
    preview.seats,
    Math.min(2, preview.seats.length)
  );
  if (fan.results.length === 0) {
    throw new Error(`Reconvene failed: ${fan.failures.map((f) => `${f.id}: ${f.error}`).join('; ')}`);
  }

  const blackboard = {
    ...preview.blackboard,
    deltas: fan.results.map((r) => ({
      reviewer: r.seatLabel || r.provider || r.id || 'Reviewer',
      model: r.model || '',
      stance: classifyDeltaStance(r.parsed),
      summary: String(
        r.parsed?.conclusion ||
        r.parsed?.summary ||
        r.parsed?.verdict ||
        (Array.isArray(r.parsed?.key_points) ? r.parsed.key_points[0] : '') ||
        'Submitted Round-2 assessment.'
      ).slice(0, 280),
      durationMs: r.durationMs || 0,
    })),
  };

  const saved = await synthesizeAndSave({
    safeQuestion: `Reconvene (Round 2) on: ${parent.question || runId}`,
    manifest: {
      includedFiles: [],
      diffHunks: 0,
      ...(parent.manifest || {}),
      estimatedTokens: preview.blackboard.tokenStats.blackboardTokens,
      reconveneOf: parent.runId,
      influencedRound: 2,
      independentConsensus: false,
    },
    results: fan.results,
    failures: fan.failures,
    totalDurationMs: fan.totalDurationMs,
    allowedProviders: preview.allowedProviders,
    workspacePath: parent.workspacePath || '',
    taskId: parent.taskId || '',
    workstreamId: parent.workstreamId || parent.taskId || '',
    sessionId: parent.sessionId || '',
    parentRunId: parent.runId,
    runsDir,
    customCallers,
  });

  // Stamp influencedRound + blackboard atomically onto saved run.json and blackboard.json
  const targetDir = runsDir || path.dirname(path.dirname(saved.runFile || ''));
  const runDir = targetDir ? path.join(targetDir, saved.runId) : '';
  const runJsonPath = saved.runFile || (runDir ? path.join(runDir, 'run.json') : '');
  if (runDir && fs.existsSync(runDir)) {
    try {
      writeJsonAtomic(path.join(runDir, 'blackboard.json'), blackboard);
    } catch {
      // non-fatal
    }
  }
  if (runJsonPath && fs.existsSync(runJsonPath)) {
    try {
      const rec = JSON.parse(fs.readFileSync(runJsonPath, 'utf8'));
      rec.influencedRound = 2;
      rec.independentConsensus = false;
      rec.blindOriginalsRunId = parent.runId;
      rec.blackboard = blackboard;
      rec.integrityNotes = [
        ...(Array.isArray(rec.integrityNotes) ? rec.integrityNotes : []),
        'Round-2 Reconvene via Table Blackboard (influenced deliberation — not independent blind consensus; Round-1 blind originals preserved in parent run).',
      ];
      writeJsonAtomic(runJsonPath, rec);
    } catch {
      // non-fatal
    }
  }

  return {
    ...saved,
    influencedRound: 2,
    independentConsensus: false,
    blindOriginalsRunId: parent.runId,
    blackboard,
    results: fan.results,
    failures: fan.failures,
  };
}
