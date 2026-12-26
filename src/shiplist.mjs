import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  captureGeneralSnapshot,
  captureRepoSnapshot,
  getCouncilHome,
  getWorkspaceStateDir,
  resumeWorkspaceTask,
  writeJsonAtomic,
} from './workspace.mjs';

export const SHIPLIST_STAGES = ['observed', 'proposed', 'authorized', 'performed', 'verified', 'dropped'];
export const IDEA_ACTIONS = ['explore', 'promote', 'combine', 'defer', 'dismiss', 'restore'];

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function shiplistFile(repoPath, councilHome = getCouncilHome(), scope = 'repo') {
  return path.join(getWorkspaceStateDir(repoPath, councilHome, scope), 'shiplist.json');
}

function ideasFile(repoPath, councilHome = getCouncilHome(), scope = 'repo') {
  return path.join(getWorkspaceStateDir(repoPath, councilHome, scope), 'ideas.json');
}

/**
 * Loads the durable Shiplist for a workspace/scope without inventing completion percentages.
 */
export function loadShiplist(repoPath, councilHome = getCouncilHome(), scope = 'repo') {
  const file = shiplistFile(repoPath, councilHome, scope);
  const raw = readJsonSafe(file, null);
  if (raw && Array.isArray(raw.items)) return raw;
  return {
    schemaVersion: '1.0',
    workspacePath: scope === 'general' ? '__general__' : repoPath,
    revision: 0,
    items: [],
    updatedAt: null,
  };
}

/**
 * Adds or updates a durable Shiplist objective/item.
 * Never overwrites originalIntent unless explicitly confirmed via allowIntentChange.
 * Only evidence closes an item (stage === 'verified' requires non-empty evidence).
 */
export function upsertShiplistItem({
  repoPath = '',
  scope = 'repo',
  id = '',
  title = '',
  originalIntent = '',
  acceptanceCriteria = [],
  constraints = [],
  owner = '',
  stage = undefined,
  evidence = [],
  blockers = [],
  nextAction = '',
  sessionTitle = '',
  aliases = [],
  allowIntentChange = false,
  councilHome = getCouncilHome(),
}) {
  if (stage !== undefined && !SHIPLIST_STAGES.includes(stage)) {
    throw new Error(`Invalid shiplist stage "${stage}". Expected one of: ${SHIPLIST_STAGES.join(', ')}.`);
  }
  const store = loadShiplist(repoPath, councilHome, scope);
  const now = new Date().toISOString();
  const idx = id ? store.items.findIndex((it) => it.id === id) : -1;

  if (idx >= 0) {
    const prev = store.items[idx];
    const nextStage = stage ?? prev.stage ?? 'observed';
    const mergedEvidence = [...new Set([...(prev.evidence || []), ...evidence.filter(Boolean)])];
    if (nextStage === 'verified' && mergedEvidence.length === 0) {
      throw new Error(`Cannot mark shiplist item "${prev.id}" verified without recorded evidence.`);
    }
    const stageHistory = Array.isArray(prev.stageHistory) ? [...prev.stageHistory] : [{ stage: prev.stage || 'observed', at: prev.createdAt || now }];
    if (nextStage !== prev.stage) stageHistory.push({ stage: nextStage, at: now });
    const next = {
      ...prev,
      title: title || prev.title,
      originalIntent: allowIntentChange && originalIntent ? originalIntent : prev.originalIntent,
      acceptanceCriteria: acceptanceCriteria.length ? acceptanceCriteria : prev.acceptanceCriteria,
      constraints: [...new Set([...(prev.constraints || []), ...constraints.filter(Boolean)])],
      owner: owner || prev.owner,
      stage: nextStage,
      stageHistory,
      revisions: Array.isArray(prev.revisions) ? prev.revisions : [],
      chatIds: Array.isArray(prev.chatIds) ? prev.chatIds : [],
      runIds: Array.isArray(prev.runIds) ? prev.runIds : [],
      ideaIds: Array.isArray(prev.ideaIds) ? prev.ideaIds : [],
      work: prev.work ?? null,
      checkIn: prev.checkIn ?? null,
      evidence: mergedEvidence,
      blockers: Array.isArray(blockers) ? blockers : prev.blockers,
      nextAction: nextAction || prev.nextAction,
      sessionTitle: sessionTitle || prev.sessionTitle || '',
      aliases: [...new Set([...(prev.aliases || []), ...aliases.filter(Boolean)])],
      updatedAt: now,
    };
    store.items[idx] = next;
    store.revision += 1;
    store.updatedAt = now;
    writeJsonAtomic(shiplistFile(repoPath, councilHome, scope), store);
    return next;
  }

  const initialStage = stage ?? 'observed';
  if (!originalIntent && !title) {
    throw new Error('Creating a shiplist item requires an originalIntent or title.');
  }
  if (initialStage === 'verified' && evidence.filter(Boolean).length === 0) {
    throw new Error('Cannot create a verified shiplist item without recorded evidence.');
  }

  const itemId = id || `ship-${crypto.randomBytes(3).toString('hex')}`;
  const item = {
    id: itemId,
    title: title || originalIntent.slice(0, 80),
    originalIntent: originalIntent || title,
    revisions: [],
    acceptanceCriteria: [...acceptanceCriteria],
    constraints: [...new Set(constraints.filter(Boolean))],
    owner: owner || 'unassigned',
    stage: initialStage,
    stageHistory: [{ stage: initialStage, at: now }],
    chatIds: [],
    runIds: [],
    ideaIds: [],
    work: null,
    checkIn: null,
    evidence: [...new Set(evidence.filter(Boolean))],
    blockers: [...blockers],
    nextAction: nextAction || '',
    sessionTitle: sessionTitle || '',
    aliases: [...new Set(aliases.filter(Boolean))],
    createdAt: now,
    updatedAt: now,
  };
  store.items.push(item);
  store.revision += 1;
  store.updatedAt = now;
  writeJsonAtomic(shiplistFile(repoPath, councilHome, scope), store);
  return item;
}

