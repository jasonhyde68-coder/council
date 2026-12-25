import crypto from 'node:crypto';
import path from 'node:path';
import { buildContextPacket, scanSecrets } from './context.mjs';
import { readWork } from './do-work.mjs';
import { fanOutBlind } from './providers.mjs';
import { comparisonState, explainMiss, getDefaultRunsDir, synthesizeAndSave } from './synthesizer.mjs';

const keyOf = (packet) => crypto.createHash('sha256').update(packet.text).digest('hex');

/** Saved with a review, so the very same question can be put to one member later. Never holds a secret. */
export function rememberAsk(packet, { contextSummary = '', diffMode = 'none', files = [], mode = 'quick' } = {}) {
  return { contextSummary: scanSecrets(contextSummary, true).text, diffMode, files, mode, key: keyOf(packet) };
}

/** The same question and code the others saw, or null when that can no longer be put together. */
function sameQuestion(run, repoPath) {
  const sent = run.manifest || {};
  if (sent.images?.length) return null; // screenshots are not kept
  const asked = run.asked || { mode: sent.maxTokens > 16000 ? 'deep' : 'quick' };
  const packet = buildContextPacket({ question: run.question || '', ...asked, repoPath, allowRedact: Boolean(sent.redacted) });
  if (packet.blocked) return null;
  // Reviews saved before Council remembered this: only a plain question is certain to be the same one
  const plain = !run.parentRunId && !sent.includedFiles?.length && (sent.diffMode || 'none') === 'none'
    && packet.manifest.estimatedTokens === sent.estimatedTokens;
  return (run.asked ? keyOf(packet) === run.asked.key : plain) ? packet : null;
}

function labelFor(provider, results) {
  const name = provider[0].toUpperCase() + provider.slice(1);
  const taken = results.filter((r) => String(r.seatLabel || r.provider).startsWith(name)).length;
  return taken ? `${name} #${taken + 1}` : name;
}

const asking = new Set();

/**
 * Puts the question to one member who did not answer, or to a stand-in, without showing them the other answers.
 * Then compares all the answers again. The first review stays on disk; the new one takes its place in the list.
 */
export async function askAgain({
  run, seatKey, useInstead = '', repoPath, callers = null, onProgress = null, detailLevel = 'plain', runsDir = getDefaultRunsDir(),
}) {
  const missed = (run.failures || []).find((f) => (f.seatKey || f.id) === seatKey);
  if (!missed) throw new Error('That member has already answered.');
  const work = readWork(run.runId, { runsDir });
  if (work && !work.canRetry) throw new Error('Work on this review has already started, so its answers stay as they are.');
  if (asking.has(run.runId)) throw new Error('Already asking. One moment.');
  const packet = sameQuestion(run, repoPath);
  if (!packet) return { changed: true };

  const provider = String(useInstead || missed.id).toLowerCase();
  const seat = {
    seatId: seatKey,
    provider,
    model: useInstead ? undefined : missed.model,
    label: useInstead ? labelFor(provider, run.results || []) : missed.label || labelFor(provider, run.results || []),
    roleLens: missed.roleLens,
    reasoningEffort: missed.reasoningEffort,
    temperature: missed.temperature,
  };
  asking.add(run.runId);
  try {
    const mode = run.asked?.mode || 'quick';
    const fan = await fanOutBlind(packet.text, [provider], mode, callers, [seat], 1, onProgress);
    if (!fan.results.length) {
      return { miss: { ...explainMiss({ ...fan.failures[0], label: seat.label }), seatKey, useInstead } };
    }
    const saved = await synthesizeAndSave({
      safeQuestion: run.question,
      manifest: run.manifest,
      sentCode: packet.sentCode,
      results: [...(run.results || []), ...fan.results],
      failures: run.failures.filter((f) => f !== missed),
      totalDurationMs: (run.totalDurationMs || 0) + fan.totalDurationMs,
      allowedProviders: [...new Set([...(run.allowedProviders || []), provider])],
      workspacePath: run.workspacePath || '',
      taskId: run.taskId || '',
      workstreamId: run.workstreamId || '',
      sessionId: run.sessionId || '',
      parentRunId: run.parentRunId || '',
      asked: run.asked,
      replaces: run.runId,
      detailLevel,
      runsDir,
      customCallers: callers,
    });
    // Answers that could not be compared must not push aside a review whose answers were
    return { saved, notCompared: comparisonState(run) === 'compared' && saved.decisionBrief.comparison !== 'compared' };
  } finally {
    asking.delete(run.runId);
  }
}

export const isGeneral = (run) => !run.workspacePath || path.basename(run.workspacePath) === '__general__';
