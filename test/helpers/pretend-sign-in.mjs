/**
 * A made-up app that signs in the way Claude, Codex and Antigravity do, with accounts that only exist in one folder.
 * Run as a program: node pretend-sign-in.mjs <folder> <id> <the command Council gives>. What the person does on the
 * page is a file: <id>.does holds "ok <account>", "no" or nothing yet.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PAGES = { claude: 'https://claude.ai/oauth/authorize?made=up', codex: 'https://auth.openai.com/oauth/authorize?made=up', gemini: 'https://accounts.google.com/o/oauth2/auth?made=up', grok: 'https://auth.x.ai/oauth2/authorize?made=up' };
const me = fileURLToPath(import.meta.url);

/** These made-up apps, for Council and for a test that plays the person. */
export function pretendApps(dir, { without = [] } = {}) {
  const file = (id, what) => path.join(dir, `${id}.${what}`);
  const read = (id, what) => { try { return fs.readFileSync(file(id, what), 'utf8'); } catch { return ''; } };
  return {
    find: (id) => (without.includes(id) ? null : { exe: process.execPath, before: [me, dir, id] }),
    account: (id) => read(id, 'account'),
    began: (id) => read(id, 'began').length, // how often the page opened
    noStatus: (id, yes = true) => (yes ? fs.writeFileSync(file(id, 'silent'), '') : fs.rmSync(file(id, 'silent'), { force: true })), // the app gives no answer
    signedIn: (id, who) => fs.writeFileSync(file(id, 'account'), who),
    onPage: (id, does) => fs.writeFileSync(file(id, 'does'), does),
    alive: (id) => { try { process.kill(Number(read(id, 'pid')), 0); return true; } catch { return false; } },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === me) {
  const [dir, id, ...args] = process.argv.slice(2);
  const file = (what) => path.join(dir, `${id}.${what}`);
  const account = () => (fs.existsSync(file('account')) ? fs.readFileSync(file('account'), 'utf8') : '');
  const command = args.join(' ');
  const enter = (who) => { fs.writeFileSync(file('account'), who); console.log('Login successful.'); process.exit(0); };
  if (/status/.test(command)) {
    if (fs.existsSync(file('silent'))) await new Promise((r) => setTimeout(r, 60_000));
    const who = account();
    if (id === 'claude') console.log(JSON.stringify({ loggedIn: Boolean(who), email: who || undefined }));
    else console.log(!who ? 'Not logged in' : id === 'codex' ? 'Logged in using ChatGPT' : `Signed in as ${who} (Google OAuth).`);
    process.exit(who ? 0 : 1);
  }
  if (command === 'models') { // Grok says it above its models, and ends well either way
    console.log((account() ? 'You are logged in with grok.com.' : 'You are not authenticated.') + '\n\nDefault model: grok-4.7\n\nAvailable models:\n  * grok-4.7 (default)');
    process.exit(0);
  }
  if (command === 'logout') { fs.rmSync(file('account'), { force: true }); process.exit(0); }
  if (id === 'gemini' && account()) { console.log(`Signed in as ${account()} (Google OAuth).`); process.exit(0); }
  if (id === 'codex') fs.rmSync(file('account'), { force: true }); // Codex signs out before its page opens
  fs.rmSync(file('does'), { force: true });
  fs.writeFileSync(file('pid'), String(process.pid));
  fs.appendFileSync(file('began'), '.');
  process.stdout.write(`Opening browser to sign in…\nIf the browser didn't open, visit:\n${PAGES[id]}\n${id === 'claude' ? 'Paste code here if prompted > ' : ''}`);
  process.stdin.setEncoding('utf8').on('data', (code) => (/#/.test(code) ? enter('by-code@example.com') : /slow/.test(code) ? console.log('Checking code…') : console.error("That doesn't look like the full code.")));
  setInterval(() => {
    const does = fs.existsSync(file('does')) ? fs.readFileSync(file('does'), 'utf8') : '';
    if (does.startsWith('ok ')) enter(does.slice(3));
    if (does === 'no') { console.error('Access denied'); process.exit(1); }
  }, 30);
}
