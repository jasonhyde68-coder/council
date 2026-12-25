import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { attachWork, buildWorkPrompt, readWork, startApprovedWork } from '../src/do-work.mjs';
import { prepareNextAction, recommendWorker } from '../src/synthesizer.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { SONNET, addLabel, git, project, review, write } from './helpers/work-project.mjs';

// Own folders, so nothing here touches the real Council on this computer
const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-work-home-')));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
after(() => fs.rmSync(own, { recursive: true, force: true }));

test('the next step does the work, unless the advice itself is to look again', () => {
  const action = prepareNextAction(review('Write a test for the price, then fix it.', { synthesis: { missing_context: ['Source files for the shop'] } }));
  assert.equal(action.type, 'do_work');
  assert.equal(action.headline, 'Write a test for the price, then fix it.');
  assert.equal(prepareNextAction(review('Attach the source files, then rerun the review.')).type, 'collect_and_reconvene');
  assert.equal(prepareNextAction(review('Fix the price.', { workspacePath: '/x/__general__' })).type, 'create_directive', 'no project to work in');
  assert.equal(prepareNextAction(review('Fix the price.', { allowedProviders: ['gemini'] })).type, 'create_directive', 'nobody allowed to do it');
});

test('one worker is recommended: cheap for a clear job, strong for a risky one, and never one the review could not use', () => {
  const noisy = { synthesis: { only_one: Array(6).fill({ point: 'Security tokens in a.js b.js c.js could leak payments', severity: 'high' }), conflicts: [{ topic: 'x' }] } };
  assert.equal(recommendWorker(review('Fix the label on the button.', noisy)).name, 'Sonnet', 'side remarks do not make the job bigger');
  const risky = recommendWorker(review('Fix how refunds reach the payment provider.'));
  assert.equal(risky.name, 'Opus');
  assert.equal(risky.reason, 'Worth the stronger model: it touches payments.');
  assert.equal(recommendWorker(review('Fix it.'), { ready: (p) => p === 'codex' }).name, 'Codex');
  assert.equal(recommendWorker(review('Fix it.', { allowedProviders: ['claude'] }), { ready: (p) => p === 'codex' }), null);
  const blocked = attachWork({ runId: 'none-yet-1', decisionBrief: { nextAction: { type: 'do_work', executable: true } } }, review('Fix it.'), { ready: () => false });
  assert.equal(blocked.decisionBrief.nextAction.executable, false);
});

test('approved work lands on a separate copy and comes back as three plain lines', async (t) => {
  const { repo, runsDir, start } = project(t);
  write(repo, 'draft.txt', 'my unsaved idea');
  let heard;
  const { work, done } = start((cwd, prompt, worker) => {
    heard = { cwd, prompt, worker };
    write(cwd, 'label.txt', 'EUR');
  }, { constraints: ['Keep the old price format.'] });
  assert.equal(work.status, 'working');
  assert.equal(readWork(work.runId, { runsDir }).status, 'working');
  const end = await done;

  assert.deepEqual(end.summary, {
    changed: 'Prices now show in euros.',
    proof: "Your project's own tests all pass.",
    decide: "Whether to keep it. Your own files haven't been touched.",
  });
  assert.equal(git(repo, 'branch', '--show-current'), 'main');
  assert.equal(git(repo, 'status', '--porcelain'), '?? draft.txt', 'the owner\'s folder is exactly as it was');
  assert.notEqual(heard.cwd, repo);
  assert.equal(git(repo, 'show', `${end.details.branch}:label.txt`), 'EUR');
  assert.equal(git(repo, 'show', '--stat', '--format=', end.details.branch).includes('draft.txt'), false);
  assert.equal(end.details.leftOut, true);
  assert.equal(heard.worker.model, 'sonnet');
  assert.match(heard.prompt, /do this and nothing more\):\nShow the price in euros/);
  assert.match(heard.prompt, /Keep the old price format\./);
  assert.deepEqual(readWork(work.runId, { runsDir }), end);
});

