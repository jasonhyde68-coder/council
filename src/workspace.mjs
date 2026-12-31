import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { isExcludedPath, loadCouncilIgnore, scanSecrets } from './context.mjs';
import { accessTo, modelsOnPlan } from './my-table.mjs';
import { computeNextAction, listTaskHandoffs, loadTaskApprovals } from './orchestrator.mjs';

const DEFAULT_COUNCIL_HOME = path.join(os.homedir(), '.council');
const INSTRUCTION_CANDIDATES = [
  'AGENTS.md',
  'CLAUDE.md',
  'GEMINI.md',
  'README.md',
  'CONTRIBUTING.md',
];

export function getCouncilHome() {
  return process.env.COUNCIL_HOME || DEFAULT_COUNCIL_HOME;
}

function canonicalPath(p) {
  const abs = path.resolve(p);
  if (fs.existsSync(abs)) return fs.realpathSync(abs);
  // Walk up to the deepest existing ancestor to prevent multi-level symlink/junction bypass
  const missingParts = [];
  let cur = abs;
  while (cur && !fs.existsSync(cur)) {
    const parent = path.dirname(cur);
    if (!parent || parent === cur) break;
    missingParts.unshift(path.basename(cur));
    cur = parent;
  }
  if (cur && fs.existsSync(cur)) {
    return path.join(fs.realpathSync(cur), ...missingParts);
  }
  return abs;
}

export function isAppInstallDir(dirPath, app = process.versions.electron ? path.dirname(process.execPath) : '') {
  if (!dirPath) return false;
  // The desktop app can be installed anywhere, and its own folder is never someone's project
  if (app && isPathWithinRoot(canonicalPath(dirPath), canonicalPath(app))) return true;
  const norm = canonicalPath(dirPath).replaceAll('\\', '/').toLowerCase();
  return (
    norm.includes('/appdata/local/programs/') ||
    norm.startsWith('/applications/') ||
    /^[a-z]:\/program files(?: \(x86\))?\//.test(norm) ||
    norm.startsWith('/usr/') ||
    norm.startsWith('/opt/')
  );
}

/** The folder Council itself runs from. Someone who just installed it stands in there, and it is not their project. */
const OWN_FOLDER = canonicalPath(path.resolve(import.meta.dirname, '..'));
export const isCouncilsOwn = (dirPath) => Boolean(dirPath) && isPathWithinRoot(dirPath, OWN_FOLDER);

export function isOverbroadRoot(dirPath) {
  if (!dirPath) return true;
  const norm = canonicalPath(dirPath);
  const parsed = path.parse(norm);
  if (norm === parsed.root) return true;
  // The home folder, and every folder that holds it (C:\Users holds everyone's)
  return isPathWithinRoot(os.homedir(), norm);
}

function configFilePath(councilHome = getCouncilHome()) {
  return path.join(councilHome, 'config.json');
}

export function loadTrustedWorkspaces(councilHome = getCouncilHome()) {
  const cfg = readJsonSafe(configFilePath(councilHome), {});
  const list = Array.isArray(cfg.trustedWorkspaces) ? cfg.trustedWorkspaces : [];
  return list
    .map((p) => String(p || '').trim())
    .filter((p) => p && fs.existsSync(p) && !isOverbroadRoot(p))
    .map((p) => canonicalPath(p));
}

/**
 * Human-only workspace trust grant (CLI `council trust <path>` / `council init`, or a folder picked in the Windows
 * folder window, see pick-folder.mjs).
 * NEVER expose this as a model-callable MCP tool.
 */
export function addTrustedWorkspace(dirPath, councilHome = getCouncilHome()) {
  if (!dirPath || !String(dirPath).trim()) {
    throw new Error('Provide a directory path to trust.');
  }
  const resolved = canonicalPath(dirPath);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    throw new Error(`Directory not found: "${resolved}".`);
  }
  if (isOverbroadRoot(resolved)) {
    throw new Error(`Refusing to trust overbroad root "${resolved}" (drive roots and home directory are not allowed).`);
  }
  fs.mkdirSync(councilHome, { recursive: true });
  const cfgPath = configFilePath(councilHome);
  const cfg = readJsonSafe(cfgPath, null) ?? {};
  // The same file can hold keys. One that can't be read is left alone instead of being replaced.
  if (fs.existsSync(cfgPath) && !readJsonSafe(cfgPath, null)) throw new Error(`Council's settings file can't be read: ${cfgPath}`);
  const existing = Array.isArray(cfg.trustedWorkspaces) ? cfg.trustedWorkspaces : [];
  const normKey = (p) => (process.platform === 'win32' ? canonicalPath(p).toLowerCase() : canonicalPath(p));
  if (!existing.some((p) => normKey(p) === normKey(resolved))) {
    existing.push(resolved);
  }
  cfg.trustedWorkspaces = existing;
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n');
  return resolved;
}

export function isPathWithinRoot(targetPath, rootPath) {
  const t = canonicalPath(targetPath);
  const r = canonicalPath(rootPath);
  const tCmp = process.platform === 'win32' ? t.toLowerCase() : t;
  const rCmp = process.platform === 'win32' ? r.toLowerCase() : r;
  const rel = path.relative(rCmp, tCmp);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * Trusted workspace boundary enforcement shared by MCP and CLI.
 * Uses explicit startup allowlist (COUNCIL_ALLOWED_WORKSPACES or passed allowedWorkspaces),
 * or combines MCP host roots + human-only ~/.council/config.json trustedWorkspaces + safe cwd.
 * With none of those, there is no project ('__general__'): a start folder that is a whole drive, a whole user folder or
 * an app's own folder, Council's included, never counts as one, and nothing inside it can be asked for.
 * Never silently disables isolation when repo_path is omitted.
 */
export function resolveAuthorizedWorkspace(
  requestedRepoPath,
  allowedWorkspaces = null,
  { councilHome = getCouncilHome(), mcpRoots = [] } = {}
) {
  let rawList;
  if (Array.isArray(allowedWorkspaces) && allowedWorkspaces.length > 0) {
    rawList = allowedWorkspaces;
  } else if (process.env.COUNCIL_ALLOWED_WORKSPACES) {
    rawList = process.env.COUNCIL_ALLOWED_WORKSPACES.split(path.delimiter).filter(Boolean);
  } else {
    const validMcpRoots = (Array.isArray(mcpRoots) ? mcpRoots : [])
      .map((p) => String(p || '').trim())
      .filter((p) => p && fs.existsSync(p) && !isOverbroadRoot(p));
    const trusted = loadTrustedWorkspaces(councilHome);
    const cwd = process.cwd();
    const combined = [...validMcpRoots, ...trusted];
    // Who works on Council itself adds its folder once, like any other project
    const own = isCouncilsOwn(cwd) && !trusted.some((p) => isPathWithinRoot(cwd, p));
    if (!own && !isAppInstallDir(cwd) && !isOverbroadRoot(cwd)) {
      combined.unshift(cwd);
    }
    if (combined.length === 0) {
      if (!requestedRepoPath || requestedRepoPath === '__general__') return '__general__';
      const asked = canonicalPath(requestedRepoPath);
      const next = isOverbroadRoot(asked)
        ? 'is a whole user folder or drive. Add a folder inside it with `council trust "<folder>"`.'
        : `has not been added to Council. Run \`council trust "${asked}"\` in your terminal to add it.`;
      throw new Error(`Workspace authorization denied: "${asked}" ${next}`);
    }
    rawList = combined;
  }

  const allowed = [...new Set(rawList.map((p) => canonicalPath(p)))];
  const target = requestedRepoPath ? canonicalPath(requestedRepoPath) : allowed[0];

  const isAllowed = allowed.some((root) => isPathWithinRoot(target, root));

  if (!isAllowed) {
    throw new Error(
      `Workspace authorization denied: "${target}" is outside authorized workspace boundary (${allowed.join(', ')}). Run \`council trust "${target}"\` in your terminal to authorize this folder.`
    );
  }
  return target;
}

export function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n');
  fs.renameSync(tmp, filePath);
}

