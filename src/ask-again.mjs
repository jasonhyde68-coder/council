import crypto from 'node:crypto';
import path from 'node:path';
import { buildContextPacket, scanSecrets } from './context.mjs';
import { readWork } from './do-work.mjs';
import { fanOutBlind, reviewWithoutProject } from './providers.mjs';
import { askMissedInSecondRound } from './reconvene.mjs';
import { comparisonState, explainMiss, getDefaultRunsDir, synthesizeAndSave } from './synthesizer.mjs';

const keyOf = (packet) => crypto.createHash('sha256').update(packet.text).digest('hex');

/** Saved with a review, so the very same question can be put to one member later. Never holds a secret. */
export function rememberAsk(packet, { contextSummary = '', diffMode = 'none', files = [], mode = 'quick' } = {}) {
  return { contextSummary: scanSecrets(contextSummary, true).text, diffMode, files, mode, key: keyOf(packet) };
}

/** The same question and code the others saw. Otherwise why not: the project changed, or Council no longer has all that was sent. */
function sameQuestion(run, repoPath) {
  const sent = run.manifest || {};
  if (sent.images?.length) return { notKept: true }; // screenshots are not kept
  const asked = run.asked || { mode: sent.maxTokens > 16000 ? 'deep' : 'quick' };
  const packet = buildContextPacket({ question: run.question || '', ...asked, repoPath, allowRedact: Boolean(sent.redacted) });
  if (packet.blocked) return { changed: true };
  // Reviews saved before Council remembered this: only a plain question is certain to be the same one
  const plain = !run.parentRunId && !sent.includedFiles?.length && (sent.diffMode || 'none') === 'none'
    && packet.manifest.estimatedTokens === sent.estimatedTokens;
  if (run.asked) return keyOf(packet) === run.asked.key ? { packet } : { changed: true };
  return plain ? { packet } : { notKept: true };
}

function labelFor(provider, results) {
  const name = provider[0].toUpperCase() + provider.slice(1);
  const taken = results.filter((r) => String(r.seatLabel || r.provider).startsWith(name)).length;
  return taken ? `${name} #${taken + 1}` : name;
}

const asking = new Set();

/**
 * Puts the question to one member who did not answer, to a stand-in, or to someone who joins later, without showing them the other answers.
 * Then compares all the answers again. The first review stays on disk; the new one takes its place in the list.
 */
export async function askAgain({
  run, seatKey, join = null, useInstead = '', repoPath, callers = null, onProgress = null, detailLevel = 'plain', runsDir = getDefaultRunsDir(),
}) {
  // Someone who was not there the first time: the same question, and nothing of what the others said
  const missed = join ? { id: join.provider, model: join.model, roleLens: join.roleLens, reasoningEffort: join.reasoningEffort } : (run.failures || []).find((f) => (f.seatKey || f.id) === seatKey);
  if (!missed) throw new Error('That member has already answered.');
  const work = readWork(run.runId, { runsDir });
  if (work && !work.canRetry) throw new Error('Work on this review has already started, so its answers stay as they are.');
  if (asking.has(run.runId)) throw new Error('Already asking. One moment.');
  // Answers that could not be compared must not push aside a review whose answers were
  const done = (saved) => ({ saved, notCompared: comparisonState(run) === 'compared' && saved.decisionBrief.comparison !== 'compared' });
  if (Number(run.influencedRound) === 2) {
    if (useInstead || join) throw new Error('Someone new has no first answer to keep or change, so nobody can stand in here.');
    asking.add(run.runId);
    try {
      const out = await askMissedInSecondRound({ run, missed, runsDir, customCallers: callers, onProgress, detailLevel });
      return out.saved ? done(out.saved) : out;
    } finally {
      asking.delete(run.runId);
    }
  }
  const { packet, ...why } = sameQuestion(run, repoPath);
  if (!packet) return why;

  const provider = String(useInstead || missed.id).toLowerCase();
  const seat = {
    seatId: join ? 'join-' + ((run.results || []).length + (run.failures || []).length + 1) : seatKey,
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
    const fan = await fanOutBlind(packet.text, [provider], mode, callers, [seat], 1, onProgress, [], isGeneral(run) ? reviewWithoutProject : null, null, run.lens);
    if (!fan.results.length) {
      return { miss: { ...explainMiss({ ...fan.failures[0], label: seat.label }), seatKey, useInstead } };
    }
    const saved = await synthesizeAndSave({
      lens: run.lens,
      safeQuestion: run.question,
      manifest: run.manifest,
      sentCode: packet.sentCode,
      results: [...(run.results || []), ...fan.results],
      failures: (run.failures || []).filter((f) => f !== missed),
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
    return done(saved);
  } finally {
    asking.delete(run.runId);
  }
}

export const isGeneral = (run) => !run.workspacePath || path.basename(run.workspacePath) === '__general__';