test('the proof is what Council saw, never what the worker claims', async (t) => {
  const boast = { changed: 'All done and fully tested.', decide: 'Ship it.' };
  const proofOf = async (change, opts, files) => (await project(t, { files }).start(change, opts).done);

  const [broken, oldTrouble, rewired, edited, added, untested, guarded] = await Promise.all([
    proofOf((cwd) => { write(cwd, 'price.txt', '6'); return boast; }),
    proofOf((cwd) => { write(cwd, 'label.txt', 'EUR'); return boast; }, {}, { 'price.txt': '7' }),
    proofOf((cwd) => { write(cwd, 'price.txt', '6'); write(cwd, 'package.json', '{"scripts":{"test":"node -v"}}'); return boast; }),
    proofOf((cwd) => { write(cwd, 'check.test.js', ''); return boast; }),
    proofOf((cwd) => { fs.appendFileSync(path.join(cwd, 'check.test.js'), '// one more check\n'); return boast; }),
    proofOf((cwd) => { write(cwd, 'label.txt', 'EUR'); return boast; }, {}, { 'package.json': '{}' }),
    proofOf((cwd) => { write(cwd, 'label.txt', 'EUR'); return boast; }, { protectedPaths: ['label.txt'] }),
  ]);
  assert.match(broken.summary.proof, /^It doesn't work yet/);
  assert.equal(broken.summary.decide, "Don't keep this. You can try again or discard it.");
  assert.equal(broken.canRetry, true);
  assert.match(oldTrouble.summary.proof, /already failing before this change/);
  assert.equal(git(oldTrouble.details.folder, 'branch', '--show-current'), oldTrouble.details.branch, 'left on the finished work');
  assert.match(rewired.summary.proof, /^Not proven.*altered how/);
  assert.match(edited.summary.proof, /rewrote or removed some of them/);
  assert.equal(added.summary.proof, "Your project's own tests all pass.", 'adding a check is no cause for doubt');
  assert.match(untested.summary.proof, /^Not proven.*no tests/);
  assert.match(guarded.summary.decide, /^Don't keep this\. It changed something you asked to protect/);
});

test('no change, a crash or running out of time leaves nothing behind and says so plainly', async (t) => {
  const a = project(t);
  const idle = await a.start(() => ({ changed: '', decide: 'Call the bank; only you can do that.' })).done;
  assert.deepEqual(idle.summary, { changed: 'Nothing. No files were changed.', proof: 'There was nothing to check.', decide: 'Call the bank; only you can do that.' });
  assert.equal(a.copies(), 1);
  assert.equal(git(a.repo, 'branch', '--list', 'council/*'), '');

  for (const [result, says] of [[{ code: 1, err: 'usage limit' }, /^Sonnet couldn't finish/], [{ timedOut: true }, /^Sonnet ran out of time/]]) {
    const b = project(t);
    const end = await startApprovedWork({ run: review('Fix it'), repoPath: b.repo, worker: SONNET, runsDir: b.runsDir, doWork: async () => result }).done;
    assert.equal(end.status, 'failed');
    assert.match(end.problem, says);
    assert.match(end.problem, /Your own files were not changed\.$/);
    assert.equal(b.copies(), 1);
  }
});

test('a second click never starts the work twice, but broken work can be tried again', async (t) => {
  const { start, runsDir } = project(t);
  let started = 0;
  const first = start((cwd) => { started++; write(cwd, 'price.txt', '6'); });
  const second = start(() => { started++; });
  assert.equal(second.work.status, 'working');
  await first.done;
  assert.equal(started, 1);
  const again = await start((cwd) => { started++; write(cwd, 'label.txt', 'EUR'); }).done;
  assert.equal(started, 2);
  assert.match(again.summary.proof, /all pass/);
  await start(() => { started++; }).done;
  assert.equal(started, 2, 'finished work is not done over');

  const file = path.join(runsDir, again.runId, 'work.json');
  fs.writeFileSync(file, JSON.stringify({ ...again, status: 'working' }));
  assert.match(readWork(again.runId, { runsDir }).problem, /^Council was closed before the work finished/);
});

test('read-only work is refused, and secrets never reach the worker', (t) => {
  const { start } = project(t);
  assert.throws(() => start(() => {}, { constraints: ['Read only.'] }), /marked read-only/);
  const key = 'AKIA' + 'ABCDEFGHIJKLMNOP';
  assert.ok(!buildWorkPrompt(review('Fix it'), [`Use ${key}`]).includes(key));
});

test('the app asks again when the worker on the button is not the one who would do it, and Round 2 takes the approval', async (t) => {
  const { repo } = project(t);
  const save = (runId, extra) => {
    fs.mkdirSync(path.join(process.env.COUNCIL_RUNS_DIR, runId), { recursive: true });
    fs.writeFileSync(path.join(process.env.COUNCIL_RUNS_DIR, runId, 'run.json'), JSON.stringify({ ...review('Fix the label.'), workspacePath: repo, runId, ...extra }));
  };
  // Everyone is on a usage limit here, so no real model can be reached
  fs.mkdirSync(process.env.COUNCIL_HOME, { recursive: true });
  const limit = { resetAtIso: new Date(Date.now() + 3_600_000).toISOString(), resetLabel: 'later' };
  fs.writeFileSync(path.join(process.env.COUNCIL_HOME, 'cooldowns.json'), JSON.stringify({ claude: limit, codex: limit, gemini: limit }));
  save('work-1');
  save('split-1', { results: [{ id: 'claude', provider: 'Claude', parsed: {} }, { id: 'gemini', provider: 'Gemini', parsed: {} }],
    synthesis: { do_first: 'Pick one.', conflicts: [{ topic: 'Which', positions: [{ reviewer: 'Claude', stance: 'a' }, { reviewer: 'Gemini', stance: 'b' }] }] } });

  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: process.env.COUNCIL_HOME });
  t.after(() => app.server.close());
  const call = async (name, args) => (await fetch(app.url + '/api/tool', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-council-token': app.sessionToken }, body: JSON.stringify({ name, arguments: args }),
  })).json();

  const res = await call('council_authorize_next_action', { run_id: 'work-1', repo_path: repo, worker_id: 'sonnet' });
  assert.equal(res.result.structuredContent.blocked, true);
  assert.match(res.result.structuredContent.blocker, /Nobody can do this work/);
  assert.equal((await call('council_work_status', { run_id: 'work-1' })).result.structuredContent.work, null);
  await startApprovedWork({ run: review('Fix it', { runId: 'work-1' }), repoPath: repo, worker: SONNET,
    doWork: async (_, { cwd }) => { addLabel(cwd); return { code: 0, out: '{}', err: '' }; } }).done;
  assert.match((await call('council_finish_work', { run_id: 'work-1', choice: 'maybe' })).error, /keep or discard/);
  assert.equal((await call('council_finish_work', { run_id: 'work-1', choice: 'keep' })).result.structuredContent.work.kept, true);
  assert.ok(fs.existsSync(path.join(repo, 'label.txt')));
  const split = await call('council_authorize_next_action', { run_id: 'split-1', repo_path: repo });
  assert.match(split.error, /cooldown/);
  assert.doesNotMatch(split.error, /requires explicit user approval/);
});

test('the screen shows three lines, with everything technical under Details', async () => {
  const script = renderInteractiveFlightCard().split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));
  const src = script.slice(script.indexOf('function renderWork('), script.indexOf('async function approveWork('));
  const make = () => ({ children: [], textContent: '', hidden: null, set innerHTML(_) { this.children = []; },
    classList: { toggle(_, on) { this.off = on; } }, appendChild(n) { this.children.push(n); }, focus() {} });
  const box = make();
  const finished = { status: 'done', worker: 'Sonnet', summary: {}, copies: [{}] };
  const page = (standaloneCfg) => runInNewContext(`${src};({ renderWork, workMessage })`, { document: { getElementById: () => box, createElement: make }, standaloneCfg, Set, setTimeout() {},
    state: {}, setToast() {}, renderAll() {}, currentFolder() {}, sessionForFolder() {},
    callMcpTool: async (_, args) => (args.choice ? { ok: false, error: 'Not now.' } : { ok: true, result: { structuredContent: { work: finished } } }) });
  const { renderWork, workMessage } = page(null);
  const text = (n) => [n.textContent, ...n.children.map(text)].filter(Boolean).join(' | ');

  renderWork({ work: { status: 'done', worker: 'Sonnet', summary: { changed: 'A', proof: 'B', decide: 'C' }, details: { branch: 'council/x', changedFiles: ['a.js'] } } });
  const shown = box.children.map(text);
  assert.deepEqual(shown.slice(0, 3), ['What changed for you | A', 'How we know it works | B', 'What you need to decide | C']);
  assert.equal(shown.length, 4);
  assert.match(shown[3], /^Details \| .*council\/x.*a\.js/);
  renderWork({ runId: 'r', work: { status: 'working', worker: 'Sonnet' } });
  assert.match(text(box), /Sonnet is doing the work/);
  renderWork({});
  assert.equal(box.classList.off, true, 'nothing is shown before anything is approved');

  const buttons = (n = box) => n.children.flatMap((c) => (c.onclick ? [c] : buttons(c)));
  const labels = () => buttons().map((b) => b.textContent);
  const app = page({ token: 'x' });
  app.renderWork({ work: finished });
  assert.deepEqual(labels(), ['Keep it', 'Discard']);
  buttons()[1].onclick();
  assert.deepEqual(labels(), ['Yes, discard it', 'Go back'], 'nothing is removed on the first click');
  buttons()[1].onclick();
  assert.deepEqual(labels(), ['Keep it', 'Discard']);
  const refused = { runId: 'r', work: finished };
  app.renderWork(refused);
  buttons()[0].onclick();
  assert.match(text(box), /Adding it to your project…/);
  await new Promise(setImmediate);
  app.renderWork(refused);
  assert.match(text(box), /Not now\./, 'the reason stays next to the buttons');
  for (const [work, shows] of [[{ canRetry: true }, ['Discard']], [{ status: 'failed' }, ['Discard']], [{ kept: true }, []], [{ copies: [] }, []], [{ status: 'working' }, []]]) {
    app.renderWork({ work: { ...finished, ...work } });
    assert.deepEqual(labels(), shows, JSON.stringify(work));
  }

  const message = workMessage({ runId: 'run-1' }, { headline: 'Fix the label.', worker: { name: 'Sonnet', reason: 'Small job.' } });
  assert.match(message, /Fix the label\.\n/);
  assert.match(message, /Do not merge, push or publish/);
  assert.match(message, /What changed for you:\nHow we know it works:.*\nWhat you need to decide:$/);
});
