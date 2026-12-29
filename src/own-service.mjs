/**
 * One more place to get models from: a service somebody pays, or a model that runs on their own computer. It has to answer the way
 * OpenAI's API does. Its address and its key are one thing here: they are kept together, changed together and removed together, so
 * a key never goes to another address than the one it was given for. Only the page of the app on this computer reaches the desk.
 */
import fs from 'node:fs';
import { keyFile, putLines } from './key-file.mjs';

const ADDRESS = 'COUNCIL_CUSTOM_BASE_URL', MODEL = 'COUNCIL_CUSTOM_MODEL', KEY = 'COUNCIL_CUSTOM_API_KEY';
const LOCAL = ['localhost', '127.0.0.1', '[::1]'];

/** Addresses from each one's own guide, read on 2026-12-29. That a service is here says it should fit, not that it was tried. */
export const SERVICES = [
  { name: 'Ollama', address: 'http://localhost:11434/v1' },
  { name: 'LM Studio', address: 'http://localhost:1234/v1' },
  { name: 'LiteLLM', address: 'http://localhost:4000/v1' },
  { name: 'Groq', address: 'https://api.groq.com/openai/v1', keys: 'https://console.groq.com/keys' },
  { name: 'Together', address: 'https://api.together.ai/v1', keys: 'https://api.together.ai/settings/api-keys' },
  { name: 'Hugging Face', address: 'https://router.huggingface.co/v1', keys: 'https://huggingface.co/settings/tokens' },
  { name: 'Vercel', address: 'https://ai-gateway.vercel.sh/v1', keys: 'https://vercel.com/docs/ai-gateway' },
];

const plainError = (words) => Object.assign(new Error(words), { status: 400 });
const isLocal = (url) => LOCAL.includes(url.hostname);
/** What people call it. A port on this computer can be anything, so only the usual ones have a name. */
const nameOf = (url) => SERVICES.find((s) => new URL(s.address).host === url.host.replace('127.0.0.1', 'localhost'))?.name || url.host;

