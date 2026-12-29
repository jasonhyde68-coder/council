/** What a project still asks of its owner, where they left off, what was done, and what may be let go. No AI is asked anything. */
import { asksOf } from './asks.mjs';
import { readWork } from './do-work.mjs';
import { pathOf } from './journey.mjs';
import { loadJournalMeta } from './journal.mjs';
import { loadChats, loadWants } from './lead-chat.mjs';
import { changedIn, loadNotes, recentCommits, saysItIsDone, sessionsOf } from './sessions.mjs';
import { loadIdeasInbox, loadShiplist } from './shiplist.mjs';
import { everyPointOf, line, stillNeeded, weight } from './still-needed.mjs';
import { readFinds, withAdded } from './finds.mjs';
import { againstStep, isConsensus, listRecentRuns, loadSavedRun, prepareNextAction } from './synthesizer.mjs';

const DAY = 24 * 60 * 60 * 1000;
/** An answer nobody acted on stops counting as waiting after this, and only the newest few ever do. Nothing is lost: it moves to Earlier. */
const STILL_OPEN_DAYS = 14;
const OPEN_ANSWERS = 3;
/** After this, something that was only said, and is not a line in the code, is no longer offered. */
const OLD_DAYS = 30;
/** Passed over this often, Council stops bringing it up. It stays on the list. */
const TIMES_LATER = 2;
/** Dropped this often without ever taking one up: the kind of thing someone does not work from. */
const NEVER_TAKEN = 4;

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

/** What the second look found in work that was kept all the same. */
const foundInWork = (r, work) => (work?.kept ? (work.look?.found || []).map((f, i) => ({ key: `${r.runId}#look${i}`, kind: 'warned', what: line(f.what, 260), by: work.look.name, where: f.where || '', createdAt: work.keptAt || r.createdAt || '', changed: false, inCode: false })) : []);

/** What became of the points that "Fix it" was pressed for, by point. The newest try counts. */
function fixesOf(runs) {
  const fixes = new Map();
  for (const { runId, fixes: points, work } of runs) {
    if (!points || !work) continue;
    for (const { key } of points) {
      if (fixes.has(key)) continue;
      const already = work.already?.includes(key);
      if (work.kept && !already) fixes.set(key, { why: 'fixed', sure: true, by: work.worker, at: work.keptAt, hash: work.details?.commit || '', fixRunId: runId });
      else if (already && work.status === 'done') fixes.set(key, { why: 'checked', sure: true, by: work.worker, at: work.finishedAt, note: work.note || '' });
      else {
        const left = whatIsLeft({ work });
        if (left) fixes.set(key, { fixing: { runId, state: left.state, by: work.worker } });
      }
    }
  }
  return fixes;
}

