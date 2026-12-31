/**
 * Which models each connection offers, under which plan, and what is left on OpenRouter, as the apps and OpenRouter
 * themselves say it. Asking runs no model and costs nothing. What a model is good at is told in its maker's words.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { formatSeen, letGo, starting } from './plan-usage.mjs';

const HOUR = 60 * 60_000;
const GIVE_UP_MS = 12_000;
const words = (text, max) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, max);

/** The Claude app's answer to `initialize`. Models it keeps behind "more" are the older ones. */
export function readClaudeModels(answer) {
  const all = Array.isArray(answer?.models) ? answer.models : [];
  const models = all.filter((m) => m?.value && m.value !== 'default').map((m) => ({
    id: words(m.resolvedModel || m.value, 80),
    also: words(m.value, 80),
    name: words(m.displayName || m.value, 40),
    about: words(m.description, 90),
    older: Boolean(m.overflow),
  }));
  if (!models.length) return null;
  const plan = words(answer.account?.subscriptionType, 40);
  return { plan: /^claude /i.test(plan) ? plan : plan && `Claude ${plan[0].toUpperCase()}${plan.slice(1)}`, models, usual: all.find((m) => m.value === 'default')?.resolvedModel || null };
}

/** Codex's answers to `model/list` and `account/read`. */
export function readCodexModels(list, account) {
  const models = (Array.isArray(list?.data) ? list.data : []).filter((m) => m?.id && !m.hidden).map((m) => ({
    id: words(m.id, 80),
    name: words(m.displayName || m.id, 40).replace(/^(GPT-[\d.]+)-/i, '$1 '),
    about: words(m.description, 90),
    older: /previous generation|legacy/i.test(m.description || ''),
  }));
  if (!models.length) return null;
  const plan = words(account?.account?.planType, 20);
  return { plan: plan && plan !== 'unknown' ? `ChatGPT ${plan[0].toUpperCase()}${plan.slice(1)}` : '', models };
}

/** `agy models` lists every model once per thinking level. Council picks the level itself, so each is named once. */
export function readAntigravityModels(text) {
  const models = new Map();
  for (const line of String(text || '').split(/\r?\n/)) {
    const [id = '', name = ''] = line.split('\t').map((s) => s.trim());
    if (!name || !/^[\w.-]+$/.test(id)) continue;
    const base = id.replace(/-(low|medium|high|xhigh)$/, '');
    const own = /^gemini-/.test(base) && !/orchestrator/.test(base);
    if (own && models.has(base)) continue;
    // Only Gemini's own models can be asked for without a level. Of the others the middle one is offered.
    if (!own && base !== id && !/-medium$/.test(id)) continue;
    const said = name.replace(/ \((Low|Medium|High|XHigh)\)$/, '');
    const version = base.match(/^gemini-(\d[\d.]*)-/)?.[1];
    models.set(own ? base : id, { id: own ? base : id, name: own && version ? said.replace(/^Gemini /, `Gemini ${version} `) : said, about: '', older: !own });
  }
  return models.size ? { plan: '', models: [...models.values()] } : null;
}

/** `grok models` names them in a list, the usual one with a star. For somebody who is not signed in it lists others, and those say nothing. */
export function readGrokModels(text) {
  if (!/you are logged in/i.test(text || '')) return null;
  const models = [...String(text).matchAll(/^\s*[*-] ([\w.:-]+)/gm)].map(([, id]) => ({ id: words(id, 80), name: words(id, 40).replace(/^grok-(?=\d)/, 'Grok ').replace(/-/g, ' '), about: '' }));
  return models.length ? { plan: '', models, usual: String(text).match(/^\s*\* ([\w.:-]+)/m)?.[1] || null } : null;
}

/** OpenRouter's public price list, without the models that make pictures or sound. Prices are in USD per 1M tokens. */
export function readOpenRouterModels(answer) {
  const models = (Array.isArray(answer?.data) ? answer.data : []).flatMap((m) => {
    const input = Number(m?.pricing?.prompt) * 1e6;
    const output = Number(m?.pricing?.completion) * 1e6;
    const makes = m?.architecture?.output_modalities;
    if (!/^[a-z0-9][a-z0-9._:/-]{0,159}$/i.test(m?.id || '') || /:batch$/.test(m.id) || !(input >= 0) || !(output >= 0)) return [];
    if (Array.isArray(makes) && makes.join() !== 'text') return [];
    const [maker, name] = /^[^:]{2,30}: /.test(m.name || '') ? [m.name.split(': ')[0], m.name.slice(m.name.indexOf(': ') + 2)] : ['', m.name || m.id];
    return [{ id: m.id, name: words(name, 60), maker: words(maker, 30), input: Number(input.toFixed(4)), output: Number(output.toFixed(4)), created: Number(m.created) || 0 }];
  });
  return models.length ? { plan: '', models } : null;
}
const MAKERS = ['deepseek', 'x-ai', 'qwen', 'mistralai', 'moonshotai', 'z-ai'];
const NARROW = /guard|vision|-vl|coder|code|legal|ocr|embed|nano|mini|math|audio|router|preview|\d+b\b/i;
/** The newest all-round model of each well-known maker that has no plan in Council. */
export function openRouterPicks(models = []) {
  return MAKERS.flatMap((maker) => models
    .filter((m) => m.id.startsWith(`${maker}/`) && !m.id.includes(':') && !NARROW.test(m.id))
    .sort((a, b) => b.created - a.created).slice(0, 1));
}

