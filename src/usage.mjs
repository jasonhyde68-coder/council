import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * USD per 1M tokens (input / output) for pre-flight cost estimates and fallback
 * accounting when a provider does not return exact USD cost.
 * Subscription CLIs (codex-cli, claude-code) have $0 marginal API bill (tracked by call count & tokens).
 * `checked` is the day the price was read from the seller's own page (OpenRouter for Claude, Google for
 * Gemini). Only checked prices are ever shown to the user; the rest say "price not known".
 * `next` is a price change the seller has already announced.
 */
export const MODEL_PRICING_PER_1M = {
  'anthropic/claude-opus-5.6': { input: 4.0, output: 20.0, billing: 'api', checked: '2026-12-24' },
  'anthropic/claude-sonnet-5.6': { input: 2.0, output: 10.0, billing: 'api', checked: '2026-12-24' },
  'anthropic/claude-haiku-5.5': { input: 0.1, output: 0.5, billing: 'api', checked: '2026-12-25' },
  'anthropic/claude-fable-5.2': { input: 8.0, output: 40.0, billing: 'api', checked: '2026-12-25' },
  'anthropic/claude-haiku-4.5': { input: 1.0, output: 5.0, billing: 'api', checked: '2026-12-25' },
  'gemini-4-neon': { input: 3.0, output: 15.0, billing: 'api', checked: '2026-12-24' },
  'gemini-3.8-flash': {
    input: 0.75,
    output: 3.75,
    billing: 'api',
    checked: '2026-12-24',
    next: { from: '2027-01-01', input: 1.5, output: 7.5 },
  },
  'gemini-3.5-flash-lite': { input: 0.3, output: 2.5, billing: 'api', checked: '2026-12-24' },
  'gpt-4.1': { input: 2.0, output: 8.0, billing: 'api' },
  'gpt-4o-mini': { input: 0.15, output: 0.6, billing: 'api' },
  'deepseek/deepseek-r1': { input: 0.55, output: 2.19, billing: 'api' },
  'x-ai/grok-4': { input: 3.0, output: 15.0, billing: 'api' },
  'qwen/qwen-2.5-coder-32b-instruct': { input: 0.2, output: 0.2, billing: 'api' },
  'claude-cli': { input: 0, output: 0, billing: 'subscription' },
  'codex-cli': { input: 0, output: 0, billing: 'subscription' },
  'gemini-cli': { input: 0, output: 0, billing: 'subscription' },
  'grok-cli': { input: 0, output: 0, billing: 'subscription' },
  'ollama:qwen2.5-coder:32b': { input: 0, output: 0, billing: 'local' },
};

const SUBSCRIPTION_SOFT_WARN_CALLS = 12;

function getUsageFilePath(councilHome) {
  const home = councilHome || process.env.COUNCIL_HOME || path.join(os.homedir(), '.council');
  return path.join(home, 'usage.json');
}

/** The person's own day: by the clock in London, "today" would start over in the evening in New York. */
function todayKey(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

function readLedger(councilHome) {
  const file = getUsageFilePath(councilHome);
  if (!fs.existsSync(file)) return { days: {} };
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return parsed && typeof parsed.days === 'object' ? parsed : { days: {} };
  } catch {
    return { days: {} };
  }
}

function writeLedger(ledger, councilHome) {
  const file = getUsageFilePath(councilHome);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Retain at most the last 30 days
  const keys = Object.keys(ledger.days || {}).sort();
  if (keys.length > 30) {
    for (const oldKey of keys.slice(0, keys.length - 30)) {
      delete ledger.days[oldKey];
    }
  }
  fs.writeFileSync(file, JSON.stringify(ledger, null, 2));
}

/** The price in force today, including any change the seller announced ahead of time. */
export function priceFor(model, now = new Date()) {
  const p = MODEL_PRICING_PER_1M[model];
  if (!p) return null;
  return p.next && todayKey(now) >= p.next.from ? { ...p, ...p.next } : p;
}

/**
 * Reads token counts and cost out of whatever shape the provider returned.
 * Thinking tokens count as output, because that is how they are billed.
 */
