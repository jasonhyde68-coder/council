import fs from 'node:fs';
import path from 'node:path';
import { estimateRunCost } from './usage.mjs';
import { fanOutBlind } from './providers.mjs';
import { loadSavedRun, synthesizeAndSave } from './synthesizer.mjs';

const ANON_LABELS = ['Reviewer A', 'Reviewer B', 'Reviewer C', 'Reviewer D', 'Reviewer E', 'Reviewer F', 'Reviewer G'];

/**
 * Prepares an anonymized, bounded Round-2 Reconvene preview without making any model calls.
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
  const nameToAnon = new Map();
  results.forEach((r, idx) => {
    const anon = ANON_LABELS[idx] || `Reviewer ${idx + 1}`;
    const rawName = String(r.seatLabel || r.provider || '').trim();
    if (rawName) nameToAnon.set(rawName.toLowerCase(), anon);
    if (r.provider) nameToAnon.set(String(r.provider).toLowerCase(), anon);
  });

  const anonymize = (text) => {
    let out = String(text || '');
    for (const [real, anon] of nameToAnon.entries()) {
      const escaped = real.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), anon);
    }
    return out;
  };

  const lines = [
    'ROUND-2 RECONVENING BRIEF (INFLUENCED DELIBERATION — BLIND ROUND 1 PRESERVED):',
    `Original question: ${run.question || ''}`,
    '',
    'Anonymized Round-1 disagreements:',
    ...(conflicts.length
      ? conflicts.map((c) => `- ${anonymize(c.topic || 'Split')}: ${anonymize(c.settle_check || c.how_to_settle || '')}`)
      : ['- (none)']),
    '',
    'Anonymized Round-1 unique catches:',
    ...(onlyOne.length
      ? onlyOne.map((o) => `- [${nameToAnon.get(String(o.reviewer || '').toLowerCase()) || 'A reviewer'}] ${anonymize(o.point || '')}`)
      : ['- (none)']),
    '',
    'State clearly: (1) whether you keep or change your Round-1 position and why, (2) any unresolved dissent, and (3) the single smallest concrete check to settle it.',
  ];

  const allowedProviders = Array.isArray(run.allowedProviders) && run.allowedProviders.length > 0
    ? [...run.allowedProviders]
    : [...new Set(results.map((r) => String(r.id || r.provider || '').toLowerCase()).filter(Boolean))];
  const seats = results.map((r, idx) => ({
    id: r.seatKey || r.id || `seat-${idx + 1}`,
    provider: String(r.id || r.provider || '').toLowerCase(),
    model: r.model || '',
    roleLens: r.roleLens || 'neutral',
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
    anonymizedBrief: lines.join('\n'),
    conflictCount: conflicts.length,
    uniqueCatchCount: onlyOne.length,
    disclosure: 'Round 2 shares anonymized Round-1 findings. Influenced agreement is NEVER counted as independent blind consensus.',
  };
}

/**
 * Executes a bounded Round-2 Reconvene only after explicit user approval.
 * Preserves blind Round-1 originals and tags the saved run as influencedRound: 2.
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

  const saved = await synthesizeAndSave({
    safeQuestion: `Reconvene (Round 2) on: ${parent.question || runId}`,
    manifest: {
      includedFiles: [],
      diffHunks: 0,
      ...(parent.manifest || {}),
      estimatedTokens: Number(parent.manifest?.estimatedTokens) || Math.ceil(preview.anonymizedBrief.length / 4),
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

  // Stamp influencedRound metadata onto saved run.json while keeping Round 1 untouched
  const targetDir = runsDir || path.dirname(path.dirname(saved.runFile || ''));
  const runJsonPath = saved.runFile || (targetDir ? path.join(targetDir, saved.runId, 'run.json') : '');
  if (runJsonPath && fs.existsSync(runJsonPath)) {
    try {
      const rec = JSON.parse(fs.readFileSync(runJsonPath, 'utf8'));
      rec.influencedRound = 2;
      rec.independentConsensus = false;
      rec.blindOriginalsRunId = parent.runId;
      rec.integrityNotes = [
        ...(Array.isArray(rec.integrityNotes) ? rec.integrityNotes : []),
        'Round-2 Reconvene (influenced deliberation — not independent blind consensus; Round-1 blind originals preserved in parent run).',
      ];
      fs.writeFileSync(runJsonPath, JSON.stringify(rec, null, 2));
    } catch {
      // non-fatal
    }
  }

  return {
    ...saved,
    influencedRound: 2,
    independentConsensus: false,
    blindOriginalsRunId: parent.runId,
    results: fan.results,
    failures: fan.failures,
  };
}