/** Starts an app that is spoken to line by line, and lets `hear` say when it has what it came for. */
function talkTo(exe, args, { first, hear, background }) {
  return new Promise((resolve, reject) => {
    const { program, options } = starting(exe);
    const child = spawn(program, args, { ...options, cwd: os.tmpdir(), stdio: ['pipe', 'pipe', 'ignore'] });
    const finish = (how, value) => {
      clearTimeout(timer);
      child.stdin.end();
      child.kill();
      how(value);
    };
    const timer = setTimeout(() => finish(reject, new Error('The app did not name its models')), GIVE_UP_MS);
    if (background) {
      letGo(child);
      timer.unref();
    }
    const say = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
    let text = '';
    child.stdout.setEncoding('utf8').on('data', (d) => {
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
        hear(message, { say, done: (value) => finish(resolve, value) });
      }
    });
    child.stdin.on('error', () => {});
    child.on('error', (err) => finish(reject, err));
    child.on('close', () => finish(reject, new Error('The app closed before it named its models')));
    say(first);
  });
}

export function askClaudeModels(exe, { args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--strict-mcp-config', '--no-session-persistence'], background = false } = {}) {
  return talkTo(exe, args, {
    background,
    first: { type: 'control_request', request_id: 'models', request: { subtype: 'initialize' } },
    hear: (m, { done }) => { if (m.type === 'control_response') done(readClaudeModels(m.response?.response)); },
  });
}
export function askCodexModels(exe, { args = ['app-server'], background = false } = {}) {
  let list;
  return talkTo(exe, args, {
    background,
    first: { id: 1, method: 'initialize', params: { clientInfo: { name: 'local_app', title: 'Local app', version: '1.0.0' } } },
    hear: (m, { say, done }) => {
      if (m.id === 1) {
        say({ method: 'initialized' });
        say({ id: 2, method: 'model/list', params: {} });
      } else if (m.id === 2) {
        list = m.result;
        say({ id: 3, method: 'account/read', params: {} });
      } else if (m.id === 3) done(readCodexModels(list, m.result));
    },
  });
}
export function askAntigravityModels(exe, { args = ['models'], background = false } = {}) {
  return new Promise((resolve, reject) => {
    const { program, options } = starting(exe);
    const child = execFile(program, args, { ...options, timeout: GIVE_UP_MS }, (err, stdout) => (err ? reject(err) : resolve(readAntigravityModels(stdout))));
    if (background) letGo(child);
  });
}

export function askGrokModels(exe, { args = ['models'], background = false } = {}) {
  return new Promise((resolve, reject) => {
    const { program, options } = starting(exe);
    const child = execFile(program, args, { ...options, timeout: GIVE_UP_MS }, (err, stdout) => (err ? reject(err) : resolve(readGrokModels(stdout))));
    if (background) letGo(child);
  });
}

async function askOpenRouterFor(what, key, fetchImpl) {
  const res = await fetchImpl(`https://openrouter.ai/api/v1/${what}`, { headers: key ? { authorization: `Bearer ${key}` } : {}, signal: AbortSignal.timeout(GIVE_UP_MS) });
  return res.ok ? res.json() : null;
}
/** Dollars left on the account. A key that may not see that still knows what is left of its own spending limit. */
export async function askOpenRouterBalance(key, { fetchImpl = fetch } = {}) {
  const account = (await askOpenRouterFor('credits', key, fetchImpl))?.data;
  if (typeof account?.total_credits === 'number' && typeof account.total_usage === 'number') return { left: account.total_credits - account.total_usage, of: 'account' };
  const own = (await askOpenRouterFor('key', key, fetchImpl))?.data;
  return typeof own?.limit_remaining === 'number' ? { left: own.limit_remaining, of: 'key' } : null;
}

const file = () => path.join(process.env.COUNCIL_HOME || path.join(os.homedir(), '.council'), 'plan-models.json');
function readSaved() {
  try {
    return JSON.parse(fs.readFileSync(file(), 'utf8')) || {};
  } catch {
    return {};
  }
}
export function savePlanModels(id, said, now = new Date()) {
  const all = readSaved();
  all[id] = { ...said, at: now.toISOString() };
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.writeFileSync(file(), JSON.stringify(all));
  } catch { /* the built-in list is there without it */ }
}

