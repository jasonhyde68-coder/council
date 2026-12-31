import fs from 'node:fs';
import path from 'node:path';
import { designGuideFor, withGuide } from './design-taste.mjs';
import { askCost, buildSeatSystemPrompt, fanOutBlind, reviewWithoutProject } from './providers.mjs';
import { isExcludedPath, loadCouncilIgnore, scanSecrets } from './context.mjs';
import { writeJsonAtomic } from './workspace.mjs';
import { againstStep, explainMiss, isSerious, keepSerious, loadSavedRun, renderDecisionBrief, restoreLabels, synthesizeAndSave } from './synthesizer.mjs';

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
  // Short, but no serious warning is left out: the ones Council put back stand at the end of the list
  const found = keepSerious(Array.isArray(syn.only_one) ? syn.only_one : [], 5);
  const shared = keepSerious(Array.isArray(syn.agree) ? syn.agree : [], 5)
    .map((a) => ({ point: anonymize(a?.point || ''), serious: isSerious(a) }))
    .filter((a) => a.point);
  const settled = shared.map((a) => a.point);

  const clashes = (Array.isArray(syn.conflicts) ? syn.conflicts : []).map((c) => ({
    topic: anonymize(c?.topic || 'Split'),
    positions: (Array.isArray(c?.positions) ? c.positions : []).map((p) => ({
      reviewer: nameToAnon.get(String(p?.reviewer || '').toLowerCase()) || anonymize(p?.reviewer || 'Reviewer'),
      stance: anonymize(p?.stance || p?.position || ''),
    })),
    settleCheck: anonymize(c?.settle_check || c?.how_to_settle || ''),
  }));

  const uniqueCatches = found
    .map((o) => ({
      reviewer: nameToAnon.get(String(o?.reviewer || '').toLowerCase()) || 'A reviewer',
      severity: String(o?.severity || 'medium').toLowerCase(),
      point: anonymize(o?.point || ''),
      ...(o?.putBack ? { putBack: true } : {}),
    }))
    .filter((o) => o.point);

  // Looked up in the original wording: hiding names first could break a path like src/codex.mjs:40
  const sliceSourceTexts = [
    ...(Array.isArray(syn.conflicts) ? syn.conflicts : []).flatMap((c) => [
      c?.topic,
      c?.settle_check || c?.how_to_settle,
      ...(Array.isArray(c?.positions) ? c.positions : []).map((p) => p?.stance || p?.position),
    ]),
    ...found.map((o) => o?.point),
  ].map((t) => String(t || ''));
  const evidenceSlices = extractTargetedSlices(run?.workspacePath || '', sliceSourceTexts);

  return {
    version: 1,
    parentRunId: run?.runId || '',
    question: String(run?.question || ''),
    settled,
    settledSerious: shared.flatMap((a, i) => (a.serious ? [i] : [])),
    clashes,
    uniqueCatches,
    evidenceSlices,
    deltas: [],
    tokenStats: { blackboardTokens: 0, estimatedFullResendTokens: 0, savedPct: 0 },
  };
}

/** The points as members hear them in the second round, with what is serious marked as such. */
export function secondRoundLines({ settled = [], settledSerious = [], uniqueCatches = [] }) {
  const mark = (yes) => (yes ? ' (serious)' : '');
  const line = (o, yes) => `[${o.reviewer}] ${o.point}${mark(yes)}`;
  return {
    settled: settled.map((s, i) => s + mark(settledSerious.includes(i))),
    unique: uniqueCatches.filter((o) => !o.putBack).map((o) => line(o, o.severity === 'high')),
    putBack: uniqueCatches.filter((o) => o.putBack).map((o) => line(o)),
  };
}

/** What a reviewer mainly said, whichever field it used. */
const mainPoint = (parsed) => String(
  parsed?.conclusion || parsed?.summary || parsed?.verdict || (Array.isArray(parsed?.key_points) ? parsed.key_points[0] : '') || ''
);