/**
 * Explicitly links a chat, Council run, idea, revision, or kept work to a goal without touching originalIntent.
 * Never fuzzy-matches by wording: callers pass explicit IDs when one action starts from another.
 */
export function linkIdeaArtifact({
  repoPath = '',
  scope = 'repo',
  goalId,
  chatId = '',
  runId = '',
  ideaId = '',
  revision = '',
  stage = undefined,
  note = '',
  work = undefined,
  nextAction = '',
  councilHome = getCouncilHome(),
}) {
  if (!goalId) throw new Error('goalId is required to link an artifact.');
  if (stage !== undefined && !SHIPLIST_STAGES.includes(stage)) {
    throw new Error(`Invalid shiplist stage "${stage}".`);
  }
  const store = loadShiplist(repoPath, councilHome, scope);
  const idx = store.items.findIndex((it) => it.id === goalId);
  if (idx < 0) throw new Error(`Goal "${goalId}" not found.`);
  const prev = store.items[idx];
  const now = new Date().toISOString();
  const nextStage = stage ?? prev.stage ?? 'observed';
  if (stage === 'verified' && !(prev.evidence || []).length) {
    throw new Error(`Cannot mark shiplist item "${prev.id}" verified without recorded evidence.`);
  }
  const stageHistory = Array.isArray(prev.stageHistory) ? [...prev.stageHistory] : [{ stage: prev.stage || 'observed', at: prev.createdAt || now }];
  if (nextStage !== prev.stage || note) {
    stageHistory.push({ stage: nextStage, at: now, ...(note ? { note: String(note).trim() } : {}) });
  }
  const revisions = Array.isArray(prev.revisions) ? [...prev.revisions] : [];
  const revText = String(revision || '').trim();
  const latestText = revisions.at(-1)?.text || prev.originalIntent || prev.title;
  if (revText && revText !== latestText) {
    revisions.push({ text: revText, at: now });
  }
  const next = {
    ...prev,
    stage: nextStage,
    stageHistory,
    revisions,
    chatIds: [...new Set([...(prev.chatIds || []), ...(chatId ? [chatId] : [])])],
    runIds: [...new Set([...(prev.runIds || []), ...(runId ? [runId] : [])])],
    ideaIds: [...new Set([...(prev.ideaIds || []), ...(ideaId ? [ideaId] : [])])],
    work: work !== undefined ? work : (prev.work ?? null),
    // Work that was kept anew can be asked about anew. What was said about the work before it stays in the history.
    checkIn: work?.keptAt && work.keptAt !== prev.work?.keptAt ? null : (prev.checkIn ?? null),
    nextAction: nextAction || prev.nextAction || '',
    updatedAt: now,
  };
  store.items[idx] = next;
  store.revision += 1;
  store.updatedAt = now;
  writeJsonAtomic(shiplistFile(repoPath, councilHome, scope), store);
  return next;
}

