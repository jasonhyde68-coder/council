/**
 * What was done and when: the saved versions (commits) of a project, whoever or whatever made them, and the stretches of
 * work they belong to. It only reads Git and what Council already saved. No AI is asked anything.
 */
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getCouncilHome, getWorkspaceStateDir, writeJsonAtomic } from './workspace.mjs';
import { overlap } from './still-needed.mjs';
import { wordStems } from './synthesizer.mjs';

const HOUR = 60 * 60 * 1000;
/** Nothing for this long, and the next thing someone does is a new session. */
const BREAK = 2 * HOUR;
const MOST_COMMITS = 300;
const MOST_SESSIONS = 60;
const DAYS_BACK = 60;

const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'core.quotepath=off', ...args], { cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 20 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

/** "feat(login): add codes" and "council: Add codes" both say "Add codes" to someone who does not write commits. */
export function plainSubject(subject) {
  const text = String(subject || '').replace(/^(?:council:\s*)?(?:(?:feat|fix|docs|chore|refactor|test|tests|style|perf|build|ci|revert|wip)(?:\([^)]*\))?!?:\s*)?/i, '').trim();
  return text ? text[0].toUpperCase() + text.slice(1) : String(subject || '');
}

/** The same as something that was done: a fix is often named after what was wrong, which on its own reads like the opposite. */
const whatItDid = (subject) => {
  const [, fixed] = String(subject || '').match(/^(?:council:\s*)?fix(?:\([^)]*\))?!?:\s*(.+)$/i) || [];
  const [, several] = String(subject || '').match(/^council:\s*Fix (?:these )?(\d+ things:.+)$/i) || [];
  return fixed ? 'Fixed: ' + fixed : several ? 'Fixed ' + several : plainSubject(subject);
};

/**
 * The newest saved versions on every branch of this computer, also those made in an editor or by another AI.
 * `skip` are branches of copies that nobody has said yes to yet. An empty list when the folder has no versions.
 */
export function recentCommits(repo, { skip = [], days = DAYS_BACK, most = MOST_COMMITS } = {}) {
  if (!repo || repo === '__general__' || !path.isAbsolute(repo)) return [];
  // Going through every version takes a while, so it is done again only when a branch has moved
  let tips = '';
  try { tips = [git(repo, 'rev-parse', 'HEAD', '--branches'), days, most, ...skip].join(); } catch { return []; }
  if (known.get(repo)?.tips !== tips) known.set(repo, { tips, list: readCommits(repo, { skip, days, most }) });
  return known.get(repo).list;
}
const known = new Map();
function readCommits(repo, { skip, days, most }) {
  const log = (...which) => git(repo, 'log', ...which, '--no-merges', `--since=${days}.days`, `--max-count=${most}`, '--name-only',
    '--pretty=format:%x1e%H%x1f%h%x1f%cI%x1f%ae%x1f%an%x1f%s%x1f%b%x1f', '--', '.');
  try {
    const out = log(...skip.filter(Boolean).map((b) => `--exclude=${b}`), '--branches', 'HEAD');
    let me = '';
    try { me = git(repo, 'config', 'user.email').trim().toLowerCase(); } catch { /* nobody is set, so nothing is anyone else's */ }
    return out.split('\x1e').slice(1).map((part) => {
      const [id, hash, at, email, by, subject, body, files] = part.split('\x1f');
      // Compared with everything still open, so taken apart once
      const says = [plainSubject(subject), ...body.split('\n').map((l) => l.replace(/^\s*[-*]\s*/, ''))].map((l) => wordStems(l)).filter((s) => s.size >= 3).slice(0, 40);
      return {
        says, id, hash, at, subject: subject.slice(0, 200), what: whatItDid(subject).slice(0, 200),
        by: me && email.toLowerCase() !== me ? by : '', files: files.split('\n').map((f) => f.trim()).filter(Boolean),
      };
    });
  } catch {
    return [];
  }
}

/** The version that says it did this, or null. It has to share enough words to be about the same thing, and come later. */
export function saysItIsDone(point, commits) {
  const from = Date.parse(point.createdAt || 0);
  const about = wordStems(point.what);
  if (about.size < 3) return null;
  // Three words in common can be chance when there is a lot more in the point
  const same = (s) => overlap(s, about) >= 0.7 && [...s].filter((w) => about.has(w)).length >= (about.size > 6 ? 4 : 3);
  return commits.find((c) => Date.parse(c.at) > from && c.says?.some(same)) || null;
}

