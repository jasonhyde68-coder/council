import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { pageWords } from './helpers/page-words.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { attachWork, buildWorkPrompt, readWork, startApprovedWork, showWork, testWork } from '../src/do-work.mjs';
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
  assert.equal(recommendWorker(review('Fix the label on the button.', noisy)).name, 'Claude Sonnet', 'side remarks do not make the job bigger');
  const risky = recommendWorker(review('Fix how refunds reach the payment provider.'));
  assert.equal(risky.name, 'Claude Opus');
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
  assert.match(heard.prompt, /THE STEP:\nShow the price in euros[^]*WHAT HAPPENED IN THIS PROJECT LATELY[^]*- \d{4}-\d\d-\d\d start\n[^]*Do the whole job[^]*never ask the owner to run, open, copy or send/);
  assert.match(heard.prompt, /Keep the old price format\./);
  assert.deepEqual(readWork(work.runId, { runsDir }), end);
});

test('only text changed: the tests stay out and it says so, and somebody can still run them', async (t) => {
  const { repo, runsDir, start } = project(t, { files: { 'IDEAS.md': 'one\n' } });
  const { work, done } = start((cwd) => write(cwd, 'IDEAS.md', 'one\ntwo\n'));
  const end = await done;
  assert.equal(end.details.tests, 'text');
  assert.equal(end.summary.proof, "Only text changed, so your project's tests were not run.");
  assert.equal(end.canRetry, false, 'it can be kept');
  assert.equal(end.log.find((x) => x.id === 'tests').skipped, true);

  const again = testWork({ runId: work.runId, repoPath: repo, runsDir });
  assert.equal(readWork(work.runId, { runsDir }).status, 'working');
  assert.throws(() => testWork({ runId: work.runId, repoPath: repo, runsDir }));
  const tested = await again.done;
  assert.deepEqual([tested.status, tested.details.tests, tested.summary.proof], ['done', 'passed', "Your project's own tests all pass."]);
  assert.equal(tested.summary.changed, end.summary.changed);
  assert.equal(git(repo, 'status', '--porcelain'), '');
  assert.throws(() => testWork({ runId: work.runId, repoPath: repo, runsDir }), /nothing here/, 'once is enough');
});

test('text the tests look at is tried out like everything else, and so is text beside code', async (t) => {
  const read = project(t, { files: { 'IDEAS.md': 'one\n', 'check.test.js': "process.exit(require('fs').readFileSync('IDEAS.md', 'utf8').includes('one') ? 0 : 1);\n" } });
  assert.equal((await read.start((cwd) => write(cwd, 'IDEAS.md', 'two\n')).done).details.tests, 'failed');
  const all = project(t, { files: { 'IDEAS.md': 'one\n', 'check.test.js': "const fs = require('fs'); process.exit(fs.readdirSync('.').filter((f) => f.endsWith('.md')).every((f) => fs.readFileSync(f, 'utf8').includes('one')) ? 0 : 1);\n" } });
  assert.equal((await all.start((cwd) => write(cwd, 'IDEAS.md', 'two\n')).done).details.tests, 'failed', 'a test that goes through all of them counts too');
  const both = project(t, { files: { 'IDEAS.md': 'one\n' } });
  assert.equal((await both.start((cwd) => { write(cwd, 'IDEAS.md', 'two\n'); write(cwd, 'price.txt', '6\n'); }).done).details.tests, 'failed');
});

test('when the tests somebody asked for afterwards fail, it can be tried again and not kept', async (t) => {
  const { repo, runsDir, start } = project(t, { files: { 'IDEAS.md': 'one\n', 'check.test.js': "const fs = require('fs'); process.exit(fs.readFileSync('IDEAS' + '.' + 'md', 'utf8').includes('one') ? 0 : 1);\n" } });
  const end = await start((cwd) => write(cwd, 'IDEAS.md', 'two\n')).done;
  assert.equal(end.details.tests, 'text');
  const tested = await testWork({ runId: end.runId, repoPath: repo, runsDir }).done;
  assert.deepEqual([tested.status, tested.details.tests, tested.canRetry], ['done', 'failed', true], 'the same tests passed without the change');
  assert.equal(git(tested.details.folder, 'branch', '--show-current'), tested.details.branch, 'the copy stands where it stood');
});