/**
 * Records the one-time post-ship check-in ("Did this do what you wanted?").
 * - "yes": marks verified with the user's own words as evidence (never claims Council proved it).
 * - "not_quite": returns to observed cleanly in stageHistory so the user can refine with Lead.
 * - "drop": marks dropped.
 * - dismissed: ignored, so it is never asked again about this work.
 * - askedIn: the visit it was shown in. It stays there for that visit, and a later one does not bring it back.
 */
export function recordIdeaCheckIn({
  repoPath = '',
  scope = 'repo',
  goalId,
  answer = '',
  note = '',
  dismissed = false,
  askedIn = '',
  councilHome = getCouncilHome(),
}) {
  if (!goalId) throw new Error('goalId is required for check-in.');
  const store = loadShiplist(repoPath, councilHome, scope);
  const idx = store.items.findIndex((it) => it.id === goalId);
  if (idx < 0) throw new Error(`Goal "${goalId}" not found.`);
  const prev = store.items[idx];
  const now = new Date().toISOString();
  const cleanNote = String(note || '').trim();
  const prevCheck = prev.checkIn && typeof prev.checkIn === 'object' ? prev.checkIn : {};
  const stageHistory = Array.isArray(prev.stageHistory) ? [...prev.stageHistory] : [{ stage: prev.stage || 'observed', at: prev.createdAt || now }];
  const revisions = Array.isArray(prev.revisions) ? [...prev.revisions] : [];
  const evidence = [...(prev.evidence || [])];
  let nextStage = prev.stage;
  let nextCheck = { ...prevCheck };

  if (askedIn && !nextCheck.askedIn) nextCheck = { ...nextCheck, askedIn, askedAt: now };
  if (dismissed) {
    nextCheck.dismissed = true;
    nextCheck.askedAt = nextCheck.askedAt || now;
  } else if (answer === 'yes') {
    nextStage = 'verified';
    const words = cleanNote ? `User confirmed: "${cleanNote}"` : 'User confirmed: "Yes, this did what I wanted."';
    if (!evidence.includes(words)) evidence.push(words);
    stageHistory.push({ stage: 'verified', at: now, note: words });
    nextCheck = { ...nextCheck, askedAt: nextCheck.askedAt || now, answeredAt: now, answer: 'yes', ...(cleanNote ? { note: cleanNote } : {}) };
  } else if (answer === 'not_quite') {
    nextStage = 'observed';
    stageHistory.push({ stage: 'observed', at: now, note: cleanNote || 'Came back after trying it ("Not quite")' });
    if (cleanNote) revisions.push({ text: cleanNote, at: now });
    nextCheck = { ...nextCheck, askedAt: nextCheck.askedAt || now, answeredAt: now, answer: 'not_quite', ...(cleanNote ? { note: cleanNote } : {}) };
  } else if (answer === 'drop') {
    nextStage = 'dropped';
    stageHistory.push({ stage: 'dropped', at: now, note: cleanNote || 'Dropped by owner' });
    nextCheck = { ...nextCheck, askedAt: nextCheck.askedAt || now, answeredAt: now, answer: 'drop', ...(cleanNote ? { note: cleanNote } : {}) };
  }

  const next = {
    ...prev,
    stage: nextStage,
    stageHistory,
    revisions,
    evidence,
    checkIn: nextCheck,
    updatedAt: now,
  };
  store.items[idx] = next;
  store.revision += 1;
  store.updatedAt = now;
  writeJsonAtomic(shiplistFile(repoPath, councilHome, scope), store);
  return next;
}

