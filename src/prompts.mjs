import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getCouncilHome, writeJsonAtomic } from './workspace.mjs';

function libraryPath(councilHome = getCouncilHome()) {
  return path.join(councilHome, 'prompt-library.json');
}

function readLibrary(councilHome = getCouncilHome()) {
  const file = libraryPath(councilHome);
  if (!fs.existsSync(file)) {
    return { schemaVersion: '1.0', prompts: [], updatedAt: null };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return parsed && Array.isArray(parsed.prompts)
      ? parsed
      : { schemaVersion: '1.0', prompts: [], updatedAt: null };
  } catch {
    return { schemaVersion: '1.0', prompts: [], updatedAt: null };
  }
}

export function listPrompts({ query = '', favoritesOnly = false, councilHome = getCouncilHome() } = {}) {
  const lib = readLibrary(councilHome);
  const q = String(query || '').trim().toLowerCase();
  let items = [...lib.prompts];
  if (favoritesOnly) items = items.filter((p) => Boolean(p.favorite));
  if (q) {
    const terms = q.split(/\s+/).filter(Boolean);
    items = items.filter((p) => {
      const hay = [p.title, p.body, ...(p.tags || []), p.mode].join(' ').toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }
  return items.sort((a, b) => {
    if (Boolean(b.favorite) !== Boolean(a.favorite)) return b.favorite ? 1 : -1;
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
}

/**
 * Creates or updates a saved prompt with full version history.
 * Never silently overwrites an existing prompt body: prior versions are preserved in history.
 */
export function savePrompt({
  id = '',
  title = '',
  body = '',
  tags = [],
  mode = 'custom',
  favorite = undefined,
  sourceRunId = '',
  councilHome = getCouncilHome(),
}) {
  const cleanBody = String(body || '').trim();
  if (!cleanBody) throw new Error('Prompt text cannot be empty.');
  const cleanTitle = String(title || '').trim() || cleanBody.split(/\n/)[0].slice(0, 60);
  const cleanTags = Array.isArray(tags)
    ? [...new Set(tags.map((t) => String(t || '').trim().toLowerCase()).filter(Boolean))]
    : String(tags || '')
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
  const validMode = ['custom', 'converge', 'vary'].includes(mode) ? mode : 'custom';

  const lib = readLibrary(councilHome);
  const now = new Date().toISOString();
  const idx = id ? lib.prompts.findIndex((p) => p.id === id) : -1;

  if (idx >= 0) {
    const prev = lib.prompts[idx];
    const history = Array.isArray(prev.history) ? [...prev.history] : [];
    if (prev.body !== cleanBody || prev.title !== cleanTitle) {
      history.push({
        version: prev.version || 1,
        title: prev.title,
        body: prev.body,
        savedAt: prev.updatedAt || now,
      });
    }
    const updated = {
      ...prev,
      title: cleanTitle,
      body: cleanBody,
      tags: cleanTags.length ? cleanTags : prev.tags || [],
      mode: validMode || prev.mode || 'custom',
      favorite: typeof favorite === 'boolean' ? favorite : Boolean(prev.favorite),
      version: prev.body !== cleanBody ? (prev.version || 1) + 1 : prev.version || 1,
      history,
      updatedAt: now,
    };
    lib.prompts[idx] = updated;
    lib.updatedAt = now;
    writeJsonAtomic(libraryPath(councilHome), lib);
    return updated;
  }

  const created = {
    id: `prm-${crypto.randomBytes(3).toString('hex')}`,
    title: cleanTitle,
    body: cleanBody,
    tags: cleanTags,
    mode: validMode,
    favorite: Boolean(favorite),
    sourceRunId: sourceRunId || null,
    version: 1,
    uses: 0,
    history: [],
    createdAt: now,
    updatedAt: now,
  };
  lib.prompts.unshift(created);
  lib.updatedAt = now;
  writeJsonAtomic(libraryPath(councilHome), lib);
  return created;
}

export function togglePromptFavorite({ id, councilHome = getCouncilHome() }) {
  const lib = readLibrary(councilHome);
  const item = lib.prompts.find((p) => p.id === id);
  if (!item) throw new Error(`Prompt "${id}" not found.`);
  item.favorite = !item.favorite;
  item.updatedAt = new Date().toISOString();
  lib.updatedAt = item.updatedAt;
  writeJsonAtomic(libraryPath(councilHome), lib);
  return item;
}

export function recordPromptUse({ id, councilHome = getCouncilHome() }) {
  const lib = readLibrary(councilHome);
  const item = lib.prompts.find((p) => p.id === id);
  if (!item) return null;
  item.uses = (item.uses || 0) + 1;
  item.lastUsedAt = new Date().toISOString();
  lib.updatedAt = item.lastUsedAt;
  writeJsonAtomic(libraryPath(councilHome), lib);
  return item;
}

export function deletePrompt({ id, councilHome = getCouncilHome() }) {
  const lib = readLibrary(councilHome);
  const before = lib.prompts.length;
  lib.prompts = lib.prompts.filter((p) => p.id !== id);
  if (lib.prompts.length === before) throw new Error(`Prompt "${id}" not found.`);
  lib.updatedAt = new Date().toISOString();
  writeJsonAtomic(libraryPath(councilHome), lib);
  return { deleted: true, id };
}

/**
 * Builds a structured multi-mind Prompt Engineering brief for Council:
 * - "converge": supply missing domain vocabulary and converge into one sharp, ready-to-use prompt.
 * - "vary": intentionally diverge into bold, distinct creative worlds so the user can pick their favorite.
 */
export function buildPromptCraftQuestion({ roughIntent = '', style = 'converge' } = {}) {
  const intent = String(roughIntent || '').trim();
  if (!intent) throw new Error('Describe what you want the prompt to achieve.');
  if (style === 'vary') {
    return [
      'PROMPT CRAFT — VARY WILDLY (DIVERGENT EXPLORATION):',
      `User's rough wish: "${intent}"`,
      '',
      'Do NOT play it safe or write a generic template. Invent a distinct, high-craft prompt direction using precise domain vocabulary, aesthetic/structural constraints, and concrete quality criteria that the user likely does not have the words for yet.',
      'Return your complete ready-to-use prompt clearly in your verdict/key_points, explain what specific effect your vocabulary produces, and list any edge cases or trade-offs.',
    ].join('\n');
  }
  return [
    'PROMPT CRAFT — CONVERGE ON ONE EXPERT PROMPT:',
    `User's rough wish: "${intent}"`,
    '',
    'Translate this plain-English wish into one crisp, expert-grade, ready-to-use prompt. Supply the exact domain vocabulary, structural constraints, and verification criteria that unlock top-tier results without bloat.',
    'Put the ready-to-use prompt in your verdict/recommended_action, list the key vocabulary upgrades you added in key_points, and flag any ambiguities in missing_context.',
  ].join('\n');
}