test('a copy somebody changed by hand is not tried out, and nothing in it is lost', async (t) => {
  const { repo, runsDir, start } = project(t, { files: { 'IDEAS.md': 'one\n' } });
  const end = await start((cwd) => write(cwd, 'IDEAS.md', 'two\n')).done;
  write(end.details.folder, 'IDEAS.md', 'mine\n');
  assert.throws(() => testWork({ runId: end.runId, repoPath: repo, runsDir }), /by hand/);
  assert.equal(fs.readFileSync(path.join(end.details.folder, 'IDEAS.md'), 'utf8'), 'mine\n');
  assert.equal(readWork(end.runId, { runsDir }).status, 'done');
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

test('who is behind the step decides what comes next, not a detail they differ on', () => {
  const results = ['Claude', 'Codex'].map((name) => ({ provider: name, seatLabel: name, parsed: { verdict: 'ok' } }));
  const conflicts = [{ topic: 'How to word the date', positions: [{ reviewer: 'Claude', stance: 'short' }, { reviewer: 'Codex', stance: 'long' }] }];
  const next = (synthesis, more = {}) => prepareNextAction(review('Correct the date in the notes.', { results, ...more, synthesis: { conflicts, ...synthesis } }));
  assert.equal(next({}).type, 'reconvene', 'an older answer never said who is behind the step');
  assert.equal(next({ against_step: ['Codex'] }).type, 'reconvene');
  // With most of them behind it, a yes is there right away, and who is against it is said
  const three = { results: [...results, { provider: 'gemini', seatLabel: 'Gemini', parsed: { verdict: 'ok' } }] }, most = next({ against_step: ['Codex'] }, three);
  assert.deepEqual([most.type, most.askAgain], ['do_work', true]);
  assert.match(most.why, /^Codex would do something else first\.$/);
  assert.equal(next({ against_step: ['Codex', 'Gemini'] }, three).type, 'reconvene', 'most of them are not behind it');
  const agreed = next({ against_step: [], step_from: [{ part: 'Correct the date', reviewers: ['Claude', 'Codex'] }] });
  assert.deepEqual([agreed.type, agreed.askAgain], ['do_work', true]);
  assert.match(agreed.why, /^Everyone who answered is behind this step\. They still differ on "How to word the date"\.$/);
  assert.equal(next({ against_step: [], conflicts: [] }).askAgain, undefined);
  const mine = next({ against_step: [], conflicts: [], step_by: 'person' });
  assert.deepEqual([mine.type, mine.executable, mine.buttonLabel], ['your_step', true, "I've done this →"]);
  assert.equal(next({ against_step: [], conflicts: [], step_by: 'person' }, { workspacePath: '/x/__general__' }).type, 'your_step', 'also without a project');
});

test('a check that finds something leads straight to the fix', async (t) => {
  const { repo, start, runsDir, copies } = project(t, { files: { 'price.txt': '5\n' } });
  const found = await start(() => ({ changed: '', decide: '', next: ' Change the price\nto 6. ' })).done;
  assert.equal(found.next, 'Change the price to 6.');
  assert.deepEqual(found.summary, {
    changed: 'Nothing yet. This step was only a check.', proof: 'It looked through your project and found what to change.',
    decide: 'Whether to go ahead with this: Change the price to 6.',
  });
  assert.equal((await start(() => assert.fail('a plain click must not start it')).done).next, found.next);
  const told = await project(t).start(() => ({ changed: '', decide: 'Two of the four dates are wrong.', next: 'Correct both dates.' })).done;
  assert.equal(told.summary.proof, 'It looked through your project. Two of the four dates are wrong.', 'what it found is never lost');

  // The fix may need someone else than the check did, and the page says so before it is approved
  const run = review('Show the price in euros');
  const who = (next) => { fs.writeFileSync(path.join(runsDir, run.runId, 'work.json'), JSON.stringify({ ...found, next })); return showWork(run, { ready: () => true, runsDir }).nextWorker?.id; };
  assert.deepEqual([who('Change the payment and login security rules.'), who(''), who(found.next)], ['opus', undefined, 'sonnet']);

  const crash = await start(() => { throw new Error('no line'); }, { goOn: true }).done;
  assert.equal(crash.status, 'failed');
  assert.ok(crash.canRetry && !crash.next);
  let asked = '';
  const fixed = await start((cwd, prompt) => { asked = prompt; addLabel(cwd); }).done;
  assert.match(asked, /THE STEP \(do this and nothing more\):\nChange the price to 6\.\n/, 'trying again repeats the fix, not the check');
  assert.match(asked, /WHICH IS DONE.*\nShow the price in euros\n/);
  assert.equal(fixed.step, 'Change the price to 6.');
  assert.ok(!fixed.canRetry && !fixed.next);
  assert.equal(readWork(fixed.runId, { runsDir }).step, fixed.step);
  assert.equal(git(repo, 'log', '-1', '--format=%s', fixed.details.branch).includes('Change the price to 6'), true);
  assert.equal(copies(), 2);
});

test('a new check that fails is good news, but a broken project is not', async (t) => {
  const a = project(t);
  const proven = await a.start((cwd) => { write(cwd, 'more.test.js', ''); write(cwd, 'check.test.js', 'process.exit(1)'); }).done;
  assert.match(proven.summary.proof, /^Your project fails the new check as it is today/);
  assert.match(proven.summary.decide, /^Whether to go ahead with this: Fix what the new check found\.$/);
  let asked = '';
  await a.start((cwd, prompt) => { asked = prompt; }, { goOn: true }).done;
  assert.match(asked, /nothing more\):\nFix what the new check found\./);

  const b = project(t);
  const broken = await b.start((cwd) => { write(cwd, 'price.txt', '6'); return { changed: 'x', decide: '', next: 'Do more.' }; }).done;
  assert.equal(broken.summary.decide, "Don't keep this. You can try again or discard it.");
  assert.equal(broken.next, '', 'never two things to decide at once');
  const fine = await project(t).start((cwd) => { addLabel(cwd); return { changed: 'x', decide: '', next: 'Do more.' }; }).done;
  assert.equal(fine.next, '');
  const rule = project(t);
  const guarded = await rule.start((cwd) => { write(cwd, 'check.test.js', 'process.exit(1)'); }, { protectedPaths: ['check.test.js'] }).done;
  assert.equal(guarded.next, '');
  assert.match(guarded.summary.decide, /asked to protect/);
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
  const page = (standaloneCfg) => runInNewContext(`${src};({ renderWork, workMessage })`, { document: { getElementById: () => box, createElement: make }, standaloneCfg, unproven: () => false, Set, setTimeout() {}, editedIn: () => 0, editorButtons: () => [],
    ...pageWords(), state: {}, setToast() {}, renderAll() {}, currentFolder() {}, sessionForFolder() {}, thisVisit: () => 'visit-1', leadNow: () => ({ name: 'Sonnet' }), openChanges() {}, keptThing: () => null, whatIsNext() {},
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
  for (const [work, shows] of [[{ canRetry: true }, ['Discard']], [{ status: 'failed' }, ['Discard']], [{ kept: true }, ['Next step →']], [{ status: 'working' }, []],
    [{ details: { changedFiles: ['a.js'] } }, ['Keep it', 'See what changed', 'Discard']],
    [{ copies: [] }, ['Follow up']], [{ copies: [], next: 'Fix it.' }, ['Go ahead →']], [{ canRetry: true, next: 'Fix it.' }, ['Go ahead →', 'Discard']]]) {
    app.renderWork({ work: { ...finished, ...work } });
    assert.deepEqual(labels(), shows, JSON.stringify(work));
  }

  app.renderWork({ work: { ...finished, copies: [], next: 'Fix it.', nextWorker: { name: 'Opus', reason: 'It touches money.' } } });
  assert.match(text(box), /Who will do it \| Opus\. It touches money\./);

  const message = workMessage({ runId: 'run-1' }, { headline: 'Fix the label.', worker: { name: 'Sonnet', reason: 'Small job.' } });
  assert.match(message, /Fix the label\.\n/);
  assert.match(message, /Do not merge, push or publish/);
  assert.match(message, /What changed for you:\nHow we know it works:.*\nWhat you need to decide:$/);
});
