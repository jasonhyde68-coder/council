/**
 * Signing in to Claude, Codex, Antigravity or Grok: Council starts the app's own sign-in without a window, the app opens its
 * maker's page in the browser, and the end of that command says it is done. Whether an old sign-in exists says nothing,
 * because someone may be changing accounts. Council never sees a password. A page may show a code instead of coming
 * back; that code goes straight to the app and is kept nowhere.
 */
import { spawn } from 'node:child_process';
import { endAll, starting } from './plan-usage.mjs';

const GIVE_UP_MS = 10 * 60_000;
const LOOK_MS = 25_000; // how long one look waits for news
const ANSWER_MS = 15_000; // how long an app may take to say who is signed in
const END_MS = 5_000; // how long ending an app may take

/** Whether something was over in time. */
const within = (promise, ms) => new Promise((resolve) => {
  const timer = setTimeout(() => resolve(false), ms);
  Promise.resolve(promise).then(() => { clearTimeout(timer); resolve(true); });
});

const accountOf = (said) => {
  try {
    const { email, orgId } = JSON.parse(said);
    return [email, orgId].filter(Boolean).join(' ');
  } catch {
    return '';
  }
};
// signsOut: a new sign-in signs the last account out before the page opens. Codex does that itself, see login.rs in openai/codex.
const APPS = {
  claude: { login: ['auth', 'login'], status: ['auth', 'status'], who: accountOf, hosts: ['claude.ai', 'claude.com', 'console.anthropic.com', 'platform.claude.com'] },
  codex: { signsOut: true, login: ['login'], status: ['login', 'status'], who: () => '', hosts: ['auth.openai.com'] }, // it does not say which account
  // Someone who is signed in to Antigravity has to be signed out before another account can sign in.
  gemini: { signsOut: true, login: ['login'], status: ['login', '--status'], logout: ['logout'], who: (said) => said.match(/signed in as (\S+)/i)?.[1] || '', hosts: ['accounts.google.com', 'antigravity.google'] },
  // It has no question of its own for this, but its list of models begins with it. Somebody with only a key has no plan.
  grok: { signsOut: true, login: ['login'], status: ['models'], isIn: (said) => /you are logged in/i.test(said) && !/api.?key/i.test(said), who: () => '', hosts: ['auth.x.ai', 'accounts.x.ai', 'grok.com'] },
};
export const canSignIn = (id) => Object.hasOwn(APPS, id);