/** Kinds of points someone put aside again and again and never once took up. Council then stops bringing those up. */
export function neverTaken(closed, fixed = []) {
  const kinds = {};
  const count = (kind, how) => { (kinds[kind] ??= { dropped: 0, taken: 0 })[how] += 1; };
  for (const c of Object.values(closed)) {
    if (c?.kind && c.why === 'dropped') count(c.kind, 'dropped');
    else if (c?.kind && ['done', 'solved'].includes(c.why)) count(c.kind, 'taken');
  }
  for (const key of fixed) count(key.match(/#([a-z]+)\d+$/)?.[1] || 'step', 'taken');
  return Object.keys(kinds).filter((k) => kinds[k].dropped >= NEVER_TAKEN && !kinds[k].taken);
}

/** What someone asked, in their own words: the first line that says something. */
const firstLine = (text) => String(text || '').split('\n').map((l) => l.trim()).find(Boolean) || '';
/**
 * One project's questions, sorted into what waits for its owner and what is behind them. Work that was already started
 * comes first, then the newest answers with a next step, then goals. `needed` holds what every session raised and nobody
 * got to, so none of it has to be looked up again. `away` holds what no longer has to be offered, each with the reason:
 * solved in a saved version, asked on since, dropped, or simply old. `sessions` is what was done, with its versions.
 */
export function sortWork({ runs = [], goals = [], chats = [], ideas = [], done = {}, notes = {}, commits = [], origins = [], fixIn = (p) => changedIn(p, commits), now = Date.now() }) {
  const { closed = {}, back = {}, later = {}, seen = {}, answeredIn = '' } = notes;
  const followed = new Set(runs.map((r) => r.parentRunId).filter(Boolean));
  const fixes = fixesOf(runs);
  const goalOf = new Map();
  for (const g of goals) {
    (g.runIds || []).forEach((id, i, all) => {
      if (i < all.length - 1 && runs.some((r) => r.runId === all[i + 1])) followed.add(id); // the idea went on from there
      goalOf.set(id, g);
    });
  }
  /** Why a point does not have to be offered any more. Null when it does. What someone said themselves always wins. */
  const reason = (p, run) => {
    const c = closed[p.key];
    if (c) return { why: c.why, sure: true, by: c.by, at: c.at, note: c.note, hash: c.hash };
    if (done[p.key]) return { why: 'done', sure: true, by: 'you', at: done[p.key] };
    const fix = fixes.get(p.key);
    if (fix && !fix.fixing && !(back[p.key] > fix.at)) return fix;
    // Put back by hand: only something that happened after that can take it off again
    if (p.changed && !back[p.key]) {
      const at = fixIn({ file: String(p.where).replace(/:\d+$/, ''), quote: p.quote, createdAt: p.createdAt });
      return { why: 'changed', at: at?.at || '', hash: at?.hash || '' };
    }
    if (['step', 'agreed', 'warned', 'said', 'raised'].includes(p.kind)) {
      const said = saysItIsDone(back[p.key] ? { ...p, createdAt: back[p.key] } : p, commits);
      if (said) return { why: 'commit', at: said.at, hash: said.hash, note: said.what };
    }
    if (p.inCode || p.kind === 'idea' || back[p.key]) return null;
    if (run && goalOf.get(run.runId)?.stage === 'dropped') return { why: 'dropped_idea' };
    if (run && followed.has(run.runId)) return { why: 'moved_on' };
    if (now - Date.parse(p.createdAt) > OLD_DAYS * DAY) return { why: 'old' };
    return null;
  };

  const begun = [];
  const open = [];
  const earlier = [];
  const sessions = [];
  const events = [];
  for (const { work, next, parentRunId, points, fixes: fixing, from, fromLead, secondRound, step, approved, ...run } of runs) {
    // A fix nobody has or wants any more: the point itself is on the list again
    if (fixing && !work) continue;
    // A decision they said yes to, with nothing in it that has to be done here, waits for nobody
    const left = approved && next?.type === 'create_directive' && !work ? null : whatIsLeft({ work, next });
    if (left && !work && step && next.headline === run.doFirst) left.step = step;
    const item = { ...run, ...(fixing ? { fix: fixing.map((f) => f.key) } : {}), ...(left || { state: work?.kept ? 'kept' : approved ? 'decided' : 'answered', step: (work?.kept && work.step) || run.doFirst || '' }) };
    if (work || next) item.path = pathOf({ work, next: next?.type, differ: Boolean(run.differ) });
    const own = { key: run.runId, kind: 'step', what: left?.step || '', createdAt: run.createdAt };
    const over = left && !work && !followed.has(run.runId) ? reason(own, run) : null;
    if (!left || done[run.runId] || over) earlier.push(done[run.runId] || over?.sure ? { ...item, state: 'done' } : over ? { ...item, state: over.why === 'commit' ? 'done' : 'answered' } : item);
    else if (work) begun.push(item);
    // A follow-up took over from the question before it
    else if (followed.has(run.runId) || open.length >= OPEN_ANSWERS || now - Date.parse(run.createdAt) > STILL_OPEN_DAYS * DAY) earlier.push(item);
    else open.push(item);
    const stepOpen = left && !work && next.type !== 'human_decision';
    sessions.push({ ...run, points, openStep: stepOpen ? left.step : '', canStart: stepOpen && next.type === 'do_work' });
    events.push({ runId: run.runId, at: run.createdAt, title: (fixing ? run.title : firstLine(run.question) || run.title) || '', fix: Boolean(fixing), ...(run.lens ? { lens: run.lens } : {}), ...(work?.kept ? { hash: work.details?.commit || '' } : {}) });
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
    for (const t of c.turns) if (t.ask) events.push({ chatId: c.id, at: t.at || c.at, title: t.ask.slice(0, 160) });
  }
  earlier.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const waiting = [...begun, ...open, ...wanted];
  for (const w of waiting) if (seen[w.runId]) w.seen = seen[w.runId];
  // A step that became a goal is followed there, also once it is built or dropped
  const away = [];
  const needed = stillNeeded({ runs: sessions, chats, ideas, done, reason, away, listed: [...waiting.filter((w) => !w.fix).map((w) => w.step), ...goals.map((g) => g.title)].filter(Boolean) });
  for (const s of needed) {
    for (const p of s.points) {
      const fix = fixes.get(p.key)?.fixing;
      if (fix) p.fixing = fix;
      if (seen[p.key]) p.seen = seen[p.key];
      if (later[p.key]) p.later = later[p.key].times;
      p.rank = weight(p);
    }
  }
  for (const row of earlier) {
    const n = needed.find((s) => (row.chatId ? s.chatId === row.chatId : s.runId === row.runId))?.points.length;
    if (n) row.needs = n;
  }
  // One thing at a time, for when they pause: the most serious one that was not passed over before
  const quiet = neverTaken(closed, [...fixes].filter(([, f]) => f.why === 'fixed' || f.fixing).map(([key]) => key));
  const bring = needed.flatMap((s) => s.points.map((p) => ({ ...p, runId: s.runId, chatId: s.chatId })))
    .filter((p) => (p.kind === 'agreed' || p.kind === 'warned') && !p.fixing && !quiet.includes(p.kind) && (p.later || 0) < TIMES_LATER)
    .sort((a, b) => (a.later || 0) - (b.later || 0) || weight(a) - weight(b) || Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] || null;
  away.sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
  const asks = asksOf({ runs, chats, goals, waiting, earlier, needed, origins, notes, now });
  return { asks, waiting, earlier, needed, away, checkIns, goals, bring, answeredIn, quiet, sessions: sessionsOf({ events, commits, now }) };
}

/**
 * What waits for someone in one project ("__general__" for questions without one). `mine` says whether a question belongs to it.
 * With `toLookUp`, nothing waits for Git about a single line: those questions are put in it for lookUpChanges.
 */
export function leftToDo({ repo, mine, councilHome, runsDir, toLookUp }) {
  const at = runsDir ? { runsDir } : {};
  const origins = listRecentRuns({ limit: Infinity, ...at }).filter((r) => mine(r.workspacePath));
  const runs = origins.slice(0, 60).map((r) => {
    try {
      const asSaved = loadSavedRun(r.runId, at), finds = readFinds(r.runId, at), saved = withAdded(asSaved, finds);
      return {
        ...r, parentRunId: saved.parentRunId || '', from: saved.parentRunId || saved.foundIn || '', fromLead: saved.from === 'lead', secondRound: Boolean(saved.influencedRound), lens: saved.lens?.name || '', work: readWork(r.runId, at), next: saved.results?.length ? prepareNextAction(asSaved) : null, step: saved.synthesis?.do_first || '', agreed: isConsensus(saved), approved: finds.approved || '',
        differ: (againstStep(saved) || saved.synthesis?.conflicts || []).length > 0,
        points: [...everyPointOf(saved, repo), ...foundInWork(r, readWork(r.runId, at))], allowedProviders: saved.allowedProviders || null, ...(saved.fixes ? { fixes: saved.fixes } : {}),
      };
    } catch {
      return r;
    }
  });
  const scope = repo === '__general__' ? 'general' : 'repo';
  const goals = loadShiplist(repo, councilHome, scope).items || [];
  const ideas = loadIdeasInbox(repo, councilHome, scope).ideas.filter((i) => i.status === 'open');
  // Versions in a copy that nobody said yes to are not done yet
  const commits = recentCommits(repo, { skip: runs.flatMap((r) => (r.work?.copies || []).map((c) => c.branch)) });
  return {
    ...sortWork({
      runs, goals, ideas, commits, origins, chats: loadChats(repo, councilHome), done: loadJournalMeta(councilHome).done, notes: loadNotes(repo, councilHome),
      fixIn: (p) => changedIn({ ...p, repo }, commits, toLookUp),
    }),
    wants: loadWants(repo, councilHome),
    allowed: runs.map((r) => [r.runId, r.allowedProviders || []]),
  };
}