/** The address as Council uses it, or a no in words somebody can act on. Only this computer may be reached without a secure line. */
export function readAddress(text) {
  let said = String(text || '').trim();
  if (!said) throw plainError('There is no address here yet.');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(said)) said = (/^(?:localhost|127\.0\.0\.1|\[::1\])(?=[:/]|$)/i.test(said) ? 'http://' : 'https://') + said;
  let url;
  try { url = new URL(said); } catch { throw plainError('This is not a whole address. Copy it again, from start to end.'); }
  if (url.username || url.password || url.search || url.hash) throw plainError('Leave out everything but the address itself. A key goes in the space for it.');
  if (!['http:', 'https:'].includes(url.protocol)) throw plainError('The address has to start with https://');
  if (url.protocol === 'http:' && !isLocal(url)) throw plainError('Only a model on this computer can do without https. Your question would travel in the open.');
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/(?:chat\/completions|models)$/, '');
  if (/['"#\s]/.test(url.href) || url.href.length > 300) throw plainError('This is not a whole address. Copy it again, from start to end.');
  return url;
}
function readServiceKey(text) {
  const key = String(text || '').trim();
  if (key && !/^[A-Za-z0-9._~+/=:-]{1,400}$/.test(key)) throw plainError('This is not a whole key. Copy it again, from start to end.');
  return key;
}

const lines = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
const lineOf = (text, name) => text.match(new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=\\s*["']?([^"'\\r\\n#]+)`, 'm'))?.[1].trim() || '';

/**
 * Which service Council uses now, or null. An address set for the whole computer goes first, as it always did, and then the
 * file's key counts only when the file has no address of its own that it belongs to.
 */
export function ownService({ file = keyFile(), env = process.env } = {}) {
  const text = lines(file), set = env[ADDRESS]?.trim(), saved = lineOf(text, ADDRESS);
  if (!set && !saved) return null;
  try {
    const url = readAddress(set || saved);
    const key = set ? env[KEY]?.trim() || (saved ? '' : lineOf(text, KEY)) : lineOf(text, KEY);
    return { url, address: url.href, name: nameOf(url), host: url.host, local: isLocal(url), key, model: (set ? env[MODEL]?.trim() : lineOf(text, MODEL)) || '', fixed: Boolean(set) };
  } catch {
    return null;
  }
}

const at = (url, path) => { const to = new URL(url); to.pathname = to.pathname.replace(/\/+$/, '') + path; return to; };
export const chatAddress = (service) => at(service.url, '/chat/completions');
const signed = (key) => (key ? { authorization: `Bearer ${key}` } : {});
export const serviceHeaders = (service) => ({ 'content-type': 'application/json', ...signed(service.key) });

/** The names a service gives its models. Those that say themselves that they do something else than talk are left out. */
function namesIn(data) {
  const all = Array.isArray(data) ? data : data?.data || data?.models;
  if (!Array.isArray(all)) return null;
  const talks = all.filter((m) => !m?.type || /^model$|chat|language|text|llm|vlm/i.test(m.type)).map((m) => String(m?.id || ''));
  return [...new Set(talks.filter((id) => /^[a-z0-9][a-z0-9._:/-]{0,159}$/i.test(id) && !/embed|whisper|rerank|\btts\b/i.test(id)))].slice(0, 1000);
}

/** Asks for the list of models. That sends no question and costs nothing. */
async function askForModels(url, key, fetchImpl) {
  const name = nameOf(url);
  let res;
  try {
    res = await fetchImpl(at(url, '/models'), { headers: signed(key), redirect: 'error', signal: AbortSignal.timeout(12_000) });
  } catch {
    throw plainError(isLocal(url) ? `Nothing answers at ${url.host}. Start it, then try again.` : `${name} could not be reached. Look at the address, or try again in a moment.`);
  }
  if ([401, 403].includes(res.status)) throw plainError(key ? `${name} does not accept this key. Copy it again, or make a new one.` : `${name} needs a key.`);
  return res.ok ? namesIn(await res.json().catch(() => null)) : null;
}

export function serviceDesk({ file = keyFile, env = process.env, fetchImpl = fetch, changed = () => {} } = {}) {
  const now = () => ownService({ file: file(), env });
  return {
    /** Saves an address with its key once something answers there. Without a new key the old one stays, but only at the same address. */
    async save(address, typed = '') {
      const url = readAddress(address), said = readServiceKey(typed), had = now();
      if (url.pathname === '/') url.pathname = '/v1'; // where nearly all of them answer
      if (had?.fixed) throw plainError(`Another address is set for this whole computer: ${had.address}. Take away ${ADDRESS} there first.`);
      const key = said || (had?.address === url.href ? had.key : '');
      if (!key && SERVICES.find((s) => s.keys && new URL(s.address).host === url.host)) throw plainError(`${nameOf(url)} needs a key.`);
      const models = await askForModels(url, key, fetchImpl);
      putLines(file(), { [ADDRESS]: url.href, [KEY]: key, [MODEL]: '' });
      changed();
      return { name: nameOf(url), models: models || [] };
    },
    remove() {
      const had = now();
      if (had?.fixed) throw plainError(`This address is set for this whole computer. Take away ${ADDRESS} there.`);
      putLines(file(), { [ADDRESS]: '', [KEY]: '', [MODEL]: '' });
      changed();
      return { name: had?.name || '', removed: true };
    },
    /** The models of the service Council uses now, asked every time: on this computer they change whenever somebody adds one. */
    async models() {
      const service = now();
      if (!service) return { name: '', models: [] };
      return { name: service.name, models: (await askForModels(service.url, service.key, fetchImpl)) || [] };
    },
  };
}

/** Who gave an answer, for a page that is kept: another service with its name, because Council can use a different one by then. */
export const whoSaid = (r) => (r.seatLabel || r.provider || 'A member') + (r.service ? ' at ' + r.service : '');
/** What to write for the model of an answer. Only a service like this one can answer with another model than the one asked for. */
export function whoAnswered(r) {
  if (r.answeredBy === undefined) return r.model;
  if (!r.answeredBy) return r.model + ', unconfirmed';
  const plain = (name) => String(name || '').toLowerCase().split('/').pop().replace(/:latest$/, '').replaceAll('.', '-');
  return plain(r.answeredBy).startsWith(plain(r.model)) ? r.answeredBy : r.answeredBy + ', asked for ' + r.model;
}