export function normalizeUsage(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const num = (...vals) => vals.find((v) => typeof v === 'number' && Number.isFinite(v));
  const promptTokens = num(raw.promptTokens, raw.prompt_tokens, raw.promptTokenCount, raw.input_tokens);
  const visible = num(raw.completionTokens, raw.completion_tokens, raw.candidatesTokenCount, raw.output_tokens);
  const thinking = num(raw.thoughtsTokenCount) || 0;
  const costUsd = num(raw.costUsd, raw.cost) ?? null;
  if (promptTokens === undefined && visible === undefined && costUsd === null) return null;
  return { promptTokens: promptTokens || 0, completionTokens: (visible || 0) + thinking, costUsd };
}

export function estimateSeatCostUsd(model, promptTokens = 2500, completionTokens = 800) {
  const pricing = priceFor(model) || { input: 1.5, output: 6.0, billing: 'api' };
  if (pricing.billing !== 'api') return 0;
  return (promptTokens / 1_000_000) * pricing.input + (completionTokens / 1_000_000) * pricing.output;
}

/**
 * Who pays for a member: the person's 'plan', the paid usage 'credits' of that plan's account, or a 'key' that is
 * charged per question. This follows the way each call really goes (callClaude, callCodex, callGemini): plan models use
 * the signed-in app, any other model uses the key when there is one, even for someone who is signed in too.
 * Claude's Fable models are part of Max and Ultra only (support.claude.com, "Claude Fable models on your plan",
 * read 2026-12-25). While the plan is not known, nothing is promised to be free. Runs in the page as well.
 */
export function whoPays(model, provider, info = {}) {
  if (/^claude-cli:(?:claude-)?fable/i.test(model || '')) return /[ ](?:max|ultra)\b/i.test(info.planName || '') ? 'plan' : 'credits';
  if (/^(?:claude|codex|gemini|grok)-cli(?::|$)/i.test(model || '')) return 'plan';
  if (provider === 'grok') return !model && info.billingType === 'plan' ? 'plan' : 'key'; // any other name is one of OpenRouter's
  if (!['claude', 'codex', 'gemini'].includes(provider) || info.billingType !== 'plan') return 'key';
  return !model || !info.apiAvailable ? 'plan' : 'key';
}
export function planPays(model, provider, info = {}) {
  return whoPays(model, provider, info) === 'plan';
}

/**
 * How long a whole review takes, comparing included. From real ones on 2026-12-24 and 25, with members on plans: quick
 * ones took 34 and 37 seconds, normal ones 55 to 79. One answer with nothing to compare stays within a minute too.
 */
export function askTime({ seats = [], level = 'medium' } = {}) {
  return seats.length < 2 || level === 'low' ? 'up to 1 min' : 'up to 2 min';
}

const money = (usd) => (usd < 0.01 ? 'under $0.01' : `about $${usd.toFixed(2)}`);

/**
 * What a question will cost, worked out before anything is sent. Includes the extra call that compares
 * the answers. Token shares come from the 16 real reviews saved on 2026-12-24 (see test/first-four).
 * Seats say with `onPlan` whether a plan pays for them, and with `onCredits` whether its paid credits do (see whoPays).
 * Self-contained on purpose: the panel runs this same function in the browser.
 */
