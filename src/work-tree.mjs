import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { changesIn, marksOf, readWork, showWork, workChanges } from './do-work.mjs';

/**
 * The folder somebody works in, exactly as Git knows it: every file by name, which ones this work changed, and what is left out.
 * It only reads names on this computer. Nothing of it goes to an AI, and Git's lock is never held, because a save may come at the
 * same moment.
 */
export const MOST_NAMES = 20_000;

const ask = (cwd, ...args) => new Promise((done) => {
  execFile('git', ['--no-optional-locks', ...args], { cwd, encoding: 'utf8', windowsHide: true, timeout: 15_000, maxBuffer: 64 * 1024 * 1024 }, (err, out) => done(err ? null : out.split('\0').filter(Boolean)));
});

export async function workTree({ run, repoPath, runsDir, ready }) {
  const work = showWork(run, { ...(ready ? { ready } : {}), ...(runsDir ? { runsDir } : {}) });
  if (!work) throw new Error('Nobody has worked on this step yet.');
  const copy = work.kept ? null : work.copies?.at(-1), top = (await ask(repoPath, 'rev-parse', '--show-toplevel'))?.[0]?.trim() || repoPath;
  const live = work.status === 'working' && work.copy && fs.existsSync(work.copy.folder) ? work.copy : null;
  let files = null, marks = {}, where = 'project';
  if (live) {
    const [known, fresh, changed] = await Promise.all([
      ask(live.folder, 'ls-files', '-z', '--cached'), ask(live.folder, 'ls-files', '-z', '--others', '--exclude-standard'),
      ask(live.folder, 'diff', '--name-status', '--no-renames', '-z', live.base),
    ]);
    if (known) { where = 'copy'; marks = { ...marksOf(changed || []), ...Object.fromEntries((fresh || []).map((f) => [f, 'new'])) }; files = [...known, ...(fresh || [])]; }
  } else if (copy?.branch && work.status === 'done') {
    const base = (await ask(repoPath, 'merge-base', 'HEAD', copy.branch))?.[0]?.trim();
    const [known, changed] = base ? await Promise.all([ask(top, 'ls-tree', '-r', '-z', '--name-only', copy.branch), ask(top, 'diff', '--name-status', '--no-renames', '-z', base, copy.branch)]) : [];
    if (known) { where = 'copy'; marks = marksOf(changed || []); files = known; }
  }
  if (!files) {
    const [known, fresh, gone] = await Promise.all([ask(top, 'ls-files', '-z', '--cached'), ask(top, 'ls-files', '-z', '--others', '--exclude-standard'), ask(top, 'ls-files', '-z', '--deleted')]);
    if (!known) throw new Error('The files of this folder could not be read.');
    const out = new Set(gone || []);
    files = [...known, ...(fresh || [])].filter((f) => !out.has(f));
    if (work.kept) marks = { ...(work.details?.marks || Object.fromEntries((work.details?.changedFiles || []).map((f) => [f, 'changed']))) };
  }
  const all = [...new Set([...files, ...Object.keys(marks)])].sort();
  const changed = new Set(Object.keys(marks)), left = await ask(top, 'ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory');
  return {
    where, work, marks, total: all.length,
    // Of a very large folder every file that changed is there, and it says that there are more
    files: all.length > MOST_NAMES ? [...changed, ...all.filter((f) => !changed.has(f)).slice(0, MOST_NAMES - changed.size)].sort() : all,
    left: (left || []).filter((f) => !f.startsWith('.council-worktrees')).slice(0, 40),
  };
}

/** What changed in one file, before and after, also while somebody is still at it. Only a file this work really changed. */
export async function fileChange({ run, repoPath, runsDir, file }) {
  const work = readWork(run.runId, runsDir ? { runsDir } : {});
  let all = [];
  if (work?.status === 'working' && work.copy) all = changesIn(work.copy.folder, work.copy.base, file);
  else if (work?.kept) all = work.details?.from && work.details.commit ? changesIn(repoPath, work.details.from, file, work.details.commit) : [];
  else if (work) all = workChanges({ runId: run.runId, repoPath, ...(runsDir ? { runsDir } : {}) });
  return all.find((f) => f.file === file) || null;
}