/** Asking Git takes a tenth of a second, and one page asks for the same project several times in a row. */
const commonDirs = new Map();
function resolveGitCommonDir(repoPath) {
  const known = commonDirs.get(repoPath);
  if (known && Date.now() - known.at < 2000) return known.dir;
  const dir = askGitCommonDir(repoPath);
  // Only a yes is remembered: a folder can become a Git project at any moment
  if (dir) commonDirs.set(repoPath, { dir, at: Date.now() });
  return dir;
}
function askGitCommonDir(repoPath) {
  try {
    const resolved = canonicalPath(repoPath);
    if (!fs.existsSync(resolved)) return '';
    const out = execFileSync('git', ['rev-parse', '--git-common-dir'], {
      cwd: resolved,
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (!out) return '';
    return canonicalPath(path.isAbsolute(out) ? out : path.resolve(resolved, out));
  } catch {
    return '';
  }
}

export function workspaceKeyFor(repoPath, councilHome = getCouncilHome()) {
  const norm = canonicalPath(repoPath).toLowerCase();
  const legacyHash = crypto.createHash('sha256').update(norm).digest('hex').slice(0, 12);
  const base = path.basename(repoPath).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
  const legacyKey = `${base}-${legacyHash}`;
  // Preserve 100% read/write compatibility with existing legacy path-hashed workspaces
  if (fs.existsSync(path.join(councilHome, 'workspaces', legacyKey))) {
    return legacyKey;
  }
  // For Git repos (including linked worktrees), key by canonical git-common-dir so worktrees share repo identity
  const commonDir = resolveGitCommonDir(repoPath);
  if (commonDir) {
    const commonNorm = commonDir.toLowerCase();
    const commonHash = crypto.createHash('sha256').update(commonNorm).digest('hex').slice(0, 12);
    const repoBase = path.basename(path.dirname(commonDir)).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24) || base;
    return `${repoBase}-${commonHash}`;
  }
  return legacyKey;
}

/* --- Per-Session Workstream Bindings (~/.council/sessions/<sessionId>.json) --- */
function sessionFilePath(sessionId, councilHome = getCouncilHome()) {
  const safe = String(sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  if (!safe) throw new Error('Invalid sessionId.');
  return path.join(councilHome, 'sessions', `${safe}.json`);
}

export function bindSessionWorkstream(
  { sessionId, repoPath = '', workstreamId = null, scope = 'repo' },
  councilHome = getCouncilHome()
) {
  const file = sessionFilePath(sessionId, councilHome);
  const record = {
    sessionId,
    scope: scope === 'general' || repoPath === '__general__' ? 'general' : 'repo',
    repoPath: scope === 'general' || repoPath === '__general__' ? '__general__' : canonicalPath(repoPath),
    workstreamId: workstreamId || null,
    updatedAt: new Date().toISOString(),
  };
  writeJsonAtomic(file, record);
  return record;
}

export function getSessionWorkstream(sessionId, councilHome = getCouncilHome()) {
  if (!sessionId) return null;
  try {
    return readJsonSafe(sessionFilePath(sessionId, councilHome), null);
  } catch {
    return null;
  }
}

export function getGeneralWorkspaceDir(councilHome = getCouncilHome()) {
  return path.join(councilHome, 'general');
}

export function getWorkspaceStateDir(repoPath, councilHome = getCouncilHome(), scope = 'repo') {
  if (scope === 'general' || repoPath === '__general__') {
    return getGeneralWorkspaceDir(councilHome);
  }
  return path.join(councilHome, 'workspaces', workspaceKeyFor(repoPath, councilHome));
}

function lastActiveFilePath(councilHome = getCouncilHome()) {
  return path.join(councilHome, 'last-active.json');
}

export function recordLastActiveSession(
  { scope = 'repo', workspacePath = '', taskId, objective = '' },
  councilHome = getCouncilHome()
) {
  if (!taskId) return;
  fs.mkdirSync(councilHome, { recursive: true });
  fs.writeFileSync(
    lastActiveFilePath(councilHome),
    JSON.stringify(
      {
        scope,
        workspacePath: scope === 'general' ? '__general__' : canonicalPath(workspacePath),
        taskId,
        objective,
        updatedAt: new Date().toISOString(),
      },
      null,
      2
    )
  );
}

export function getLastActiveSession(councilHome = getCouncilHome()) {
  return readJsonSafe(lastActiveFilePath(councilHome), null);
}

/**
 * Lists known repositories tracked under ~/.council/workspaces/ AND auto-discovers
 * Git repos inside trusted workspaces / MCP host roots (depth 0–1) so the sidebar
 * Repo dropdown automatically shows the user's projects.
 */
export function listKnownWorkspaces(
  councilHome = getCouncilHome(),
  { extraRoots = [] } = {}
) {
  const seen = new Set();
  const list = [];
  const normKey = (p) => (process.platform === 'win32' ? p.toLowerCase() : p);
  const addRepo = (p) => {
    if (!p || p === '__general__' || !fs.existsSync(p)) return;
    const resolved = canonicalPath(p);
    const key = normKey(resolved);
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ name: path.basename(resolved), path: resolved });
  };

  // 1. Previously used Council workspaces
  const wsRoot = path.join(councilHome, 'workspaces');
  if (fs.existsSync(wsRoot)) {
    for (const entry of fs.readdirSync(wsRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dir = path.join(wsRoot, entry.name);
      let repoPath = readJsonSafe(path.join(dir, 'repo.json'), null)?.repoPath || '';
      if (!repoPath) {
        const activeId = readJsonSafe(path.join(dir, 'active-task.json'), null)?.taskId;
        if (activeId) {
          repoPath = readJsonSafe(path.join(dir, 'tasks', activeId, 'task.json'), null)?.repoPath || '';
        }
      }
      addRepo(repoPath);
    }
  }

  // 2. Auto-discover Git repos (and trusted roots themselves) from trustedWorkspaces + MCP roots
  const scanRoots = [...loadTrustedWorkspaces(councilHome), ...(Array.isArray(extraRoots) ? extraRoots : [])];
  for (const root of scanRoots) {
    if (!root || !fs.existsSync(root) || isOverbroadRoot(root)) continue;
    const resolvedRoot = canonicalPath(root);
    if (fs.existsSync(path.join(resolvedRoot, '.git'))) {
      addRepo(resolvedRoot);
    }
    try {
      const entries = fs.readdirSync(resolvedRoot, { withFileTypes: true });
      let projects = 0;
      for (const ent of entries) {
        if (!ent.isDirectory() || ent.name.startsWith('.') || ent.name === 'node_modules') continue;
        const child = path.join(resolvedRoot, ent.name);
        if (fs.existsSync(path.join(child, '.git'))) {
          projects++;
          addRepo(child);
        }
      }
      // An ordinary folder, picked for what is in it. One that only holds projects is shown as those projects.
      if (!projects || entries.some((ent) => ent.isFile() && !ent.name.startsWith('.'))) addRepo(resolvedRoot);
    } catch {
      // ignore unreadable directories
    }
  }

  return list.sort((a, b) => a.name.localeCompare(b.name));
}

export function captureGeneralSnapshot(councilHome = getCouncilHome()) {
  return {
    repoPath: getGeneralWorkspaceDir(councilHome),
    repoName: 'General Workspace',
    branch: 'general',
    headSha: 'none',
    dirtyCount: 0,
    dirtyFiles: [],
    diffHash: 'general',
    snapshotComplete: true,
    incompleteReasons: [],
    instructions: [],
  };
}

function gitSafe(repoPath, args) {
  try {
    return execFileSync('git', args, {
      cwd: repoPath,
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

/**
 * Enforces task provider authorization ceiling.
 * Individual calls may narrow participation, never expand beyond the task's ceiling.
 */
export function enforceProviderCeiling(requestedModels, taskCeiling) {
  const hasExplicitCeiling = Array.isArray(taskCeiling);
  if (hasExplicitCeiling && taskCeiling.length === 0) {
    if (Array.isArray(requestedModels) && requestedModels.length > 0) {
      throw new Error(
        `Provider authorization denied: ${requestedModels.join(', ')} is outside the active local-only task provider ceiling (no external providers allowed).`
      );
    }
    return [];
  }
  const ceiling = hasExplicitCeiling
    ? taskCeiling
    : ['claude', 'codex', 'gemini', 'openrouter', 'cursor', 'custom', 'deepseek', 'grok', 'qwen'];

  if (!Array.isArray(requestedModels) || requestedModels.length === 0) {
    return hasExplicitCeiling ? [...taskCeiling] : ['claude', 'codex', 'gemini'];
  }

  const unauthorized = requestedModels.filter((m) => !ceiling.includes(m));
  if (unauthorized.length > 0) {
    throw new Error(
      `Provider authorization denied: ${unauthorized.join(', ')} is outside the active task provider ceiling (${ceiling.join(', ')}).`
    );
  }
  return [...requestedModels];
}

export function captureRepoSnapshot(repoPath) {
  const resolved = canonicalPath(repoPath);
  const repoName = path.basename(resolved);
  const branch = gitSafe(resolved, ['rev-parse', '--abbrev-ref', 'HEAD']) || 'no-git';
  const headSha = gitSafe(resolved, ['rev-parse', '--short', 'HEAD']) || 'none';
  const statusOut = gitSafe(resolved, ['status', '--short', '-uall']);
  const dirtyLines = statusOut ? statusOut.split(/\r?\n/).filter(Boolean) : [];
  const dirtyFiles = dirtyLines.map((line) => {
    const raw = line.replace(/^[ MARCUD?!]{1,2}\s+/, '').trim();
    const arrowIdx = raw.indexOf(' -> ');
    return (arrowIdx !== -1 ? raw.slice(arrowIdx + 4) : raw).replace(/^"|"$/g, '').replaceAll('\\', '/');
  });
  const diffRaw = gitSafe(resolved, ['diff', 'HEAD', '--no-color']);

  // Hash contents of relevant untracked files (respecting exclusions, boundaries, and size limits)
  const ignorePatterns = loadCouncilIgnore(resolved);
  const untrackedRaw = gitSafe(resolved, ['ls-files', '--others', '--exclude-standard']);
  const untrackedFiles = untrackedRaw ? untrackedRaw.split(/\r?\n/).filter(Boolean).sort() : [];
  const MAX_UNTRACKED_FILE_BYTES = 256 * 1024;
  const MAX_TOTAL_UNTRACKED_BYTES = 2 * 1024 * 1024;
  let totalBytes = 0;
  let snapshotComplete = true;
  const incompleteReasons = [];

  const hash = crypto.createHash('sha256');
  hash.update(`${branch}|${headSha}|${statusOut}|${diffRaw}`);

  for (const rel of untrackedFiles) {
    if (isExcludedPath(rel, ignorePatterns)) continue;
    const abs = path.resolve(resolved, rel);
    try {
      const real = fs.realpathSync(abs);
      const relCheck = path.relative(resolved, real);
      if (relCheck.startsWith('..') || path.isAbsolute(relCheck) || isExcludedPath(relCheck, ignorePatterns)) {
        continue;
      }
      const stat = fs.statSync(real);
      if (!stat.isFile()) continue;
      if (stat.size > MAX_UNTRACKED_FILE_BYTES || totalBytes + stat.size > MAX_TOTAL_UNTRACKED_BYTES) {
        snapshotComplete = false;
        incompleteReasons.push(`${rel} exceeded untracked snapshot size limit`);
        hash.update(`|UNTRACKED_OVERSIZE:${rel}:${stat.size}:${stat.mtimeMs}`);
        continue;
      }
      const buf = fs.readFileSync(real);
      totalBytes += buf.length;
      hash.update(`|UNTRACKED:${rel}:`);
      hash.update(buf);
    } catch {
      snapshotComplete = false;
      incompleteReasons.push(`${rel} could not be read`);
    }
  }

  const diffHash = hash.digest('hex').slice(0, 16);
  const instructions = INSTRUCTION_CANDIDATES.filter((f) =>
    fs.existsSync(path.join(resolved, f))
  );
  return {
    repoPath: resolved,
    repoName,
    branch,
    headSha,
    dirtyCount: dirtyFiles.length,
    dirtyFiles,
    diffHash,
    snapshotComplete,
    incompleteReasons,
    instructions,
  };
}

export function matchesPathRule(filePath, rule) {
  const normFile = String(filePath || '').replaceAll('\\', '/').replace(/^\.\//, '');
  const normRule = String(rule || '').replaceAll('\\', '/').replace(/^\.\//, '');
  if (!normRule) return false;
  if (normRule.endsWith('/')) return normFile.startsWith(normRule);
  return normFile === normRule || normFile.startsWith(`${normRule}/`);
}

/**
 * 0ms deterministic Anti-Drift Detector (zero LLM calls).
 * Detects read-only breaches, protected-path edits, out-of-scope edits, and branch drift.
 */
export function detectSessionDrift(state) {
  const alerts = [];
  const task = state?.task;
  const snap = state?.snapshot;
  if (!task || !snap) return alerts;

  const dirtyFiles = Array.isArray(snap.dirtyFiles) ? snap.dirtyFiles : [];
  const constraints = state.effectiveConstraints || [];
  // 1. Read-Only Breach (HIGH) — ONLY trigger on repo-wide read-only constraints,
  // NOT scoped constraints like "Do not modify ios/" or "Do not change the public API".
  const isReadOnly = constraints.some((c) => {
    const t = String(c || '').trim().toLowerCase();
    return (
      /^\s*read[\s-]*only\.?\s*$/.test(t) ||
      /\b(?:strictly\s+)?read[\s-]*only\b/.test(t) ||
      /\bno code (?:edits|changes)\b/.test(t) ||
      /\bdo not (?:edit|modify|change|alter|write)\s+(?:any\s+)?(?:files?|code|repo|repository)\b/.test(t)
    );
  });

  // 1. Read-Only Breach (HIGH)
  if (
    isReadOnly &&
    task.initialSnapshot?.diffHash &&
    snap.diffHash !== task.initialSnapshot.diffHash
  ) {
    alerts.push({
      severity: 'high',
      kind: 'read_only_breach',
      message: `Read-only boundary violated: working tree modified (${dirtyFiles.slice(0, 4).join(', ') || 'diff changed'}).`,
    });
  }

  // 2. Protected-Path Breach (HIGH)
  const protectedPaths = Array.isArray(task.protectedPaths) ? task.protectedPaths : [];
  if (protectedPaths.length > 0 && dirtyFiles.length > 0) {
    for (const file of dirtyFiles) {
      const hit = protectedPaths.find((rule) => matchesPathRule(file, rule));
      if (hit) {
        alerts.push({
          severity: 'high',
          kind: 'protected_path_breach',
          message: `Protected path touched: ${file} (protected by "${hit}").`,
        });
      }
    }
  }

  // 3. Scope Creep outside allowedPaths (MEDIUM)
  const allowedPaths = Array.isArray(task.allowedPaths) ? task.allowedPaths : [];
  if (allowedPaths.length > 0 && dirtyFiles.length > 0) {
    const outOfScope = dirtyFiles.filter(
      (file) => !allowedPaths.some((rule) => matchesPathRule(file, rule))
    );
    for (const file of outOfScope.slice(0, 5)) {
      alerts.push({
        severity: 'medium',
        kind: 'scope_creep',
        message: `Out-of-scope file modified: ${file} (allowed: ${allowedPaths.join(', ')}).`,
      });
    }
  }

  // 4. Branch Drift (MEDIUM)
  if (task.initialSnapshot?.branch && task.initialSnapshot.branch !== snap.branch) {
    alerts.push({
      severity: 'medium',
      kind: 'branch_drift',
      message: `Branch drifted mid-task: "${task.initialSnapshot.branch}" -> "${snap.branch}".`,
    });
  }

  return alerts;
}

export function readJsonSafe(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function readJsonlSafe(filePath) {
  if (!fs.existsSync(filePath)) return [];
  return fs
    .readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });
}

function assertNoSecrets(values, label, allowRedact = false) {
  const joined = values.filter(Boolean).join('\n');
  const scan = scanSecrets(joined, allowRedact);
  if (scan.findings.length > 0 && !allowRedact) {
    const found = scan.findings.map((s) => `${s.type} (${s.count})`).join(', ');
    throw new Error(
      `BLOCKED BY SECRET GATE: Detected ${found} in ${label}. Remove secrets or pass allow_redact: true.`
    );
  }
  return values.map((v) => scanSecrets(String(v), allowRedact).text);
}

/* --- Tier 1: Developer Memory (~/.council/developer.json) --- */
export const DEFAULT_PRESETS = {
  light: {
    label: 'Light (Fast & Low-Cost)',
    models: ['claude', 'codex', 'gemini'],
    mode: 'quick',
    seats: [
      { id: 'claude', provider: 'claude', model: 'anthropic/claude-haiku-5.5', reasoningEffort: 'low' },
      { id: 'codex', provider: 'codex', model: 'gpt-4o-mini', reasoningEffort: 'low' },
      { id: 'gemini', provider: 'gemini', model: 'gemini-3.5-flash-lite', reasoningEffort: 'low' },
    ],
  },
  budget: {
    label: 'Budget (Fast & Low-Cost)',
    models: ['claude', 'codex', 'gemini'],
    mode: 'quick',
    seats: [
      { id: 'claude', provider: 'claude', model: 'anthropic/claude-haiku-5.5', reasoningEffort: 'low' },
      { id: 'codex', provider: 'codex', model: 'gpt-4o-mini', reasoningEffort: 'low' },
      { id: 'gemini', provider: 'gemini', model: 'gemini-3.5-flash-lite', reasoningEffort: 'low' },
    ],
  },
  balanced: {
    label: 'Balanced (Everyday Engineering)',
    models: ['claude', 'codex', 'gemini'],
    mode: 'quick',
    seats: [
      { id: 'claude', provider: 'claude', model: 'anthropic/claude-sonnet-5.6', reasoningEffort: 'medium' },
      { id: 'codex', provider: 'codex', model: 'codex-cli', reasoningEffort: 'medium' },
      { id: 'gemini', provider: 'gemini', model: 'gemini-3.8-flash', reasoningEffort: 'medium' },
    ],
  },
  heavy: {
    label: 'Heavy (High-Stakes Flagship)',
    models: ['claude', 'codex', 'gemini'],
    mode: 'deep',
    seats: [
      { id: 'claude', provider: 'claude', model: 'anthropic/claude-opus-5.6', reasoningEffort: 'high' },
      { id: 'codex', provider: 'codex', model: 'codex-cli', reasoningEffort: 'high' },
      { id: 'gemini', provider: 'gemini', model: 'gemini-4-neon', reasoningEffort: 'high' },
    ],
  },
  deep: {
    label: 'Deep (Flagship)',
    models: ['claude', 'codex', 'gemini'],
    mode: 'deep',
    seats: [
      { id: 'claude', provider: 'claude', model: 'anthropic/claude-opus-5.6', reasoningEffort: 'high' },
      { id: 'codex', provider: 'codex', model: 'codex-cli', reasoningEffort: 'high' },
      { id: 'gemini', provider: 'gemini', model: 'gemini-4-neon', reasoningEffort: 'high' },
    ],
  },
  local: {
    label: 'Local-Only (Requires Local Ollama / Air-Gapped Provider)',
    models: [],
    mode: 'quick',
    seats: [],
  },
};

/**
 * 0ms Task-Strength Recommender (zero LLM cost).
 * Suggests light / balanced / heavy / local based on blast radius signals so novices
 * get an optimal default while advanced users can still customize any seat.
 */
export function recommendCouncilStrength(objective = '', { dirtyFiles = [], constraints = [] } = {}) {
  const text = `${objective} ${dirtyFiles.join(' ')} ${constraints.join(' ')}`.toLowerCase();

  if (/\b(?:air[\s-]*gapped|local[\s-]*only|confidential|no external)\b/i.test(text)) {
    return {
      tier: 'local',
      reason: 'Sensitive boundary detected — fail-closed (configure a local Ollama provider; cloud providers are excluded).',
      seats: [],
    };
  }

  if (
    /\b(?:auth|authentication|passkey|jwt|oauth|payment|billing|stripe|charge|migration|schema|database|security|encrypt|secret|delete|production|deploy|race condition|concurrency|architecture|sync|rollover)\b/i.test(
      text
    )
  ) {
    return {
      tier: 'heavy',
      reason: 'High-stakes or hard-to-reverse domain — maximum reasoning strength recommended.',
      seats: DEFAULT_PRESETS.heavy.seats,
    };
  }

  if (
    /\b(?:css|style|spacing|padding|margin|color|font|copy|typo|rename|label|button text|readme|comment|docs?)\b/i.test(
      text
    )
  ) {
    return {
      tier: 'light',
      reason: 'Low blast radius — a quick check is enough.',
      seats: DEFAULT_PRESETS.light.seats,
    };
  }

  return {
    tier: 'balanced',
    reason: 'Standard engineering task — balanced speed and bug-catching depth.',
    seats: DEFAULT_PRESETS.balanced.seats,
  };
}

const SINGLE_ACCOUNT_SEATS = {
  claude: [
    { id: 'claude-architect', provider: 'claude', model: 'anthropic/claude-opus-5.6', reasoningEffort: 'high', roleLens: 'architect' },
    { id: 'claude-redteam', provider: 'claude', model: 'anthropic/claude-sonnet-5.6', reasoningEffort: 'medium', roleLens: 'red_team' },
    { id: 'claude-minimalist', provider: 'claude', model: 'anthropic/claude-haiku-5.5', reasoningEffort: 'low', roleLens: 'minimalist' },
  ],
  codex: [
    { id: 'codex-architect', provider: 'codex', model: 'codex-cli', reasoningEffort: 'high', roleLens: 'architect' },
    { id: 'codex-redteam', provider: 'codex', model: 'codex-cli', reasoningEffort: 'medium', roleLens: 'red_team' },
    { id: 'codex-minimalist', provider: 'codex', model: 'codex-cli', reasoningEffort: 'low', roleLens: 'minimalist' },
  ],
  gemini: [
    { id: 'gemini-architect', provider: 'gemini', model: 'gemini-4-neon', reasoningEffort: 'high', roleLens: 'architect' },
    { id: 'gemini-redteam', provider: 'gemini', model: 'gemini-3.8-flash', reasoningEffort: 'medium', roleLens: 'red_team' },
    { id: 'gemini-minimalist', provider: 'gemini', model: 'gemini-3.5-flash-lite', reasoningEffort: 'low', roleLens: 'minimalist' },
  ],
  grok: [
    { id: 'grok-architect', provider: 'grok', model: 'grok-cli', reasoningEffort: 'high', roleLens: 'architect' },
    { id: 'grok-redteam', provider: 'grok', model: 'grok-cli', reasoningEffort: 'medium', roleLens: 'red_team' },
    { id: 'grok-minimalist', provider: 'grok', model: 'grok-cli', reasoningEffort: 'low', roleLens: 'minimalist' },
  ],
  openrouter: [
    { id: 'or-architect', provider: 'openrouter', model: 'deepseek/deepseek-r1', reasoningEffort: 'high', roleLens: 'architect' },
    { id: 'or-redteam', provider: 'openrouter', model: 'x-ai/grok-4', reasoningEffort: 'medium', roleLens: 'red_team' },
    { id: 'or-minimalist', provider: 'openrouter', model: 'qwen/qwen-2.5-coder-32b-instruct', reasoningEffort: 'low', roleLens: 'minimalist' },
  ],
};

/**
 * Auto-detects available accounts so a developer with even ONE provider account
 * (e.g. only Claude) immediately gets a working 3-seat blind Council with distinct
 * Role Lenses and a quiet 1-line note on optional cross-vendor upgrades.
 */
export function detectHostIde(clientInfo = null, env = process.env) {
  const rawName = String(clientInfo?.name || '').trim();
  const known = [
    ['Antigravity', 'gemini', /antigravity|gemini/i, env.ANTIGRAVITY_LS_ADDRESS || env.ANTIGRAVITY_CSRF_TOKEN],
    ['Claude Code', 'claude', /claude/i, env.CLAUDECODE || env.CLAUDE_CODE],
    ['Codex', 'codex', /codex|openai/i, env.CODEX_CLI || env.CODEX_SANDBOX],
    ['Cursor', null, /cursor/i, env.CURSOR_TRACE_ID],
    ['Windsurf', null, /windsurf/i, env.WINDSURF_SESSION],
  ];
  // What an app says about itself counts first: Claude Code can run in Antigravity's terminal, and then has its marks too
  const host = known.find(([, , says]) => says.test(rawName)) || known.find(([, , , mark]) => mark);
  if (host) return { name: rawName || host[0], provider: host[1], label: `Host IDE (${host[0]})` };
  return { name: rawName || 'Host IDE', provider: null, label: rawName ? `Host IDE (${rawName})` : 'Host IDE' };
}

/** The AI app someone calls Council from leads. It takes the first place if it is a member; nobody is added, as each member costs a call. */
export function hostLeads(seats, hostProvider) {
  if (!hostProvider || !Array.isArray(seats) || seats.length < 2) return seats;
  const host = seats.find((s) => s.provider === hostProvider);
  return host ? [{ ...host, isHostIde: true }, ...seats.filter((s) => s !== host)] : seats;
}

export function buildAutoRoster(providers = {}, tier = 'balanced', options = {}) {
  const hostProvider = options?.hostProvider || null;
  const promoteHostOrchestrator = (list) => hostLeads(list, hostProvider);
  // What a plan covers comes first. Keys are charged per question, so they only sit down when there is no plan to use.
  const core = ['claude', 'codex', 'gemini', 'grok', 'openrouter'];
  const how = accessTo(providers);
  const plans = core.filter((p) => how[p] === 'plan');
  const ready = plans.length ? plans : core.filter((p) => how[p] === 'key');
  const missing = ['claude', 'codex', 'gemini'].filter((p) => !ready.includes(p));
  const title = (p) => (p === 'openrouter' ? 'OpenRouter' : p[0].toUpperCase() + p.slice(1));
  const presetSeats = DEFAULT_PRESETS[tier]?.seats || DEFAULT_PRESETS.balanced.seats;
  const covered = Object.fromEntries(plans.map((p) => [p, modelsOnPlan(p, providers[p])]));
  /** One of several seats for the same AI: each has its own job and, where the plan has more than one, its own model. */
  const alone = (p, nth) => {
    const seat = SINGLE_ACCOUNT_SEATS[p][nth];
    if (covered[p]) return { ...seat, model: covered[p][nth % covered[p].length] };
    return p === 'openrouter' ? { ...seat, model: providers[p].planModels?.[nth]?.id || seat.model } : seat; // what it sells today
  };
  const among = (p) => {
    const seat = presetSeats.find((s) => s.provider === p) || { ...alone(p, 0), id: p, reasoningEffort: 'medium' };
    return { ...seat, roleLens: 'neutral', ...(covered[p] ? { model: p + '-cli' } : {}) };
  };

  if (ready.length === 0) {
    return {
      mode: 'none',
      connected: [],
      missing,
      seats: promoteHostOrchestrator(presetSeats),
      note: 'Connect any 1 account (Claude, Codex, Gemini, or OpenRouter) to run a 3-seat blind Council.',
    };
  }

  if (ready.length === 1) {
    const solo = ready[0];
    return {
      mode: 'single_account',
      connected: ready,
      missing,
      seats: promoteHostOrchestrator([0, 1, 2].map((nth) => alone(solo, nth))),
      note: `Ready on your ${title(solo)} account (3 blind seats: Architect · Red-Team · Minimalist). Add ${missing.map(title).join(' or ')} anytime for cross-vendor review.`,
    };
  }

  if (ready.length === 2) {
    // The third view comes from the plan that has another model to offer
    const bonus = ready.find((p) => covered[p]?.length > 1) || ready[0];
    return {
      mode: 'dual_account',
      connected: ready,
      missing,
      seats: promoteHostOrchestrator([...ready.map(among), { ...alone(bonus, 1), id: `${bonus}-redteam` }]),
      note: `Using ${ready.map(title).join(' + ')} with a 3rd Red-Team seat on ${title(bonus)}. Add ${missing.map(title).join(' or ')} anytime.`,
    };
  }

  return {
    mode: 'multi_vendor',
    connected: ready,
    missing,
    seats: promoteHostOrchestrator(ready.slice(0, 3).map(among)),
    note: `${ready.length} providers connected (${ready.map(title).join(' · ')}) — full cross-vendor blind review active.`,
  };
}

/**
 * The table someone gets without choosing anything. 'set' means it can answer now. Keys cost money per question, so with
 * nothing else to use it says 'keys' first, and only sits them down once their owner says so.
 */
export function findTable(providers = {}, { useKeys = false, hostProvider = null } = {}) {
  const how = accessTo(providers);
  const kinds = Object.values(how);
  const roster = buildAutoRoster(providers, 'balanced', { hostProvider });
  const state = kinds.includes('plan') ? 'set' : roster.connected.length ? (useKeys ? 'set' : 'keys') : kinds.includes('resting') ? 'resting' : 'none';
  return { state, how, by: roster.connected, seats: roster.connected.length ? roster.seats : [] };
}

const FIRST_THREE = ['claude', 'codex', 'gemini'];
const DAY_MS = 24 * 60 * 60 * 1000;

/** A session nobody worked on for a day, and whose own branch is not open. It keeps its rules, but it no longer speaks for the person. */
export function sessionIsOld(state, now = Date.now()) {
  const task = state?.task;
  if (!task || (task.taskBranch && task.taskBranch === state.snapshot?.branch)) return false;
  const last = [task.startedAt, state.latestHandoff?.timestamp, state.decisions?.filter((d) => d.type !== 'auto_checkpoint').at(-1)?.timestamp].map((at) => Date.parse(at || '')).filter(Number.isFinite);
  return !last.length || now - Math.max(...last) > DAY_MS;
}

/**
 * Which AIs may answer in a session. A limit somebody set stays exactly that. Without one, a session only noted who was there when
 * it started, and the members someone chose in Council since may answer too. An AI app that calls Council cannot widen it.
 */
export function whoMayAnswer(task, preferredSeats = null) {
  const list = task?.allowedProviders;
  if (!Array.isArray(list)) return null;
  const usual = list.length === FIRST_THREE.length && FIRST_THREE.every((p) => list.includes(p));
  if (!list.length || task.providersChosen === true || (task.providersChosen === undefined && !usual)) return list;
  return [...new Set([...list, ...(preferredSeats || []).map((s) => s.provider).filter(Boolean)])];
}

/**
 * Who answers when nobody was named for this question: the members chosen in Council. Only a session of today that was started
 * with members of its own, after that choice, keeps those. Without any choice, it is whoever can answer, plans first.
 */
export function chosenMembers({ state, preferredSeats = null, preferredSeatsAt = '', providers = null, hostProvider = null } = {}) {
  const task = state?.task, own = Array.isArray(task?.seats) && task.seats.length ? task.seats : null;
  if (own && task.seatsChosen && !sessionIsOld(state) && !(Date.parse(preferredSeatsAt || '') > Date.parse(task.startedAt))) return own;
  if (Array.isArray(preferredSeats) && preferredSeats.length >= 2) return hostLeads(preferredSeats, hostProvider);
  const auto = providers ? buildAutoRoster(providers, 'balanced', { hostProvider }) : null;
  return auto?.connected.length ? auto.seats : own;
}

/**
 * Shared preflight for council_ask / cli ask:
 * enforces paused, anti-drift, and offline/local blocks before calling any external provider,
 * filters final seats against both the task provider ceiling and explicit models,
 * and auto-expands single-provider 3-seat role lenses on quick questions without an active task.
 */
export function resolveAskPreflight({
  state,
  requestedModels = null,
  requestedSeats = null,
  providers = null,
  hostProvider = null,
  preferredSeats = null,
  preferredSeatsAt = '',
}) {
  if (state?.paused || state?.task?.paused) {
    return {
      blocked: true,
      code: 'paused',
      reason: '[COUNCIL ⏸ PAUSED — Solo Mode] Council is currently Off/Paused. Turn Council back on (/council on) to run a review.',
    };
  }
  if (Array.isArray(state?.driftAlerts) && state.driftAlerts.length > 0) {
    return {
      blocked: true,
      code: 'drift',
      reason: `⚠ DRIFT DETECTED — halting before calling providers:\n${state.driftAlerts.map((a) => `- ${a}`).join('\n')}`,
    };
  }
  const isOffline =
    (Array.isArray(state?.task?.allowedProviders) && state.task.allowedProviders.length === 0) ||
    state?.task?.preset === 'local';
  if (isOffline) {
    return {
      blocked: true,
      code: 'offline',
      reason: 'Offline/local mode is active for this task; external provider calls are blocked.',
    };
  }

  const normalizedModels = Array.isArray(requestedModels) && requestedModels.length > 0
    ? requestedModels.map((m) => String(m).trim().toLowerCase()).filter(Boolean)
    : null;
  const requestedProviders = Array.isArray(requestedSeats) && requestedSeats.length > 0
    ? [...new Set(requestedSeats.map((s) => String(s.provider || s.id).toLowerCase()))]
    : normalizedModels;
  const limit = whoMayAnswer(state?.task, preferredSeats);
  const chosen = requestedProviders && !normalizedModels ? null : chosenMembers({ state, preferredSeats, preferredSeatsAt, providers, hostProvider });
  // Nobody named and no limit: those who were chosen, whichever AI they are
  const theirs = !requestedProviders && !limit && chosen ? [...new Set(chosen.map((s) => String(s.provider || s.id).toLowerCase()))] : requestedProviders;
  const selectedModels = enforceProviderCeiling(theirs, limit);

  let candidateSeats = null;
  if (Array.isArray(requestedSeats) && requestedSeats.length > 0) {
    candidateSeats = requestedSeats;
  } else {
    const is = (s, p) => String(s.provider || s.id).toLowerCase() === p;
    // With names of AIs in the question, they answer as the members that were chosen, where all of them are
    candidateSeats = !normalizedModels ? chosen : normalizedModels.every((p) => chosen?.some((s) => is(s, p))) ? chosen.filter((s) => normalizedModels.some((p) => is(s, p))) : null;
  }

  let activeSeats = null, leftOut = [];
  if (Array.isArray(candidateSeats) && candidateSeats.length > 0) {
    const filtered = candidateSeats.filter((s) =>
      selectedModels.includes(String(s.provider || s.id).toLowerCase())
    );
    activeSeats = filtered.length > 0 ? filtered : null;
    leftOut = [...new Set(candidateSeats.filter((s) => !filtered.includes(s)).map((s) => String(s.provider || s.id)))];
  }

  return {
    blocked: false,
    selectedModels,
    activeSeats,
    leftOut, // members this session may not ask
    totalSeats: activeSeats ? activeSeats.length : selectedModels.length,
  };
}

export function loadDeveloperMemory(councilHome = getCouncilHome()) {
  const file = path.join(councilHome, 'developer.json');
  const saved = readJsonSafe(file, {});
  return {
    defaultProviders: saved.defaultProviders || ['claude', 'codex', 'gemini'],
    defaultMode: saved.defaultMode || 'on_demand',
    defaultPreset: saved.defaultPreset || 'balanced',
    detailLevel: saved.detailLevel === 'technical' ? 'technical' : 'plain',
    layoutMode: ['inline', 'sidebar', 'fullscreen'].includes(saved.layoutMode) ? saved.layoutMode : 'inline',
    paused: Boolean(saved.paused),
    calmMode: Boolean(saved.calmMode),
    trail: Boolean(saved.trail),
    pageNotes: Boolean(saved.pageNotes),
    preferredSeats: Array.isArray(saved.preferredSeats) && saved.preferredSeats.length >= 2 ? saved.preferredSeats : null,
    preferredSeatsAt: typeof saved.preferredSeatsAt === 'string' ? saved.preferredSeatsAt : '',
    preferredQuorum: typeof saved.preferredQuorum === 'number' ? saved.preferredQuorum : null,
    presets: { ...DEFAULT_PRESETS, ...(saved.presets || {}) },
    persistentPreferences: saved.persistentPreferences || [],
    lastFolder: typeof saved.lastFolder === 'string' ? saved.lastFolder : '',
  };
}

export function resolvePreset(presetName, councilHome = getCouncilHome()) {
  const dev = loadDeveloperMemory(councilHome);
  const key = presetName || dev.defaultPreset || 'deep';
  return { name: key, ...(dev.presets[key] || DEFAULT_PRESETS.deep) };
}

export function saveDeveloperMemory(patch, councilHome = getCouncilHome()) {
  const current = loadDeveloperMemory(councilHome);
  const updatedAt = new Date().toISOString();
  const next = { ...current, ...patch, ...(patch.preferredSeats ? { preferredSeatsAt: updatedAt } : {}), updatedAt };
  fs.mkdirSync(councilHome, { recursive: true });
  fs.writeFileSync(path.join(councilHome, 'developer.json'), JSON.stringify(next, null, 2));
  return next;
}

/* --- Tier 2: Repository Memory (~/.council/workspaces/<key>/repo.json) --- */
export function loadRepoMemory(repoPath, councilHome = getCouncilHome(), scope = 'repo') {
  const dir = getWorkspaceStateDir(repoPath, councilHome, scope);
  const raw = readJsonSafe(path.join(dir, 'repo.json'), {});
  return {
    repoPath: raw.repoPath || (scope === 'general' ? '__general__' : canonicalPath(repoPath)),
    conventions: Array.isArray(raw.conventions) ? raw.conventions : [],
    persistentConstraints: Array.isArray(raw.persistentConstraints) ? raw.persistentConstraints : [],
    architecturalDecisions: Array.isArray(raw.architecturalDecisions) ? raw.architecturalDecisions : [],
    learnedGuardrails: Array.isArray(raw.learnedGuardrails) ? raw.learnedGuardrails : [],
    seatAlignment: raw.seatAlignment && typeof raw.seatAlignment === 'object' ? raw.seatAlignment : {},
    updatedAt: raw.updatedAt || null,
  };
}

/**
 * Progressive Workspace Learning:
 * - Tracks recurring task constraints / bug patterns; once seen 2+ times, promotes
 *   them into persistentConstraints so future tasks inherit them automatically.
 * - Tracks per-seat/lens alignment scores (verified catches & clean approvals) so
 *   Council learns which roster ships fastest in this specific repository.
 */
export function recordLearningSignal(
  repoPath,
  { kind = 'guardrail', pattern = '', seat = '', lens = 'neutral', outcome = 'positive', allowRedact = false, scope = 'repo' } = {},
  councilHome = getCouncilHome()
) {
  const dir = getWorkspaceStateDir(repoPath, councilHome, scope);
  fs.mkdirSync(dir, { recursive: true });
  const current = loadRepoMemory(repoPath, councilHome, scope);
  let promotedNow = false;

  if (kind === 'guardrail' && pattern && String(pattern).trim()) {
    const [safePattern] = assertNoSecrets([String(pattern).trim()], 'learned guardrail', allowRedact);
    const key = safePattern.toLowerCase();
    const existing = current.learnedGuardrails.find((g) => g.pattern.toLowerCase() === key);
    if (existing) {
      existing.hits = (existing.hits || 1) + 1;
      existing.lastSeen = new Date().toISOString();
      if (existing.hits >= 2 && !existing.promoted) {
        existing.promoted = true;
        promotedNow = true;
        if (!current.persistentConstraints.includes(safePattern)) {
          current.persistentConstraints.push(safePattern);
        }
      }
    } else {
      current.learnedGuardrails.push({
        pattern: safePattern,
        hits: 1,
        promoted: false,
        lastSeen: new Date().toISOString(),
      });
    }
  }

  if (kind === 'seat_alignment' && seat) {
    const seatKey = `${String(seat).toLowerCase()}:${String(lens || 'neutral').toLowerCase()}`;
    const entry = current.seatAlignment[seatKey] || {
      seat: String(seat).toLowerCase(),
      lens: String(lens || 'neutral').toLowerCase(),
      catches: 0,
      approvals: 0,
      editsNeeded: 0,
      score: 0,
    };
    if (outcome === 'catch') {
      entry.catches += 1;
      entry.score += 3;
    } else if (outcome === 'approval' || outcome === 'positive') {
      entry.approvals += 1;
      entry.score += 2;
    } else if (outcome === 'edit_needed') {
      entry.editsNeeded += 1;
      entry.score = Math.max(0, entry.score - 1);
    }
    entry.lastSeen = new Date().toISOString();
    current.seatAlignment[seatKey] = entry;
  }

  current.updatedAt = new Date().toISOString();
  fs.writeFileSync(path.join(dir, 'repo.json'), JSON.stringify(current, null, 2));
  return { memory: current, promotedNow };
}

export function getProgressiveSummary(repoPath, councilHome = getCouncilHome(), scope = 'repo') {
  const mem = loadRepoMemory(repoPath, councilHome, scope);
  const promotedGuardrails = mem.learnedGuardrails.filter((g) => g.promoted).map((g) => g.pattern);
  const topAlignedSeats = Object.values(mem.seatAlignment)
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, 5);
  return {
    promotedGuardrails,
    trackedGuardrailCount: mem.learnedGuardrails.length,
    topAlignedSeats,
  };
}

function slugifyObjective(text) {
  return String(text || 'task')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'task';
}

export function detectChildGitRepos(dirPath) {
  if (!dirPath || dirPath === '__general__') return [];
  try {
    const resolved = canonicalPath(dirPath);
    if (gitSafe(resolved, ['rev-parse', '--is-inside-work-tree']) === 'true') return [];
    const entries = fs.readdirSync(resolved, { withFileTypes: true });
    const repos = [];
    for (const ent of entries) {
      if (!ent.isDirectory() || ent.name.startsWith('.') || ent.name === 'node_modules') continue;
      const childPath = path.join(resolved, ent.name);
      if (fs.existsSync(path.join(childPath, '.git'))) {
        repos.push({ name: ent.name, path: canonicalPath(childPath) });
      }
    }
    return repos.sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

function countWorkspaceSessions(repoPath, councilHome = getCouncilHome(), scope = 'repo') {
  const dir = path.join(councilHome, 'sessions');
  if (!fs.existsSync(dir)) return 0;
  const targetKey = scope === 'general' ? '__general__' : workspaceKeyFor(repoPath, councilHome);
  let count = 0;
  try {
    for (const name of fs.readdirSync(dir)) {
      if (!name.endsWith('.json')) continue;
      const sess = readJsonSafe(path.join(dir, name), null);
      if (!sess || !sess.workstreamId) continue;
      const sessKey = sess.scope === 'general' || sess.repoPath === '__general__'
        ? '__general__'
        : (sess.repoPath ? workspaceKeyFor(sess.repoPath, councilHome) : '');
      if (sessKey === targetKey) count += 1;
    }
  } catch {
    return 0;
  }
  return count;
}

function createTaskBranch(repoPath, objective, taskId) {
  const resolved = canonicalPath(repoPath);
  const baseBranch = gitSafe(resolved, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const headSha = gitSafe(resolved, ['rev-parse', '--short', 'HEAD']);
  if (!baseBranch || !headSha) {
    return {
      created: false,
      verified: false,
      worktreeCreated: false,
      worktreePath: '',
      baseBranch: 'no-git',
      taskBranch: '',
      reason: `"${path.basename(resolved)}" is not a Git repository (select a Git repo or save task only).`,
    };
  }
  if (baseBranch === 'HEAD') {
    return {
      created: false,
      verified: false,
      worktreeCreated: false,
      worktreePath: '',
      baseBranch: 'HEAD',
      taskBranch: '',
      reason: 'Repository is in detached HEAD state; checkout a branch first.',
    };
  }
  const suffix = String(taskId).slice(-4);
  const branchName = `council/${slugifyObjective(objective)}-${suffix}`;
  try {
    execFileSync('git', ['checkout', '-b', branchName], {
      cwd: resolved,
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    return {
      created: false,
      verified: false,
      worktreeCreated: false,
      worktreePath: '',
      baseBranch,
      taskBranch: '',
      reason: `Could not create branch "${branchName}": ${err?.message || 'git checkout failed'}`,
    };
  }
  const verifiedBranch = gitSafe(resolved, ['rev-parse', '--abbrev-ref', 'HEAD']);
  if (verifiedBranch !== branchName) {
    return {
      created: false,
      verified: false,
      worktreeCreated: false,
      worktreePath: '',
      baseBranch,
      taskBranch: '',
      reason: `Branch "${branchName}" could not be verified as active (HEAD is "${verifiedBranch || 'unknown'}").`,
    };
  }
  return { created: true, verified: true, worktreeCreated: false, worktreePath: '', baseBranch, taskBranch: branchName, reason: '' };
}

/** Git saves nothing until it knows a name. Someone new hasn't set one, so Council signs its own work. */
export function gitSigner(repoPath) {
  const known = ['GIT_AUTHOR_IDENT', 'GIT_COMMITTER_IDENT'].every((who) => gitSafe(repoPath, ['var', who]));
  return known ? [] : ['-c', 'user.name=Council', '-c', 'user.email=council@localhost'];
}

export function createTaskWorktree(repoPath, objective, taskId) {
  const resolved = canonicalPath(repoPath);
  const baseBranch = gitSafe(resolved, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const headSha = gitSafe(resolved, ['rev-parse', '--short', 'HEAD']);
  if (!baseBranch || !headSha) {
    return {
      created: false,
      verified: false,
      worktreeCreated: false,
      worktreePath: '',
      baseBranch: 'no-git',
      taskBranch: '',
      reason: `"${path.basename(resolved)}" is not a Git repository (select a Git repo or save task only).`,
    };
  }
  if (baseBranch === 'HEAD') {
    return {
      created: false,
      verified: false,
      worktreeCreated: false,
      worktreePath: '',
      baseBranch: 'HEAD',
      taskBranch: '',
      reason: 'Repository is in detached HEAD state; checkout a branch first.',
    };
  }
  const suffix = String(taskId).slice(-4);
  const slug = slugifyObjective(objective);
  const branchName = `council/${slug}-${suffix}`;
  const wtRoot = path.join(path.dirname(resolved), '.council-worktrees');
  const wtPath = path.join(wtRoot, `${path.basename(resolved)}-${slug}-${suffix}`);
  fs.mkdirSync(wtRoot, { recursive: true });
  try {
    execFileSync('git', ['worktree', 'add', '-b', branchName, wtPath], {
      cwd: resolved,
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    return {
      created: false,
      verified: false,
      worktreeCreated: false,
      worktreePath: '',
      baseBranch,
      taskBranch: '',
      reason: `Could not create isolated worktree: ${err?.message || 'git worktree add failed'}`,
    };
  }
  const verifiedBranch = fs.existsSync(wtPath) ? gitSafe(wtPath, ['rev-parse', '--abbrev-ref', 'HEAD']) : '';
  if (verifiedBranch !== branchName) {
    return {
      created: false,
      verified: false,
      worktreeCreated: false,
      worktreePath: '',
      baseBranch,
      taskBranch: '',
      reason: `Worktree at "${wtPath}" could not be verified on branch "${branchName}".`,
    };
  }
  return {
    created: true,
    verified: true,
    worktreeCreated: true,
    worktreePath: canonicalPath(wtPath),
    baseBranch,
    taskBranch: branchName,
    reason: '',
  };
}

export function updateRepoMemory(
  repoPath,
  { persistentConstraints = [], conventions = [], architecturalDecisions = [], allowRedact = false, scope = 'repo' },
  councilHome = getCouncilHome()
) {
  const safeConstraints = assertNoSecrets(persistentConstraints, 'repository constraints', allowRedact);
  const safeConventions = assertNoSecrets(conventions, 'repository conventions', allowRedact);
  const safeDecisions = assertNoSecrets(architecturalDecisions, 'architectural decisions', allowRedact);

  const dir = getWorkspaceStateDir(repoPath, councilHome, scope);
  fs.mkdirSync(dir, { recursive: true });
  const current = loadRepoMemory(repoPath, councilHome, scope);
  const next = {
    ...current,
    repoPath: scope === 'general' ? '__general__' : canonicalPath(repoPath),
    persistentConstraints: [...new Set([...current.persistentConstraints, ...safeConstraints])],
    conventions: [...new Set([...current.conventions, ...safeConventions])],
    architecturalDecisions: [...new Set([...current.architecturalDecisions, ...safeDecisions])],
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(dir, 'repo.json'), JSON.stringify(next, null, 2));
  return next;
}

/* --- Tier 3: Task Memory (~/.council/workspaces/<key>/tasks/<taskId>/ or ~/.council/general/tasks/<taskId>/) --- */
function assertSafeTaskId(taskId) {
  const id = String(taskId || '').trim();
  if (!id || id === '.' || id === '..' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(id) || id.includes('..')) {
    throw new Error(`Invalid taskId "${id}": only safe identifier characters are allowed.`);
  }
  return id;
}

function getTaskDir(repoPath, taskId, councilHome = getCouncilHome(), scope = 'repo') {
  return path.join(getWorkspaceStateDir(repoPath, councilHome, scope), 'tasks', assertSafeTaskId(taskId));
}

export function getActiveTaskId(repoPath, councilHome = getCouncilHome(), scope = 'repo') {
  const ptr = readJsonSafe(
    path.join(getWorkspaceStateDir(repoPath, councilHome, scope), 'active-task.json'),
    null
  );
  return ptr?.taskId || null;
}

export function listWorkspaceTasks(repoPath, councilHome = getCouncilHome(), scope = 'repo') {
  const tasksRoot = path.join(getWorkspaceStateDir(repoPath, councilHome, scope), 'tasks');
  if (!fs.existsSync(tasksRoot)) return [];
  return fs
    .readdirSync(tasksRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => readJsonSafe(path.join(tasksRoot, d.name, 'task.json'), null))
    .filter(Boolean)
    .sort((a, b) => String(b.startedAt || '').localeCompare(String(a.startedAt || '')));
}

function writeTaskHandoff(repoPath, taskId, councilHome = getCouncilHome(), scope = 'repo') {
  const effectiveScope = scope === 'general' || repoPath === '__general__' ? 'general' : 'repo';
  const taskDir = getTaskDir(repoPath, taskId, councilHome, effectiveScope);
  const task = readJsonSafe(path.join(taskDir, 'task.json'), null);
  if (!task) return '';
  const repoMem = loadRepoMemory(repoPath, councilHome, effectiveScope);
  const decisions = readJsonlSafe(path.join(taskDir, 'decisions.jsonl'));
  const verification = readJsonSafe(path.join(taskDir, 'verification.json'), null);

  const lines = [
    `# Council Task Handoff — ${task.taskId}`,
    `*Updated: ${new Date().toISOString()}*`,
    '',
    `## Objective`,
    task.objective,
    '',
    `## Acceptance Criteria`,
    ...(task.acceptanceCriteria?.length
      ? task.acceptanceCriteria.map((r) => `- [${r.id}] ${r.text}`)
      : ['- (None explicitly enumerated)']),
    '',
    `## Repository Persistent Boundaries`,
    ...(repoMem.persistentConstraints.length
      ? repoMem.persistentConstraints.map((c) => `- ${c}`)
      : ['- None']),
    '',
    `## Task-Specific Constraints`,
    ...(task.taskConstraints?.length ? task.taskConstraints.map((c) => `- ${c}`) : ['- None']),
    '',
    `## Decisions & Runs (${decisions.length})`,
    ...(decisions.length
      ? decisions.slice(-6).map((d) => `- [${d.type}] (${d.timestamp?.slice(0, 16)}) ${d.summary}`)
      : ['- None yet']),
  ];

  if (verification) {
    lines.push('', `## Verification (${verification.timestamp?.slice(0, 16)})`);
    for (const r of verification.requirements || []) {
      lines.push(`- [${r.id}] **${String(r.disposition).toUpperCase()}**: ${r.requirement} — ${r.evidence || r.justification || ''}`);
    }
    if (verification.demonstrated_regressions?.length) {
      lines.push(`- **Demonstrated Regressions:** ${verification.demonstrated_regressions.join('; ')}`);
    }
    if (verification.independent_concerns?.length) {
      lines.push(`- **Independent Concerns:** ${verification.independent_concerns.join('; ')}`);
    }
  }

  const md = lines.join('\n') + '\n';
  fs.writeFileSync(path.join(taskDir, 'handoff.md'), md);
  return md;
}

/**
 * Starts a brand-new isolated Task with a unique taskId.
 * Never inherits temporary constraints or verification from previous tasks.
 * Never modifies tracked files in the target repository.
 */
export function startWorkspaceTask({
  repoPath = '',
  scope = 'repo',
  sessionId = '',
  objective,
  acceptanceCriteria = [],
  taskConstraints = [],
  repoConstraints = [],
  allowedPaths = [],
  protectedPaths = [],
  providers = null,
  providersChosen = Array.isArray(providers) && providers.length > 0, // somebody said who may answer. Otherwise it only notes who was there
  seats = null,
  quorum = null,
  autoBranch = false,
  trackingMode = '',
  preset = '',
  mode = 'guided',
  allowRedact = false,
  councilHome = getCouncilHome(),
}) {
  if (!objective || !objective.trim()) {
    throw new Error('council_start requires a non-empty objective.');
  }
  const effectiveScope = scope === 'general' || repoPath === '__general__' ? 'general' : 'repo';
  const recommended = recommendCouncilStrength(objective, { constraints: [...repoConstraints, ...taskConstraints] });
  const chosenPresetName = !preset || preset === 'auto' ? recommended.tier : preset;
  const resolvedPreset = resolvePreset(chosenPresetName, councilHome);
  const effectiveSeats =
    Array.isArray(seats) && seats.length > 0
      ? seats
      : resolvedPreset.seats || recommended.seats;
  const effectiveProviders =
    Array.isArray(providers) && providers.length > 0
      ? providers
      : [...new Set(effectiveSeats.map((s) => s.provider || s.id))];

  const [safeObjective] = assertNoSecrets([objective.trim()], 'objective', allowRedact);
  const safeTaskConstraints = assertNoSecrets(taskConstraints, 'task constraints', allowRedact);
  const safeCriteria = assertNoSecrets(acceptanceCriteria, 'acceptance criteria', allowRedact);
  const safeAllowedPaths = assertNoSecrets(allowedPaths, 'allowed paths', allowRedact);
  const safeProtectedPaths = assertNoSecrets(protectedPaths, 'protected paths', allowRedact);

  if (repoConstraints.length > 0) {
    updateRepoMemory(
      repoPath,
      { persistentConstraints: repoConstraints, allowRedact, scope: effectiveScope },
      councilHome
    );
  }

  const taskId = `task-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}-${crypto.randomBytes(2).toString('hex')}`;
  const effectiveTrackingMode =
    trackingMode === 'worktree' || trackingMode === 'branch' || trackingMode === 'task'
      ? trackingMode
      : autoBranch
        ? 'branch'
        : 'task';

  // Optional automatic isolated task branch or worktree (never claimed until verified)
  let branchInfo = { created: false, verified: false, worktreeCreated: false, worktreePath: '', baseBranch: '', taskBranch: '', reason: '' };
  if (effectiveScope === 'repo' && effectiveTrackingMode === 'branch') {
    branchInfo = createTaskBranch(repoPath, safeObjective, taskId);
  } else if (effectiveScope === 'repo' && effectiveTrackingMode === 'worktree') {
    branchInfo = createTaskWorktree(repoPath, safeObjective, taskId);
  }

  // Progressive learning: record each task constraint so recurring boundaries auto-promote to repo memory
  for (const c of safeTaskConstraints) {
    recordLearningSignal(
      repoPath,
      { kind: 'guardrail', pattern: c, allowRedact, scope: effectiveScope },
      councilHome
    );
  }

  const snapshot =
    effectiveScope === 'general'
      ? captureGeneralSnapshot(councilHome)
      : captureRepoSnapshot(repoPath);
  const wsDir = getWorkspaceStateDir(repoPath, councilHome, effectiveScope);
  const taskDir = getTaskDir(repoPath, taskId, councilHome, effectiveScope);
  fs.mkdirSync(taskDir, { recursive: true });

  const normalizedCriteria = safeCriteria.map((text, idx) => ({
    id: `REQ-${String(idx + 1).padStart(2, '0')}`,
    text,
  }));

  const taskRecord = {
    taskId,
    workstreamId: taskId,
    revision: 1,
    scope: effectiveScope,
    repoPath: effectiveScope === 'general' ? '__general__' : snapshot.repoPath,
    baseBranch: branchInfo.created ? branchInfo.baseBranch : snapshot.branch,
    taskBranch: branchInfo.created ? branchInfo.taskBranch : null,
    trackingMode: effectiveTrackingMode,
    worktreePath: branchInfo.worktreeCreated ? branchInfo.worktreePath : null,
    branchStatus: {
      mode: effectiveTrackingMode,
      requested: effectiveTrackingMode === 'branch' || effectiveTrackingMode === 'worktree',
      created: Boolean(branchInfo.created),
      verified: Boolean(branchInfo.verified),
      branchName: branchInfo.created ? branchInfo.taskBranch : null,
      worktreeCreated: Boolean(branchInfo.worktreeCreated),
      worktreePath: branchInfo.worktreeCreated ? branchInfo.worktreePath : null,
      childRepos: !branchInfo.created && effectiveScope === 'repo' ? detectChildGitRepos(repoPath) : [],
      reason: branchInfo.reason || '',
    },
    objective: safeObjective,
    acceptanceCriteria: normalizedCriteria,
    taskConstraints: [...new Set(safeTaskConstraints)],
    allowedPaths: [...new Set(safeAllowedPaths)],
    protectedPaths: [...new Set(safeProtectedPaths)],
    allowedProviders: effectiveProviders,
    providersChosen: Boolean(providersChosen),
    seats: effectiveSeats,
    seatsChosen: Array.isArray(seats) && seats.length > 0,
    quorum:
      typeof quorum === 'number' && quorum >= 2
        ? Math.min(7, Math.max(2, Math.floor(quorum)))
        : Math.min(effectiveSeats.length || 2, Math.max(2, Math.ceil((effectiveSeats.length || 3) * 0.6))),
    preset: resolvedPreset.name,
    strengthRecommendation: recommended,
    mode,
    paused: false,
    startedAt: new Date().toISOString(),
    initialSnapshot: {
      branch: snapshot.branch,
      headSha: snapshot.headSha,
      diffHash: snapshot.diffHash,
    },
  };

  writeJsonAtomic(path.join(taskDir, 'task.json'), taskRecord);
  if (sessionId) {
    bindSessionWorkstream(
      {
        sessionId,
        repoPath: effectiveScope === 'general' ? '__general__' : snapshot.repoPath,
        workstreamId: taskId,
        scope: effectiveScope,
      },
      councilHome
    );
  }
  // Keep active-task.json updated for legacy single-session callers
  writeJsonAtomic(path.join(wsDir, 'active-task.json'), { taskId, updatedAt: new Date().toISOString() });
  recordLastActiveSession(
    {
      scope: effectiveScope,
      workspacePath: effectiveScope === 'general' ? '__general__' : snapshot.repoPath,
      taskId,
      objective: safeObjective,
    },
    councilHome
  );
  appendTaskDecision(
    effectiveScope === 'general' ? '__general__' : repoPath,
    taskId,
    { type: 'start', summary: `Started task (${effectiveScope}, preset: ${resolvedPreset.name}): ${safeObjective}` },
    councilHome
  );

  const repoMem = loadRepoMemory(repoPath, councilHome, effectiveScope);
  const devMem = loadDeveloperMemory(councilHome);
  return {
    isResume: false,
    task: taskRecord,
    repoMemory: repoMem,
    developerMemory: devMem,
    effectiveConstraints: [...new Set([...repoMem.persistentConstraints, ...taskRecord.taskConstraints])],
    snapshot,
    decisions: readJsonlSafe(path.join(taskDir, 'decisions.jsonl')),
    verification: null,
    staleReasons: [],
    driftAlerts: [],
    allTasks: listWorkspaceTasks(repoPath, councilHome, effectiveScope),
  };
}

export function setCouncilPaused({
  repoPath = '',
  paused,
  taskId = '',
  scope = 'repo',
  councilHome = getCouncilHome(),
}) {
  const nextPaused = Boolean(paused);
  saveDeveloperMemory({ paused: nextPaused }, councilHome);

  const effectiveScope = scope === 'general' || repoPath === '__general__' || !repoPath ? 'general' : 'repo';
  const effectiveRepo = effectiveScope === 'general' ? '__general__' : repoPath;
  const targetId = taskId || getActiveTaskId(effectiveRepo, councilHome, effectiveScope);

  if (targetId) {
    const taskDir = getTaskDir(effectiveRepo, targetId, councilHome, effectiveScope);
    const taskPath = path.join(taskDir, 'task.json');
    const task = readJsonSafe(taskPath, null);
    if (task) {
      task.paused = nextPaused;
      task.updatedAt = new Date().toISOString();
      fs.writeFileSync(taskPath, JSON.stringify(task, null, 2));
      appendTaskDecision(
        effectiveRepo,
        targetId,
        {
          type: nextPaused ? 'pause' : 'resume',
          summary: nextPaused ? 'Council mode paused (switched to Solo Mode).' : 'Council mode resumed.',
        },
        councilHome
      );
    }
  }

  return resumeWorkspaceTask({
    repoPath: effectiveRepo,
    scope: effectiveScope,
    taskId: targetId || '',
    readOnly: true,
    councilHome,
  });
}

export function setTaskPaused({
  repoPath = '',
  paused,
  taskId = '',
  scope = 'repo',
  councilHome = getCouncilHome(),
}) {
  return setCouncilPaused({ repoPath, paused, taskId, scope, councilHome });
}

export function updateTaskWithRevision({
  repoPath,
  taskId,
  expectedRevision,
  patch = {},
  scope = 'repo',
  councilHome = getCouncilHome(),
}) {
  const effectiveScope = scope === 'general' || repoPath === '__general__' ? 'general' : 'repo';
  const taskPath = path.join(getTaskDir(repoPath, taskId, councilHome, effectiveScope), 'task.json');
  const current = readJsonSafe(taskPath, null);
  if (!current) throw new Error(`Task "${taskId}" not found.`);
  const currentRev = typeof current.revision === 'number' ? current.revision : 1;
  if (typeof expectedRevision === 'number' && currentRev !== expectedRevision) {
    throw new Error(
      `Revision conflict on workstream "${taskId}": expected revision ${expectedRevision}, found ${currentRev}. Reload before saving to avoid lost updates.`
    );
  }
  const next = {
    ...current,
    ...patch,
    taskId: current.taskId,
    revision: currentRev + 1,
    updatedAt: new Date().toISOString(),
  };
  writeJsonAtomic(taskPath, next);
  return next;
}

/**
 * Resumes either a specific workstream/taskId, a per-session bound workstream,
 * or (for legacy single-session callers) the workspace active task.
 * Detects branch drift and working-tree changes since the task started or was verified.
 */
export function resumeWorkspaceTask({
  repoPath = '',
  scope = 'repo',
  taskId = '',
  workstreamId = '',
  sessionId = '',
  fallbackToLastActive = false,
  allowedWorkspaces = null,
  readOnly = false,
  councilHome = getCouncilHome(),
}) {
  let effectiveScope = scope === 'general' || repoPath === '__general__' ? 'general' : 'repo';
  let effectiveRepo = repoPath;
  let targetId = workstreamId || taskId || '';
  let ambiguousOwnership = false;
  if (!targetId && sessionId) {
    const sess = getSessionWorkstream(sessionId, councilHome);
    if (sess) {
      targetId = sess.workstreamId || '';
    }
    // When a sessionId is explicitly provided and unbound, do NOT silently fall back
    // to another client's workspace-global active-task.json!
  } else if (!targetId) {
    if (countWorkspaceSessions(effectiveRepo, councilHome, effectiveScope) >= 2) {
      // Multiple concurrent sessions exist in this workspace: hold ambiguous writes unassigned
      // rather than silently routing to the last globally active task.
      ambiguousOwnership = true;
    } else {
      targetId = getActiveTaskId(effectiveRepo, councilHome, effectiveScope);
    }
  }
  let resumedFromGlobal = false;

  // Living Handoff: when invoked from a blank/fresh session with no local task,
  // seamlessly pick up ~/.council/last-active.json (respecting workspace boundaries).
  if (!targetId && fallbackToLastActive) {
    const last = getLastActiveSession(councilHome);
    if (last?.taskId) {
      if (last.scope === 'general') {
        effectiveScope = 'general';
        effectiveRepo = '__general__';
        targetId = last.taskId;
        resumedFromGlobal = true;
      } else if (last.workspacePath && fs.existsSync(last.workspacePath)) {
        try {
          resolveAuthorizedWorkspace(last.workspacePath, allowedWorkspaces);
          effectiveScope = 'repo';
          effectiveRepo = last.workspacePath;
          targetId = last.taskId;
          resumedFromGlobal = true;
        } catch {
          // Last active repo is outside this session's authorized allowlist; do not leak it.
        }
      }
    }
  }

  const snapshot =
    effectiveScope === 'general'
      ? captureGeneralSnapshot(councilHome)
      : captureRepoSnapshot(effectiveRepo);
  const repoMem = loadRepoMemory(effectiveRepo, councilHome, effectiveScope);
  const devMem = loadDeveloperMemory(councilHome);
  const allTasks = listWorkspaceTasks(effectiveRepo, councilHome, effectiveScope);

  if (!targetId) {
    return {
      isResume: false,
      resumedFromGlobal: false,
      ambiguousOwnership,
      paused: Boolean(devMem.paused),
      detailLevel: devMem.detailLevel,
      layoutMode: devMem.layoutMode || 'inline',
      task: null,
      repoMemory: repoMem,
      developerMemory: devMem,
      effectiveConstraints: [...repoMem.persistentConstraints],
      snapshot,
      decisions: [],
      verification: null,
      staleReasons: [],
      driftAlerts: [],
      allTasks,
    };
  }

  const taskDir = getTaskDir(effectiveRepo, targetId, councilHome, effectiveScope);
  const task = readJsonSafe(path.join(taskDir, 'task.json'), null);
  if (!task) {
    throw new Error(`Task "${targetId}" not found in workspace "${snapshot.repoName}".`);
  }

  const wsDir = getWorkspaceStateDir(effectiveRepo, councilHome, effectiveScope);
  if (!readOnly) {
    fs.mkdirSync(wsDir, { recursive: true });
    fs.writeFileSync(
      path.join(wsDir, 'active-task.json'),
      JSON.stringify({ taskId: targetId, updatedAt: new Date().toISOString() }, null, 2)
    );
    recordLastActiveSession(
      {
        scope: effectiveScope,
        workspacePath: effectiveScope === 'general' ? '__general__' : snapshot.repoPath,
        taskId: targetId,
        objective: task.objective,
      },
      councilHome
    );
  }

  const decisions = readJsonlSafe(path.join(taskDir, 'decisions.jsonl'));
  // Zero-friction auto-checkpoint: when working tree changes on the active task branch
  // across sessions/IDEs, record the live state automatically without requiring a manual handoff.
  if (!readOnly && effectiveScope === 'repo' && snapshot.diffHash) {
    const lastCheckpoint = [...decisions].reverse().find((d) => d.type === 'auto_checkpoint');
    const baselineHash = lastCheckpoint?.diffHash || task.initialSnapshot?.diffHash || '';
    if (baselineHash && snapshot.diffHash !== baselineHash) {
      const cp = {
        type: 'auto_checkpoint',
        branch: snapshot.branch,
        headSha: snapshot.headSha,
        diffHash: snapshot.diffHash,
        dirtyCount: snapshot.dirtyCount,
        dirtyFiles: snapshot.dirtyFiles.slice(0, 12),
        summary: `Auto-checkpoint on ${snapshot.branch} (${snapshot.dirtyCount} changed file${snapshot.dirtyCount === 1 ? '' : 's'}).`,
      };
      appendTaskDecision(effectiveRepo, targetId, cp, councilHome);
      decisions.push({ timestamp: new Date().toISOString(), ...cp });
    }
  }
  const verification = readJsonSafe(path.join(taskDir, 'verification.json'), null);
  const handoffs = listTaskHandoffs(effectiveRepo, targetId, councilHome);
  const latestHandoff = handoffs.length > 0 ? handoffs[handoffs.length - 1] : null;
  const approvals = loadTaskApprovals(effectiveRepo, targetId, councilHome);
  const staleReasons = [];

  if (effectiveScope === 'repo' && task.initialSnapshot?.branch && task.initialSnapshot.branch !== snapshot.branch) {
    staleReasons.push(
      `Branch changed from "${task.initialSnapshot.branch}" to "${snapshot.branch}".`
    );
  }
  if (effectiveScope === 'repo' && latestHandoff?.rawEvidence?.revision) {
    if (latestHandoff.rawEvidence.revision.branch !== snapshot.branch) {
      staleReasons.push(
        `Handoff drift: branch changed since handoff ${latestHandoff.handoffId} (${latestHandoff.rawEvidence.revision.branch} -> ${snapshot.branch}).`
      );
    } else if (latestHandoff.rawEvidence.revision.diffHash !== snapshot.diffHash) {
      staleReasons.push(
        `Handoff drift: repository changed since handoff ${latestHandoff.handoffId} by ${latestHandoff.submittedBy}.`
      );
    }
  }
  if (effectiveScope === 'repo' && verification?.snapshot) {
    if (verification.snapshot.snapshotComplete === false) {
      staleReasons.push('Verification incomplete: repository snapshot could not hash all untracked files.');
    }
    if (verification.snapshot.branch !== snapshot.branch) {
      staleReasons.push(
        `Verification stale: branch changed (${verification.snapshot.branch} -> ${snapshot.branch}).`
      );
    } else if (
      verification.snapshot.headSha !== snapshot.headSha ||
      verification.snapshot.diffHash !== snapshot.diffHash
    ) {
      staleReasons.push(
        `Verification stale: working tree or HEAD changed since last verification.`
      );
    }
  }

  const baseState = {
    isResume: true,
    resumedFromGlobal,
    paused: Boolean(task.paused || devMem.paused),
    detailLevel: devMem.detailLevel,
    layoutMode: devMem.layoutMode || 'inline',
    task,
    repoMemory: repoMem,
    developerMemory: devMem,
    effectiveConstraints: [...new Set([...repoMem.persistentConstraints, ...(task.taskConstraints || [])])],
    snapshot,
    decisions,
    handoffs,
    latestHandoff,
    approvals,
    verification,
    staleReasons,
    allTasks,
  };
  const driftAlerts = effectiveScope === 'general' ? [] : detectSessionDrift(baseState);
  const nextAction = computeNextAction(baseState, { handoffs, approvals });
  return { ...baseState, driftAlerts, nextAction };
}

export function appendTaskDecision(repoPath, taskId, entry, councilHome = getCouncilHome()) {
  const scope = repoPath === '__general__' ? 'general' : 'repo';
  const id = taskId || getActiveTaskId(repoPath, councilHome, scope);
  if (!id) return;
  const taskDir = getTaskDir(repoPath, id, councilHome, scope);
  if (!fs.existsSync(taskDir)) return;
  const safeSummary = scanSecrets(String(entry.summary || ''), true).text;
  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    ...entry,
    summary: safeSummary,
  });
  fs.appendFileSync(path.join(taskDir, 'decisions.jsonl'), line + '\n');
  writeTaskHandoff(repoPath, id, councilHome, scope);
}

export function saveTaskVerification(
  repoPath,
  taskId,
  verificationRecord,
  councilHome = getCouncilHome(),
  preSnapshot = null
) {
  const id = taskId || getActiveTaskId(repoPath, councilHome);
  if (!id) throw new Error('No active task to attach verification to. Call council_start first.');
  const taskDir = getTaskDir(repoPath, id, councilHome);
  fs.mkdirSync(taskDir, { recursive: true });
  const postSnapshot = captureRepoSnapshot(repoPath);
  const changedDuringVerification = Boolean(
    preSnapshot &&
      (preSnapshot.branch !== postSnapshot.branch ||
        preSnapshot.headSha !== postSnapshot.headSha ||
        preSnapshot.diffHash !== postSnapshot.diffHash)
  );
  const boundSnapshot = preSnapshot || postSnapshot;
  const full = {
    timestamp: new Date().toISOString(),
    taskId: id,
    changedDuringVerification,
    snapshot: {
      branch: boundSnapshot.branch,
      headSha: boundSnapshot.headSha,
      diffHash: boundSnapshot.diffHash,
      snapshotComplete: boundSnapshot.snapshotComplete !== false,
    },
    ...verificationRecord,
  };
  fs.writeFileSync(path.join(taskDir, 'verification.json'), JSON.stringify(full, null, 2));
  const counts = {
    satisfied: (full.requirements || []).filter((r) => r.disposition === 'satisfied').length,
    failed: (full.requirements || []).filter((r) => r.disposition === 'failed').length,
    unverified: (full.requirements || []).filter((r) => r.disposition === 'unverified').length,
  };
  appendTaskDecision(
    repoPath,
    id,
    {
      type: 'verification',
      runId: full.runId,
      summary: `Verification: ${counts.satisfied} satisfied, ${counts.failed} failed, ${counts.unverified} unverified, ${full.demonstrated_regressions?.length ?? 0} demonstrated regressions.`,
    },
    councilHome
  );
  return full;
}

/**
 * Fail-closed Verified Merge Gate:
 * Merges a Council task branch back into its base branch ONLY when:
 * 1. Developer explicitly approved (`approvedByDeveloper: true`)
 * 2. Task has a dedicated `taskBranch` distinct from `baseBranch`
 * 3. Working tree is clean (no uncommitted edits that could be lost)
 * 4. Fresh verification exists with 0 failed, 0 unverified, 0 demonstrated regressions, and 0 high drift alerts
 */
export function mergeVerifiedTask({
  repoPath,
  taskId = '',
  approvedByDeveloper = false,
  deleteBranch = false,
  councilHome = getCouncilHome(),
}) {
  if (!approvedByDeveloper) {
    throw new Error('Merge gate blocked: explicit developer approval (approved_by_developer: true) is required.');
  }
  const state = resumeWorkspaceTask({ repoPath, taskId, councilHome });
  if (!state.task) {
    throw new Error('Merge gate blocked: no active task found in this workspace.');
  }
  const { task, snapshot, verification, staleReasons, driftAlerts } = state;
  if (!task.taskBranch || !task.baseBranch || task.taskBranch === task.baseBranch) {
    throw new Error(
      `Merge gate blocked: task "${task.taskId}" does not have a dedicated task branch (current: ${snapshot.branch}). Start with auto_branch: true.`
    );
  }
  if (snapshot.branch !== task.taskBranch) {
    throw new Error(
      `Merge gate blocked: repository is on "${snapshot.branch}", expected task branch "${task.taskBranch}".`
    );
  }
  if (snapshot.dirtyCount > 0) {
    throw new Error(
      `Merge gate blocked: working tree has ${snapshot.dirtyCount} uncommitted change(s). Commit on "${task.taskBranch}" and re-verify before merging.`
    );
  }
  if (!verification) {
    throw new Error('Merge gate blocked: no independent verification recorded. Run council_verify first.');
  }
  if ((staleReasons && staleReasons.length > 0) || verification.changedDuringVerification) {
    throw new Error(
      `Merge gate blocked: verification is stale (${staleReasons?.join('; ') || 'repo changed during verification'}). Re-run council_verify.`
    );
  }
  const reqs = verification.requirements || [];
  const failed = reqs.filter((r) => r.disposition === 'failed');
  const unverified = reqs.filter((r) => r.disposition === 'unverified');
  const regressions = verification.demonstrated_regressions || [];
  const highDrift = (driftAlerts || []).filter((a) => a.severity === 'high');

  if (failed.length > 0 || unverified.length > 0 || regressions.length > 0 || highDrift.length > 0) {
    throw new Error(
      `Merge gate blocked: ${failed.length} failed, ${unverified.length} unverified, ${regressions.length} demonstrated regression(s), ${highDrift.length} high drift alert(s).`
    );
  }

  const resolved = canonicalPath(repoPath);
  execFileSync('git', ['checkout', task.baseBranch], {
    cwd: resolved,
    encoding: 'utf8',
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    execFileSync(
      'git',
      [...gitSigner(resolved), 'merge', '--no-ff', task.taskBranch, '-m', `council: merge ${task.taskBranch} (verified)`],
      {
        cwd: resolved,
        encoding: 'utf8',
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );
  } catch (mergeErr) {
    try {
      execFileSync('git', ['merge', '--abort'], { cwd: resolved, windowsHide: true, stdio: 'ignore' });
    } catch {}
    throw new Error(`Merge failed and was cleanly aborted: ${mergeErr?.message?.split('\n')[0] || 'merge conflict'}`);
  }
  const mergeSha = gitSafe(resolved, ['rev-parse', '--short', 'HEAD']);
  if (deleteBranch) {
    execFileSync('git', ['branch', '-d', task.taskBranch], {
      cwd: resolved,
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  }

  // Mark task merged and clear active-task pointer so the workspace never locks out on post-merge branch drift
  try {
    const taskFile = path.join(getTaskDir(repoPath, task.taskId, councilHome), 'task.json');
    const latestTask = readJsonSafe(taskFile, null);
    if (latestTask) {
      writeJsonAtomic(taskFile, { ...latestTask, status: 'merged', mergedAt: new Date().toISOString(), mergeSha });
    }
    const wsDir = getWorkspaceStateDir(repoPath, councilHome);
    const activeFile = path.join(wsDir, 'active-task.json');
    const activeObj = readJsonSafe(activeFile, null);
    if (activeObj && activeObj.taskId === task.taskId) {
      writeJsonAtomic(activeFile, { ...activeObj, taskId: null, lastMergedTaskId: task.taskId, updatedAt: new Date().toISOString() });
    }
  } catch {}

  appendTaskDecision(
    repoPath,
    task.taskId,
    {
      type: 'merge',
      baseBranch: task.baseBranch,
      taskBranch: task.taskBranch,
      mergeSha,
      summary: `Verified merge of ${task.taskBranch} into ${task.baseBranch} (${mergeSha}).`,
    },
    councilHome
  );

  // Progressive learning: reward participating seats for a verified clean merge
  for (const s of task.seats || []) {
    recordLearningSignal(
      repoPath,
      { kind: 'seat_alignment', seat: s.provider || s.id, lens: s.roleLens || 'neutral', outcome: 'approval' },
      councilHome
    );
  }

  return {
    merged: true,
    taskId: task.taskId,
    taskBranch: task.taskBranch,
    baseBranch: task.baseBranch,
    mergeSha,
    deletedBranch: Boolean(deleteBranch),
  };
}

export function renderSessionBanner(state, providers) {
  const memberIds = state.task?.allowedProviders || Object.keys(providers);
  const memberStatuses = memberIds.map((n) => {
    const info = providers[n] || {};
    const label = n[0].toUpperCase() + n.slice(1);
    if (info.cooldownUntil) return `○ ${label} (cooldown until ${info.cooldownUntil})`;
    if (info.ready === false) return `○ ${label} (unavailable)`;
    return `● ${label}`;
  });
  const activeCount = memberIds.filter((n) => providers[n]?.ready !== false && !providers[n]?.cooldownUntil).length;
  const activeReviewers = `${memberStatuses.join(' · ')} (${activeCount}/${memberIds.length} present)`;

  const returnedNotices = memberIds
    .filter((n) => providers[n]?.justReturned)
    .map((n) => {
      const label = n[0].toUpperCase() + n.slice(1);
      const prev = providers[n]?.previousResetLabel;
      return `✓ ${label} has returned to Council${prev ? ` (cooldown ended ${prev})` : ''}.`;
    });

  const isPaused = Boolean(state.paused || state.task?.paused);
  const statusTag = isPaused
    ? '⏸ PAUSED — Solo Mode'
    : !state.task
      ? '○ READY'
      : state.isResume
        ? '↻ RESUMED'
        : '● ACTIVE';
  const modeBadge = isPaused
    ? `[COUNCIL ⏸ PAUSED — Solo Mode]`
    : !state.task
      ? `[COUNCIL ○ READY · ${activeCount}/${memberIds.length} present]`
      : `[COUNCIL ● ACTIVE · ${activeCount}/${memberIds.length} present]`;

  const lines = [
    modeBadge,
    `### COUNCIL — ${statusTag}`,
    `*One invocation. Multiple minds. One direction.*`,
    '',
    `- **${state.task?.scope === 'general' ? 'Workspace' : 'Project'}:** ${state.snapshot.repoName} (\`${state.snapshot.branch}\`)${state.resumedFromGlobal ? ' · *Living Handoff recovered*' : ''}`,
  ];

  if (state.task) {
    lines.push(`- **North Star:** ${state.task.objective}`);
    lines.push(`- **Reviewers:** ${activeReviewers}${state.task.preset ? ` · *Tier: ${state.task.preset}*` : ''}`);
    if (state.task.strengthRecommendation?.reason) {
      lines.push(`- **Suggested Strength:** \`${state.task.strengthRecommendation.tier}\` — *${state.task.strengthRecommendation.reason}*`);
    }
  } else {
    lines.push(`- **Reviewers:** ${activeReviewers}`);
    lines.push(`- **Status:** No active task. Start with \`/council <your objective>\` or \`council_start\`.`);
  }

  if (returnedNotices.length > 0) {
    lines.push('', `**Presence Update**`, ...returnedNotices.map((r) => `- ${r}`));
  }

  const driftAlerts = Array.isArray(state.driftAlerts) ? state.driftAlerts : detectSessionDrift(state);
  if (driftAlerts.length > 0) {
    lines.push(
      '',
      `**⚠ DRIFT DETECTED (${driftAlerts.length})**`,
      ...driftAlerts.map((a) => `- [${String(a.severity).toUpperCase()}] ${a.message}`)
    );
  }

  if (state.effectiveConstraints.length > 0) {
    lines.push('', `**Boundaries**`);
    for (const c of state.effectiveConstraints) {
      lines.push(`- ✓ ${c}`);
    }
  }

  if (state.latestHandoff) {
    const h = state.latestHandoff;
    lines.push(
      '',
      `**Latest Handoff (\`${h.handoffId}\` by ${h.submittedBy})**`,
      `- **Claims:** ${h.agentClaims?.implementationSummary || 'none'}`,
      `- **Changed files:** ${h.rawEvidence?.changedFiles?.length ? h.rawEvidence.changedFiles.join(', ') : 'none listed'}`,
      `- **Test evidence (${h.rawEvidence?.evidenceOrigin || 'agent_supplied'}):** ${h.rawEvidence?.testCommand || 'none'} (exit: ${h.rawEvidence?.testExitCode ?? 'n/a'})`,
      `- **Handoff revision:** \`${h.rawEvidence?.revision?.branch || '?'}\` @ \`${h.rawEvidence?.revision?.headSha || '?'}\` (\`${h.rawEvidence?.revision?.diffHash || '?'}\`)`
    );
  }

  if (state.verification) {
    const reqs = state.verification.requirements || [];
    const sat = reqs.filter((r) => r.disposition === 'satisfied').length;
    const fail = reqs.filter((r) => r.disposition === 'failed').length;
    const unv = reqs.filter((r) => r.disposition === 'unverified').length;
    const regs = state.verification.demonstrated_regressions?.length ?? 0;
    const concerns = state.verification.independent_concerns?.length ?? 0;
    const staleTag =
      state.staleReasons.length || state.verification.changedDuringVerification ? ' (STALE)' : '';
    lines.push(
      '',
      `**Verification${staleTag}:** ${sat} satisfied · ${fail} failed · ${unv} unverified · ${regs} demonstrated regression${regs === 1 ? '' : 's'} · ${concerns} concern${concerns === 1 ? '' : 's'}`
    );
    if (regs > 0) {
      for (const reg of state.verification.demonstrated_regressions) {
        lines.push(`- **Regression:** ${reg.description}`);
      }
    }
  }

  if (state.staleReasons.length > 0) {
    lines.push('', `**⚠ Attention**`);
    for (const s of state.staleReasons) lines.push(`- ${s}`);
  }

  const nextAction = computeNextAction(state);
  lines.push('', `**Next:** ${nextAction.label}`);
  if (nextAction.blockers.length > 0) {
    lines.push(`- *Blocker:* ${nextAction.blockers[0]}`);
  }
  return lines.join('\n');
}
