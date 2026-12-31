/**
 * What is left of each plan, as the apps themselves report it: for the current session (5 hours) and for the week.
 * Antigravity and Codex can be asked at any time, and no model runs. Claude only says it along with an answer, so its
 * numbers are as old as its last answer. A number no app reported is never shown.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, execFileSync, spawn } from 'node:child_process';

const ASK_AGAIN_MS = 60_000;
const NOT_FRESH_MS = 10 * 60_000;
const GIVE_UP_MS = 12_000;

/** "3:05 PM", "tomorrow 9:00 AM" or "Mon, Dec 28, 3:05 PM", in the user's own time zone. */
export function formatResetTime(when, now = new Date()) {
  const d = new Date(when);
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const daysAway = Math.round((day(d) - day(now)) / 86400000);
  if (daysAway <= 0) return time;
  if (daysAway === 1) return `tomorrow ${time}`;
  return `${d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}, ${time}`;
}

/** When a number was seen: "2:10 PM" today, otherwise the day. */
export function formatSeen(at, now) {
  const d = new Date(at);
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Whole percent left. Says 0 only when nothing is left. */
function percentLeft(used) {
  if (typeof used !== 'number' || !Number.isFinite(used)) return null;
  const left = Math.max(0, Math.min(100, 100 - used));
  return left > 0 ? Math.max(1, Math.round(left)) : 0;
}
const seconds = (n) => (typeof n === 'number' && n > 0 ? new Date(n * 1000).toISOString() : null);
const some = (plan) => (plan.session || plan.week ? plan : null);

/** `agy usage`: one tab-separated row per limit, with the percent left and when it resets. */
export function readAntigravityUsage(text) {
  const plan = { session: null, week: null, blocked: false };
  for (const line of String(text || '').split(/\r?\n/)) {
    const [bucket = '', kind = '', amount = '', reset = ''] = line.split('\t').map((s) => s.trim());
    const pct = amount.match(/(\d+(?:\.\d+)?)\s*%/);
    if (!/gemini/i.test(bucket) || !pct) continue;
    const limit = { left: percentLeft(100 - Number(pct[1])), resetAt: Number.isNaN(Date.parse(reset)) ? null : new Date(reset).toISOString() };
    if (/five hour|5[\s-]?h/i.test(kind)) plan.session = limit;
    else if (/week/i.test(kind)) plan.week = limit;
  }
  return some(plan);
}

/** Codex's answer to `account/rateLimits/read`: percent used, in windows given in minutes. */
export function readCodexUsage(answer) {
  const limits = answer?.rateLimits;
  if (!limits) return null;
  const plan = { session: null, week: null, blocked: false };
  for (const w of [limits.primary, limits.secondary]) {
    const left = percentLeft(w?.usedPercent);
    if (left === null || !(w.windowDurationMins > 0)) continue;
    plan[w.windowDurationMins <= 24 * 60 ? 'session' : 'week'] = { left, resetAt: seconds(w.resetsAt) };
  }
  const credits = limits.credits || {};
  plan.blocked = Boolean(limits.rateLimitReachedType || answer.ordinaryUsageAllowed === false) && !credits.hasCredits && !credits.unlimited;
  return some(plan);
}

/** The `rate_limit_info` that the Claude app sends along with an answer: share used, from 0 to 1. */
export function readClaudeUsage(info) {
  if (!info) return null;
  const windows = info.unifiedWindows || (info.rateLimitType ? { [info.rateLimitType]: info } : {});
  const read = (w) => {
    const left = typeof w?.utilization === 'number' ? percentLeft(w.utilization * 100) : null;
    return left === null ? null : { left, resetAt: seconds(w.resetsAt) };
  };
  return some({
    session: read(windows.five_hour),
    week: read(windows.seven_day),
    blocked: info.status === 'rejected' && !info.isUsingOverage,
  });
}

function usageFile() {
  return path.join(process.env.COUNCIL_HOME || path.join(os.homedir(), '.council'), 'plan-usage.json');
}
function readSaved() {
  try {
    return JSON.parse(fs.readFileSync(usageFile(), 'utf8')) || {};
  } catch {
    return {};
  }
}
/** Remembers what an app just said, or forgets the old numbers when it reports no limits. */
export function savePlanUsage(id, plan, now = new Date()) {
  const all = readSaved();
  if (plan) all[id] = { ...plan, model: plan.model || all[id]?.model, at: now.toISOString() };
  else delete all[id];
  try {
    fs.mkdirSync(path.dirname(usageFile()), { recursive: true });
    fs.writeFileSync(usageFile(), JSON.stringify(all, null, 2));
  } catch { /* the numbers are only for show */ }
}

/** One plan in the form the member cards use, or null when nothing true can be said any more. */
export function describePlan(saved, now = new Date()) {
  const at = Date.parse(saved?.at || '');
  if (!Number.isFinite(at)) return null;
  // After its reset a limit starts fresh, and nobody has told us the new number yet.
  const current = (w) => (w && typeof w.left === 'number' && !(Date.parse(w.resetAt || '') <= now.getTime()) ? w : null);
  const session = current(saved.session);
  const week = current(saved.week);
  if (!session && !week) return null;
  const label = (w) => (w?.resetAt ? formatResetTime(w.resetAt, now) : null);
  // People work against the limit of the session. The week counts once it is nearly gone, because then it stops them for days, or when it is all an app reports.
  const lowLimit = week && week.left <= (saved.session ? 5 : 20) ? 'week' : session && session.left <= 20 ? 'session' : null;
  const low = lowLimit && (lowLimit === 'week' ? ['Weekly', week] : ['5-hour', session]);
  const empty = [session, week].filter((w) => w?.left === 0 && w.resetAt).sort((a, b) => Date.parse(b.resetAt) - Date.parse(a.resetAt))[0];
  return {
    fiveHourPct: session?.left ?? null,
    fiveHourResetLabel: label(session),
    weeklyPct: week?.left ?? null,
    weeklyResetLabel: label(week),
    sessionOverLabel: saved.session && !session ? formatSeen(Date.parse(saved.session.resetAt), now) : null,
    lowLimit,
    lowWarning: low ? `${low[0]} limit low (${low[1].left}% left${label(low[1]) ? ` · resets ${label(low[1])}` : ''})` : null,
    backAtIso: saved.blocked && empty ? empty.resetAt : null,
    backLabel: saved.blocked && empty ? label(empty) : null,
    fetchedAt: saved.at,
    seenLabel: now.getTime() - at > NOT_FRESH_MS ? formatSeen(at, now) : null,
  };
}

/** Whether an app has said, after a given moment, that its plan can answer again. Then an older "limit reached" is over. */
export function planIsOpenSince(id, since) {
  const plan = readSaved()[id];
  if (!plan || plan.blocked || !(Date.parse(plan.at || '') > Date.parse(since || ''))) return false;
  const limits = [plan.session, plan.week].filter(Boolean);
  return limits.length > 0 && limits.every((w) => w.left > 0);
}

/** What is known right now for each plan. Asks nobody. */
export function getPlanUsage(now = new Date()) {
  const saved = readSaved();
  return Object.fromEntries(['claude', 'codex', 'gemini'].map((id) => [id, describePlan(saved[id], now)]));
}

/** The model an app uses when nobody picks one, by the name the app itself gave. Antigravity does not say. */
export function getUsualModels() {
  const saved = readSaved();
  return { claude: saved.claude?.model || null, codex: saved.codex?.model || null };
}

/** Lets a one-off command end without waiting for this program. */
export function letGo(child) {
  child.unref();
  for (const pipe of [child.stdin, child.stdout, child.stderr]) pipe?.unref?.();
}
/** Ends a program and everything it started. `now` is for when Council itself is closing and cannot wait. */
export function endAll(child, { now = false } = {}) {
  if (!child.pid || child.exitCode !== null) return;
  try {
    if (process.platform !== 'win32') process.kill(-child.pid, 'SIGKILL'); // needs a program that was started detached
    else if (now) execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    else execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }, () => {});
  } catch {
    child.kill('SIGKILL');
  }
}
/** How to start an app: on Windows some are small scripts that need a command window. */
export function starting(exe) {
  const shell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(exe);
  return { program: shell ? `"${exe}"` : exe, options: { windowsHide: true, env: { ...process.env, COUNCIL_ACTIVE: '1', XAI_API_KEY: undefined }, shell } }; // with that key, Grok would say it is signed in without a plan
}

