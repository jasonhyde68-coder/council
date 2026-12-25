import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const EXCLUDED_BASENAMES = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lockb',
  '.ds_store',
]);

const EXCLUDED_PATTERNS = [
  /(^|[\\/])\.env($|\.)/i,
  /\.(pem|key|p12|pfx|jks|keystore)$/i,
  /(^|[\\/])id_(rsa|ed25519|ecdsa)(\.pub)?$/i,
  /(^|[\\/])(credentials|secrets?)\.(json|ya?ml|toml|txt|ini)$/i,
  /(^|[\\/])(node_modules|\.git|dist|build|\.next|coverage)([\\/]|$)/i,
  /\.(png|jpe?g|gif|webp|ico|pdf|zip|tar|gz|woff2?|ttf|exe|dll|so|dylib|mp4|mp3)$/i,
];

const SECRET_REGEXES = [
  { name: 'Anthropic API key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g },
  { name: 'OpenAI API key', re: /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,}\b/g },
  { name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{30,}\b/g },
  { name: 'GitHub token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{24,}\b/g },
  { name: 'AWS access key', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'Private key block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g },
  { name: 'Inline secret assignment', re: /\b(?:API_KEY|SECRET_KEY|ACCESS_TOKEN|PRIVATE_KEY|PASSWORD)\s*[:=]\s*["']?[A-Za-z0-9_\-./+]{12,}["']?/gi },
];

export function estimateTokens(text) {
  return Math.ceil((text?.length ?? 0) / 4);
}

export function isExcludedPath(relPath, ignorePatterns = []) {
  const normalized = relPath.replaceAll('\\', '/');
  const base = path.basename(normalized).toLowerCase();
  if (EXCLUDED_BASENAMES.has(base)) return true;
  if (EXCLUDED_PATTERNS.some((re) => re.test(normalized))) return true;
  for (const pat of ignorePatterns) {
    if (pat.endsWith('/') && normalized.startsWith(pat)) return true;
    if (normalized === pat || normalized.endsWith('/' + pat)) return true;
  }
  return false;
}

export function loadCouncilIgnore(repoPath) {
  const ignoreFile = path.join(repoPath, '.councilignore');
  if (!fs.existsSync(ignoreFile)) return [];
  return fs
    .readFileSync(ignoreFile, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
}

export function scanSecrets(text, redact = false) {
  const findings = [];
  let output = text;
  for (const { name, re } of SECRET_REGEXES) {
    re.lastIndex = 0;
    const matches = output.match(re);
    if (matches && matches.length > 0) {
      findings.push({ type: name, count: matches.length });
      if (redact) {
        re.lastIndex = 0;
        output = output.replace(re, '<REDACTED_SECRET>');
      }
    }
  }
  return { findings, text: output };
}

function parseFileSpec(spec) {
  // Supports "src/auth.ts" or "src/auth.ts:10-80"
  const m = spec.match(/^(.+?):(\d+)-(\d+)$/);
  if (m) {
    return {
      filePath: m[1],
      startLine: Math.max(1, Number(m[2])),
      endLine: Math.max(1, Number(m[3])),
    };
  }
  return { filePath: spec, startLine: null, endLine: null };
}

function readGitDiff(repoPath, diffMode) {
  if (!diffMode || diffMode === 'none') return '';
  const args =
    diffMode === 'staged'
      ? ['diff', '--cached', '--no-color']
      : diffMode === 'head'
        ? ['diff', 'HEAD', '--no-color']
        : ['diff', '--no-color'];
  try {
    return execFileSync('git', args, {
      cwd: repoPath,
      encoding: 'utf8',
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true,
    });
  } catch (err) {
    return `[git diff unavailable: ${err?.message?.split('\n')[0] ?? 'not a git repo'}]`;
  }
}

export function filterGitDiff(rawDiff, ignorePatterns) {
  if (!rawDiff.trim()) return { filtered: '', excludedFromDiff: [] };
  const chunks = rawDiff.split(/(?=^diff --git )/m);
  const kept = [];
  const excludedFromDiff = [];
  const unescapeGitPath = (s) =>
    String(s || '').replace(/\\([\\"])/g, '$1').replace(/\\([0-7]{3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
  for (const chunk of chunks) {
    const m = chunk.match(/^diff --git (?:"a\/([^"]+)"|a\/(.+?)) (?:"b\/([^"]+)"|b\/(.+?))\r?$/m);
    if (m) {
      const src = unescapeGitPath(m[1] || m[2]);
      const dst = unescapeGitPath(m[3] || m[4]);
      if (isExcludedPath(src, ignorePatterns) || isExcludedPath(dst, ignorePatterns)) {
        excludedFromDiff.push(`${src === dst ? dst : `${src} -> ${dst}`} (excluded from diff)`);
        continue;
      }
    }
    kept.push(chunk);
  }
  return { filtered: kept.join(''), excludedFromDiff };
}

/**
 * Compiles one immutable, secret-scanned, token-budgeted ContextPacket
 * sent identically to Claude, Codex, and Gemini.
 */
export function buildContextPacket({
  question,
  contextSummary = '',
  repoPath = process.cwd(),
  diffMode = 'none',
  files = [],
  mode = 'quick',
  allowRedact = false,
}) {
  const resolvedRepo = fs.existsSync(repoPath) ? fs.realpathSync(path.resolve(repoPath)) : path.resolve(repoPath);
  const maxTokens = mode === 'deep' ? 28000 : 16000;
  const ignorePatterns = loadCouncilIgnore(resolvedRepo);

  const includedFiles = [];
  const excludedFiles = [];
  const droppedFiles = [];
  let truncated = false;

  const sections = [];
  const sentCode = [];
  sections.push(`# QUESTION\n${question.trim()}`);
  if (contextSummary.trim()) {
    sections.push(`# CONTEXT SUMMARY\n${contextSummary.trim()}`);
  }

  let usedTokens = estimateTokens(sections.join('\n\n'));

  // 1. Optional Git Diff (filtered through default exclusions + .councilignore)
  let diffHunks = 0;
  if (diffMode && diffMode !== 'none') {
    const rawDiff = readGitDiff(resolvedRepo, diffMode);
    const { filtered, excludedFromDiff } = filterGitDiff(rawDiff, ignorePatterns);
    excludedFiles.push(...excludedFromDiff);
    if (filtered.trim()) {
      diffHunks = (filtered.match(/^@@ /gm) || []).length;
      const diffBudget = Math.floor(maxTokens * 0.55);
      let diffText = filtered;
      if (estimateTokens(diffText) > diffBudget) {
        diffText = diffText.slice(0, diffBudget * 4) + '\n... [diff truncated to fit shared token budget]';
        truncated = true;
      }
      sentCode.push({ kind: 'diff', text: diffText });
      sections.push(`# GIT DIFF (${diffMode})\n\`\`\`diff\n${diffText.trim()}\n\`\`\``);
      usedTokens += estimateTokens(diffText);
    }
  }

  // 2. Explicitly Requested Files (read directly from disk, canonical realpath boundary-checked)
  for (const spec of files) {
    const { filePath, startLine, endLine } = parseFileSpec(spec);
    const candidatePath = path.resolve(resolvedRepo, filePath);
    const lexicalRel = path.relative(resolvedRepo, candidatePath);

    if (lexicalRel.startsWith('..') || path.isAbsolute(lexicalRel)) {
      excludedFiles.push(`${spec} (outside repo boundary)`);
      continue;
    }
    if (isExcludedPath(lexicalRel, ignorePatterns)) {
      excludedFiles.push(`${lexicalRel} (excluded by default/.councilignore)`);
      continue;
    }
    if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) {
      excludedFiles.push(`${lexicalRel} (not found)`);
      continue;
    }
    const realFile = fs.realpathSync(candidatePath);
    const realRel = path.relative(resolvedRepo, realFile);
    if (realRel.startsWith('..') || path.isAbsolute(realRel) || isExcludedPath(realRel, ignorePatterns)) {
      excludedFiles.push(`${spec} (symlink outside repo or excluded)`);
      continue;
    }
    const absPath = realFile;
    const relPath = realRel;

    let content = fs.readFileSync(absPath, 'utf8');
    let label = relPath.replaceAll('\\', '/');
    if (startLine !== null && endLine !== null) {
      const lines = content.split(/\r?\n/);
      content = lines.slice(startLine - 1, endLine).join('\n');
      label = `${label}:${startLine}-${endLine}`;
    }

    const fileTokens = estimateTokens(content);
    if (usedTokens + fileTokens > maxTokens) {
      const remainingChars = Math.max(0, (maxTokens - usedTokens) * 4);
      if (remainingChars > 800) {
        content = content.slice(0, remainingChars) + '\n... [truncated to fit shared token budget]';
        truncated = true;
      } else {
        droppedFiles.push(`${label} (~${fileTokens} tokens, over budget)`);
        truncated = true;
        continue;
      }
    }

    sentCode.push({ kind: 'file', file: relPath.replaceAll('\\', '/'), startLine: startLine || 1, text: content });
    sections.push(`# FILE: ${label}\n\`\`\`\n${content}\n\`\`\``);
    includedFiles.push(label);
    usedTokens += estimateTokens(content);
  }

  const rawPacket = sections.join('\n\n');
  const secretScan = scanSecrets(rawPacket, allowRedact);
  const redactedQuestion = scanSecrets(question.trim(), allowRedact).text;
  const blocked = secretScan.findings.length > 0 && !allowRedact;

  return {
    text: secretScan.text,
    safeQuestion: redactedQuestion,
    // The same code the reviewers get, kept in pieces so their quotes can be checked against it
    sentCode: sentCode.map((c) => ({ ...c, text: scanSecrets(c.text, allowRedact).text })),
    blocked,
    secretFindings: secretScan.findings,
    manifest: {
      repoPath: resolvedRepo,
      diffMode,
      diffHunks,
      includedFiles,
      excludedFiles,
      droppedFiles,
      truncated,
      estimatedTokens: estimateTokens(secretScan.text),
      maxTokens,
      secretFindings: secretScan.findings,
      redacted: allowRedact && secretScan.findings.length > 0,
    },
  };
}

export function formatPreviewManifest(manifest, providers, costLine = '') {
  const lines = [
    `### Council Context Preview (Dry Run — Nothing Sent)`,
    `- **Providers:** ${providers.join(', ')}`,
    `- **Estimated Input:** ~${manifest.estimatedTokens.toLocaleString()} tokens / provider (cap: ${manifest.maxTokens.toLocaleString()})`,
    `- **Git Diff:** ${manifest.diffMode} (${manifest.diffHunks} hunk${manifest.diffHunks === 1 ? '' : 's'})`,
    `- **Files Included (${manifest.includedFiles.length}):** ${manifest.includedFiles.length ? manifest.includedFiles.join(', ') : 'none'}`,
  ];
  if (costLine) lines.push(`- **Cost:** ${costLine}`);
  if (manifest.excludedFiles.length) {
    lines.push(`- **Excluded:** ${manifest.excludedFiles.join(', ')}`);
  }
  if (manifest.droppedFiles.length) {
    lines.push(`- **Dropped (Budget):** ${manifest.droppedFiles.join(', ')}`);
  }
  lines.push(
    `- **Potential Secrets:** ${
      manifest.secretFindings.length
        ? manifest.secretFindings.map((s) => `${s.type} (${s.count})`).join(', ')
        : '0'
    }`
  );
  lines.push(`- **Truncated:** ${manifest.truncated ? 'Yes' : 'No'}`);
  return lines.join('\n');
}