/** The sign-in page an app names, and only when it is a page of its maker. */
export function signInPage(id, said) {
  const plain = String(said).replace(/\x1b\[[0-9;]*[a-z]/gi, '');
  for (const [found] of plain.matchAll(/https:\/\/[^\s"'<>\x00-\x1f]+(?=\s)/g)) { // the rest of a line may still be on its way
    try {
      const url = new URL(found);
      if (APPS[id].hosts.includes(url.hostname) && !url.port && !url.username && !url.password) return url.href;
    } catch { /* not an address */ }
  }
  return '';
}

/**
 * All sign-ins of one Council. `find` gives the program of an app: { exe, before }, or null when it is not here.
 * `signedIn` hears what the app itself says afterwards: whether someone is signed in, and whether it may be another account.
 */
export function signInDesk({ find, signedIn = () => {}, giveUpMs = GIVE_UP_MS, lookMs = LOOK_MS, answerMs = ANSWER_MS }) {
  const jobs = new Map();
  const running = new Set();
  const stopAtExit = () => running.forEach((child) => endAll(child, { now: true }));

  function run(id, args) {
    const { exe, before = [] } = find(id);
    const { program, options } = starting(exe);
    const child = spawn(program, [...before, ...args], { ...options, detached: process.platform !== 'win32', stdio: ['pipe', 'pipe', 'pipe'] });
    if (!running.size) process.once('exit', stopAtExit);
    running.add(child);
    child.stdin.on('error', () => {});
    child.over = new Promise((resolve) => {
      const end = (code) => {
        running.delete(child);
        if (!running.size) process.off('exit', stopAtExit);
        resolve(code);
      };
      child.on('error', () => end(-1));
      child.on('close', end);
    });
    child.hear = (listen) => [child.stdout, child.stderr].forEach((pipe) => pipe.setEncoding('utf8').on('data', listen));
    return child;
  }
  /** What the app says about itself. `yes` is null when it does not answer. */
  async function ask(id, job) {
    const child = job.child = run(id, APPS[id].status);
    let said = '';
    let late = false;
    child.hear((d) => { said += d; });
    child.stdin.end();
    const timer = setTimeout(() => { late = true; endAll(child); }, answerMs);
    const code = await child.over;
    clearTimeout(timer);
    const { who, isIn = () => true } = APPS[id], yes = code === 0 && isIn(said);
    return { yes: late || child.stopped || code === null || code < 0 ? null : yes, who: yes ? who(said) : '', saysNo: /not (?:signed|logged) in|not authenticated|"loggedIn":\s*false/i.test(said) };
  }

  const view = (job) => ({ state: job.state, rev: job.rev, page: job.page, code: job.code, wrongCode: job.wrongCode });
  function tell(job, news) {
    Object.assign(job, news);
    job.rev += 1;
    job.waiting.splice(0).forEach((go) => go());
  }
  const isOpen = (job) => job.state === 'waiting';
  /** The first reason to stop counts. The app is ended with everything it started, so its place is free for a next try. */
  async function stop(job, state) {
    const first = isOpen(job);
    if (first) tell(job, { state, page: '', code: false });
    if (first && job.child) { // later on, only the question who is signed in now may still be open
      job.child.stopped = true; // what it says from here on is no answer
      endAll(job.child);
      job.stuck = !(await within(job.child.over, END_MS));
      if (job.stuck) job.child.kill();
    }
    await within(job.over, ANSWER_MS + END_MS);
  }

  async function signIn(id, job, { another, check }) {
    const timer = setTimeout(() => stop(job, 'late'), giveUpMs);
    const was = await ask(id, job);
    // Nobody is signed out without having been asked, also not by a page that did not know someone is signed in.
    if (!isOpen(job) || check || (!another && APPS[id].signsOut && was.yes !== false)) {
      clearTimeout(timer);
      if (!isOpen(job)) return;
      if (was.yes !== null) signedIn(id, was.yes, { sameAccount: false, saysNo: was.saysNo });
      return tell(job, { state: was.yes === null ? 'unsure' : was.yes ? 'done' : 'failed' });
    }
    let code = 0;
    if (another && APPS[id].logout && was.yes !== false) {
      job.child = run(id, APPS[id].logout);
      job.child.hear(() => {});
      job.child.stdin.end();
      code = await job.child.over;
    }
    if (isOpen(job) && code === 0) {
      let said = '';
      job.child = run(id, APPS[id].login);
      job.child.hear((d) => {
        said = (said + d).slice(-20_000);
        if (!isOpen(job)) return;
        const page = job.page || signInPage(id, said);
        const takesCode = job.code || /paste[^\n]*\bcode\b/i.test(said);
        if (page !== job.page || takesCode !== job.code) tell(job, { page, code: takesCode });
        if (job.sentCode && /look like|invalid|not valid|incorrect|wrong|expired|denied|fail|error/i.test(d)) {
          job.sentCode = false;
          setTimeout(() => { if (isOpen(job)) tell(job, { wrongCode: true }); }, 700); // a code that worked ends the command
        }
      });
      code = await job.child.over;
    }
    clearTimeout(timer);
    // Also after Cancel: whoever changes accounts may be signed out by now, and that has to show.
    const is = await ask(id, job);
    if (is.yes !== null) signedIn(id, is.yes, { sameAccount: Boolean(is.who) && is.who === was.who });
    if (isOpen(job)) tell(job, { state: code !== 0 || is.yes === false ? 'failed' : is.yes ? 'done' : 'unsure', page: '', code: false });
  }

  /** A page only reaches the sign-in it began itself, not the one that took its place. */
  const mine = (id, attempt) => { const job = jobs.get(id); return job?.attempt === attempt ? job : undefined; };

  return {
    /** Opens the maker's page. A second press starts over, so that the page opens again. `check` only asks the app how it stands. */
    async start(id, { another = false, check = false, attempt } = {}) {
      if (!canSignIn(id)) throw new Error('Council can only sign in to Claude, Codex, Antigravity and Grok.');
      if (!find(id)) return { state: 'missing', rev: 0 };
      const old = jobs.get(id);
      const job = { attempt, state: 'waiting', rev: 1, page: '', code: false, wrongCode: false, sentCode: false, child: null, stuck: false, waiting: [], over: null };
      jobs.set(id, job);
      if (old) await stop(old, 'cancelled');
      if (isOpen(job)) job.over = signIn(id, job, { another, check }).catch(() => { if (isOpen(job)) tell(job, { state: 'failed' }); });
      return view(job);
    },
    /** Waits until something is different from what the page has seen, or for half a minute. */
    async look(id, rev = 0, attempt) {
      const job = mine(id, attempt);
      if (!job) return { state: 'cancelled', rev: 0 };
      if (job.rev === rev && isOpen(job)) {
        await new Promise((go) => {
          const timer = setTimeout(go, lookMs);
          job.waiting.push(() => { clearTimeout(timer); go(); });
        });
      }
      return view(job);
    },
    code(id, text, attempt) {
      const job = mine(id, attempt);
      const code = String(text || '').trim();
      if (!job || !isOpen(job) || !job.code) return { state: job?.state || 'cancelled', rev: job?.rev || 0 };
      if (!/^[\x21-\x7e]{4,4000}$/.test(code)) tell(job, { wrongCode: true });
      else {
        Object.assign(job, { wrongCode: false, sentCode: true });
        job.child.stdin.write(`${code}\n`);
      }
      return view(job);
    },
    async cancel(id, attempt) {
      const job = mine(id, attempt);
      if (job) await stop(job, 'cancelled');
      return { state: 'cancelled', rev: job?.rev || 0, stuck: Boolean(job?.stuck) };
    },
    busy: () => [...jobs.values()].some(isOpen),
    close: () => Promise.all([...jobs.values()].map((job) => stop(job, 'cancelled'))),
  };
}

/**
 * Asks each app itself whether someone is signed in, never a model. Its files don't always say: Antigravity makes the same
 * ones for someone who never signed in. A no only counts in words, since an older app may not know the question.
 */
export async function askWhoIsSignedIn({ find, signedIn, ids = Object.keys(APPS) }) {
  const desk = signInDesk({ find, signedIn: (id, yes, { saysNo }) => { if (yes || saysNo) signedIn(id, yes); } });
  await Promise.all(ids.map(async (id) => {
    const { state, rev } = await desk.start(id, { check: true });
    if (state === 'waiting') await desk.look(id, rev);
  }));
}
