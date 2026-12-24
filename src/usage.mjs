import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Approximate USD per 1M tokens (input / output) for pre-flight cost estimates
 * and fallback accounting when a provider does not return exact USD cost.
 * Subscription CLIs (codex-cli, claude-code) have $0 marginal API bill (tracked by call count & tokens).
 */
export const MODEL_PRICING_PER_1M = {
  'anthropic/claude-opus-5.6': { input: 15.0, output: 75.0, billing: 'api' },
  'anthropic/claude-sonnet-5.6': { input: 3.0, output: 15.0, billing: 'api' },
  'anthropic/claude-haiku-4.5': { input: 0.8, output: 4.0, billing: 'api' },
  'gemini-4-neon': { input: 2.5, output: 15.0, billing: 'api' },
  'gemini-3.8-flash': { input: 0.35, output: 1.5, billing: 'api' },
  'gemini-3.5-flash-lite': { input: 0.1, output: 0.4, billing: 'api' },
  'gpt-4.1': { input: 2.0, output: 8.0, billing: 'api' },
  'gpt-4o-mini': { input: 0.15, output: 0.6, billing: 'api' },
  'deepseek/deepseek-r1': { input: 0.55, output: 2.19, billing: 'api' },
  'x-ai/grok-4': { input: 3.0, output: 15.0, billing: 'api' },
  'qwen/qwen-2.5-coder-32b-instruct': { input: 0.2, output: 0.2, billing: 'api' },
  'codex-cli': { input: 0, output: 0, billing: 'subscription' },
  'ollama:qwen2.5-coder:32b': { input: 0, output: 0, billing: 'local' },
};

const SUBSCRIPTION_SOFT_WARN_CALLS = 12;

function getUsageFilePath(councilHome) {
  const home = councilHome || process.env.COUNCIL_HOME || path.join(os.homedir(), '.council');
  return path.join(home, 'usage.json');
}

function todayKey(now = new Date()) {
  return now.toISOString().slice(0, 10);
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

export function estimateSeatCostUsd(model, promptTokens = 2500, completionTokens = 800) {
  const pricing = MODEL_PRICING_PER_1M[model] || { input: 1.5, output: 6.0, billing: 'api' };
  if (pricing.billing !== 'api') return 0;
  return (promptTokens / 1_000_000) * pricing.input + (completionTokens / 1_000_000) * pricing.output;
}

/**
 * Computes a fast pre-flight USD estimate for an ensemble of seats.
 */
export function estimateRunCost(seats = [], promptTokens = 3000, completionTokens = 900) {
  let totalUsd = 0;
  let hasSubscription = false;
  for (const s of seats) {
    const model = s.model || '';
    const pricing = MODEL_PRICING_PER_1M[model];
    if (pricing?.billing === 'subscription') hasSubscription = true;
    totalUsd += estimateSeatCostUsd(model, promptTokens, completionTokens);
  }
  return {
    estimatedUsd: Number(totalUsd.toFixed(4)),
    hasSubscription,
    label: totalUsd < 0.005 ? '~$0.003' : `~$${totalUsd.toFixed(2)}`,
  };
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
  const effectiveBilling = billing || pricing?.billing || (key === 'codex' ? 'subscription' : 'api');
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
