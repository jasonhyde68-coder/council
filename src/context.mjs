import fs from 'node:fs';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { asksIn, designGuideFor } from './design-taste.mjs';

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

/** How much members can be sent in one go, and how much of that the changes may take up, in tokens. */
const roomFor = (large) => (large ? 28000 : 16000);
const diffRoom = (wholeBranch, room = roomFor(wholeBranch)) => Math.floor(room * (wholeBranch ? 0.9 : 0.55));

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

const gitOptions = (cwd) => ({ cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
function git(repoPath, args) {
  return execFileSync('git', args, { ...gitOptions(repoPath), stdio: ['ignore', 'pipe', 'pipe'] });
}
function tryGit(repoPath, args) {
  try { return git(repoPath, args); } catch { return ''; }
}
/** The same without waiting, so several can run at once. Null when Git says no. */
function askGit(repoPath, args) {
  return new Promise((done) => execFile('git', args, gitOptions(repoPath), (err, out) => done(err ? null : out)));
}

const UNSAVED = new Map([['unstaged', []], ['staged', ['--cached']], ['head', ['HEAD']]]);

/**
 * Where the work on this branch began: the last point it shares with `named`, or with the main branch when nothing is
 * named. Of several main branches (here and on the server) the nearest one is the right one to compare with.
 */
export function findBase(repoPath, named = '') {
  const ahead = (sha) => Number(tryGit(repoPath, ['rev-list', '--count', `${sha}..HEAD`])) || 0;
  const startAt = (name, tip, commits) => {
    const sha = tryGit(repoPath, ['merge-base', tip, 'HEAD']).trim();
    return sha ? { name, sha, commits } : null;
  };
  if (named) {
    if (/^-|\s/.test(named)) return null;
    const tip = tryGit(repoPath, ['rev-parse', '--verify', '--quiet', `${named}^{commit}`]).trim();
    return tip ? startAt(named, tip, ahead(tip)) : null;
  }
  const seen = new Set();
  const found = [];
  const refs = ['remotes/origin/HEAD', 'heads/main', 'heads/master', 'remotes/origin/main', 'remotes/origin/master'].map((r) => `refs/${r}`);
  for (const line of tryGit(repoPath, ['for-each-ref', '--format=%(HEAD)%(refname) %(objectname) %(symref)', ...refs]).split('\n')) {
    const [ref, tip, leadsTo] = line.trim().split(' ');
    if (!tip || ref.startsWith('*') || seen.has(tip)) continue; // a branch is never compared with itself
    seen.add(tip);
    found.push({ name: (leadsTo || ref).replace(/^refs\/(?:heads|remotes\/origin)\//, ''), tip, commits: ahead(tip) });
  }
  const [near] = found.sort((a, b) => a.commits - b.commits);
  return near ? startAt(near.name, near.tip, near.commits) : null;
}

/** `diffMode` is none, unstaged, staged, head, branch, or the name of a branch or commit to compare with. */
function readGitDiff(repoPath, diffMode) {
  if (!diffMode || diffMode === 'none') return { raw: '' };
  let base = null;
  if (!UNSAVED.has(diffMode)) {
    base = findBase(repoPath, diffMode === 'branch' ? '' : diffMode);
    if (!base) {
      throw new Error(diffMode === 'branch'
        ? 'Council could not find a main branch to compare this one with. Give the name of the branch or commit to compare with instead of "branch".'
        : `There is no branch or commit called "${diffMode}" here. Use head, staged, unstaged, branch, or the name of a branch or commit to compare with.`);
    }
  }
  try {
    return { base, raw: git(repoPath, ['diff', '--no-color', ...(base ? [base.sha] : UNSAVED.get(diffMode)), '--', '.']) };
  } catch (err) {
    return { base, raw: `[git diff unavailable: ${err?.message?.split('\n')[0] ?? 'not a git repo'}]` };
  }
}

const TEST_RE = /(?:^|\/)(?:tests?|specs?|__tests__)\/|[._-](?:test|spec)\.|(?:^|\/)test_/i;

/**
 * Too much to send? Keeps whole files, code before tests and notes, and says which files were left out,
 * instead of stopping wherever the limit happens to fall.
 */
export function fitDiff(diff, maxChars) {
  if (diff.length <= maxChars) return { text: diff, leftOut: [] };
  const files = diff.split(/(?=^diff --git )/m).filter((text) => text.trim()).map((text, at) => {
    const name = text.match(/^diff --git .+? "?b\/(.+?)"?\r?$/m)?.[1] || '';
    return { text, at, name, rank: DOCS_RE.test(name) ? 2 : TEST_RE.test(name) ? 1 : 0 };
  });
  let left = maxChars;
  const kept = [];
  const missed = [];
  for (const f of [...files].sort((a, b) => a.rank - b.rank || a.at - b.at)) {
    const fits = f.text.length <= left;
    (fits ? kept : missed).push(f);
    if (fits) left -= f.text.length;
  }
  if (missed.length && left > 2000) {
    const [f] = missed;
    kept.push({ ...f, text: `${f.text.slice(0, f.text.lastIndexOf('\n', left) + 1)}... [the rest of this file did not fit]\n` });
    f.name += ' (in part)';
  }
  return { text: kept.sort((a, b) => a.at - b.at).map((f) => f.text).join(''), leftOut: missed.map((f) => f.name) };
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

const READABLE_RE = /\.(?:[cm]?[jt]sx?|py|rb|php|go|rs|java|kt|swift|cs|cpp|cc|c|h|hpp|html?|css|scss|vue|svelte|sql|sh|ps1|json|ya?ml|toml|md|txt|csv)$/i;
const DOCS_RE = /\.(?:json|ya?ml|toml|md|txt|csv)$/i;
/** Names like these are never offered. The person can still add one by hand. */
const SOUNDS_PRIVATE_RE = /sealed|secret|private|credential|passw|token|\bkeys?\b|[_-]keys?(?:[_.-]|$)/i;
const EVERYDAY = new Set(`about after again all also and any are back because been before being best both but can code could did does doing done down
 each else even ever every file find first for from get give goes good had has have help her here him his how into its just know last less let like look
 make many may mean might more most much must need new next not now off one only other our out over own please project put question really right
 same say see she should show some still such sure take tell than that the their them then there these they thing think this those too try two
 under use using very want was way well were what when where which while who why will with work would wrong yes yet you your`.split(/\s+/).map(stem));

function stem(word) {
  return word.replace(/(?<=...)(?:ing|ed|es|s)$/, '').replace(/(?<=...)e$/, '');
}

/** The words that carry meaning, so "customerDiscounts" and "a customer's discount" match. */
function wordsIn(text) {
  const plain = String(text || '').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').toLowerCase();
  return new Set((plain.match(/[\p{L}\p{N}]{3,}/gu) || []).map(stem).filter((w) => !EVERYDAY.has(w) && !/^\d+$/.test(w)));
}

const SOURCE_RE = /\.(?:[cm]?[jt]sx?|py|rs|go|swift|java|kt|rb|php|cs|cpp|c|h|css|html|vue|svelte)$/i;

/** The new files that go along by themselves: small enough to fit, and nothing that looks private. */
function newFilesToSend(repoPath, files, maxChars = 20000) {
  let left = maxChars;
  return files.filter((f) => {
    if (SOUNDS_PRIVATE_RE.test(f)) return false;
    try {
      const file = path.join(repoPath, f);
      if (!fs.lstatSync(file).isFile() || fs.statSync(file).size > left) return false;
      const text = fs.readFileSync(file, 'utf8');
      if (scanSecrets(text).findings.length) return false;
      left -= text.length;
      return true;
    } catch {
      return false;
    }
  });
}

/**
 * The work there is to look at in a project: files edited since the last commit, new files, and finished work the
 * main branch does not have yet. Read on this computer, and nothing is sent.
 */
export async function findWork(repoPath) {
  const ignore = loadCouncilIgnore(repoPath);
  const names = (out) => String(out || '').split('\0').filter((f) => f && !/[\x00-\x1f]/.test(f) && !isExcludedPath(f, ignore));
  const changedSince = async (sha) => {
    const parts = String((await askGit(repoPath, ['diff', '--numstat', '-z', sha, '--', '.'])) || '').split('\0');
    const files = [];
    let lines = 0;
    for (let i = 0; i < parts.length; i++) {
      const [row, added, removed, name] = parts[i].match(/^(\d+|-)\t(\d+|-)\t(.*)$/s) || [];
      if (!row) continue;
      const [file] = names(name || parts[(i += 2)]); // a moved file has its old and new name after it
      if (!file) continue;
      files.push(file);
      lines += (Number(added) || 0) + (Number(removed) || 0);
    }
    return { files, tokens: lines * 24 }; // a changed line with what is around it, over seven real changes
  };
  const waiting = [
    askGit(repoPath, ['ls-files', '--others', '--exclude-standard', '-z', '--', '.']),
    changedSince('HEAD'),
    askGit(repoPath, ['log', '--first-parent', '--max-count=51', '--decorate=short', '--format=%D', 'HEAD']),
  ];
  const base = findBase(repoPath);
  const [others, edited, log] = await Promise.all(waiting);
  const onBranch = base?.commits ? await changedSince(base.sha) : { files: [], tokens: 0 };
  if (others === null) return null; // no Git here
  const fresh = names(others).filter((f) => SOURCE_RE.test(f));
  return {
    branch: log?.match(/^HEAD -> ([^,\n]+)/)?.[1] || '',
    edited: edited.files.slice(0, 500),
    editedTokens: Math.min(edited.tokens, diffRoom(false)),
    fresh: fresh.slice(0, 500),
    freshToSend: newFilesToSend(repoPath, fresh),
    base: base?.name || '',
    commits: base?.commits || 0,
    branchFiles: onBranch.files.length,
    branchTokens: Math.min(onBranch.tokens, diffRoom(true)),
    back: Math.max(0, String(log || '').split('\n').length - 2), // how many commits one can go back
  };
}

const SKIP_FOLDER_RE = /^(?:\.|node_modules$|dist$|build$|coverage$|vendor$|__pycache__$|venv$|appdata$|\$)/i;

/**
 * The text files of an ordinary folder, the nearest ones first. Hidden and installed folders are left out, and so are
 * projects inside it: those have their own rules about what is private, and can be opened by themselves.
 */
function listPlainFiles(root, { most = 3000, maxSeen = 30_000, maxDeep = 8 } = {}) {
  const found = [];
  let seen = 0;
  let level = [''];
  for (let deep = 0; level.length && deep <= maxDeep; deep++) {
    const next = [];
    for (const dir of level) {
      let entries;
      try {
        entries = fs.readdirSync(path.join(root, dir), { withFileTypes: true });
      } catch {
        continue; // not ours to read
      }
      if (dir && entries.some((e) => e.name === '.git')) continue;
      for (const e of entries) {
        if (++seen > maxSeen || found.length >= most) return found;
        const rel = dir ? `${dir}/${e.name}` : e.name;
        if (e.isDirectory()) {
          if (!SKIP_FOLDER_RE.test(e.name)) next.push(rel);
        } else if (e.isFile() && READABLE_RE.test(e.name) && !e.name.startsWith('.')) found.push(rel); // links are not followed
      }
    }
    level = next;
  }
  return found;
}

function hasGitAbove(dir) {
  for (let cur = path.resolve(dir); ; cur = path.dirname(cur)) {
    if (fs.existsSync(path.join(cur, '.git'))) return true;
    if (path.dirname(cur) === cur) return false;
  }
}

/**
 * The project's own text files, as Git knows them, or simply the ones in the folder when Git is not used there.
 * Ignored, private and installed files are left out.
 */
export function listProjectFiles(repoPath) {
  const ignore = loadCouncilIgnore(repoPath);
  const offered = (files) => files.filter((f) => READABLE_RE.test(f) && !/[\x00-\x1f]/.test(f) && !isExcludedPath(f, ignore));
  // Where Git is used, only Git knows which files are meant to stay out. If it can't say, nothing is offered.
  if (!hasGitAbove(repoPath)) return offered(listPlainFiles(repoPath));
  try {
    const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', '.'],
      { cwd: repoPath, encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
    return offered([...new Set(out.split('\0'))]);
  } catch {
    return [];
  }
}

/**
 * Picks the few files a question is about, on this computer and without a model. It only suggests: nothing is sent
 * until the person has seen the names. Of a long file it picks the part that fits the question best.
 */
export function suggestFiles(repoPath, question, { limit = 4, maxTokens = 5000 } = {}) {
  const asked = String(question || '').toLowerCase();
  const wanted = wordsIn(question);
  const names = listProjectFiles(repoPath).filter((f) => !SOUNDS_PRIVATE_RE.test(f));
  const words = asked.split(/[^\p{L}\p{N}_./-]+/u).map((w) => w.replace(/[./]+$/, ''));
  // "The README files in the witness folder" names them just as well
  const inFolder = /\b(?:files?|folder|directory)\b/.test(asked) ? new Set(words.flatMap((w) => [w, w.replace(/s$/, '')]).filter((w) => w.length > 2)) : null;
  const named = (f) => asked.includes(f.toLowerCase()) || words.includes(path.basename(f).toLowerCase())
    || Boolean(inFolder && f.includes('/') && inFolder.has(path.parse(f).name.toLowerCase()) && path.dirname(f).toLowerCase().split('/').some((d) => inFolder.has(d)));
  const inName = new Map(names.map((f) => [f, [...wordsIn(f)].filter((w) => wanted.has(w))]));
  // Likely ones first, so a huge project stays quick
  names.sort((a, b) => named(b) - named(a) || inName.get(b).length - inName.get(a).length);

  const found = [];
  const seenIn = new Map();
  let bytes = 0;
  for (const file of names) {
    let text;
    try {
      const size = fs.statSync(path.join(repoPath, file)).size;
      if (size > 1_000_000 || bytes + size > 6_000_000) continue;
      bytes += size;
      text = fs.readFileSync(path.join(repoPath, file), 'utf8');
    } catch {
      continue;
    }
    const inside = wordsIn(text);
    const hits = [...wanted].filter((w) => inside.has(w));
    for (const w of new Set([...hits, ...inName.get(file)])) seenIn.set(w, (seenIn.get(w) || 0) + 1);
    found.push({ file, text, hits });
  }
  const weigh = (words) => words.reduce((sum, w) => sum + Math.log(1 + found.length / (seenIn.get(w) || 1)), 0);
  // In a small project one shared word says enough. In a big one a file has to cover most of the question.
  const enough = found.length > 12 ? weigh([...wanted]) * 0.6 : 0;
  const anyNamed = names.some(named);
  const rated = found.map((f) => {
    const all = weigh([...new Set([...f.hits, ...inName.get(f.file)])]);
    const about = anyNamed ? named(f.file) : all > 0 && all >= enough;
    return { ...f, about, score: (all + weigh(inName.get(f.file))) * (DOCS_RE.test(f.file) ? 0.6 : 1) };
  });
  // When a test is about the question, so is the code it tests
  for (const t of rated.filter((f) => f.about && testedBy(f.file))) {
    for (const f of rated) if (!testedBy(f.file) && !DOCS_RE.test(f.file) && path.parse(f.file).name === testedBy(t.file)) Object.assign(f, { about: true, score: Math.max(f.score, t.score * 1.01) });
  }
  const ranked = rated.filter((f) => f.about && scanSecrets(f.text).findings.length === 0).sort((a, b) => b.score - a.score);

  const picked = [];
  // Files someone names are the ones they mean, so there is room for more of those
  const most = anyNamed ? Math.max(limit, Math.min(8, ranked.length)) : limit;
  let left = anyNamed ? Math.max(maxTokens, Math.min(8000, maxTokens * 1.6)) : maxTokens;
  const take = (f, room = Math.min(left, 2500)) => {
    const part = partThatFits(f, wanted, room);
    if (!part) return;
    left -= estimateTokens(part.text);
    picked.push(part.spec);
  };
  for (const [i, f] of ranked.entries()) {
    if (picked.length >= most || (!anyNamed && f.score < ranked[0].score * 0.4)) break;
    // Each named one gets its share, so the last is not the one left out
    take(f, anyNamed ? Math.min(2500, left / Math.min(ranked.length - i, most - picked.length)) : undefined);
  }
  // A README often tells the whole story in the same words as the question, but what goes wrong is in the code
  if (picked.length && !anyNamed && ranked.slice(0, picked.length).every((f) => DOCS_RE.test(f.file))) {
    const code = rated.filter((f) => SOURCE_RE.test(f.file) && !testedBy(f.file) && scanSecrets(f.text).findings.length === 0);
    for (const f of code.sort((a, b) => b.score - a.score || a.file.split('/').length - b.file.split('/').length)) {
      if (picked.length >= limit) break;
      take(f);
    }
  }
  return picked;
}

/** What the Lead gets to read of a project, in tokens. Every message in a chat sends it again, so it stays well under what members can get. */
export const LEAD_ROOM = 8000;
const bareName = (spec) => spec.replace(/:\d+-\d+$/, '');

/** Named files of this project, whole or the part that fits `about` best. Never one that is private or holds a secret. */
export function readNamed(repoPath, names, about = '', { maxTokens = 6000 } = {}) {
  const known = new Set(listProjectFiles(repoPath).filter((f) => !SOUNDS_PRIVATE_RE.test(f)));
  const files = [...new Set(names)].filter((f) => known.has(f)).flatMap((file) => {
    try {
      const at = path.join(repoPath, file);
      return fs.statSync(at).size > 1_000_000 ? [] : [{ file, text: fs.readFileSync(at, 'utf8') }];
    } catch {
      return [];
    }
  }).filter((f) => !scanSecrets(f.text).findings.length);
  const wanted = wordsIn(about);
  let left = maxTokens;
  // The short ones first, so what they leave over goes to the long ones. They come back in the order they were asked for.
  const part = new Map();
  for (const [i, f] of [...files].sort((a, b) => a.text.length - b.text.length).entries()) {
    const fits = partThatFits(f, wanted, left / (files.length - i), 240);
    if (!fits) continue;
    left -= estimateTokens(fits.text);
    part.set(f.file, fits.spec);
  }
  return files.flatMap((f) => part.get(f.file) || []);
}

/** The names a project gives the page that says what it is, what its rules are, or where it stands. */
const NOTES_RE = /^(readme|start[-_ ]?here|overview|about|project|vision|brief|rules|claude|agents|gemini|handoff|hand[-_ ]off|status|state|progress|roadmap|todo|plan|next|notes|spec)(?:[-_ .].*)?\.(?:md|txt)$/i;
const NOTES_WORTH = { readme: 8, 'start here': 9, handoff: 7, 'hand off': 7, status: 7, state: 7, progress: 7, claude: 6, agents: 6, gemini: 6, rules: 6 };

/**
 * What a project says about itself: what it is, its rules and where it stands. Everyone who is asked something in a project
 * gets these, whatever the question is, so nobody advises against rules they never saw. The top of a long page goes along.
 */
export function projectNotes(repoPath, { maxTokens = 3500, most = 4, without = [] } = {}) {
  const ownName = path.basename(path.resolve(repoPath)).toLowerCase();
  const found = listProjectFiles(repoPath).filter((f) => !f.includes('/') && /\.(?:md|txt)$/i.test(f) && !SOUNDS_PRIVATE_RE.test(f) && !without.includes(f)).flatMap((file) => {
    try {
      const at = path.join(repoPath, file);
      if (fs.statSync(at).size > 1_000_000) return [];
      const text = fs.readFileSync(at, 'utf8');
      const kind = file.match(NOTES_RE)?.[1].toLowerCase().replace(/[-_]/g, ' ');
      const worth = /\b(?:read (?:this|me) first|start here)\b/i.test(text.slice(0, 600)) ? 10 : path.parse(file).name.toLowerCase() === ownName ? 9 : kind ? NOTES_WORTH[kind] || 4 : 0;
      return worth && text.trim() && !scanSecrets(text).findings.length ? [{ file, text, worth }] : [];
    } catch {
      return [];
    }
  }).sort((a, b) => b.worth - a.worth || a.file.localeCompare(b.file)).slice(0, most);
  let left = maxTokens;
  return found.flatMap((f, i) => {
    // The first says the most, so it gets the most
    const part = topOf(f, i === found.length - 1 ? left : Math.max(left * 0.6, 600));
    if (!part || left < 200) return [];
    left -= estimateTokens(part.text);
    return [part.spec];
  });
}

/** As much of a page as there is room for, from the top. */
function topOf({ file, text }, room) {
  if (estimateTokens(text) <= room) return { spec: file, text };
  const lines = text.split(/\r?\n/);
  let n = 0;
  for (let used = 0; n < lines.length; n++) {
    used += estimateTokens(lines[n] + '\n');
    if (used > room) break;
  }
  return n ? { spec: `${file}:1-${n}`, text: lines.slice(0, n).join('\n') } : null;
}

/** The whole file when there is room, or else the stretch that says most about the question, cut to size. */
function partThatFits(f, wanted, room, longest = 120) {
  if (estimateTokens(f.text) <= room) return { spec: f.file, text: f.text };
  for (let size = longest; size >= 1; size = Math.floor(size / 2)) {
    const part = bestPart(f, wanted, size);
    if (estimateTokens(part.text) <= room) return part;
  }
  return null;
}

/**
 * The files the Lead reads before it answers: a small project whole, and of a bigger one what the question is about
 * first, then what says most about the project. Like every suggestion, nothing is sent until the names were seen.
 */
export function filesForLead(repoPath, question, { maxTokens = LEAD_ROOM, most = 12, without = [] } = {}) {
  const key = pickKeyFiles(repoPath, { maxTokens, most }).files;
  const allowed = (s) => !without.includes(bareName(s));
  const whole = (s) => (key.includes(bareName(s)) ? bareName(s) : s);
  const fits = suggestFiles(repoPath, question, { maxTokens: maxTokens * 0.6 }).filter(allowed).map(whole);
  const notes = projectNotes(repoPath, { maxTokens: Math.min(maxTokens * 0.45, roomLeft(repoPath, fits, maxTokens)), without }).map(whole);
  return fitIn(repoPath, [...fits, ...notes, ...key].filter(allowed), { maxTokens, most });
}

/**
 * What the members get for a question in a project: the files it is about, and always what the project says about itself.
 * `about` says how many of them the question itself called for.
 */
export function filesForCouncil(repoPath, question, { without = [], had = null, notesRoom = 3500 } = {}) {
  const fits = (had?.length ? fitIn(repoPath, had) : suggestFiles(repoPath, question)).filter((s) => !without.includes(bareName(s)));
  const notes = projectNotes(repoPath, { maxTokens: notesRoom, without: [...without, ...fits.map(bareName)] });
  return { files: [...fits, ...notes], notes, about: fits.length };
}
const roomLeft = (repoPath, specs, maxTokens) => maxTokens - specs.reduce((sum, s) => sum + estimateTokens(readSpec(repoPath, s)), 0);

/** As many of these as there is room for, in this order, each file once, and none that holds a secret or is gone. */
export function fitIn(repoPath, specs, { maxTokens = LEAD_ROOM, most = 12 } = {}) {
  const picked = [];
  let left = maxTokens;
  for (const spec of specs) {
    const text = readSpec(repoPath, spec);
    const cost = estimateTokens(text);
    if (!text || picked.length >= most || cost > left || picked.some((p) => bareName(p) === bareName(spec)) || scanSecrets(text).findings.length) continue;
    left -= cost;
    picked.push(spec);
  }
  return picked;
}

/** The names of what is left in the project, the likeliest first, so the Lead can ask for one it has not read. */
export function otherFiles(repoPath, had = [], most = 150) {
  const seen = new Set(had.map(bareName));
  return listProjectFiles(repoPath).filter((f) => !seen.has(f) && !SOUNDS_PRIVATE_RE.test(f) && !MADE_BY_TOOLS_RE.test(f))
    .sort((a, b) => likelyFirst(a) - likelyFirst(b)).slice(0, most);
}

function readSpec(repoPath, spec) {
  const { filePath, startLine, endLine } = parseFileSpec(spec);
  const at = path.resolve(repoPath, filePath);
  if (path.relative(path.resolve(repoPath), at).startsWith('..')) return '';
  try {
    const text = fs.readFileSync(at, 'utf8');
    return startLine === null ? text : text.split(/\r?\n/).slice(startLine - 1, endLine).join('\n');
  } catch {
    return '';
  }
}

const ENTRY_RE = /^(?:index|main|app|server|cli|program|__main__|manage|start)$/i;
const MADE_BY_TOOLS_RE = /(?:^|\/)(?:package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|composer\.lock|[^/]*\.min\.(?:js|css)|[^/]*\.(?:generated|g)\.[^/]+)$/i;
const BESIDE_THE_CODE_RE = /(?:^|\/)(?:tests?|__tests__|specs?|e2e|fixtures?|examples?|docs?|scripts|\.github)\//i;
const ABOUT_PROJECT_RE = /^(?:readme\.(?:md|txt)|package\.json|pyproject\.toml|cargo\.toml|requirements\.txt)$/i;
const LOADS_RE = /^\s*(?:import|from|export\b.*\bfrom|use|using|require|include|#include|mod)\b|\brequire\s*\(|\bimport\s*\(|\b(?:src|href)\s*=\s*["']/;
/** What tends to hurt when it goes wrong: signing in, money, other people's input, running and deleting things. */
const RISKY = [/password|passwd|\bauth|session|cookie|permission/i, /\b(?:exec|spawn|eval|system)\w*\s*\(|innerHTML|dangerouslySet/, /\bfetch\s*\(|https?\.|axios|requests?\.|createServer|listen\s*\(/,
  /\b(?:SELECT|INSERT INTO|UPDATE|DELETE FROM)\b/, /unlink|rmSync|rm\s*\(|writeFile|os\.remove|\bdelete\b/i, /payment|price|charge|invoice|stripe/i, /TODO|FIXME|not implemented/i];
const RISKY_WORDS = wordsIn('password auth session permission exec spawn eval innerHTML fetch request query delete write payment price error catch');

/**
 * The files that say most about a project, for a check of the whole thing: where it starts, what the rest of it leans on,
 * and what can hurt. Everything goes along when it fits. Otherwise a long file gives its most telling part.
 * Returns how many files there are too, so nobody takes a part for the whole.
 */
export function pickKeyFiles(repoPath, { maxTokens = 15000, most = 24 } = {}) {
  const all = listProjectFiles(repoPath);
  const deep = (f) => f.split('/').length;
  const names = all.filter((f) => !SOUNDS_PRIVATE_RE.test(f) && !MADE_BY_TOOLS_RE.test(f)).sort((a, b) => likelyFirst(a) - likelyFirst(b));
  const found = [];
  let bytes = 0;
  for (const file of names) {
    try {
      const at = path.join(repoPath, file);
      const { size } = fs.statSync(at);
      if (!size || size > 1_000_000 || bytes + size > 8_000_000) continue;
      bytes += size;
      const text = fs.readFileSync(at, 'utf8');
      found.push({ file, text, tokens: estimateTokens(text) });
    } catch {
      continue; // gone or not ours to read
    }
  }
  const answer = (picked) => ({ files: picked, read: picked.length, inPart: picked.filter((f) => /:\d+-\d+$/.test(f)).length, total: all.length });
  if (found.length <= most && found.reduce((sum, f) => sum + f.tokens, 0) <= maxTokens) return answer(found.map((f) => f.file));

  // "index" and the like say little by themselves, so those go by the folder they are in
  const calledBy = (file) => { const { name, dir } = path.posix.parse(file); return ENTRY_RE.test(name) && dir ? path.posix.basename(dir) : name; };
  const leansOn = new Map();
  for (const f of found) {
    const words = new Set(f.text.split('\n').filter((l) => l.length < 400 && LOADS_RE.test(l)).flatMap((l) => l.match(/[\w-]+/g) || []));
    for (const w of words) leansOn.set(w, (leansOn.get(w) || 0) + 1);
  }
  const started = found.filter((f) => ABOUT_PROJECT_RE.test(f.file)).map((f) => f.text).join('\n');
  const about = new Set(projectNotes(repoPath, { most: 2 }).map(bareName));
  const saysWhatItIs = (file) => ABOUT_PROJECT_RE.test(file) || about.has(file);
  const score = (f) => {
    const { name, base } = path.posix.parse(f.file);
    if (saysWhatItIs(f.file)) return 6;
    if (!SOURCE_RE.test(f.file)) return 0;
    return (ENTRY_RE.test(name) && deep(f.file) < 4 ? 2 : 0) + (started.includes(f.file) || (deep(f.file) === 1 && started.includes(base)) ? 2 : 0)
      + Math.log2(1 + (leansOn.get(calledBy(f.file)) || 0)) + RISKY.filter((r) => r.test(f.text)).length * 0.5
      - (BESIDE_THE_CODE_RE.test(f.file) || testedBy(f.file) ? 5 : 0) - (/\.css$/i.test(f.file) ? 1 : 0);
  };
  const ranked = found.map((f) => ({ ...f, score: score(f) })).sort((a, b) => b.score - a.score);

  const picked = [];
  let left = maxTokens;
  for (const f of ranked) {
    if (picked.length >= most || left < 200) break;
    const room = Math.min(left, saysWhatItIs(f.file) ? 700 : Math.max(1500, maxTokens / 6));
    let part = { spec: f.file, text: f.text };
    if (f.tokens > room && saysWhatItIs(f.file)) {
      part = topOf(f, room);
      if (!part) continue;
    } else if (f.tokens > room) {
      for (let size = 160; size >= 20 && estimateTokens(part.text) > room; size = Math.floor(size / 2)) part = bestPart(f, RISKY_WORDS, size);
    }
    const cost = estimateTokens(part.text);
    if (cost > room) continue;
    left -= cost;
    picked.push(part.spec);
  }
  return answer(picked);
}

/** Code before the rest, tests and examples later, and what is deep down last. */
function likelyFirst(file) {
  return (SOURCE_RE.test(file) ? 0 : 2) + (BESIDE_THE_CODE_RE.test(file) || testedBy(file) ? 2 : 0) + file.split('/').length / 10;
}

/** "order" for order.test.js, order.spec.ts, test_order.py and order_test.go; nothing for other files. */
function testedBy(file) {
  const { name } = path.parse(file);
  const code = name.replace(/[._-](?:test|spec)$|^test[._-]/i, '');
  return code === name ? '' : code;
}

/** The stretch of a long file that mentions the most of what was asked. */
function bestPart({ file, text }, wanted, size = 120) {
  const lines = text.split(/\r?\n/);
  const hits = lines.map((line) => [...wordsIn(line)].filter((w) => wanted.has(w)));
  const on = new Map();
  for (const w of hits.flat()) on.set(w, (on.get(w) || 0) + 1);
  let top = { at: 0, score: -1 };
  for (let at = 0; at < lines.length; at += Math.max(1, Math.floor(size / 4))) { // whole lines only: "38.5" is no line
    // A word that is all over the file says little about where to look
    const near = hits.slice(at, at + size);
    const score = [...new Set(near.flat())].reduce((sum, w) => sum + 1 / on.get(w), 0)
      + near.reduce((sum, h) => sum + Math.max(0, h.length - 1), 0); // words that share a line belong together
    if (score > top.score) top = { at, score };
  }
  const end = Math.min(lines.length, top.at + size);
  return { spec: `${file}:${top.at + 1}-${end}`, text: lines.slice(top.at, end).join('\n') };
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
  const wholeBranch = Boolean(diffMode) && diffMode !== 'none' && !UNSAVED.has(diffMode);
  const maxTokens = roomFor(mode === 'deep' || wholeBranch);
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
  let diffBase = '';
  let diffLeftOut = [];
  if (diffMode && diffMode !== 'none') {
    const { raw, base } = readGitDiff(resolvedRepo, diffMode);
    diffBase = base?.name || '';
    const { filtered, excludedFromDiff } = filterGitDiff(raw, ignorePatterns);
    excludedFiles.push(...excludedFromDiff);
    if (filtered.trim()) {
      diffHunks = (filtered.match(/^@@ /gm) || []).length;
      // A whole branch with no files beside it may use nearly all the room
      const diffBudget = diffRoom(wholeBranch && !files.length, maxTokens);
      const fits = fitDiff(filtered, diffBudget * 4);
      let diffText = fits.text;
      if (fits.leftOut.length) {
        diffLeftOut = fits.leftOut;
        diffText += `\n... [diff truncated to fit shared token budget. Not shown: ${diffLeftOut.join(', ')}]`;
        truncated = true;
      }
      sentCode.push({ kind: 'diff', text: diffText });
      sections.push(`# GIT DIFF (${diffBase ? `everything since ${diffBase}` : diffMode})\n\`\`\`diff\n${diffText.trim()}\n\`\`\``);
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
  const guide = designGuideFor(...asksIn(secretScan.text)); // each member reads it first, so it counts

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
      diffBase,
      diffLeftOut,
      includedFiles,
      excludedFiles,
      droppedFiles,
      truncated,
      estimatedTokens: estimateTokens(secretScan.text) + estimateTokens(guide),
      ...(guide ? { designGuide: true } : {}),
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
    ...(manifest.designGuide ? ['- **Design guide:** each provider reads it before the question'] : []),
    `- **Git Diff:** ${manifest.diffBase ? `everything since ${manifest.diffBase}` : manifest.diffMode} (${manifest.diffHunks} hunk${manifest.diffHunks === 1 ? '' : 's'})`,
    `- **Files Included (${manifest.includedFiles.length}):** ${manifest.includedFiles.length ? manifest.includedFiles.join(', ') : 'none'}`,
  ];
  if (costLine) lines.push(`- **Cost:** ${costLine}`);
  if (manifest.excludedFiles.length) {
    lines.push(`- **Excluded:** ${manifest.excludedFiles.join(', ')}`);
  }
  if (manifest.diffLeftOut?.length) {
    lines.push(`- **Left out of the diff (too big):** ${manifest.diffLeftOut.join(', ')}`);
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
