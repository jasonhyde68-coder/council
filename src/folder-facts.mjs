/**
 * What Git says about a project right now: where it stands, what landed in it last, and which finished work still waits in a
 * separate copy. Everything is read from Git and from Council's own record of the work. Nothing is guessed, and nothing here writes.
 */
import { execFile } from 'node:child_process';
import path from 'node:path';
import { scanSecrets } from './context.mjs';
import { readWork } from './do-work.mjs';
import { getDefaultRunsDir, listRecentRuns } from './synthesizer.mjs';

/** Never takes Git's lock, so it can look while someone commits. Null when Git has no answer. */
const ask = (cwd, ...args) => new Promise((done) => {
  execFile('git', ['--no-optional-locks', '-c', 'core.quotepath=off', ...args], { cwd, encoding: 'utf8', windowsHide: true, timeout: 8000, maxBuffer: 4 * 1024 * 1024 }, (err, out) => done(err ? null : out));
});
const folderKey = (dir) => path.resolve(dir).toLowerCase();
const clean = (text) => scanSecrets(String(text || ''), true).text;

/** The tests Council ran itself, in a word the page can show. `same` is false when the project had moved on before the work went in. */
const testsOf = (work) => ({ state: work.details?.tests || 'none', rewrote: Boolean(work.details?.editedTests), same: work.details?.testedAsKept !== false });

export async function folderFacts({ repoPath, runsDir = getDefaultRunsDir(), last = 5 }) {
  const [head, branch, status, ahead, log] = await Promise.all([
    ask(repoPath, 'rev-parse', '--short', 'HEAD'),
    ask(repoPath, 'branch', '--show-current'),
    ask(repoPath, 'status', '--porcelain', '-z', '--no-renames', '--untracked-files=all', '--', '.'),
    ask(repoPath, 'rev-list', '--count', '@{upstream}..HEAD'),
    ask(repoPath, 'log', '--first-parent', `-${last}`, '--format=%H%x1f%h%x1f%cI%x1f%an%x1f%s%x1e', '--', '.'),
  ]);
  if (head === null) return { git: false };
  const here = folderKey(repoPath);
  const works = listRecentRuns({ limit: 200, runsDir }).filter((r) => r.workspacePath && r.workspacePath !== '__general__' && folderKey(r.workspacePath) === here)
    .map((r) => ({ runId: r.runId, work: readWork(r.runId, { runsDir }) })).filter((w) => w.work);
  const kept = works.filter((w) => w.work.kept && w.work.details?.commit);
  const landed = (log || '').split('\x1e').map((l) => l.trim()).filter(Boolean).map((line) => {
    const [full, hash, at, by, subject] = line.split('\x1f'), mine = kept.find((w) => full.startsWith(w.work.details.commit));
    return { hash, at, by: clean(by), subject: clean(subject), ...(mine ? { council: { runId: mine.runId, step: clean(mine.work.step), worker: mine.work.worker, tests: testsOf(mine.work) } } : {}) };
  });
  const waiting = await Promise.all(works.filter((w) => !w.work.kept && w.work.status === 'done' && w.work.details?.changedFiles?.length && w.work.copies.length).slice(0, 5).map(async ({ runId, work }) => {
    const copy = work.copies.at(-1);
    const [lines, now, status] = await Promise.all([ask(repoPath, 'diff', '--numstat', '--no-renames', '-z', `HEAD...${copy.branch}`, '--'),
      ask(repoPath, 'rev-parse', copy.branch), ask(copy.folder, 'status', '--porcelain', '-z', '--no-renames', '--untracked-files=all')]);
    const tip = (now || copy.commit || '').trim();
    const files = lines === null ? work.details.changedFiles.map((file) => ({ file })) : lines.split('\0').filter(Boolean).map((l) => {
      const [added, removed, file] = l.split('\t');
      return { file, ...(added === '-' ? {} : { added: Number(added), removed: Number(removed) }) }; // "-" is how Git says it is not text
    });
    return { runId, step: clean(work.step), worker: work.worker, by: work.by, branch: copy.branch, hash: tip.slice(0, 7), folder: copy.folder, files,
      // Someone may work on in the copy: what they committed there goes along, what they did not stays behind
      edited: (status || '').split('\0').filter(Boolean).length, tests: { ...testsOf(work), moved: Boolean(copy.commit && tip !== copy.commit) }, canKeep: !work.canRetry };
  }));
  return { git: true, hash: head.trim(), branch: (branch || '').trim(), changed: (status || '').split('\0').filter(Boolean).length, ahead: ahead === null ? null : Number(ahead), landed, waiting };
}