/** Dollars left, and how worrying that is: 0 fine, 1 under $2, 2 under 50 cents, 3 nothing. */
export function describeBalance(saved, now = new Date()) {
  const at = Date.parse(saved?.at || '');
  if (typeof saved?.left !== 'number' || !Number.isFinite(saved.left) || !Number.isFinite(at)) return null;
  const left = Math.max(0, Math.floor(saved.left * 100) / 100);
  return { left, of: saved.of === 'key' ? 'key' : 'account', low: left <= 0 ? 3 : left < 0.5 ? 2 : left < 2 ? 1 : 0, seenLabel: now.getTime() - at > 10 * 60_000 ? formatSeen(at, now) : null };
}

/** The Claude app calls a model just "Opus", and its id says which one: "claude-opus-5-6". People see the exact one. */
function exactClaude(model) {
  const [, kind, major, minor] = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2})(?!\d))?/.exec(model.id) || [];
  if (!kind || /\d/.test(model.name)) return model;
  const name = kind[0].toUpperCase() + kind.slice(1) + ' ' + major + (minor ? '.' + minor : '');
  return { ...model, name, about: model.about.startsWith(name + ' · ') ? model.about.slice(name.length + 3) : model.about };
}
/** What is known right now. Asks nobody. */
export function getPlanModels(now = new Date()) {
  const saved = readSaved();
  const of = (id) => ({ planName: saved[id]?.plan || '', planModels: (saved[id]?.models || []).map(id === 'claude' ? exactClaude : (m) => m), usual: saved[id]?.usual || null });
  return {
    claude: of('claude'),
    codex: of('codex'),
    gemini: of('gemini'),
    grok: of('grok'),
    openrouter: { balance: describeBalance(saved.balance, now), planModels: openRouterPicks(saved.openrouter?.models) },
  };
}
/** Every model OpenRouter sells, for the search. */
export const getOpenRouterModels = () => readSaved().openrouter?.models || [];
/** OpenRouter's own prices, in the shape the cost estimate uses. */
export function openRouterPrices(ids = null) {
  const { models = [], at = '' } = readSaved().openrouter || {};
  return Object.fromEntries(models.filter((m) => !ids || ids.includes(m.id)).map((m) => [m.id, { input: m.input, output: m.output, billing: 'api', checked: at.slice(0, 10) }]));
}

const asking = new Map();
const askedAt = {};
/** Another account may have another plan, so what the last one could use says nothing any more. */
export function forgetPlanModels(id) {
  const all = readSaved();
  delete all[id];
  delete askedAt[id];
  try {
    fs.writeFileSync(file(), JSON.stringify(all));
  } catch { /* there was nothing saved */ }
}
/** Asks again what has grown old: names of models after an hour, OpenRouter's price list after a day, a balance after a minute. */
export function refreshPlanModels({ claude, codex, gemini, grok, openrouterKey } = {}, { background = false, afterAnswer = false, fetchImpl = fetch } = {}) {
  const saved = readSaved();
  const jobs = [
    ['claude', claude, HOUR, () => askClaudeModels(claude, { background })],
    ['codex', codex, HOUR, () => askCodexModels(codex, { background })],
    ['gemini', gemini, HOUR, () => askAntigravityModels(gemini, { background })],
    ['grok', grok, HOUR, () => askGrokModels(grok, { background })],
    ['openrouter', openrouterKey, 24 * HOUR, async () => readOpenRouterModels(await askOpenRouterFor('models', '', fetchImpl))],
    ['balance', openrouterKey, afterAnswer ? 0 : 55_000, () => askOpenRouterBalance(openrouterKey, { fetchImpl })],
  ];
  return Promise.all(jobs.map(([id, can, maxAgeMs, ask]) => {
    if (!can) return null;
    if (asking.has(id)) return asking.get(id);
    // One that could not answer is asked again after a minute, not on every look.
    if (Date.now() - (Date.parse(saved[id]?.at || '') || 0) < maxAgeMs || Date.now() - (askedAt[id] || 0) < Math.min(maxAgeMs, 60_000)) return null;
    askedAt[id] = Date.now();
    const job = ask().then((said) => said && savePlanModels(id, said)).catch(() => {}).finally(() => asking.delete(id));
    asking.set(id, job);
    return job;
  }));
}
