import { readWork } from './do-work.mjs';
import { loadJournalMeta } from './journal.mjs';
import { loadChats, loadWants } from './lead-chat.mjs';
import { loadIdeasInbox, loadShiplist } from './shiplist.mjs';
import { pointsOf, stillNeeded } from './still-needed.mjs';
import { listRecentRuns, loadSavedRun, prepareNextAction } from './synthesizer.mjs';

const DAY = 24 * 60 * 60 * 1000;
/** An answer nobody acted on stops counting as waiting after this, and only the newest few ever do. Nothing is lost: it moves to Earlier. */
const STILL_OPEN_DAYS = 14;
const OPEN_ANSWERS = 3;

/** What one question still needs from its owner, and the step it is about. Null when nothing does. */
export function whatIsLeft({ work = null, next = null }) {
  if (work?.kept) return null;
  if (work?.status === 'working') return { state: 'working', step: work.step };
  if (work?.status === 'failed' || work?.canRetry) return { state: 'stuck', step: work.step };
  if (work?.next) return { state: 'fix', step: work.next };
  if (work) return work.copies?.length ? { state: 'keep', step: work.summary?.changed || work.step } : null;
  const state = { do_work: 'yes', create_directive: 'yes', reconvene: 'split', collect_and_reconvene: 'files', human_decision: 'blocked', your_step: 'yours' }[next?.type];
  return state ? { state, step: next.headline } : null;
}

/**
 * One project's questions, sorted into what waits for its owner and what is behind them. Work that was already started
 * comes first, then the newest answers with a next step, then goals. `needed` holds what every session raised and nobody
 * got to, so none of it has to be looked up again.
 */
export function sortWork({ runs = [], goals = [], chats = [], ideas = [], done = {}, now = Date.now() }) {
  const followed = new Set(runs.map((r) => r.parentRunId).filter(Boolean));
  const begun = [];
  const open = [];
  const earlier = [];
  const sessions = [];
  for (const { work, next, parentRunId, points, ...run } of runs) {
    const left = whatIsLeft({ work, next });
    const item = { ...run, ...(left || { state: work?.kept ? 'kept' : 'answered', step: (work?.kept && work.step) || run.doFirst || '' }) };
    if (!left || done[run.runId]) earlier.push(done[run.runId] ? { ...item, state: 'done' } : item);
    else if (work) begun.push(item);
    // A follow-up took over from the question before it
    else if (followed.has(run.runId) || open.length >= OPEN_ANSWERS || now - Date.parse(run.createdAt) > STILL_OPEN_DAYS * DAY) earlier.push(item);
    else open.push(item);
    const stepOpen = left && !work && next.type !== 'human_decision' && !followed.has(run.runId);
    sessions.push({ ...run, points, openStep: stepOpen ? left.step : '' });
  }
  // An answer or work that already waits for them is that goal's next step, so it is listed once
  const isNext = (g) => { const row = [...begun, ...open].find((r) => g.runIds?.includes(r.runId)); if (row) row.ideaId = g.id; return row; };
  const wanted = goals.filter((g) => ['observed', 'proposed', 'authorized'].includes(g.stage) && !isNext(g)).map((g) => ({ goalId: g.id, state: 'goal', step: g.title }));
  // Only about work that was really kept. Which visit it may show in is for checkInDue to say.
  const checkIns = goals
    .filter((g) => g.stage === 'performed' && g.work?.keptAt && !g.checkIn?.answeredAt && !g.checkIn?.dismissed)
    .map((g) => ({ goalId: g.id, title: g.title, originalIntent: g.originalIntent || g.title, keptAt: g.work.keptAt, keptIn: g.work.visit || '', askedIn: g.checkIn?.askedIn || '', runId: g.work.runId || '' }));
  for (const c of chats) {
    const first = c.turns.find((t) => t.ask);
    if (first) earlier.push({ chatId: c.id, state: 'chat', createdAt: c.at, title: first.ask.slice(0, 160), question: first.ask, step: c.turns.at(-1).next || '' });
  }
  earlier.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const waiting = [...begun, ...open, ...wanted];
  // A step that became a goal is followed there, also once it is built or dropped
  const needed = stillNeeded({ runs: sessions, chats, ideas, done, listed: [...waiting.map((w) => w.step), ...goals.map((g) => g.title)].filter(Boolean) });
  for (const row of earlier) {
    const n = needed.find((s) => (row.chatId ? s.chatId === row.chatId : s.runId === row.runId))?.points.length;
    if (n) row.needs = n;
  }
  return { waiting, earlier, needed, checkIns, goals };
}

/** What waits for someone in one project ("__general__" for questions without one). `mine` says whether a question belongs to it. */
export function leftToDo({ repo, mine, councilHome, runsDir }) {
  const at = runsDir ? { runsDir } : {};
  const runs = listRecentRuns({ limit: Infinity, ...at }).filter((r) => mine(r.workspacePath)).slice(0, 60).map((r) => {
    try {
      const saved = loadSavedRun(r.runId, at);
      return { ...r, parentRunId: saved.parentRunId || '', work: readWork(r.runId, at), next: saved.results?.length ? prepareNextAction(saved) : null, points: pointsOf(saved, repo) };
    } catch {
      return r;
    }
  });
  const scope = repo === '__general__' ? 'general' : 'repo';
  const goals = loadShiplist(repo, councilHome, scope).items || [];
  const ideas = loadIdeasInbox(repo, councilHome, scope).ideas.filter((i) => i.status === 'open');
  return { ...sortWork({ runs, goals, ideas, chats: loadChats(repo, councilHome), done: loadJournalMeta(councilHome).done }), wants: loadWants(repo, councilHome) };
}
