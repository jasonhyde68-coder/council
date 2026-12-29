/**
 * The keys somebody gives Council for models they pay per question.
 *
 * A key goes from the page to one file on this computer, and from there only to the company it belongs to. It is never sent back to
 * the page, never put in an error, and no AI app can hand one in or ask for it: only the page of the app reaches this.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// The order counts: "sk-" alone is what is left after the two that say more
const KINDS = [
  { id: 'openrouter', name: 'OpenRouter', env: 'OPENROUTER_API_KEY', looks: /^sk-or-/, ask: (key) => ['https://openrouter.ai/api/v1/key', { authorization: `Bearer ${key}` }] },
  { id: 'claude', name: 'Claude', env: 'ANTHROPIC_API_KEY', looks: /^sk-ant-/, ask: (key) => ['https://api.anthropic.com/v1/models', { 'x-api-key': key, 'anthropic-version': '2023-06-01' }] },
  { id: 'gemini', name: 'Gemini', env: 'GEMINI_API_KEY', looks: /^AIza/, no: [400, 401], ask: (key) => ['https://generativelanguage.googleapis.com/v1beta/models', { 'x-goog-api-key': key }] },
  { id: 'codex', name: 'ChatGPT', env: 'OPENAI_API_KEY', looks: /^sk-/, ask: (key) => ['https://api.openai.com/v1/models', { authorization: `Bearer ${key}` }] },
];

export const keyFile = () => path.join(process.env.COUNCIL_HOME || path.join(os.homedir(), '.council'), '.env');
const plainError = (words) => Object.assign(new Error(words), { status: 400 });

/** Whose key this is, from how it starts. A whole line from a guide, NAME=key, is fine too. Says no in words somebody can act on. */
export function readKey(text, wanted = '') {
  const key = String(text || '').trim().replace(/^(?:export\s+)?[A-Z][A-Z0-9_]*\s*=\s*/, '').replace(/^(["'])(.*)\1$/, '$2').trim();
  if (!key) throw plainError('There is no key here yet.');
  if (!/^[A-Za-z0-9._~+/=:-]{20,400}$/.test(key)) throw plainError('This is not a whole key. Copy it again, from start to end.');
  const asked = KINDS.find((k) => k.id === wanted), found = KINDS.find((k) => k.looks.test(key));
  if (asked && found && found !== asked) throw plainError(`This is a key from ${found.name}, not from ${asked.name}.`);
  if (!asked && !found) throw plainError('Council does not know whose key this is. It works with keys from OpenRouter, Claude, ChatGPT and Gemini.');
  return { kind: asked || found, key };
}

/** The lines of the file with this one put in, changed or taken out. Everything else in it stays as it was. */
function withLine(text, env, line) {
  const end = text.includes('\r\n') ? '\r\n' : '\n', own = new RegExp(`^\\s*(?:export\\s+)?${env}\\s*=`);
  const lines = text.split(/\r?\n/), at = lines.findIndex((l) => own.test(l));
  const kept = lines.filter((l, i) => !own.test(l) || (line && i === at)).map((l) => (own.test(l) ? line : l));
  if (line && at < 0) kept.splice(kept.at(-1) === '' ? -1 : kept.length, 0, line);
  return kept.join(end).replace(/(?:\r?\n)*$/, end);
}
function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const at = fs.existsSync(file) ? fs.realpathSync(file) : file; // a link stays a link
  const next = `${at}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(next, text, { mode: 0o600 });
    fs.renameSync(next, at);
  } catch (err) {
    fs.rmSync(next, { force: true });
    throw plainError(`Council could not save it in ${at}. ${err.code === 'EPERM' || err.code === 'EACCES' ? 'The file is open or locked.' : ''}`.trim());
  }
}
const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
/** Several lines at once, so that what belongs together is never half there. An empty one is taken out. */
export function putLines(file, values) {
  const text = read(file), next = Object.entries(values).reduce((sum, [env, value]) => withLine(sum, env, value ? `${env}=${value}` : ''), text);
  if (next.trim() || text) write(file, next);
}

export function keyDesk({ file = keyFile, fetchImpl = fetch, using = () => '' } = {}) {
  return {
    /** Asks the company whether it knows this key. That costs nothing. Only a clear no is a no. */
    async check(kind, key) {
      const [url, headers] = kind.ask(key);
      try {
        const res = await fetchImpl(url, { headers, redirect: 'error', signal: AbortSignal.timeout(12_000) });
        return res.ok ? 'yes' : (kind.no || [401]).includes(res.status) ? 'no' : 'unknown';
      } catch {
        return 'unknown';
      }
    },
    async save(text, wanted = '') {
      const { kind, key } = readKey(text, wanted);
      const known = await this.check(kind, key);
      if (known === 'no') throw plainError(`${kind.name} does not accept this key. Copy it again, or make a new one.`);
      write(file(), withLine(read(file()), kind.env, `${kind.env}=${key}`));
      const used = using(kind.env);
      return { id: kind.id, name: kind.name, checked: known === 'yes', other: Boolean(used && used !== key) };
    },
    remove(id) {
      const kind = KINDS.find((k) => k.id === id);
      if (!kind) throw plainError('Council does not keep a key like that.');
      const text = read(file()), next = withLine(text, kind.env, '');
      const had = text.split(/\r?\n/).some((l) => new RegExp(`^\\s*(?:export\\s+)?${kind.env}\\s*=`).test(l));
      if (had) write(file(), next);
      return { id: kind.id, name: kind.name, had, other: Boolean(using(kind.env)) };
    },
  };
}
