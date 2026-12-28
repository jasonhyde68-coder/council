/**
 * What is never sent to a member: files Council always leaves out, files the project's own .councilignore names, and text that
 * looks like a secret. Everything that packs something for a member goes through here. In doubt it holds back: a file too few
 * can be added by hand, a file too many cannot be taken back.
 */
import fs from 'node:fs';
import path from 'node:path';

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

// ---- .councilignore: the same rules as .gitignore ----

/**
 * One part of a rule, between two slashes: what stands between its stars. Each piece has a fixed length, so taking the first
 * place where it fits is always right, and no name can make this slow.
 */
function partOf(glob, flags) {
  const pieces = [['', 0]];
  for (const [all, plain, not, set] of glob.matchAll(/\\(.)|\[(!|\^)?(\]?[^\]]+)\]|\*+|[^]/g)) {
    if (all[0] === '*') { pieces.push(['', 0]); continue; }
    const sign = plain || all;
    pieces.at(-1)[0] += set ? `[${not ? '^' : ''}${set.replace(/[\\\][^]/g, '\\$&')}]` : all === '?' ? '[^]' : sign.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');
    pieces.at(-1)[1] += 1;
  }
  const [first, ...more] = pieces.map(([source, length], k) => ({ length, re: new RegExp(k === 0 ? `^${source}` : source, `${flags}g`) }));
  const end = more.pop();
  return (name) => {
    first.re.lastIndex = 0;
    if (!first.re.test(name)) return false;
    let at = first.length;
    if (!end) return at === name.length;
    for (const { re } of more) {
      re.lastIndex = at;
      if (!re.test(name)) return false;
      at = re.lastIndex;
    }
    end.re.lastIndex = Math.max(at, name.length - end.length);
    return name.length - end.length >= at && end.re.test(name) && end.re.lastIndex === name.length;
  };
}

/** Whether the parts of a path fit the parts of a rule. "**" stands for any number of folders, at the end for at least one. */
function fits(names, parts) {
  let n = 0, p = 0, star = -1, back = 0;
  while (n < names.length) {
    if (p < parts.length && parts[p] === '**') { star = p++; back = n; if (p === parts.length) return true; } else if (p < parts.length && parts[p](names[n])) { p++; n++; } else if (star >= 0) { p = star + 1; n = ++back; } else return false;
  }
  return p === parts.length;
}

