import fs from 'node:fs';
import path from 'node:path';
import { getCouncilHome, writeJsonAtomic } from './workspace.mjs';

export const MODEL_INTEL_TTL_MS = 24 * 60 * 60 * 1000;

export const RETIRED_MODELS = [
  { re: /^gpt-4(?:\.1|o|-turbo|-32k)?(?:-mini)?$/i, replacement: 'GPT-5.2 Codex or o4-mini' },
  { re: /^claude-3(?:\.5)?-(?:sonnet|opus|haiku)/i, replacement: 'Claude Sonnet 5.6 / Opus 5.6 / Haiku 4.5' },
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
    claude: 'Haiku 4.5',
    gemini: 'Gemini 3.8 Flash',
    codex: 'o4-mini',
  },
  balanced: {
    claude: 'Sonnet 5.6',
    gemini: 'Gemini 4 Neon Medium',
    codex: 'GPT-5.2 Codex',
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

/**
 * Picks ordered execution model names for a given topic & tier, prioritizing
 * providers the user actually has ready (and $0 Plan CLIs first).
 */
export function pickTopicModels({ topic = TOPIC_PROFILES.general, tier = 'balanced', readyProviders = null } = {}) {
  const tierMap = TIER_MODELS_BY_PROVIDER[tier] || TIER_MODELS_BY_PROVIDER.balanced;
  const order = Array.isArray(topic?.providerOrder) ? topic.providerOrder : ['claude', 'codex', 'gemini'];

  if (readyProviders && typeof readyProviders === 'object' && Object.keys(readyProviders).length > 0) {
    const readyList = order.filter((p) => readyProviders[p]?.ready);
    if (readyList.length > 0) {
      // Sort $0 Plan CLI providers ahead of paid API providers while preserving topic preference
      readyList.sort((a, b) => {
        const aPlan = readyProviders[a]?.billingType === 'plan' ? 0 : 1;
        const bPlan = readyProviders[b]?.billingType === 'plan' ? 0 : 1;
        return aPlan - bPlan;
      });
      return {
        models: readyList.map((p) => tierMap[p]).filter(Boolean),
        filteredToConnected: true,
        planAvailable: readyList.some((p) => readyProviders[p]?.billingType === 'plan'),
      };
    }
  }

  return {
    models: order.map((p) => tierMap[p]).filter(Boolean),
    filteredToConnected: false,
    planAvailable: false,
  };
}