export function askAntigravity(exe, { args = ['usage'], background = false } = {}) {
  return new Promise((resolve, reject) => {
    const { program, options } = starting(exe);
    const child = execFile(program, args, { ...options, timeout: GIVE_UP_MS }, (err, stdout) => (err ? reject(err) : resolve(readAntigravityUsage(stdout))));
    if (background) letGo(child);
  });
}

/** Asks the Codex app for its limits and its usual model, over the same line its own window uses. No model runs. */
export function askCodex(exe, { args = ['app-server'], background = false } = {}) {
  return new Promise((resolve, reject) => {
    const { program, options } = starting(exe);
    const child = spawn(program, args, { ...options, stdio: ['pipe', 'pipe', 'ignore'] });
    let modelWait, receivedModels = false, reading, settled = false;
    const finish = (how, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(modelWait);
      clearTimeout(timer);
      child.stdin.end();
      child.kill();
      how(value);
    };
    const timer = setTimeout(() => finish(reject, new Error('Codex did not say what is left')), GIVE_UP_MS);
    if (background) {
      letGo(child);
      timer.unref();
    }
    const say = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
    let text = '';
    let model;
    child.stdout.on('data', (d) => {
      text += d;
      for (let end; (end = text.indexOf('\n')) >= 0;) {
        const line = text.slice(0, end);
        text = text.slice(end + 1);
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          continue;
        }
        if (message.id === 1) {
          say({ method: 'initialized' });
          say({ id: 3, method: 'model/list', params: {} });
          say({ id: 2, method: 'account/rateLimits/read' });
        } else if (message.id === 3) {
          receivedModels = true;
          model = (message.result?.data || []).find((m) => m.isDefault)?.id;
          if (reading) finish(resolve, { ...reading, model });
        } else if (message.id === 2) {
          if (message.error) finish(reject, new Error('Codex cannot say what is left'));
          else {
            const plan = readCodexUsage(message.result);
            // Responses may arrive out of order. Give the model list a
            // bounded chance to arrive without losing a valid usage reading.
            reading = plan;
            if (!plan || receivedModels) finish(resolve, plan && { ...plan, model });
            else modelWait = setTimeout(() => finish(resolve, plan), 500);
          }
        }
      }
    });
    child.stdin.on('error', () => {});
    child.on('error', (err) => finish(reject, err));
    child.on('close', () => finish(reject, new Error('Codex closed before it answered')));
    say({ id: 1, method: 'initialize', params: { clientInfo: { name: 'local_app', title: 'Local app', version: '1.0.0' } } });
  });
}

const asking = new Map();
const askedAt = {};
/**
 * Asks Antigravity and Codex again, each at most once a minute. An app that cannot answer keeps its last numbers,
 * which then show how old they are.
 */
export function refreshPlanUsage({ gemini, codex } = {}, { maxAgeMs = ASK_AGAIN_MS, background = false } = {}) {
  const saved = readSaved();
  return Promise.all([['gemini', gemini, askAntigravity], ['codex', codex, askCodex]].map(([id, exe, ask]) => {
    if (!exe) return null;
    if (asking.has(id)) return asking.get(id);
    if (Date.now() - Math.max(askedAt[id] || 0, Date.parse(saved[id]?.at || '') || 0) < maxAgeMs) return null;
    askedAt[id] = Date.now();
    const job = ask(exe, { background })
      // Unrecognized CLI output is not a new reading. Keep the original
      // observation time so describePlan can age and expire each window.
      .then((plan) => { if (plan) savePlanUsage(id, plan); })
      .catch(() => {})
      .finally(() => asking.delete(id));
    asking.set(id, job);
    return job;
  }));
}