const quoteKnown = new Map();
/** The version that changed the line a warning was about. Null when that is not saved in a version yet, or can't be told. */
export function changedIn({ repo, file, quote, createdAt }, commits, toLookUp) {
  const name = String(file || '').replaceAll('\\', '/');
  const later = commits.filter((c) => Date.parse(c.at) > Date.parse(createdAt || 0) && c.files.some((f) => f === name || f.endsWith(`/${name}`)));
  if (later.length < 2) return later[0] || null;
  const line = String(quote || '').split('\n').map((l) => l.trim()).sort((a, b) => b.length - a.length)[0];
  const key = [repo, name, line, later[0].id].join('\0');
  if (!quoteKnown.has(key)) {
    const ask = ['log', '--branches', 'HEAD', '--no-merges', '-1', '--format=%H', `-S${line}`, `${later.at(-1).id}~1..`, '--', name];
    if (toLookUp && line) {
      toLookUp.push({ key, repo, ask });
      return later[0];
    }
    let found = '';
    try { if (line) found = git(repo, ...ask).trim(); } catch { /* the first version of a project has nothing before it */ }
    if (quoteKnown.size > 500) quoteKnown.clear();
    quoteKnown.set(key, found);
  }
  return later.find((c) => c.id === quoteKnown.get(key)) || later[0];
}

/** Asks Git what changedIn put aside, a few questions at a time, so that it knows the answers. */
export async function lookUpChanges(toLookUp) {
  const left = [...new Map(toLookUp.map((q) => [q.key, q])).values()];
  if (quoteKnown.size + left.length > 500) quoteKnown.clear();
  const next = async () => {
    for (let q = left.pop(); q; q = left.pop()) {
      const { key, repo, ask } = q;
      quoteKnown.set(key, await new Promise((done) => execFile('git', ask, { cwd: repo, encoding: 'utf8', windowsHide: true, maxBuffer: 20 * 1024 * 1024 }, (err, out) => done(err ? '' : out.trim()))));
    }
  };
  await Promise.all(Array.from({ length: 6 }, next));
}

/**
 * Everything that happened, cut into sessions wherever there was a long break. Newest first. Each one has what was asked,
 * in their own words, and the versions that were saved. `events` are the questions and chats, `commits` the versions.
 */
export function sessionsOf({ events = [], commits = [], now = Date.now() }) {
  const all = [...events.map((e) => ({ at: e.at, asked: e })), ...commits.map((c) => ({ at: c.at, commit: c }))]
    .filter((x) => Number.isFinite(Date.parse(x.at))).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const list = [];
  for (const x of all) {
    const t = Date.parse(x.at);
    let s = list.at(-1);
    if (!s || t - s.last > BREAK) {
      s = { id: x.at, from: x.at, to: x.at, last: t, asked: [], commits: [] };
      list.push(s);
    }
    s.last = t;
    s.to = x.at;
    if (x.commit) {
      const { id, says, files, ...c } = x.commit;
      s.commits.unshift({ ...c, files: files.length });
    } else {
      // A chat is one thing, however often it went back and forth in it
      const same = x.asked.chatId && s.asked.find((a) => a.chatId === x.asked.chatId);
      if (!same) s.asked.push(x.asked);
    }
  }
  return list.reverse().slice(0, MOST_SESSIONS).map(({ last, ...s }, i) => ({ ...s, now: i === 0 && now - last < BREAK }));
}

// ---- What was put away and why, kept with the project so every place that shows the list agrees ----

const notesFile = (repo, councilHome) => path.join(getWorkspaceStateDir(repo, councilHome, repo === '__general__' ? 'general' : 'repo'), 'open-points.json');
const mapOf = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});

/** `closed`: put away, with the reason. `back`: put back by hand, which beats anything Council works out by itself. `asked`: sent, and not answered yet. `names`: what someone calls an ask. `cameFrom`: the answer or talk a thought was chased from. */
export function loadNotes(repo, councilHome = getCouncilHome()) {
  let saved = {};
  try { saved = JSON.parse(fs.readFileSync(notesFile(repo, councilHome), 'utf8')) || {}; } catch { /* nothing noted yet */ }
  return { closed: mapOf(saved.closed), back: mapOf(saved.back), later: mapOf(saved.later), seen: mapOf(saved.seen), names: mapOf(saved.names), cameFrom: mapOf(saved.cameFrom), asked: Array.isArray(saved.asked) ? saved.asked.filter((a) => a?.id && a.question) : [], answeredIn: String(saved.answeredIn || '') };
}

/** Read, changed and written in one go, because an editor chat and the app can both do this. */
export function changeNotes(repo, councilHome, change) {
  const notes = loadNotes(repo, councilHome);
  change(notes);
  writeJsonAtomic(notesFile(repo, councilHome), notes);
  return notes;
}

/** Puts points away with a reason: 'solved' or 'dropped', who said so, and the version it is in when there is one. */
export function putAway({ repo, councilHome, points, why, by = 'you', note = '', hash = '', now = new Date() }) {
  return changeNotes(repo, councilHome, (n) => {
    for (const p of points) {
      n.closed[p.key] = { why, by, at: now.toISOString(), kind: p.kind || '', what: String(p.what || '').slice(0, 260), ...(note ? { note: String(note).slice(0, 240) } : {}), ...(hash ? { hash } : {}) };
      delete n.back[p.key];
      delete n.later[p.key];
    }
  });
}

export function putBack({ repo, councilHome, key, now = new Date() }) {
  return changeNotes(repo, councilHome, (n) => {
    delete n.closed[key];
    n.back[key] = now.toISOString();
  });
}