/** One short line that is safe to send or show: no secrets, no markdown, cut at a word. */
function shortLine(text, max) {
  const s = scanSecrets(String(text || '').replace(/[`*]+/g, '').replace(/\s+/g, ' ').trim(), true).text;
  return s.length <= max ? s : `${s.slice(0, max).replace(/\s+\S*$/, '')}…`;
}

/** The name people see for each answer. Two answers never share one. */
function seatNames(results) {
  const base = results.map((r) => String(r.seatLabel || r.provider || r.id || 'Reviewer'));
  return base.map((name, idx) => {
    const same = base.filter((b) => b === name).length;
    return same > 1 ? `${name} #${base.slice(0, idx + 1).filter((b) => b === name).length}` : name;
  });
}

/**
 * The second round for someone who is not an engineer: who changed their mind and why, what is agreed, what is still open.
 * Whether a reviewer changed comes from its own reply, never from the write-up.
 */
export function plainSecondRound({ blackboard, synthesis, compared, missed = [] }) {
  const reasons = new Map((synthesis?.changed_minds || []).map((m) => [m.reviewer, m.why]));
  const deltas = blackboard.deltas || [];
  const minds = deltas.map((d) => ({
    reviewer: d.reviewer,
    change: { REVISED: 'changed', KEPT: 'kept' }[d.stance] || 'unclear',
    why: shortLine(reasons.get(d.reviewer) || String(d.summary || '').replace(/^\W*(?:keep|kept|revised?)\b\W*/i, ''), 260),
  }));
  const order = ['changed', 'kept', 'unclear'];
  const agreed = compared
    ? (synthesis.agree || []).map((a) => {
        const some = a.reviewers?.length > 1 && a.reviewers.length < deltas.length;
        return shortLine(a.point, 220) + (some ? ` (${a.reviewers.join(' and ')})` : '');
      })
    : blackboard.settled || [];
  return {
    minds: minds.sort((a, b) => order.indexOf(a.change) - order.indexOf(b.change)),
    agreed: agreed.filter(Boolean),
    open: (compared ? synthesis.conflicts || [] : blackboard.clashes || []).map((c) => shortLine(c.topic, 220)).filter(Boolean),
    compared,
    missed,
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
  const { settled, unique, putBack } = secondRoundLines(blackboard);

  const lines = [
    'ROUND-2 TABLE BLACKBOARD (INFLUENCED DELIBERATION — BLIND ROUND 1 PRESERVED):',
    `Original question: ${run.question || ''}`,
    '',
    ...(settled.length
      ? ['LOCKED / SETTLED FACTS (do not re-argue):', ...settled.map((s) => `- ${s}`), '']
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
    ...(unique.length ? unique.map((s) => `- ${s}`) : ['- (none)']),
    ...(putBack.length ? ['', 'SERIOUS, OTHERS MAY HAVE SAID IT TOO (anonymized):', ...putBack.map((s) => `- ${s}`)] : []),
    ...(blackboard.evidenceSlices.length
      ? [
          '',
          'TARGETED EVIDENCE SLICES (only disputed lines):',
          ...blackboard.evidenceSlices.map((s) => `--- ${s.file}:${s.startLine}-${s.endLine} ---\n${s.snippet}`),
        ]
      : []),
    '',
    'Answer in the JSON form from your instructions and keep it short. Put this in "verdict", in at most 3 sentences: (1) start with exactly "KEEP:" or "REVISE:" to say whether you keep or revise your Round-1 position, then why, (2) any unresolved dissent, and (3) the single smallest concrete check to settle it.',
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
  const names = seatNames(results);
  const keys = results.map((r, idx) => r.seatKey || `${r.id || 'seat'}-${idx + 1}`);
  const seats = results.map((r, idx) => ({
    id: r.seatKey || r.id || `seat-${idx + 1}`,
    seatId: keys.indexOf(keys[idx]) === idx ? keys[idx] : `${keys[idx]}-${idx + 1}`,
    label: names[idx],
    provider: String(r.id || r.provider || '').toLowerCase(),
    model: r.model || '',
    roleLens: r.roleLens || 'neutral',
    ...(r.reasoningEffort ? { reasoningEffort: r.reasoningEffort } : {}),
    ...(typeof r.temperature === 'number' ? { temperature: r.temperature } : {}),
  }));
  const lensTokens = run.lens ? Math.ceil(withGuide('', '', run.lens).length / 4) : 0;
  const est = askCost({ seats, packetTokens: (blackboard.tokenStats?.blackboardTokens || 0) + lensTokens });

  return {
    eligible: true,
    alreadyReconvened: false,
    parentRunId: run.runId,
    recipients: seats.map((s) => ({ provider: s.provider, model: s.model })),
    allowedProviders,
    seats,
    estimatedCostLabel: est.label,
    estimatedUsd: est.usd,
    estimate: est,
    anonymizedBrief: brief,
    // Sent only to the reviewer it belongs to: without it, nobody could tell which position is theirs to keep or change
    reminders: seats.map((s, idx) => ({
      seatId: s.seatId,
      name: names[idx],
      label: ANON_LABELS[idx] || `Reviewer ${idx + 1}`,
      said: shortLine(anonymize(mainPoint(results[idx].parsed)), 400),
    })),
    blackboard,
    conflictCount: conflicts.length,
    uniqueCatchCount: onlyOne.length,
    disclosure: 'Round 2 shares a compact anonymized Table Blackboard. Influenced agreement is NEVER counted as independent blind consensus.',
  };
}

/** A second-round answer in ordinary sentences instead of JSON. Only its KEEP or REVISE shows that it is an answer. */
export function readPlainReply(text) {
  const said = String(text || '').replace(/^[\s*_#>]+/, '').replace(/^(KEEP|REVISE)[*_]*\s*:[*_]*/i, (_, word) => `${word.toUpperCase()}:`).trim();
  if (!/^(?:KEEP|REVISE):\s*\S/.test(said)) return null;
  return { verdict: said, key_points: [], bugs_or_risks: [], missing_context: [], recommended_action: '', case_against: '' };
}

/** Shows the seats the others' points. Each one is also told which position was its own. */
function askSecondRound({ preview, parent, seats, customCallers, onProgress = null, stop = null }) {
  const own = new Map(preview.reminders.map((r) => [r.seatId, r]));
  return fanOutBlind(
    preview.anonymizedBrief,
    preview.allowedProviders,
    'quick',
    customCallers,
    seats,
    Math.min(2, seats.length),
    onProgress,
    [],
    (seat) => {
      const me = own.get(seat.seatKey);
      return `${withGuide((!parent.workspacePath || parent.workspacePath === '__general__') ? reviewWithoutProject(seat) : buildSeatSystemPrompt(undefined, seat.roleLens), designGuideFor(parent.question), parent.lens)}

SECOND ROUND: you now see the other reviewers' points, without their names. In Round 1 you were ${me.label}${me.said ? ` and your position was: "${me.said}"` : ''}.
Change your position only if another point is better supported, never just to agree.`;
    },
    readPlainReply,
    null,
    stop
  );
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
  detailLevel = 'technical',
  onProgress = null,
  onCompare = null,
  stop = null, // the person took it back while members were at it
}) {
  if (!approved) {
    throw new Error('Reconvene requires explicit user approval after reviewing recipients and estimated cost.');
  }
  const preview = prepareReconvenePreview({ runId, runsDir });
  if (!preview.eligible) {
    throw new Error(preview.reason || 'Run is not eligible for Reconvene.');
  }
  const parent = loadSavedRun(runId, runsDir ? { runsDir } : {});
  const fan = await askSecondRound({ preview, parent, seats: preview.seats, customCallers, onProgress, stop });
  if (fan.results.length === 0) {
    throw new Error(`Reconvene failed: ${fan.failures.map((f) => `${f.id}: ${f.error}`).join('; ')}`);
  }
  return saveSecondRound({ parent, preview, ...fan, runsDir, customCallers, detailLevel, onCompare });
}

/**
 * Asks one member who is missing from a second round, with the same points the others saw, and compares again.
 * Those points are put together anew from the first round, which is still on disk. Were they different now, nobody is asked.
 */
export async function askMissedInSecondRound({ run, missed, runsDir = undefined, customCallers = null, onProgress = null, detailLevel = 'plain' }) {
  let parent, preview;
  try {
    parent = loadSavedRun(run.parentRunId, runsDir ? { runsDir } : {});
    preview = prepareReconvenePreview({ runId: run.parentRunId, runsDir });
  } catch {
    return { notKept: true };
  }
  const seat = preview.seats?.find((s) => s.seatId === missed.seatKey);
  if (!seat || !run.blackboard) return { notKept: true };
  const names = Object.fromEntries(preview.reminders.map((r) => [r.label, r.name]));
  const { settled, clashes, uniqueCatches, evidenceSlices } = preview.blackboard;
  const same = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
  if (!same(evidenceSlices, run.blackboard.evidenceSlices)) return { changed: true };
  const points = restoreLabels({ settled, clashes, uniqueCatches }, names);
  if (!Object.keys(points).every((key) => same(points[key], run.blackboard[key]))) return { notKept: true };

  const fan = await askSecondRound({ preview, parent, seats: [seat], customCallers, onProgress });
  if (!fan.results.length) return { miss: { ...explainMiss({ ...fan.failures[0], label: missed.label || seat.label }), seatKey: missed.seatKey } };
  // The saved answers carry names by now. The comparison may not see those.
  const { anonymize } = anonymizeReviewers(parent.results || []);
  const hide = (val) => typeof val === 'string' ? anonymize(val)
    : Array.isArray(val) ? val.map(hide)
    : val && typeof val === 'object' ? Object.fromEntries(Object.entries(val).map(([k, v]) => [k, hide(v)]))
    : val;
  return {
    saved: await saveSecondRound({
      parent,
      preview,
      results: [...run.results.map((r) => ({ ...r, parsed: hide(r.parsed) })), ...fan.results],
      failures: run.failures.filter((f) => f !== missed),
      totalDurationMs: (run.totalDurationMs || 0) + fan.totalDurationMs,
      replaces: run.runId,
      runsDir,
      customCallers,
      detailLevel,
    }),
  };
}

/** Compares the second-round answers and saves them next to the first round, which stays as it was. */
async function saveSecondRound({ parent, preview, results, failures, totalDurationMs, replaces = '', runsDir, customCallers, detailLevel, onCompare = null }) {
  const own = new Map(preview.reminders.map((r) => [r.seatId, r]));
  // Models only ever see "Reviewer A". People see who that was.
  const names = Object.fromEntries(preview.reminders.map((r) => [r.label, r.name]));
  const { settled, clashes, uniqueCatches } = preview.blackboard;
  const blackboard = {
    ...preview.blackboard,
    ...restoreLabels({ settled, clashes, uniqueCatches }, names),
    deltas: results.map((r) => ({
      reviewer: r.seatLabel || r.provider || r.id || 'Reviewer',
      model: r.model || '',
      stance: classifyDeltaStance(r.parsed),
      summary: shortLine(restoreLabels(mainPoint(r.parsed) || 'Submitted Round-2 assessment.', names), 900),
      durationMs: r.durationMs || 0,
    })),
  };
  const before = [
    ...secondRoundLines(preview.blackboard).settled.map((s) => `- Agreed: ${s}`),
    ...clashes.map((c) => `- Disputed: ${c.topic}${c.positions.length ? ` (${c.positions.map((p) => `${p.reviewer}: ${p.stance}`).join(' vs ')})` : ''}`),
    ...uniqueCatches.map((o) => `- Raised by ${o.reviewer} alone: ${o.point}${o.severity === 'high' ? ' (serious)' : ''}`),
  ].join('\n');

  const saved = await synthesizeAndSave({
    onCompare,
    lens: parent.lens,
    safeQuestion: `Second round: ${parent.question || parent.runId}`,
    manifest: {
      includedFiles: [],
      diffHunks: 0,
      ...(parent.manifest || {}),
      estimatedTokens: preview.blackboard.tokenStats.blackboardTokens,
      reconveneOf: parent.runId,
      influencedRound: 2,
      independentConsensus: false,
    },
    results,
    failures,
    totalDurationMs,
    allowedProviders: preview.allowedProviders,
    workspacePath: parent.workspacePath || '',
    taskId: parent.taskId || '',
    workstreamId: parent.workstreamId || parent.taskId || '',
    sessionId: parent.sessionId || '',
    parentRunId: parent.runId,
    replaces,
    detailLevel,
    secondRound: { before: scanSecrets(before, true).text, labelOf: (r) => own.get(r.seatKey).label, names },
    runsDir,
    customCallers,
  });
  const missed = failures.map((f) => f.label || f.id);
  blackboard.plain = plainSecondRound({ blackboard, synthesis: saved.synthesis, compared: saved.decisionBrief.comparison === 'compared', missed });
  // Someone who was against the first step and is missing now has not come round to anything
  const notHeard = (againstStep(parent) || []).filter((name) => missed.includes(name));
  if (notHeard.length) blackboard.plain.notHeard = notHeard;

  // Stamp influencedRound + blackboard atomically onto saved run.json and blackboard.json
  const runJsonPath = path.join(saved.runDir, 'run.json');
  try {
    writeJsonAtomic(path.join(saved.runDir, 'blackboard.json'), blackboard);
  } catch {
    // non-fatal
  }
  if (fs.existsSync(runJsonPath)) {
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
      rec.decisionBrief = renderDecisionBrief(rec, 'founder'); // now that it is known who kept or changed their view
      saved.decisionBrief = rec.decisionBrief;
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
    results: results.map((r) => ({ ...r, parsed: restoreLabels(r.parsed, names) })),
    failures,
  };
}