/**
 * Loads the durable Ideas Inbox for a workspace/scope.
 */
export function loadIdeasInbox(repoPath, councilHome = getCouncilHome(), scope = 'repo') {
  const file = ideasFile(repoPath, councilHome, scope);
  const raw = readJsonSafe(file, null);
  if (raw && Array.isArray(raw.ideas)) return raw;
  return {
    schemaVersion: '1.0',
    workspacePath: scope === 'general' ? '__general__' : repoPath,
    ideas: [],
    updatedAt: null,
  };
}

/**
 * Quietly captures a tangent in the Ideas Inbox without altering active objectives
 * or granting any execution permission.
 */
export function captureIdea({
  repoPath = '',
  scope = 'repo',
  id = '',
  title,
  sourcePassage = '',
  rationale = '',
  relatedObjectiveId = '',
  councilHome = getCouncilHome(),
}) {
  if (!title || !title.trim()) throw new Error('Idea title is required.');
  const store = loadIdeasInbox(repoPath, councilHome, scope);
  const kept = id && store.ideas.find((i) => i.id === id);
  if (kept) return kept; // saving the same idea twice keeps one
  const now = new Date().toISOString();
  const idea = {
    id: id || `idea-${crypto.randomBytes(3).toString('hex')}`,
    title: title.trim(),
    sourcePassage: String(sourcePassage || '').trim(),
    rationale: String(rationale || '').trim(),
    relatedObjectiveId: relatedObjectiveId || null,
    status: 'open',
    grantsPermission: false,
    history: [{ action: 'captured', at: now }],
    createdAt: now,
    updatedAt: now,
  };
  store.ideas.push(idea);
  store.updatedAt = now;
  writeJsonAtomic(ideasFile(repoPath, councilHome, scope), store);
  return idea;
}

/** Keeps the last ideas Council came up with, so closing the window never loses them. More on the same question adds to them. */
export function saveIdeaRound({ repoPath = '', scope = 'repo', want, round, councilHome = getCouncilHome() }) {
  const store = loadIdeasInbox(repoPath, councilHome, scope);
  const earlier = store.board?.want === want ? store.board.rounds : [];
  store.board = { want, rounds: [round, ...earlier].slice(0, 5) };
  store.updatedAt = round.at;
  writeJsonAtomic(ideasFile(repoPath, councilHome, scope), store);
  return store;
}

/**
 * Reversible state transition for an Idea Inbox item: explore, promote, combine, defer, dismiss, restore.
 * Never grants execution permission.
 */
export function updateIdeaStatus({
  repoPath = '',
  scope = 'repo',
  ideaId,
  action,
  combinedWithId = '',
  note = '',
  councilHome = getCouncilHome(),
}) {
  if (!IDEA_ACTIONS.includes(action)) {
    throw new Error(`Invalid idea action "${action}". Expected one of: ${IDEA_ACTIONS.join(', ')}.`);
  }
  const store = loadIdeasInbox(repoPath, councilHome, scope);
  const idea = store.ideas.find((i) => i.id === ideaId);
  if (!idea) throw new Error(`Idea "${ideaId}" not found.`);
  const statusMap = {
    explore: 'explored',
    promote: 'promoted',
    combine: 'combined',
    defer: 'deferred',
    dismiss: 'dismissed',
    restore: 'open',
  };
  const prevStatus = idea.status;
  const now = new Date().toISOString();
  idea.status = statusMap[action];
  if (action === 'combine' && combinedWithId) idea.combinedWithId = combinedWithId;
  idea.grantsPermission = false;
  idea.history = Array.isArray(idea.history) ? idea.history : [];
  idea.history.push({ action, from: prevStatus, to: idea.status, note: note || '', at: now });
  idea.updatedAt = now;
  store.updatedAt = now;
  writeJsonAtomic(ideasFile(repoPath, councilHome, scope), store);
  return idea;
}

/**
 * Literal + fuzzy local search across Shiplist items, Ideas Inbox, aliases, and session titles
 * (strictly scoped to the authorized workspace).
 */
