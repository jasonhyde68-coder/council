/**
 * One ask is one thought of a person: a question, a worry, a task. Everything that came of it stays under it: follow-ups, talks
 * with the Lead, second rounds, fixes and work. It goes by what was really linked when it happened, never by what looks alike.
 *
 * An ask is written down before it is sent, so it is still there when nobody answers or Council is closed halfway.
 */
import crypto from 'node:crypto';
import { scanSecrets } from './context.mjs';
import { changeNotes } from './sessions.mjs';

const MOST_KEPT = 20;
/** Nobody takes this long. After it, whatever was asking is gone. */
const GAVE_UP = 60 * 60 * 1000;
/** What a person should see first when several things under one ask wait. */
const FIRST = ['keep', 'stuck', 'fix', 'working', 'blocked', 'yours', 'files', 'split', 'yes', 'goal'];

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (err) { return err.code === 'EPERM'; } };
const short = (text, most = 160) => {
  const line = String(text || '').split(/\s+This came up when we asked: "/)[0].replace(/^Second round: /, '').split('\n').map((l) => l.trim()).find(Boolean) || '';
  return line.length > most ? `${line.slice(0, most).replace(/\s+\S*$/, '')}…` : line;
};

/** Writes an ask down before anyone gets it. Asked again, it is the same ask. A secret in it is never written down. */
export function noteAsk({ repo, councilHome, question, parentRunId = '', chatId = '', goalId = '', cameFrom = '', lead = false, now = new Date() }) {
  const id = crypto.randomUUID().slice(0, 8), text = scanSecrets(String(question || ''), true).text.slice(0, 4000);
  changeNotes(repo, councilHome, (n) => {
    n.asked = [{ id, question: text, at: now.toISOString(), pid: process.pid, parentRunId, chatId, goalId, lead, ...(cameFrom ? { cameFrom: String(cameFrom).slice(0, 80) } : {}) }, ...n.asked.filter((a) => a.question !== text)].slice(0, MOST_KEPT);
  });
  return id;
}
/** Answered: the answer itself has the question now. `key` is that answer, so a chased thought keeps the way back to where it came from. */
export const askAnswered = ({ repo, councilHome, id, key = '' }) => changeNotes(repo, councilHome, (n) => {
  const from = n.asked.find((a) => a.id === id)?.cameFrom;
  if (from && key && from !== key) n.cameFrom[key] = from;
  n.asked = n.asked.filter((a) => a.id !== id);
});
export const askFailed = ({ repo, councilHome, id }) => changeNotes(repo, councilHome, (n) => { for (const a of n.asked) if (a.id === id) a.failed = true; });

/** Writes an ask down and says how it went. Not being able to note it never stops an answer. */
export function startAsk(ask) {
  const safely = (fn) => { try { return fn(); } catch { return ''; } };
  const id = safely(() => noteAsk(ask)), at = { repo: ask.repo, councilHome: ask.councilHome, id };
  return { answered: (key) => id && safely(() => askAnswered({ ...at, key })), failed: () => id && safely(() => askFailed(at)) };
}

/** The name someone gave an ask. Empty puts their own first words back. */
export const nameAsk = ({ repo, councilHome, key, name }) => changeNotes(repo, councilHome, (n) => {
  const text = scanSecrets(String(name || ''), true).text.trim().slice(0, 160);
  if (text) n.names[key] = text; else delete n.names[key];
});

/**
 * `runs`, `chats` and `goals` as they are saved, `rows` what waits and `earlier` the rest (see left-to-do.mjs), `needed` the points
 * nobody got to, `origins` every question of this project, also those too old to be in `runs`.
 */
export function asksOf({ runs = [], chats = [], goals = [], waiting = [], earlier = [], needed = [], origins = [], notes = {}, now = Date.now(), isAlive = alive }) {
  const { asked = [], names = {}, cameFrom = {} } = notes;
  const up = new Map();
  const top = (k) => { while (up.has(k)) k = up.get(k); return k; };
  const join = (a, b) => { const x = top(a), y = top(b); if (x !== y) up.set(x, y); };
  const old = new Map(origins.map((r) => [r.runId, r])), here = new Set(runs.map((r) => r.runId)), things = [];

  for (const r of runs) {
    const key = `r:${r.runId}`, kept = r.work?.kept;
    things.push({ key, runId: r.runId, at: r.createdAt, words: r.fixes ? '' : r.question, title: short(r.fixes || !r.question ? r.title : r.question),
      kind: r.fixes || r.fromLead ? 'work' : /^Second round: /.test(r.title || '') || r.secondRound ? 'second' : 'council', step: short(r.doFirst, 260), ...(r.work ? { by: r.work.worker || '', worked: true } : {}), ...(kept ? { kept: true, hash: r.work.details?.commit || '', did: short(r.work.summary?.changed || r.work.step) } : {}) });
    // Up the line of follow-ups, also through answers too old to be listed
    let child = key;
    for (let id = r.from || r.parentRunId, hops = 0; id && hops < 40; hops += 1) {
      join(child, `r:${id}`);
      if (here.has(id)) break;
      const parent = old.get(id);
      if (!parent) break;
      things.push({ key: `r:${id}`, runId: id, at: parent.createdAt, words: parent.question, title: short(parent.question || parent.title), kind: 'council', step: short(parent.doFirst, 260) });
      here.add(id);
      child = `r:${id}`;
      id = parent.parentRunId;
    }
  }
  for (const c of chats) {
    const first = c.turns.find((t) => t.ask);
    if (!first) continue;
    const mine = c.turns.filter((t) => !t.runId);
    if (c.aboutRun) join(`c:${c.id}`, `r:${c.aboutRun}`);
    for (const t of c.turns) for (const id of [t.runId, t.workRunId]) if (id) join(`r:${id}`, `c:${c.id}`);
    if (mine.length) things.push({ key: `c:${c.id}`, chatId: c.id, at: first.at || c.at, last: c.turns.at(-1).at || c.at, words: first.ask, title: short(first.ask), kind: 'lead', by: mine.at(-1).provider || '', turns: mine.length, back: short(mine.findLast((t) => t.ask && !(t.ask.startsWith('Have a look at ') && mine[mine.indexOf(t) - 1]?.read?.length))?.ask || first.ask) });
  }
  for (const g of goals) {
    if (g.stage === 'dropped') continue;
    for (const id of g.runIds || []) join(`r:${id}`, `g:${g.id}`);
    for (const id of g.chatIds || []) join(`c:${id}`, `g:${g.id}`);
    things.push({ key: `g:${g.id}`, goalId: g.id, at: g.createdAt || '', words: g.originalIntent || g.title, title: short(g.originalIntent || g.title), kind: 'goal' });
  }
  for (const a of asked) {
    const from = a.parentRunId ? `r:${a.parentRunId}` : a.chatId ? `c:${a.chatId}` : a.goalId ? `g:${a.goalId}` : '';
    if (from) join(`p:${a.id}`, from);
    const asking = !a.failed && now - Date.parse(a.at) < GAVE_UP && isAlive(a.pid);
    things.push({ key: `p:${a.id}`, noteId: a.id, at: a.at, words: a.question, title: short(a.question), kind: a.lead ? 'lead' : 'council', pending: asking ? 'asking' : 'unanswered', parentRunId: a.parentRunId || '', chatId: a.chatId || '', goalId: a.goalId || '', cameFrom: a.cameFrom || '' });
  }

  const groups = new Map();
  for (const t of things) { const k = top(t.key); groups.set(k, [...(groups.get(k) || []), t]); }
  const keyOf = (x) => (x.runId ? `r:${x.runId}` : x.chatId ? `c:${x.chatId}` : `g:${x.goalId}`);
  const time = (at) => Date.parse(at) || 0;
  const asks = [...groups.values()].map((all) => {
    all.sort((a, b) => time(a.at) - time(b.at));
    const keys = new Set(all.map((t) => t.key)), first = all.find((t) => t.words) || all[0];
    const rows = waiting.filter((w) => keys.has(keyOf(w))).sort((a, b) => FIRST.indexOf(a.state) - FIRST.indexOf(b.state));
    const pending = all.findLast((t) => t.pending), done = earlier.some((e) => ['done', 'kept'].includes(e.state) && keys.has(keyOf(e))), decided = earlier.some((e) => e.state === 'decided' && keys.has(keyOf(e)));
    const name = all.map((t) => names[t.key]).find(Boolean) || '';
    const last = all.reduce((m, t) => (time(t.last || t.at) > time(m) ? t.last || t.at : m), all[0].at);
    const open = needed.filter((s) => keys.has(keyOf(s))).flatMap((s) => s.points.filter((p) => !p.fixing));
    // A goal is the ask itself, so it is only a line of its own while nothing came of it
    const parts = all.filter((t) => t.kind !== 'goal' || all.length === 1).map(({ words, last: _, ...t }) => t);
    return { key: first.key, title: name || first.title, ...(name ? { named: true } : {}), words: String(first.words || '').slice(0, 2000), at: all[0].at, last, council: all.some((t) => ['council', 'second'].includes(t.kind) && !t.pending),
      state: pending?.pending || rows[0]?.state || (done ? 'done' : decided ? 'decided' : 'answered'), ...(rows[0] ? { row: rows[0] } : {}), open: open.length, point: open[0]?.key || '', parts };
  }).sort((a, b) => time(b.last) - time(a.last));
  // A chased thought is an ask of its own. Both ends say so: where it came from, and what is being chased from there
  const askAt = new Map(asks.flatMap((a) => a.parts.map((p) => [p.key, a])));
  for (const a of asks) {
    const from = a.parts.map((p) => p.cameFrom || cameFrom[p.key]).find((k) => k && askAt.get(k) !== a);
    if (!from) continue;
    const there = askAt.get(from), gone = old.get(from.slice(2));
    if (!there && !gone) continue;
    a.from = { key: from, title: there?.title || short(gone.question || gone.title) };
    if (there) (there.chased ||= []).push({ key: a.key, title: a.title });
  }
  return asks;
}