export function estimateAskCost({ seats = [], packetTokens = 0, pricing = {}, compareModels = {}, blocked = [], chat = false } = {}) {
  const P = Math.max(0, Number(packetTokens) || 0);
  const shape = (model) => {
    if (chat) return { input: 1900 + P, output: 900 }; // one short message back from the Lead, not a full review
    if (/claude/i.test(model)) return { input: 600 + 1.75 * P, output: Math.min(7500, 1300 + 0.25 * P) };
    if (/flash/i.test(model)) return { input: 500 + 1.2 * P, output: Math.min(4200, 700 + 0.2 * P) };
    return { input: 500 + 1.25 * P, output: Math.min(7500, 1800 + 0.5 * P) };
  };
  const asked = seats.filter((s) => !blocked.includes(s.provider));
  let usd = 0;
  const unknown = [];
  const onPlan = [];
  const onCredits = asked.filter((s) => s.onCredits).map((s) => s.provider);
  const add = (model, provider, tokens, plan = false) => {
    const isPlanCli = plan || typeof model === 'string' && /^(?:claude|codex|gemini|grok)-cli(?::|$)/i.test(model);
    const price = isPlanCli ? { input: 0, output: 0, billing: 'subscription' } : pricing[model];
    if (price && price.billing !== 'api') {
      if (price.billing === 'subscription' && !onPlan.includes(provider)) onPlan.push(provider);
    } else if (price && price.checked) {
      usd += (tokens.input * price.input + tokens.output * price.output) / 1e6;
    } else if (!unknown.includes(model)) {
      unknown.push(model);
    }
  };
  asked.filter((s) => !s.onCredits).forEach((s) => add(s.model, s.provider, shape(s.model), s.onPlan));
  const members = onPlan.length;
  if (asked.length >= 2) {
    const judge = ['gemini', 'codex', 'claude', 'grok'].find((p) => compareModels[p] && asked.some((s) => s.provider === p));
    const model = compareModels[judge];
    if (model) {
      const t = shape(model);
      // Measured on real reviews (2026-12-24): comparing two answers took about 4,100 tokens out, and three long ones about twice that.
      const output = /claude|flash/i.test(model) ? Math.min(t.output, 2500) + 400 : 4100 + 0.35 * P * (asked.length - 2);
      add(model, judge, { input: 500 + (600 + 0.1 * P) * asked.length, output });
    }
  }
  const name = (p) => p[0].toUpperCase() + p.slice(1);
  const comparing = onPlan.splice(members)[0]; // charged for its answer, but not for comparing
  const parts = [];
  if (usd > 0) parts.push(usd < 0.01 ? 'under $0.01' : 'about $' + usd.toFixed(2));
  const who = onPlan.map(name);
  const all = who.length > 1 ? who.slice(0, -1).join(', ') + ' and ' + who.at(-1) + ' use your plans' : who[0] + ' uses your plan';
  if (who.length) parts.push(all + (usd > 0 || unknown.length || onCredits.length ? '' : ', no extra charge'));
  if (onCredits.length) parts.push(name(onCredits[0]) + ' uses paid credits');
  if (comparing) parts.push('comparing uses your ' + name(comparing) + ' plan');
  if (unknown.length) parts.push('price not known for ' + unknown.join(', '));
  return { usd, unknown, onPlan, onCredits, label: parts.join(' · ') || 'no charge' };
}

/** Prices in force today, in the shape estimateAskCost expects. */
export function currentPricing(now = new Date()) {
  return Object.fromEntries(Object.keys(MODEL_PRICING_PER_1M).map((m) => [m, priceFor(m, now)]));
}

const isSubscriptionModel = (model) =>
  /^(claude-cli|codex-cli|gemini-cli|grok-cli|cursor)(:|$)/i.test(String(model || '').trim());

/** What a finished review really cost, from the token counts and charges the providers reported. */
export function actualRunCost(results = [], judge = null, now = new Date()) {
  let usd = 0;
  let partial = false;
  let measured = false;
  for (const call of [...results, ...(judge ? [judge] : [])]) {
    if (call.billing === 'subscription' || (call.billing !== 'credits' && isSubscriptionModel(call.model))) continue;
    const price = priceFor(call.model, now);
    if (price && price.billing !== 'api') continue;
    const used = normalizeUsage(call.usage);
    if (typeof used?.costUsd === 'number') {
      usd += used.costUsd;
      measured = true;
    } else if (used && price?.checked) {
      usd += (used.promptTokens * price.input + used.completionTokens * price.output) / 1e6;
      measured = true;
    } else {
      partial = true;
    }
  }
  if (!measured) return null;
  return { usd: Number(usd.toFixed(5)), partial, label: money(usd) + (partial ? ' plus calls with no reported cost' : '') };
}

/**
 * Records a completed provider call into ~/.council/usage.json.
 */
