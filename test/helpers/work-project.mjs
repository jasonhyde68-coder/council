import { after } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { startApprovedWork } from '../../src/do-work.mjs';

export const SONNET = { id: 'sonnet', provider: 'claude', model: 'sonnet', name: 'Sonnet' };
export const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
export const review = (do_first, extra = {}) => ({
  runId: '202612251200-abcd', question: 'Is it safe?', allowedProviders: ['claude', 'codex', 'gemini'], manifest: {}, failures: [],
  results: [{ provider: 'Claude', parsed: {} }, { provider: 'Gemini', parsed: {} }],
  ...extra, synthesis: { do_first, agree: [], only_one: [], conflicts: [], missing_context: [], ...extra.synthesis },
});

const templates = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-work-template-')));
after(() => fs.rmSync(templates, { recursive: true, force: true }));

/** Builds each kind of project once; tests then get a plain copy, which is far quicker than asking git again. */
function template(files) {
  const repo = path.join(templates, createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 40));
  if (fs.existsSync(repo)) return repo;
  fs.mkdirSync(repo);
  const all = {
    'package.json': JSON.stringify({ scripts: { test: 'node check.test.js' } }),
    'check.test.js': "process.exit(require('fs').readFileSync('price.txt', 'utf8').trim() === '5' ? 0 : 1);\n",
    'price.txt': '5\n', ...files,
  };
  for (const [name, text] of Object.entries(all)) fs.writeFileSync(path.join(repo, name), text);
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, 'config', 'user.name', 'Test');
  git(repo, 'config', 'user.email', 'test@council.local');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'start');
  return repo;
}

/** A small real project whose test passes when price.txt says 5. */
export function project(t, { files = {} } = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-work-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const repo = path.join(dir, 'shop');
  const runsDir = path.join(dir, 'runs');
  fs.cpSync(template(files), repo, { recursive: true });
  const start = (change, opts = {}) => startApprovedWork({
    run: review('Show the price in euros'), repoPath: repo, worker: SONNET, runsDir, ...opts,
    doWork: async (worker, job) => {
      const reply = change(job.cwd, job.prompt, worker);
      return { code: 0, out: JSON.stringify(reply || { changed: 'Prices now show in euros.', decide: '' }), err: '' };
    },
  });
  const choice = { runId: review('').runId, repoPath: repo, runsDir };
  return { repo, runsDir, start, choice, copies: () => git(repo, 'worktree', 'list').split('\n').length };
}
export const write = (cwd, name, text) => { fs.writeFileSync(path.join(cwd, name), text); };

/** A change that breaks nothing. */
export const addLabel = (cwd) => write(cwd, 'label.txt', 'EUR');
