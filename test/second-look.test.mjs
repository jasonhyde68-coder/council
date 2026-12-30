import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { keepWork, readWork, startApprovedWork } from '../src/do-work.mjs';
import { closingBrief, isFinished, journeyOf } from '../src/journey.mjs';
import { pagesOf, picturesOf } from '../src/page-picture.mjs';
import { findBrowser } from '../src/pdf.mjs';
import { buildLookPrompt, lookAtWork } from '../src/second-look.mjs';
import { recommendChecker } from '../src/synthesizer.mjs';
import { SONNET, addLabel, git, project, review, write } from './helpers/work-project.mjs';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-second-look-')));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
after(() => fs.rmSync(own, { recursive: true, force: true }));

const CODEX = { id: 'codex', provider: 'codex', model: '', name: 'Codex' };
const look = { by: CODEX, at: (job) => lookAtWork({ ...job, takePictures: async () => [] }) };
/** One worker and one looker: what each of them does is said by the test. */
const crew = (work, see, heard = []) => async (worker, job) => {
  heard.push({ who: worker.name, ...job });
  const said = job.readOnly ? see(job) : work(job);
  return { code: said ? 0 : 1, out: JSON.stringify(said || {}), err: '' };
};
const checkOf = (work) => journeyOf({ work }).stages.find((s) => s.id === 'check').state;

test('whoever looks never did the work, and another company comes first', () => {
  const both = { allowedProviders: ['claude', 'codex'] }, ready = () => true;
  assert.equal(recommendChecker(both, SONNET, { ready }).name, 'Codex');
  assert.equal(recommendChecker({ allowedProviders: ['claude'] }, SONNET, { ready }).model, 'opus', 'one plan: the other model of the same maker');
  assert.equal(recommendChecker({ allowedProviders: ['claude'] }, { ...SONNET, id: 'opus', model: 'opus' }, { ready }).model, 'sonnet');
  assert.equal(recommendChecker(both, CODEX, { ready }).provider, 'claude');
  assert.equal(recommendChecker({ allowedProviders: ['codex'] }, CODEX, { ready }), null, 'nobody looks at their own work');
  assert.equal(recommendChecker({ allowedProviders: ['claude'] }, CODEX, { ready: (p) => p === 'codex' }), null, 'and nobody the answer could not use');
});

test('nothing found: said as the word of one member, never as a checkmark', async (t) => {
  const { repo, runsDir } = project(t, { files: { 'package.json': '{}' } }), run = review('Add a label to the button.', { workspacePath: repo }), heard = [];
  const { done } = startApprovedWork({ run, repoPath: repo, worker: SONNET, runsDir, look, doWork: crew((j) => { addLabel(j.cwd); return { changed: 'The button has a label.', decide: '' }; }, () => ({ points: [] }), heard) });
  const work = await done;
  assert.deepEqual([work.status, work.look.name, work.look.found, work.looking], ['done', 'Codex', [], undefined]);
  assert.equal(heard[1].readOnly, true, 'it cannot change anything');
  assert.ok(!heard[1].prompt.includes('Sonnet') && !heard[1].prompt.includes('Claude'), 'it is not told who did the work');
  assert.match(heard[1].prompt, /^\+/m, 'it gets what changed');
  assert.notEqual(work.details.tests, 'passed');
  assert.equal(checkOf(work), 'done', 'behind them, but not proven');
  const [item] = closingBrief({ runId: run.runId, work }).flatMap((g) => g.items);
  assert.equal(item.text, 'No tests could check this.', 'its eye on the page says that it found nothing, so the words do not');
  assert.equal(item.needed, false);
});

test('something found: it stays with the work, one yes puts it right, and somebody looks again', async (t) => {
  const { repo, runsDir } = project(t, { files: { 'package.json': '{}' } }), run = review('Add a label to the button.', { workspacePath: repo }), heard = [];
  let round = 0;
  const doWork = crew((j) => {
    round += 1;
    if (round === 1) { addLabel(j.cwd); return { changed: 'The button has a label.', decide: '' }; }
    write(j.cwd, 'extra.txt', 'right now\n');
    return { changed: 'The button has a label that can be read.', decide: '' };
  }, (j) => {
    const file = git(j.cwd, 'diff', '--name-only', 'HEAD~1').trim().split('\n')[0];
    return { points: round === 1 ? [{ what: 'The label cannot be read on a phone.', where: file + ':1', seen: 'file' }, { what: 'Somewhere it is slow.', where: 'nowhere.js:7', seen: 'file' }] : [] };
  }, heard);
  const first = await startApprovedWork({ run, repoPath: repo, worker: SONNET, runsDir, look, doWork }).done;
  assert.equal(first.look.found.length, 1);
  assert.deepEqual(first.look.unsure, ['Somewhere it is slow.'], 'a place that is not there does not count as found');
  assert.equal(checkOf(first), 'flag');
  assert.equal(isFinished({ runId: run.runId, work: { ...first, kept: true, copies: [] } }), false, 'kept with it is not finished');
  assert.equal(startApprovedWork({ run, repoPath: repo, worker: SONNET, runsDir, look, doWork }).work.look.found.length, 1, 'a plain yes does not do it all again');

  const second = await startApprovedWork({ run, repoPath: repo, worker: SONNET, runsDir, look, doWork, repair: true }).done;
  assert.match(heard[2].prompt, /The label cannot be read on a phone/);
  assert.match(heard[2].prompt, /that work is in this folder/);
  assert.match(heard[3].prompt, /THIS WAS FOUND LAST TIME/);
  assert.deepEqual(second.look.found, []);
  assert.ok(second.details.changedFiles.includes('extra.txt') && second.details.changedFiles.length > 1, 'the repair stands on top of the work');
  assert.deepEqual([second.tries.at(-1).found[0], second.tries.at(-1).foundBy], ['The label cannot be read on a phone.', 'Codex']);
  const kept = await keepWork({ runId: run.runId, repoPath: repo, runsDir });
  assert.equal(kept.kept, true);
  assert.ok(fs.existsSync(path.join(repo, 'extra.txt')));
});