export function recordProviderUsage(
  {
    provider,
    model = '',
    promptTokens = 0,
    completionTokens = 0,
    costUsd = null,
    durationMs = 0,
    billing = null,
    rateLimitRemaining = null,
    rateLimit = null,
    now = new Date(),
  },
  councilHome = null
) {
  if (!provider) return null;
  const key = String(provider).toLowerCase();
  const day = todayKey(now);
  const ledger = readLedger(councilHome);
  if (!ledger.days[day]) {
    ledger.days[day] = { calls: 0, totalTokens: 0, costUsd: 0, byProvider: {} };
  }
  const bucket = ledger.days[day];
  const pTokens = Math.max(0, Math.round(promptTokens || 0));
  const cTokens = Math.max(0, Math.round(completionTokens || 0));
  const total = pTokens + cTokens;
  const pricing = MODEL_PRICING_PER_1M[model];
  const effectiveBilling =
    billing ||
    (isSubscriptionModel(model) ? 'subscription' : null) ||
    pricing?.billing ||
    (key === 'codex' ? 'subscription' : 'api');
  const computedCost =
    typeof costUsd === 'number' && Number.isFinite(costUsd)
      ? costUsd
      : effectiveBilling === 'api'
        ? estimateSeatCostUsd(model, pTokens, cTokens)
        : 0;

  bucket.calls += 1;
  bucket.totalTokens += total;
  bucket.costUsd = Number((bucket.costUsd + computedCost).toFixed(5));

  if (!bucket.byProvider[key]) {
    bucket.byProvider[key] = {
      calls: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      costUsd: 0,
      billing: effectiveBilling,
      lastModel: model,
      rateLimitRemaining: null,
      lastCallAt: null,
    };
  }
  const prov = bucket.byProvider[key];
  prov.calls += 1;
  prov.promptTokens += pTokens;
  prov.completionTokens += cTokens;
  prov.totalTokens += total;
  prov.costUsd = Number((prov.costUsd + computedCost).toFixed(5));
  prov.billing = effectiveBilling;
  prov.lastModel = model || prov.lastModel;
  if (rateLimitRemaining !== null && rateLimitRemaining !== undefined) {
    prov.rateLimitRemaining = rateLimitRemaining;
  }
  if (rateLimit && typeof rateLimit === 'object') {
    prov.rateLimit = { ...rateLimit, capturedAt: now.toISOString() };
    if (typeof rateLimit.remaining === 'number') {
      prov.rateLimitRemaining = rateLimit.remaining;
    }
  }
  prov.lastCallAt = now.toISOString();

  writeLedger(ledger, councilHome);
  return bucket;
}

export function getUsageSummary(councilHome = null, now = new Date()) {
  const day = todayKey(now);
  const ledger = readLedger(councilHome);
  const today = ledger.days[day] || { calls: 0, totalTokens: 0, costUsd: 0, byProvider: {} };
  const softWarnings = [];
  for (const [prov, info] of Object.entries(today.byProvider || {})) {
    if (info.billing === 'subscription' && info.calls >= SUBSCRIPTION_SOFT_WARN_CALLS) {
      const label = prov[0].toUpperCase() + prov.slice(1);
      softWarnings.push(
        `${label} subscription has ${info.calls} calls today — consider Light tier or swapping a seat to conserve quota.`
      );
    }
  }
  const softDailyCapUsd = Number(process.env.COUNCIL_SOFT_DAILY_CAP_USD || 5);
  return {
    date: day,
    today,
    softDailyCapUsd: Number.isFinite(softDailyCapUsd) && softDailyCapUsd > 0 ? softDailyCapUsd : 5,
    softWarnings,
  };
}

export function formatUsageOneLiner(summary) {
  const t = summary?.today || { calls: 0, totalTokens: 0, costUsd: 0 };
  if (!t.calls) return 'Today: 0 calls · $0.00';
  const tokLabel =
    t.totalTokens >= 1000 ? `${(t.totalTokens / 1000).toFixed(1)}k tok` : `${t.totalTokens} tok`;
  const costLabel = t.costUsd > 0 ? `~$${t.costUsd.toFixed(2)}` : 'plan quota';
  return `Today: ${t.calls} call${t.calls === 1 ? '' : 's'} · ${tokLabel} · ${costLabel}`;
}
