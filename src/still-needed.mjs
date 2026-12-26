/**
 * What earlier sessions raised and nobody got to: next steps not taken, serious warnings, saved ideas, and the ideas
 * someone threw out while talking to their Lead and moved on from. Costs nothing: it only reads what is already saved.
 */
import fs from 'node:fs';
import path from 'node:path';
import { checkQuote, indexSentCode } from './code-check.mjs';
import { wordStems } from './synthesizer.mjs';

/** Per session. The full answer still has the rest. */
const MOST_POINTS = 12;
const TOO_BIG = 2_000_000;

export const line = (value, max) => {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '')}…` : text;
};

/** Two ways of writing the same point down. */
export function samePoint(a, b) {
  const [x, y] = [wordStems(a), wordStems(b)];
  const small = Math.min(x.size, y.size);
  // Two words in common only say something when there is little else in either
  if (small < 2 || (small === 2 && Math.max(x.size, y.size) > 4)) return line(a, 400).toLowerCase() === line(b, 400).toLowerCase();
  return overlap(x, y) >= 0.7;
}
/** How much of the shorter one is in the longer one. */
export const overlap = (x, y) => [...x].filter((w) => y.has(w)).length / Math.min(x.size, y.size);

/** True only when the line a warning was about can be shown to have changed since. When in doubt, the warning stays. */
export function changedSince(codeCheck, repo) {
  const file = codeCheck?.status === 'found' && !codeCheck.removed && String(codeCheck.where || '').replace(/:\d+$/, '');
  if (!file || !repo || !path.isAbsolute(repo)) return false;
  try {
    const root = fs.realpathSync(repo);
    const at = fs.realpathSync(path.resolve(root, file));
    if (!at.startsWith(root + path.sep) || fs.statSync(at).size > TOO_BIG) return false;
    return checkQuote(codeCheck.quote, indexSentCode([{ kind: 'file', file, text: fs.readFileSync(at, 'utf8') }])).why === 'not_found';
  } catch {
    return false;
  }
}

/** "[src/pay.mjs:4] The cart is emptied" is a place and what was said about it. */
export function splitPoint(point) {
  const [, where = '', what] = String(point || '').match(/^\s*(?:\[([^\]]{1,160})\]\s*)?([\s\S]*)$/);
  return { where, what: line(what, 260) };
}

/**
 * The serious points of one Council answer. What several members warned about comes first, then what was found in the code.
 * `changed` means the line it quoted is not there any more, `inCode` that it still is.
 */
export function everyPointOf(run, repo = '') {
  const syn = run?.synthesis || {};
  const point = (kind, item, i, by) => {
    const { where: at, what } = splitPoint(item.point);
    const check = item.codeCheck || {};
    const changed = changedSince(check, repo);
    return {
      key: `${run.runId}#${kind}${i}`, kind, what, by, where: check.where || at, createdAt: run.createdAt || '',
      changed, inCode: check.status === 'found' && !check.removed && !changed, ...(changed ? { quote: check.quote } : {}),
    };
  };
  const all = [
    ...(syn.agree || []).map((a, i) => a.covers?.length && point('agreed', a, i, (a.reviewers || []).join(', '))),
    ...(syn.only_one || []).map((o, i) => o.severity === 'high' && point('warned', o, i, o.reviewer || '')),
  ].filter((p) => p && p.what);
  return all.sort((a, b) => weight(a) - weight(b));
}
export const pointsOf = (run, repo = '') => everyPointOf(run, repo).filter((p) => !p.changed);

/** What to look at first: warnings before next steps, next steps before ideas. The lower, the sooner. */
export const weight = (p) => (p.kind === 'agreed' ? (p.inCode ? 0 : 1) : p.kind === 'warned' ? (p.inCode ? 1 : 2) : p.kind === 'step' ? 3 : p.kind === 'idea' ? 5 : 4);

export const chatPointKey = (chatId, what) => `${chatId}#${line(what, 400).toLowerCase().slice(0, 90)}`;

/**
 * One list per session, newest session first. A point that came up again later is listed once, with the newest session.
 * `runs` carry `points` and, when their next step was never taken, `openStep`. `listed` are steps already shown elsewhere.
 * `reason` says why a point does not have to be offered any more, or null. Those are added to `away`, so nothing is lost.
 */
export function stillNeeded({ runs = [], chats = [], ideas = [], done = {}, listed = [], reason = (p) => (done[p.key] ? { why: 'done', sure: true, at: done[p.key] } : null), away = [] }) {
  const sessions = [
    ...runs.map((r) => ({
      runId: r.runId, title: line(r.title || r.question, 160), createdAt: r.createdAt,
      points: [...(r.openStep ? [{ key: r.runId, kind: 'step', what: line(r.openStep, 260), ...(r.canStart ? { canStart: true } : {}) }] : []), ...(r.points || [])],
      run: r,
      most: MOST_POINTS,
    })),
    ...chats.map((c) => {
      const last = [...c.turns].reverse().find((t) => !t.runId);
      return {
        chatId: c.id, title: line(c.turns.find((t) => t.ask)?.ask, 160), createdAt: c.at,
        points: [
          ...(last?.next ? [{ key: chatPointKey(c.id, last.next), kind: 'step', what: last.next }] : []),
          ...(c.open || []).map((o) => ({ key: chatPointKey(c.id, o.what), kind: o.by === 'lead' ? 'raised' : 'said', what: o.what })),
        ],
        most: 6,
      };
    }),
  ].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  if (ideas.length) {
    sessions.push({ title: '', createdAt: '', points: ideas.map((i) => ({ key: `idea#${i.id}`, kind: 'idea', what: line(i.title, 260) })), most: 30 });
  }
  const seen = listed.map((what) => ({ what, settled: true }));
  return sessions.map(({ points, most, run, ...session }) => {
    const left = [];
    for (const p of points) {
      if (left.length === most) break;
      // Something Council put away by itself never hides a line that is still in the code
      if (seen.some((s) => (s.settled || !p.inCode) && samePoint(s.what, p.what))) continue;
      const point = { ...p, createdAt: p.createdAt || session.createdAt };
      const why = reason(point, run);
      // The same thing in other words, from an earlier session, goes with it
      seen.push({ what: p.what, settled: !why || why.sure === true });
      if (why) away.push({ ...point, ...why, runId: session.runId, chatId: session.chatId, title: session.title });
      else left.push(point);
    }
    return { ...session, points: left };
  }).filter((s) => s.points.length);
}