const rules = new Map();
function ruleOf(line) {
  if (rules.has(line)) return rules.get(line);
  const back = line.startsWith('!');
  // A backslash only escapes a sign that means something here. Any other one is how Windows writes a folder.
  let glob = (back ? line.slice(1) : line).replace(/\\(?![#! [\]\\])/g, '/').replace(/^\.\//, '');
  const folderOnly = glob.endsWith('/');
  glob = glob.replace(/\/+$/, '');
  // Git ties "a/b.txt" to the top folder. Council has always held it back in deeper folders too, and keeps doing that.
  const anywhere = !glob.includes('/') || (!back && !glob.startsWith('/') && !/[*?[]/.test(glob));
  const parts = [...(anywhere ? ['**'] : []), ...glob.split('/')].filter((p, i, all) => p && !(p === '**' && all[i - 1] === '**'));
  let rule = null;
  if (glob.replace(/\//g, '')) {
    try {
      rule = { back, folderOnly, parts: parts.map((p) => (p === '**' ? p : partOf(p, back ? '' : 'i'))) };
    } catch {
      throw new Error(`Council cannot read this line in .councilignore, so nothing was sent: ${line}`);
    }
  }
  if (rules.size > 2000) rules.clear();
  rules.set(line, rule);
  return rule;
}

/** The last rule that fits decides, and what is in a folder that is left out stays out. */
function isIgnored(file, lines) {
  const parts = file.split('/').filter((p) => p && p !== '.');
  for (let i = 1; i <= parts.length; i += 1) {
    const at = parts.slice(0, i);
    const folder = i < parts.length || file.endsWith('/');
    let out = false;
    for (const line of lines) {
      const rule = ruleOf(line);
      if (rule && out === rule.back && (folder || !rule.folderOnly) && fits(at, rule.parts)) out = !rule.back;
    }
    if (out) return true;
  }
  return false;
}

export function isExcludedPath(relPath, ignorePatterns = []) {
  const normalized = relPath.replaceAll('\\', '/');
  const base = path.basename(normalized).toLowerCase();
  if (EXCLUDED_BASENAMES.has(base)) return true;
  if (EXCLUDED_PATTERNS.some((re) => re.test(normalized))) return true;
  return ignorePatterns.length > 0 && isIgnored(normalized, ignorePatterns);
}

export function loadCouncilIgnore(repoPath) {
  const ignoreFile = path.join(repoPath, '.councilignore');
  if (!fs.existsSync(ignoreFile)) return [];
  const raw = fs.readFileSync(ignoreFile);
  // "echo *.log > .councilignore" in Windows PowerShell writes UTF-16. Read as UTF-8, no rule in it would ever fit.
  const text = raw[0] === 0xff && raw[1] === 0xfe ? raw.toString('utf16le') : raw[0] === 0xfe && raw[1] === 0xff ? Buffer.from(raw.subarray(0, raw.length & ~1)).swap16().toString('utf16le') : raw.toString('utf8');
  return text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
}

// ---- Secrets ----

const SIGN = String.raw`[A-Za-z0-9_\-./+=~!@#$%^&*]`;
const SECRET_NAME = String.raw`(?:API_?KEY|(?:SECRET|ACCESS|PRIVATE|ACCOUNT|ENCRYPTION|SIGNING|MASTER)_?KEY|SECRET|PASS(?:WORD|WD|PHRASE)|PWD|TOKEN)`;
/** Not a secret but where one would go: an example, a blank, or the name of one. */
const isBlank = (v) => /example|placeholder|change[-_]?(?:me|this)|redacted|^(.)\1*$|^\$[A-Za-z_({]|^%\w+%$|^[{<]|\$\{|\{\{/i.test(v)
  || (!/\d/.test(v) && /^(?:your|my|some|the|an?|enter|insert|replace|add)[-_ .]|pass|pwd|secret|token|key|auth|cookie|header|session|bearer|credential/i.test(v));
const isCode = (v) => /^(?:process|import|os|env|config|this|self|req|res|options|args|params|props|state|secrets|settings|vars|var|data|local)\./.test(v) || /^[A-Za-z_$]+(?:\.[A-Za-z_$]+)+[,;]?$/.test(v);

const SECRETS = [
  { name: 'Private key block', re: /-----BEGIN [A-Z ]*PRIVATE KEY(?: BLOCK)?-----(?:[\s\S]*?-----END [A-Z ]*PRIVATE KEY(?: BLOCK)?-----|(?:\r?\n[+\- ]?[ \t]*[A-Za-z0-9+/=]{40,}[ \t]*)+)/g },
  { name: 'Anthropic API key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g },
  { name: 'OpenAI API key', re: /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,}\b/g },
  { name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{30,}\b|\bGOCSPX-[A-Za-z0-9_-]{20,}/g },
  { name: 'GitHub token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{24,}\b|\bgithub_pat_[A-Za-z0-9_]{30,}/g },
  { name: 'GitLab token', re: /\bgl(?:pat|dt|rt|ptt)-[A-Za-z0-9_-]{20,}/g },
  { name: 'AWS access key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { name: 'Stripe key', re: /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}|\bwhsec_[A-Za-z0-9+/=]{24,}/g },
  { name: 'Slack token', re: /\bxox[abeoprs]-[A-Za-z0-9-]{10,}|\bxapp-\d-[A-Za-z0-9-]{10,}|\bhooks\.slack\.com\/services\/[A-Za-z0-9/]{20,}/g },
  { name: 'Service token', re: /\bnpm_[A-Za-z0-9]{36}\b|\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}|\bpypi-[A-Za-z0-9_-]{50,}|\bhf_[A-Za-z0-9]{30,}\b|\bgsk_[A-Za-z0-9]{40,}\b|\bxai-[A-Za-z0-9]{40,}\b|\bdiscord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]{30,}/g },
  { name: 'Login token', re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{10,}/g },
  { name: 'Login token', re: /(?<=\b(?:Bearer|Basic)[ \t]{1,5})(?=[A-Za-z_\-.+/=]*\d)[A-Za-z0-9_\-.+/]{20,}={0,2}/g },
  // Only the password goes, so the address around it can still be read
  { name: 'Password in an address', re: /(?<=\b[a-z][a-z0-9+.-]{1,20}:\/\/[^\s:@/"'`<>]{0,80}:)[^\s@/"'`<>]{3,}(?=@[A-Za-z0-9[])/gi, real: (v) => !isBlank(v) && !/^(?:pass|pwd|password)$/i.test(v) && !/^\$|[{}]/.test(v) },
  { name: 'Inline secret assignment', re: /\b(?:API_KEY|SECRET_KEY|ACCESS_TOKEN|PRIVATE_KEY|PASSWORD)\s*[:=]\s*["']?[A-Za-z0-9_\-./+]{12,}["']?/gi, real: (v) => !/[:=]\s*["']?(?:process\.env|import\.meta\.env|os\.environ)\./.test(v) },
  // `after`: the name in front of it stays. The same with a longer name around it: "DB_PASSWORD", "clientSecret". In quotes, the way code writes it.
  { name: 'Inline secret assignment', re: new RegExp(String.raw`(${SECRET_NAME}["']?\s{0,20}(?:=>|:=|[:=])\s{0,20}(["'\x60]))(${SIGN}{8,400})(?=\2)`, 'gi'), after: true, real: (v) => !isBlank(v) && !isCode(v) && (v.length >= 12 ? !/^[/.#]|^[a-z]+(?:[-_.][a-z]+)*$/.test(v) || v.length >= 16 && !/[-_./]/.test(v) : /\d/.test(v) && /[A-Za-z]/.test(v)) },
  // And without quotes, alone on its line, the way a settings file writes it
  { name: 'Inline secret assignment', re: new RegExp(String.raw`^([+\- ]?[ \t]{0,40}(?:export[ \t]{1,9}|set[ \t]{1,9}|-[ \t]{1,9})?[A-Za-z0-9_./:-]{0,60}?${SECRET_NAME}[ \t]{0,20}[:=][ \t]{0,20})(${SIGN}{8,400})(?=[ \t]{0,20}(?:#.*)?\r?$)`, 'gim'), after: true, real: (v) => !isBlank(v) && !isCode(v) && !/^[A-Za-z]?[a-z]+(?:[A-Z][a-z]+)+[,;]?$|^[A-Za-z_$]+[,;]$/.test(v) && !/^(?:true|false|null|none|undefined|string|number|boolean|required|optional)[;,]?$/i.test(v) },
];

/** What looks like a secret. Each one counts once, and with `redact` it is taken out of the text that comes back. */
export function scanSecrets(text, redact = false) {
  const found = new Map();
  let output = text;
  if (typeof text !== 'string' || !text) return { findings: [], text };
  for (const { name, re, real, after } of SECRETS) {
    output = output.replace(re, (all, before) => {
      const secret = after ? all.slice(before.length) : all;
      if (all.includes('<REDACTED_SECRET>') || (real && !real(secret))) return all;
      found.set(name, (found.get(name) || 0) + 1);
      return (after ? before : '') + '<REDACTED_SECRET>';
    });
  }
  return { findings: [...found].map(([type, count]) => ({ type, count })), text: redact ? output : text };
}