export function searchWorkspaceMemory({
  repoPath = '',
  scope = 'repo',
  query = '',
  councilHome = getCouncilHome(),
}) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const matches = [];
  const scoreText = (text) => {
    const lower = String(text || '').toLowerCase();
    if (!lower) return 0;
    if (lower.includes(q)) return 3;
    const hitCount = terms.filter((t) => lower.includes(t)).length;
    return hitCount === terms.length ? 2 : hitCount > 0 ? 1 : 0;
  };

  const shiplist = loadShiplist(repoPath, councilHome, scope);
  for (const item of shiplist.items) {
    const haystack = [
      item.title,
      item.originalIntent,
      item.sessionTitle,
      ...(item.aliases || []),
      ...(item.evidence || []),
      item.nextAction,
    ].join(' ');
    const score = scoreText(haystack);
    if (score > 0) {
      matches.push({ kind: 'shiplist', score, id: item.id, title: item.title, sessionTitle: item.sessionTitle || '', item });
    }
  }

  const inbox = loadIdeasInbox(repoPath, councilHome, scope);
  for (const idea of inbox.ideas) {
    const haystack = [idea.title, idea.sourcePassage, idea.rationale].join(' ');
    const score = scoreText(haystack);
    if (score > 0) {
      matches.push({ kind: 'idea', score, id: idea.id, title: idea.title, item: idea });
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

/**
 * "Where were we?" restore: restores the relevant objective for this session/workspace,
 * shows repository changes since leaving, remaining open shiplist items, captured ideas,
 * and one recommended next action.
 */
export function whereWereWe({
  repoPath = '',
  scope = 'repo',
  sessionId = '',
  workstreamId = '',
  councilHome = getCouncilHome(),
}) {
  const t0 = Date.now();
  const resumed = resumeWorkspaceTask({
    repoPath,
    scope,
    sessionId,
    workstreamId,
    readOnly: true,
    councilHome,
  });
  const snapshot =
    scope === 'general' || repoPath === '__general__'
      ? captureGeneralSnapshot(councilHome)
      : captureRepoSnapshot(repoPath);
  const shiplist = loadShiplist(repoPath, councilHome, scope);
  const inbox = loadIdeasInbox(repoPath, councilHome, scope);

  const openItems = shiplist.items.filter((it) => it.stage !== 'verified' && it.stage !== 'dropped');
  const openIdeas = inbox.ideas.filter((i) => i.status === 'open' || i.status === 'deferred');
  const changesSinceLeaving = [];
  if (resumed.task?.initialSnapshot) {
    if (resumed.task.initialSnapshot.branch !== snapshot.branch) {
      changesSinceLeaving.push(`Branch changed: ${resumed.task.initialSnapshot.branch} -> ${snapshot.branch}`);
    }
    if (resumed.task.initialSnapshot.diffHash !== snapshot.diffHash) {
      changesSinceLeaving.push(`Working tree changed (${(snapshot.dirtyFiles || []).length} modified/untracked files)`);
    }
  }
  if (Array.isArray(resumed.staleReasons) && resumed.staleReasons.length > 0) {
    changesSinceLeaving.push(...resumed.staleReasons);
  }

  const nextAction =
    openItems[0]?.nextAction ||
    resumed.nextAction?.label ||
    (resumed.task ? `Continue "${resumed.task.objective}"` : 'Start or pick an objective');

  return {
    resumeDurationMs: Date.now() - t0,
    ambiguousOwnership: Boolean(resumed.ambiguousOwnership),
    objective: resumed.task?.objective || openItems[0]?.originalIntent || null,
    workstreamId: resumed.task?.workstreamId || resumed.task?.taskId || null,
    branch: snapshot.branch,
    changesSinceLeaving: [...new Set(changesSinceLeaving)],
    remainingItems: openItems.map((it) => ({
      id: it.id,
      title: it.title,
      stage: it.stage,
      blockers: it.blockers,
      nextAction: it.nextAction,
    })),
    capturedIdeasCount: openIdeas.length,
    nextAction,
  };
}