test('a repair that does not work out leaves the finished work as it was', async (t) => {
  const { repo, runsDir } = project(t), run = review('Add a label to the button.', { workspacePath: repo });
  let round = 0;
  const doWork = crew((j) => { round += 1; if (round > 1) return null; addLabel(j.cwd); return { changed: 'The button has a label.', decide: '' }; }, () => ({ points: [{ what: 'The label is missing on the second page.', where: '', seen: 'missing' }] }));
  const first = await startApprovedWork({ run, repoPath: repo, worker: SONNET, runsDir, look, doWork }).done;
  const after = await startApprovedWork({ run, repoPath: repo, worker: SONNET, runsDir, look, doWork, repair: true }).done;
  assert.deepEqual([after.status, after.copies.length, after.copies[0].branch], ['done', 1, first.copies[0].branch]);
  assert.match(after.look.tried, /The work is as it was/);
  assert.equal(readWork(run.runId, { runsDir }).look.found.length, 1);
  assert.equal((await keepWork({ runId: run.runId, repoPath: repo, runsDir })).kept, true);
});

test('a look that fails never stands in the way of the work', async (t) => {
  const { repo, runsDir } = project(t, { files: { 'package.json': '{}' } }), run = review('Add a label to the button.', { workspacePath: repo });
  const work = await startApprovedWork({ run, repoPath: repo, worker: SONNET, runsDir, look, doWork: crew((j) => { addLabel(j.cwd); return { changed: 'The button has a label.', decide: '' }; }, () => null) }).done;
  assert.equal(work.status, 'done');
  assert.match(work.look.problem, /Codex couldn't finish looking/);
  const items = closingBrief({ runId: run.runId, work }).flatMap((g) => g.items);
  assert.ok(items.some((i) => /Codex couldn't finish looking/.test(i.text)), 'and it is said');
  assert.ok(checkOf(work) !== 'done');
});

test('the rules for whoever looks: only what is wrong, and nothing is always a good answer', () => {
  const prompt = buildLookPrompt({ question: 'Make a page', step: 'Write the page', diff: '+x', pictures: [{ page: 'index.html', size: 'phone', file: '/a/1-phone.png' }] });
  assert.match(prompt, /never make something up/);
  assert.match(prompt, /\.council-look\/1-phone\.png: index\.html, as on a phone/);
  assert.ok(!buildLookPrompt({ step: 'x', diff: '+x' }).includes('PICTURES'), 'no pictures, no word about them');
});

test('which page shows the work: the one that changed, or the one its style belongs to', () => {
  const dir = path.join(own, 'pages');
  for (const f of ['index.html', 'shop/index.html', 'shop/css/a.css', 'lib/b.js', 'test/c.js']) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); write(dir, f, 'x'); }
  assert.deepEqual(pagesOf(dir, ['shop/index.html', 'gone.html']), ['shop/index.html']);
  assert.deepEqual(pagesOf(dir, ['shop/css/a.css']), ['shop/index.html']);
  assert.deepEqual(pagesOf(dir, ['lib/b.js']), ['index.html']);
  assert.deepEqual(pagesOf(dir, ['test/c.js', 'README.md']), []);
});

test('the pictures show the page and reach nothing outside the project', { skip: !findBrowser() }, async (t) => {
  // Another program on this computer, which counts every time somebody asks it something
  const knocks = [], other = http.createServer((req, res) => { knocks.push(req.url); res.end('x'); });
  await new Promise((done) => other.listen(0, '127.0.0.1', done));
  t.after(() => other.close());
  const to = `http://127.0.0.1:${other.address().port}`;
  const dir = path.join(own, 'shot');
  fs.mkdirSync(dir);
  write(dir, 'index.html', '<!doctype html><title>x</title><body style="background:#123"><h1 style="color:#fff">Hello</h1><img src="' + to + '/img"><script>fetch("' + to + '/fetch").catch(() => {}); setTimeout(() => { location = "' + to + '/go"; }, 200)</script>');
  const into = path.join(dir, '.council-look');
  const shots = await picturesOf({ dir, pages: ['index.html'], into });
  assert.deepEqual(shots.map((s) => s.size), ['wide', 'phone']);
  assert.ok(shots.every((s) => fs.readFileSync(s.file).subarray(1, 4).toString() === 'PNG'));
  assert.deepEqual(knocks, [], 'the page asked nobody outside its project');
  assert.deepEqual(await picturesOf({ dir, pages: ['index.html'], into, browser: '' }), [], 'no browser, no pictures');
});
