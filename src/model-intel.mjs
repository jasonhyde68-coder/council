import fs from 'node:fs';
import path from 'node:path';
import { getCouncilHome, writeJsonAtomic } from './workspace.mjs';

export const MODEL_INTEL_TTL_MS = 24 * 60 * 60 * 1000;

export const RETIRED_MODELS = [
  { re: /^gpt-4(?:\.1|o|-turbo|-32k)?(?:-mini)?$/i, replacement: 'GPT-6.2 Sol or GPT-6 Luna' },
  { re: /^claude-3(?:\.5)?-(?:sonnet|opus|haiku)/i, replacement: 'Claude Sonnet 5.6 / Opus 5.6 / Haiku 5.5' },
  { re: /^gemini-(?:1\.5|2\.0)-/i, replacement: 'Gemini 4 Neon / Gemini 3.8 Flash' },
];

export function isRetiredModel(modelId) {
  const raw = String(modelId || '').trim().replace(/^(?:openai|anthropic|google)\//i, '');
  if (!raw) return null;
  for (const entry of RETIRED_MODELS) {
    if (entry.re.test(raw)) {
      return { retired: true, model: raw, replacement: entry.replacement };
    }
  }
  return null;
}

export const TOPIC_PROFILES = {
  ui_visual: {
    id: 'ui_visual',
    label: 'UI / Visual & Frontend',
    re: /\b(?:css|layout|ui|ux|screenshot|visual|responsive|mobile|dialog|modal|theme|dark mode|light theme|button|drawer|sidebar|html|svg|animation|banner|card)\b/i,
    fileRe: /\.(?:css|scss|html|jsx|tsx|vue|svelte)$/i,
    providerOrder: ['gemini', 'claude', 'codex'],
    note: 'UI/visual tasks fit Gemini & Claude well',
  },
  security_backend: {
    id: 'security_backend',
    label: 'Security & Auth',
    re: /\b(?:security|auth(?:entication|orization)?|csrf|xss|injection|traversal|secret|token|credential|permission|sandbox|billing|payment|stripe|quota|pricing)\b/i,
    fileRe: /(?:auth|security|server|billing|policy)/i,
    providerOrder: ['claude', 'codex', 'gemini'],
    note: 'Security/auth work favors Claude & Codex',
  },
  debugging_refactor: {
    id: 'debugging_refactor',
    label: 'Debugging & Architecture',
    re: /\b(?:race condition|concurren(?:t|cy)|deadlock|atomic|lock|migration|schema|refactor|state machine|orchestrat|lifecycle|persistence|worktree|crash|epipe|einval|memory leak)\b/i,
    fileRe: /(?:orchestrator|workspace|providers|synthesizer|engine|db|migration)/i,
    providerOrder: ['claude', 'codex', 'gemini'],
    note: 'Deep debugging & refactors favor Claude & Codex',
  },
  fast_scoped: {
    id: 'fast_scoped',
    label: 'Tests, Copy & Scoped Edits',
    re: /\b(?:unit test|regression test|typo|copy|readme|guide|docs|label|tooltip|rename|comment|lint|format)\b/i,
    fileRe: /(?:\.test\.|\.spec\.|\.md$)/i,
    providerOrder: ['claude', 'gemini', 'codex'],
    note: 'Scoped edits & tests run well on fast tiers',
  },
  general: {
    id: 'general',
    label: 'General Engineering',
    re: null,
    fileRe: null,
    providerOrder: ['claude', 'codex', 'gemini'],
    note: 'Balanced across connected providers',
  },
};

export const TIER_MODELS_BY_PROVIDER = {
  fast: {
    claude: 'Haiku 5.5',
    gemini: 'Gemini 3.8 Flash',
    codex: 'GPT-6 Luna',
  },
  balanced: {
    claude: 'Sonnet 5.6',
    gemini: 'Gemini 4 Neon Medium',
    codex: 'GPT-6.2 Sol',
  },
  flagship: {
    claude: 'Opus 5.6',
    gemini: 'Gemini 4 Neon High',
    codex: 'GPT-6.3 Astra',
  },
};

export function detectTaskTopic(text = '', files = []) {
  const hay = String(text || '');
  const fileList = Array.isArray(files) ? files.map((f) => String(f || '')) : [];

  // Priority order: security > debugging > ui_visual > fast_scoped > general
  for (const key of ['security_backend', 'debugging_refactor', 'ui_visual', 'fast_scoped']) {
    const p = TOPIC_PROFILES[key];
    if (p.re && p.re.test(hay)) return p;
    if (p.fileRe && fileList.some((f) => p.fileRe.test(f))) return p;
  }
  return TOPIC_PROFILES.general;
}

export function getModelIntelPath(councilHome = getCouncilHome()) {
  return path.join(councilHome, 'model-intel.json');
}

export function loadModelIntel(councilHome = getCouncilHome()) {
  const filePath = getModelIntelPath(councilHome);
  const empty = {
    version: 1,
    syncedAt: null,
    stale: true,
    providers: {},
    discoveredCatalog: [],
    errors: {},
  };
  try {
    if (!fs.existsSync(filePath)) return empty;
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const ts = raw?.syncedAt ? Date.parse(raw.syncedAt) : 0;
    const stale = !ts || (Date.now() - ts) > MODEL_INTEL_TTL_MS;
    return {
      version: 1,
      syncedAt: raw?.syncedAt || null,
      stale,
      providers: raw?.providers && typeof raw.providers === 'object' ? raw.providers : {},
      discoveredCatalog: Array.isArray(raw?.discoveredCatalog) ? raw.discoveredCatalog : [],
      errors: raw?.errors && typeof raw.errors === 'object' ? raw.errors : {},
    };
  } catch {
    return empty;
  }
}

async function fetchJsonWithTimeout(fetchImpl, url, headers = {}, timeoutMs = 5000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { method: 'GET', headers, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function normalizeDiscoveredItem(provider, group, id, displayName, pricing = null) {
  return {
    group,
    provider,
    value: id,
    label: displayName || id,
    discovered: true,
    ...(pricing ? { pricing } : {}),
  };
}

/**
 * Queries connected provider /models endpoints (opt-in / on-demand) and caches
 * fresh active models + live pricing to ~/.council/model-intel.json.
 * Strictly disabled in offline or preset="local" mode.
 */
export async function refreshModelIntel({
  fetchImpl = globalThis.fetch,
  env = process.env,
  councilHome = getCouncilHome(),
  offline = false,
  preset = '',
  timeoutMs = 5000,
} = {}) {
  if (offline || String(preset || '').toLowerCase() === 'local') {
    return {
      ok: false,
      skipped: true,
      reason: 'Offline/local mode active — live model discovery is disabled.',
      intel: loadModelIntel(councilHome),
    };
  }
  if (typeof fetchImpl !== 'function') {
    return {
      ok: false,
      skipped: true,
      reason: 'Fetch API unavailable in this runtime.',
      intel: loadModelIntel(councilHome),
    };
  }

  const providers = {};
  const discoveredCatalog = [];
  const errors = {};
  const tasks = [];

  if (env.ANTHROPIC_API_KEY) {
    tasks.push((async () => {
      try {
        const data = await fetchJsonWithTimeout(
          fetchImpl,
          'https://api.anthropic.com/v1/models?limit=30',
          { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
          timeoutMs
        );
        const ids = (Array.isArray(data?.data) ? data.data : [])
          .map((m) => ({ id: String(m?.id || ''), name: String(m?.display_name || m?.id || '') }))
          .filter((m) => m.id && !isRetiredModel(m.id));
        providers.claude = { count: ids.length, models: ids.map((m) => m.id).slice(0, 15) };
        for (const m of ids.slice(0, 8)) {
          discoveredCatalog.push(normalizeDiscoveredItem('claude', 'Claude', m.id, `${m.name} (API · Live)`));
        }
      } catch (err) {
        errors.claude = err?.message || 'failed';
      }
    })());
  }

  if (env.OPENAI_API_KEY) {
    tasks.push((async () => {
      try {
        const data = await fetchJsonWithTimeout(
          fetchImpl,
          'https://api.openai.com/v1/models',
          { Authorization: `Bearer ${env.OPENAI_API_KEY}` },
          timeoutMs
        );
        const ids = (Array.isArray(data?.data) ? data.data : [])
          .map((m) => String(m?.id || ''))
          .filter((id) => id && /^(?:gpt-[56]|o[345]|codex)/i.test(id) && !isRetiredModel(id))
          .sort()
          .reverse();
        providers.codex = { count: ids.length, models: ids.slice(0, 15) };
        for (const id of ids.slice(0, 8)) {
          discoveredCatalog.push(normalizeDiscoveredItem('codex', 'OpenAI / Codex', id, `${id} (API · Live)`));
        }
      } catch (err) {
        errors.codex = err?.message || 'failed';
      }
    })());
  }

  const geminiKey = env.GEMINI_API_KEY || env.GOOGLE_API_KEY;
  if (geminiKey) {
    tasks.push((async () => {
      try {
        const data = await fetchJsonWithTimeout(
          fetchImpl,
          `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(geminiKey)}`,
          {},
          timeoutMs
        );
        const ids = (Array.isArray(data?.models) ? data.models : [])
          .map((m) => ({
            id: String(m?.name || '').replace(/^models\//, ''),
            name: String(m?.displayName || ''),
          }))
          .filter((m) => m.id && /^gemini-/i.test(m.id) && !isRetiredModel(m.id));
        providers.gemini = { count: ids.length, models: ids.map((m) => m.id).slice(0, 15) };
        for (const m of ids.slice(0, 8)) {
          discoveredCatalog.push(normalizeDiscoveredItem('gemini', 'Gemini', m.id, `${m.name || m.id} (API · Live)`));
        }
      } catch (err) {
        errors.gemini = err?.message || 'failed';
      }
    })());
  }

  if (env.OPENROUTER_API_KEY) {
    tasks.push((async () => {
      try {
        const data = await fetchJsonWithTimeout(
          fetchImpl,
          'https://openrouter.ai/api/v1/models',
          { Authorization: `Bearer ${env.OPENROUTER_API_KEY}` },
          timeoutMs
        );
        const rows = (Array.isArray(data?.data) ? data.data : [])
          .filter((m) => {
            const id = String(m?.id || '');
            return /^(?:anthropic\/claude-|openai\/(?:gpt-[56]|o[34])|google\/gemini-|deepseek\/deepseek-|x-ai\/grok-|qwen\/qwen)/i.test(id)
              && !isRetiredModel(id);
          })
          .slice(0, 20);
        providers.openrouter = { count: rows.length, models: rows.map((m) => m.id) };
        for (const m of rows.slice(0, 10)) {
          const inPer1M = m?.pricing?.prompt ? Number(m.pricing.prompt) * 1_000_000 : null;
          const outPer1M = m?.pricing?.completion ? Number(m.pricing.completion) * 1_000_000 : null;
          const pricing = (Number.isFinite(inPer1M) && Number.isFinite(outPer1M))
            ? { in: Number(inPer1M.toFixed(3)), out: Number(outPer1M.toFixed(3)) }
            : null;
          discoveredCatalog.push(normalizeDiscoveredItem('openrouter', 'OpenRouter', m.id, `${m.name || m.id} (OpenRouter · Live)`, pricing));
        }
      } catch (err) {
        errors.openrouter = err?.message || 'failed';
      }
    })());
  }

  await Promise.all(tasks);

  const syncedAt = new Date().toISOString();
  const payload = {
    version: 1,
    syncedAt,
    providers,
    discoveredCatalog,
    errors,
  };
  writeJsonAtomic(getModelIntelPath(councilHome), payload);

  return {
    ok: true,
    syncedAt,
    totalDiscovered: discoveredCatalog.length,
    queriedProviders: tasks.length,
    providers,
    discoveredCatalog,
    errors,
  };
}

export function getVerifyStatsPath(councilHome = getCouncilHome()) {
  return path.join(councilHome, 'verify-stats.json');
}

export function loadVerifyStats(councilHome = getCouncilHome()) {
  const filePath = getVerifyStatsPath(councilHome);
  const empty = { version: 1, updatedAt: null, byProvider: {}, byTopic: {} };
  try {
    if (!fs.existsSync(filePath)) return empty;
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return {
      version: 1,
      updatedAt: raw?.updatedAt || null,
      byProvider: raw?.byProvider && typeof raw.byProvider === 'object' ? raw.byProvider : {},
      byTopic: raw?.byTopic && typeof raw.byTopic === 'object' ? raw.byTopic : {},
    };
  } catch {
    return empty;
  }
}

export function recordVerificationOutcome({
  provider,
  topicId = 'general',
  passed = false,
  councilHome = getCouncilHome(),
} = {}) {
  const prov = String(provider || '').trim().toLowerCase();
  if (!prov) return null;
  const topic = String(topicId || 'general').trim().toLowerCase() || 'general';
  const stats = loadVerifyStats(councilHome);

  const bump = (bucket) => {
    const cur = bucket && typeof bucket === 'object' ? bucket : { passed: 0, failed: 0 };
    return {
      passed: Number(cur.passed || 0) + (passed ? 1 : 0),
      failed: Number(cur.failed || 0) + (passed ? 0 : 1),
      lastAt: new Date().toISOString(),
    };
  };

  stats.byProvider[prov] = bump(stats.byProvider[prov]);
  if (!stats.byTopic[topic] || typeof stats.byTopic[topic] !== 'object') {
    stats.byTopic[topic] = {};
  }
  stats.byTopic[topic][prov] = bump(stats.byTopic[topic][prov]);
  stats.updatedAt = new Date().toISOString();

  writeJsonAtomic(getVerifyStatsPath(councilHome), stats);
  return stats;
}

function empiricalPassRate(provider, topicId, verifyStats) {
  if (!verifyStats || typeof verifyStats !== 'object') return null;
  const topicBucket = verifyStats.byTopic?.[topicId]?.[provider];
  const topicTotal = Number(topicBucket?.passed || 0) + Number(topicBucket?.failed || 0);
  if (topicTotal >= 2) {
    return { rate: Number(topicBucket.passed || 0) / topicTotal, total: topicTotal, scope: 'topic' };
  }
  const globalBucket = verifyStats.byProvider?.[provider];
  const globalTotal = Number(globalBucket?.passed || 0) + Number(globalBucket?.failed || 0);
  if (globalTotal >= 2) {
    return { rate: Number(globalBucket.passed || 0) / globalTotal, total: globalTotal, scope: 'overall' };
  }
  return null;
}

/**
 * Picks ordered execution model names for a given topic & tier, prioritizing
 * providers the user actually has ready ($0 Plan CLIs first) and gently
 * boosting providers with higher local verification pass rates.
 */
export function pickTopicModels({ topic = TOPIC_PROFILES.general, tier = 'balanced', readyProviders = null, verifyStats = null } = {}) {
  const tierMap = TIER_MODELS_BY_PROVIDER[tier] || TIER_MODELS_BY_PROVIDER.balanced;
  const order = Array.isArray(topic?.providerOrder) ? [...topic.providerOrder] : ['claude', 'codex', 'gemini'];
  const topicId = topic?.id || 'general';

  const scoreAndSort = (list, hasBilling) => {
    const ranked = list.map((p, idx) => ({
      p,
      idx,
      planRank: hasBilling ? (readyProviders[p]?.billingType === 'plan' ? 0 : 1) : 0,
      emp: empiricalPassRate(p, topicId, verifyStats),
    }));
    ranked.sort((a, b) => {
      if (a.planRank !== b.planRank) return a.planRank - b.planRank;
      const aRate = a.emp ? a.emp.rate : 0.5;
      const bRate = b.emp ? b.emp.rate : 0.5;
      if (Math.abs(bRate - aRate) >= 0.15) return bRate - aRate;
      return a.idx - b.idx;
    });
    const topEmp = ranked[0]?.emp;
    const calibratedNote = topEmp
      ? `${ranked[0].p[0].toUpperCase() + ranked[0].p.slice(1)} (${Math.round(topEmp.rate * 100)}% local verify pass rate over ${topEmp.total} runs)`
      : '';
    return { sorted: ranked.map((r) => r.p), calibratedNote };
  };

  if (readyProviders && typeof readyProviders === 'object' && Object.keys(readyProviders).length > 0) {
    const readyList = order.filter((p) => readyProviders[p]?.ready);
    if (readyList.length > 0) {
      const { sorted, calibratedNote } = scoreAndSort(readyList, true);
      return {
        models: sorted.map((p) => tierMap[p]).filter(Boolean),
        filteredToConnected: true,
        planAvailable: sorted.some((p) => readyProviders[p]?.billingType === 'plan'),
        calibratedNote,
      };
    }
  }

  const { sorted, calibratedNote } = scoreAndSort(order, false);
  return {
    models: sorted.map((p) => tierMap[p]).filter(Boolean),
    filteredToConnected: false,
    planAvailable: false,
    calibratedNote,
  };
}
