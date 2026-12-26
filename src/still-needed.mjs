/**
 * What earlier sessions raised and nobody got to: next steps not taken, serious warnings, saved ideas, and the ideas
 * someone threw out while talking to their Lead and moved on from. Costs nothing: it only reads what is already saved.
 */
import fs from 'node:fs';
import path from 'node:path';
import { checkQuote, indexSentCode } from './code-check.mjs';
import { wordStems } from './synthesizer.mjs';

/** Per session. The full answer still has the rest. */
const MOST_POINTS = 3;
const TOO_BIG = 2_000_000;

const line = (value, max) => {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '')}…` : text;
};

/** Two ways of writing the same point down. */
export function samePoint(a, b) {
  const [x, y] = [wordStems(a), wordStems(b)];
  const small = Math.min(x.size, y.size);
  const shared = [...x].filter((w) => y.has(w)).length;
  // Two words in common only say something when there is little else in either
  if (small < 2 || (small === 2 && Math.max(x.size, y.size) > 4)) return line(a, 400).toLowerCase() === line(b, 400).toLowerCase();
  return shared / small >= 0.7;
}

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

/** The serious points of one Council answer. What several members warned about comes first, then what was checked in the code. */
export function pointsOf(run, repo = '') {
  const syn = run?.synthesis || {};
  const point = (kind, item, i, by) => {
    const [, at = '', what] = String(item.point || '').match(/^\s*(?:\[([^\]]{1,160})\]\s*)?([\s\S]*)$/);
    return { key: `${run.runId}#${kind}${i}`, kind, what: line(what, 260), by, where: item.codeCheck?.where || at, check: item.codeCheck };
  };
  const all = [
    ...(syn.agree || []).map((a, i) => a.covers?.length && point('agreed', a, i, (a.reviewers || []).join(', '))),
    ...(syn.only_one || []).map((o, i) => o.severity === 'high' && point('warned', o, i, o.reviewer || '')),
  ].filter((p) => p && p.what && !changedSince(p.check, repo));
  const rank = (p) => (p.kind === 'agreed' ? 0 : p.check?.status === 'found' ? 1 : 2);
  return all.sort((a, b) => rank(a) - rank(b)).map(({ check, ...p }) => p);
}

export const chatPointKey = (chatId, what) => `${chatId}#${line(what, 400).toLowerCase().slice(0, 90)}`;

/**
 * One list per session, newest session first. A point that came up again later is listed once, with the newest session.
 * `runs` carry `points` and, when their next step was never taken, `openStep`. `listed` are steps already shown elsewhere.
 */
export function stillNeeded({ runs = [], chats = [], ideas = [], done = {}, listed = [] }) {
  const sessions = [
    ...runs.map((r) => ({
      runId: r.runId, title: line(r.title || r.question, 160), createdAt: r.createdAt,
      points: [...(r.openStep ? [{ key: r.runId, kind: 'step', what: line(r.openStep, 260) }] : []), ...(r.points || [])],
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
  const seen = [...listed];
  return sessions.map(({ points, most, ...session }) => {
    const left = [];
    for (const p of points) {
      if (left.length === most) break;
      if (done[p.key] || seen.some((s) => samePoint(s, p.what))) continue;
      seen.push(p.what);
      left.push(p);
    }
    return { ...session, points: left };
  }).filter((s) => s.points.length);
}
