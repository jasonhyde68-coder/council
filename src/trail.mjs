/**
 * The trail of one person through their own Council: what they pressed, what appeared, and what sat in the wrong place. It is off
 * until they switch it on, stays on this computer, and never has anything they typed in it. An agent they ask can read it next to
 * the answers and see what happened on the way.
 */
import fs from 'node:fs';
import path from 'node:path';
import { scanSecrets } from './context.mjs';

const MOST_BYTES = 5 * 1024 * 1024; // for a day
const KEEP_DAYS = 14;
const dirOf = (councilHome) => path.join(councilHome, 'trail');
const daysIn = (dir) => { try { return fs.readdirSync(dir).filter((f) => /^\d{4}-\d\d-\d\d\.jsonl$/.test(f)).sort(); } catch { return []; } };
const words = (v, most = 120) => { const text = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, most); return scanSecrets(text).findings.length ? '(left out)' : text; };
const box = (v) => (Array.isArray(v) && v.length === 4 && v.every(Number.isFinite) ? v.map(Math.round) : undefined);

/** Only what belongs in a trail, whatever the page sends. */
function clean(e) {
  if (!e || !['press', 'typed', 'screen'].includes(e.kind)) return null;
  const at = Number.isFinite(Date.parse(e.at)) ? new Date(e.at).toISOString() : new Date().toISOString(), on = { at, kind: e.kind, card: words(e.card, 60), run: words(e.run, 60) };
  if (e.kind === 'press') return { ...on, what: words(e.what), id: words(e.id, 60), box: box(e.box) };
  if (e.kind === 'typed') return { ...on, id: words(e.id, 60), letters: Math.max(0, Math.round(Number(e.letters) || 0)) };
  return { ...on, mode: words(e.mode, 30), size: words(e.size, 20), up: (Array.isArray(e.up) ? e.up : []).slice(0, 8).map((u) => ({ what: words(u?.what), box: box(u?.box) })), off: (Array.isArray(e.off) ? e.off : []).slice(0, 12).map((o) => ({ what: words(o?.what), is: words(o?.is), box: box(o?.box) })) };
}
export function addToTrail(events, { councilHome }) {
  const rows = (Array.isArray(events) ? events : []).slice(0, 200).map(clean).filter(Boolean);
  if (!rows.length) return 0;
  const dir = dirOf(councilHome), file = path.join(dir, new Date().toISOString().slice(0, 10) + '.jsonl');
  fs.mkdirSync(dir, { recursive: true });
  if (fs.existsSync(file) && fs.statSync(file).size > MOST_BYTES) return 0;
  fs.appendFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + '\n', { mode: 0o600 });
  for (const old of daysIn(dir).slice(0, -KEEP_DAYS)) fs.rmSync(path.join(dir, old), { force: true });
  return rows.length;
}
export function dropTrail({ councilHome }) {
  const dir = dirOf(councilHome);
  for (const day of daysIn(dir)) fs.rmSync(path.join(dir, day), { force: true });
}
