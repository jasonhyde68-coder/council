import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { neverTaken, sortWork } from '../src/left-to-do.mjs';
import { plainSubject, recentCommits, sessionsOf } from '../src/sessions.mjs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { appWith } from './helpers/stand-ins.mjs';
import { git, write } from './helpers/work-project.mjs';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-kept-')));
Object.assign(process.env, { COUNCIL_HOME: path.join(own, 'home'), COUNCIL_RUNS_DIR: path.join(own, 'runs') });
after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));

const ago = (hours) => new Date(Date.now() - hours * 3600_000).toISOString();
const commitAt = (repo, message, at) => {
  write(repo, 'diary.txt', message);
  git(repo, 'add', '-A');
  const env = { ...process.env, GIT_COMMITTER_DATE: at, GIT_AUTHOR_DATE: at };
  const before = process.env.GIT_COMMITTER_DATE;
  Object.assign(process.env, env);
  try { git(repo, 'commit', '-q', '--allow-empty', '-m', message); } finally { if (before === undefined) { delete process.env.GIT_COMMITTER_DATE; delete process.env.GIT_AUTHOR_DATE; } }
  return git(repo, 'rev-parse', '--short', 'HEAD');
};
function shop(name) {
  const repo = path.join(own, name);
  fs.mkdirSync(repo);
  write(repo, 'pay.mjs', 'export const pay = () => cart.clear();\n');
  write(repo, 'login.mjs', 'export const tries = Infinity;\n');
  git(repo, 'init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Test'], ['user.email', 'test@council.local'], ['core.autocrlf', 'false']]) git(repo, 'config', k, v);
  commitAt(repo, 'The shop opens', ago(200));
  return repo;
}
const PAY = 'A failed payment still empties the cart';
const TRIES = 'Nobody limits how often a login code can be tried';
const found = (where, quote) => ({ codeCheck: { status: 'found', where, quote } });
/** An answer as Council saves it, with two serious things in it. */
function answer(repo, runId, hours, more = {}) {
  const run = {
    runId, createdAt: ago(hours), workspacePath: repo, question: 'Is my shop safe?', allowedProviders: ['claude'], manifest: null, failures: [],
    results: [{ provider: 'Claude', parsed: {} }, { provider: 'Codex', parsed: {} }],
    synthesis: {
      do_first: 'Ask the bank about refunds first', step_by: 'member', conflicts: [], missing_context: [],
      agree: [{ point: `[pay.mjs:1] ${PAY}`, reviewers: ['Claude', 'Codex'], covers: ['F-01'], ...found('pay.mjs:1', 'cart.clear()') }],
      only_one: [{ severity: 'high', reviewer: 'Codex', point: TRIES, ...found('login.mjs:1', 'tries = Infinity') }],
      ...more.synthesis,
    },
    ...Object.fromEntries(Object.entries(more).filter(([k]) => k !== 'synthesis')),
  };
  const dir = path.join(process.env.COUNCIL_RUNS_DIR, runId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify(run));
  return run;
}
const open = (left) => left.needed.flatMap((s) => s.points.map((p) => p.key));
const why = (left) => Object.fromEntries(left.away.map((p) => [p.key, p.why]));
const settled = async (get, ok) => { let v; for (const end = Date.now() + 20_000; Date.now() < end;) { v = await get(); if (ok(v)) return v; await new Promise((r) => setTimeout(r, 60)); } throw new Error('it never got there: ' + JSON.stringify([v.waiting, v.checking, v.away])); };

test('what is solved in an editor goes off the list by itself, with the version it is in', async (t) => {
  const repo = shop('editor');
  answer(repo, '202612250901-00e1', 100);
  const { call } = await appWith(t, { repo, home: path.join(own, 'editor-home') });
  let { left } = await call('council_left');
  assert.deepEqual(open(left).filter((k) => k.includes('#')), ['202612250901-00e1#agreed0', '202612250901-00e1#warned0']);

  write(repo, 'pay.mjs', 'export const pay = () => keep(cart);\n');
  ({ left } = await call('council_left'));
  assert.deepEqual([why(left)['202612250901-00e1#agreed0'], left.away[0].hash], ['changed', ''], 'the line has changed, and it is not in a version yet');
  const hash = commitAt(repo, 'fix(pay): keep what is in the cart', ago(90));
  commitAt(repo, 'Nicer colors', ago(89));
  ({ left } = await call('council_left'));
  assert.equal(left.away.find((p) => p.key === '202612250901-00e1#agreed0').hash, hash);

  // A version that says so counts too, also when the line is still there
  const said = commitAt(repo, 'feat: limit how often a login code can be tried', ago(80));
  ({ left } = await call('council_left'));
  assert.deepEqual([left.away.find((p) => p.key === '202612250901-00e1#warned0').why, left.away.find((p) => p.key === '202612250901-00e1#warned0').hash], ['commit', said]);
  assert.ok(!open(left).some((k) => k.includes('#')));
  // They know better than Council: what they put back stays until something new happens
  ({ left } = await call('council_left', { op: 'undo', point: '202612250901-00e1#warned0' }));
  assert.ok(open(left).includes('202612250901-00e1#warned0'));
  ({ left } = await call('council_left', { op: 'done', point: '202612250901-00e1#warned0', why: 'dropped' }));
  assert.equal(why(left)['202612250901-00e1#warned0'], 'dropped');
});

test('"Fix it" does that one thing on a copy, looks first whether it is still there, and keeping it takes it off the list', async (t) => {
  const repo = shop('fix');
  answer(repo, '202612250901-00f1', 50);
  let job;
  const say = { work: (cwd, prompt) => { job = prompt; write(cwd, 'pay.mjs', 'export const pay = () => keep(cart);\n'); return { changed: 'The cart stays when a payment fails.', decide: '' }; } };
  const { call, ask } = await appWith(t, { repo, home: path.join(own, 'fix-home'), say });
  const { left } = await call('council_left');
  const point = left.needed[0].points.find((p) => p.key === '202612250901-00f1#agreed0');
  const opus = point.worker.name; // with its version, on a computer where the Claude app says which one it is
  assert.match(opus, /^Claude Opus( [\d.]+)?$/, 'who does it is known before pressing, and money is a reason for the stronger one');
  assert.equal(left.bring.key, '202612250901-00f1#agreed0', 'the most serious one is the one to bring up');
  assert.match((await call('council_left', { op: 'fix', points: ['202612250901-00f1#agreed0'], worker_id: 'sonnet' })).blocker, /^Claude Opus is the one/);
  assert.match((await ask('council_left', { op: 'fix', points: ['202612250901-00f1#agreed7'], worker_id: 'sonnet' })).error, /not in this answer/);
  assert.match((await ask('council_left', { op: 'fix', points: ['../x#agreed0'], worker_id: 'sonnet' })).error, /another project/);

  const go = await call('council_left', { op: 'fix', points: ['202612250901-00f1#agreed0'], worker_id: 'opus', brought: true, visit: 'v1' });
  assert.equal(go.left.answeredIn, 'v1', 'nothing else is brought up in this visit');
  const again = await call('council_left', { op: 'fix', points: ['202612250901-00f1#agreed0'], worker_id: 'opus' });
  assert.equal(again.runId, go.runId, 'pressing twice starts nothing twice');
  const done = await settled(async () => (await call('council_left')).left, (l) => l.waiting[0]?.state === 'keep');
  assert.match(job, /THE STEP:\nFix: A failed payment still empties the cart \(seen at pay\.mjs:1\)[^]*First look whether this is still true/);
  assert.deepEqual(done.needed[0].points.find((p) => p.key === '202612250901-00f1#agreed0').fixing, { runId: go.runId, state: 'keep', by: opus }, 'still on the list until they say yes');
  assert.equal(done.sessions.flatMap((s) => s.commits).length, 1, 'a copy nobody said yes to is not something that was done');

  const kept = await call('council_finish_work', { run_id: go.runId, choice: 'keep' });
  const gone = kept.left.away.find((p) => p.key === '202612250901-00f1#agreed0');
  assert.deepEqual([gone.why, gone.hash, gone.by], ['fixed', git(repo, 'rev-parse', '--short', 'HEAD'), opus]);
  assert.equal(kept.left.sessions[0].commits[0].what, 'Fixed: A failed payment still empties the cart');
  const { files, hash } = await call('council_commit', { hash: gone.hash });
  assert.deepEqual([hash, files.map((f) => [f.file, f.added, f.removed])], [gone.hash, [['pay.mjs', 1, 1]]]);
  assert.match((await ask('council_commit', { hash: '--help' })).error, /not known/);
  // The fix did not hold: put back, it can be fixed again
  const back = await call('council_left', { op: 'undo', point: '202612250901-00f1#agreed0' });
  assert.ok(open(back.left).includes('202612250901-00f1#agreed0'));
});

test('a fix that was not needed any more changes nothing and says so, and a discarded one leaves the point where it was', async (t) => {
  const repo = shop('already');
  answer(repo, '202612250901-00a1', 40);
  const say = { work: () => ({ changed: '', decide: 'The cart is already kept.', next: 'Do more', already: [1] }) };
  const { call } = await appWith(t, { repo, home: path.join(own, 'already-home'), say });
  const go = await call('council_left', { op: 'fix', points: ['202612250901-00a1#agreed0'], worker_id: 'opus' });
  const left = await settled(async () => (await call('council_left')).left, (l) => l.away.some((p) => p.key === '202612250901-00a1#agreed0'));
  const gone = left.away.find((p) => p.key === '202612250901-00a1#agreed0');
  assert.deepEqual([gone.why, gone.by.replace(/ [\d.]+$/, ''), gone.note, left.waiting.length], ['checked', 'Claude Opus', 'The cart is already kept.', 0 + left.waiting.filter((w) => w.runId !== go.runId).length]);
  const { work } = await call('council_work_status', { run_id: go.runId });
  assert.deepEqual([work.summary.changed, work.next], ['Nothing had to change: this was already solved.', '']);

  say.work = (cwd) => { write(cwd, 'login.mjs', 'export const tries = 5;\n'); return { changed: 'Five tries at most.' }; };
  const second = await call('council_left', { op: 'fix', points: ['202612250901-00a1#warned0'], worker_id: 'sonnet' });
  await settled(async () => (await call('council_left')).left, (l) => l.waiting.some((w) => w.runId === second.runId && w.state === 'keep'));
  const after = (await call('council_finish_work', { run_id: second.runId, choice: 'discard' })).left;
  assert.ok(open(after).includes('202612250901-00a1#warned0'));
  assert.ok(![...after.waiting, ...after.earlier].some((r) => r.runId === second.runId), 'nothing is left of it anywhere');
});

test('several at once are one job, and only for an AI that saw every answer they came from', async (t) => {
  const repo = shop('many');
  answer(repo, '202612250901-0011', 30);
  answer(repo, '202612250901-0012', 20, { allowedProviders: ['codex'], synthesis: { agree: [{ point: 'Orders are lost when the shop restarts', reviewers: ['Codex', 'Gemini'], covers: ['F-02'] }], only_one: [] } });
  let job;
  const say = { work: (cwd, prompt) => { job = prompt; write(cwd, 'pay.mjs', '// kept\n'); return { changed: 'One solved now, one was already.', already: [2] }; } };
  const { call } = await appWith(t, { repo, home: path.join(own, 'many-home'), say });
  assert.match((await call('council_left', { op: 'fix', points: ['202612250901-0011#agreed0', '202612250901-0012#agreed0'], worker_id: 'opus' })).blocker, /Nobody who saw this answer/);
  const go = await call('council_left', { op: 'fix', points: ['202612250901-0011#agreed0', '202612250901-0011#warned0'], worker_id: 'opus' });
  await settled(async () => (await call('council_left')).left, (l) => l.waiting.some((w) => w.runId === go.runId && w.state === 'keep'));
  assert.match(job, /Fix these 2 things: 1\) A failed payment[^]*2\) Nobody limits[^]*First look whether each of these is still true/);
  const { left } = await call('council_finish_work', { run_id: go.runId, choice: 'keep' });
  assert.deepEqual([why(left)['202612250901-0011#agreed0'], why(left)['202612250901-0011#warned0']], ['fixed', 'checked']);
  assert.match(left.sessions[0].commits[0].what, /^Fixed 2 things: 1\) A failed payment/);
});

test('one member looks through everything still open: what is solved is put away with its word, the rest stays', async (t) => {
  const repo = shop('check');
  answer(repo, '202612250901-00c1', 60);
  write(repo, 'pay.mjs', 'export const pay = () => { cart.clear(); };\n'); // not saved in a version yet
  let saw;
  const say = { work: (cwd, prompt) => { saw = { prompt, pay: fs.readFileSync(path.join(cwd, 'pay.mjs'), 'utf8') }; return { points: [{ n: 1, now: 'open', why: 'The cart is still emptied.' }, { n: 2, now: 'solved', why: 'A limit sits in front of it.' }, { n: 3, now: 'solved', why: 'It is in there.' }] }; } };
  const { call } = await appWith(t, { repo, home: path.join(own, 'check-home'), say });
  const started = (await call('council_left', { op: 'check' })).left;
  assert.equal(started.checking.by, 'Claude Sonnet');
  const left = await settled(async () => (await call('council_left')).left, (l) => !l.checking.busy);
  assert.deepEqual([left.checking.n, left.checking.solved, left.checking.open], [3, 2, 1]);
  assert.equal(why(left)['202612250901-00c1'], 'checked', 'a next step that waits in the queue is looked up too');
  assert.ok(!left.waiting.some((w) => w.runId === '202612250901-00c1'));
  assert.match(saw.pay, /\{ cart\.clear\(\); \}/, 'it reads what they are working on now');
  assert.match(saw.prompt, /1\. A failed payment[^]*2\. Nobody limits/);
  assert.deepEqual([why(left)['202612250901-00c1#warned0'], left.needed[0].points.find((p) => p.key === '202612250901-00c1#agreed0').seen.note], ['checked', 'The cart is still emptied.']);
  assert.equal(git(repo, 'branch', '--list', 'council/*'), '', 'the copy it read is gone');
  assert.match(fs.readFileSync(path.join(repo, 'pay.mjs'), 'utf8'), /cart\.clear/, 'their own files stay as they were');
});

test('an idea that moved on is not offered in its old shape, but what is still in the code is', () => {
  const now = Date.parse('2026-12-25T12:00:00Z');
  const day = (n) => new Date(Date.UTC(2026, 11, n)).toISOString();
  const step = (headline) => ({ type: 'do_work', headline });
  const point = (key, what, more) => ({ key, kind: 'warned', what, createdAt: day(20), ...more });
  const runs = [
    { runId: 'new', createdAt: day(24), parentRunId: 'old', next: step('Sell bread boxes by subscription'), points: [] },
    { runId: 'old', createdAt: day(20), next: step('Open a second counter'), points: [point('old#warned0', 'A counter needs a permit from the city'), point('old#warned1', 'Prices are rounded the wrong way', { inCode: true })] },
    { runId: 'gone', createdAt: day(23), next: step('Paint a mural outside'), points: [point('gone#warned0', 'Murals fade within two winters')] },
    { runId: 'long', createdAt: new Date(Date.UTC(2026, 9, 1)).toISOString(), next: step('Print paper vouchers'), points: [] },
  ];
  const goals = [{ id: 'g', title: 'A mural', stage: 'dropped', runIds: ['gone'] }];
  const { needed, away, waiting } = sortWork({ runs, goals, now });
  assert.deepEqual(waiting.map((w) => w.runId), ['new']);
  assert.deepEqual(needed.flatMap((s) => s.points.map((p) => p.key)), ['old#warned1']);
  assert.deepEqual(Object.fromEntries(away.map((p) => [p.key, p.why])), { old: 'moved_on', 'old#warned0': 'moved_on', gone: 'dropped_idea', 'gone#warned0': 'dropped_idea', long: 'old' });
  const back = sortWork({ runs, goals, now, notes: { back: { 'old#warned0': day(25) } } });
  assert.ok(back.needed[0].points.some((p) => p.key === 'old#warned0'), 'put back by hand, it stays');
});

test('one thing is brought up, not what was passed over twice, and not a kind that is never taken up', () => {
  const now = Date.now();
  const p = (key, kind, more) => ({ key, kind, what: { 'r#warned0': 'Old receipts can be read by anyone', 'r#agreed0': 'Backups were never tested' }[key], ...more });
  const runs = [{ runId: 'r', createdAt: ago(30), points: [p('r#warned0', 'warned', { inCode: true }), p('r#agreed0', 'agreed')] }];
  const bring = (notes) => sortWork({ runs, now, notes }).bring?.key;
  assert.equal(bring({}), 'r#warned0');
  assert.equal(bring({ later: { 'r#warned0': { times: 1 } } }), 'r#agreed0', 'something else first, after "Later"');
  assert.equal(bring({ later: { 'r#warned0': { times: 2 }, 'r#agreed0': { times: 1 } } }), 'r#agreed0');
  assert.equal(bring({ later: { 'r#warned0': { times: 2 }, 'r#agreed0': { times: 2 } } }), undefined);
  const dropped = Object.fromEntries([1, 2, 3, 4].map((i) => [`x#${i}`, { why: 'dropped', by: 'you', kind: 'warned' }]));
  assert.deepEqual(neverTaken(dropped), ['warned']);
  assert.equal(bring({ closed: dropped }), 'r#agreed0');
  assert.deepEqual(neverTaken({ ...dropped, y: { why: 'done', by: 'you', kind: 'warned' } }), [], 'taken up once, so they do want these');
});

test('a session is one stretch of work with what was asked and the versions it left, also those from an editor', () => {
  const at = (h) => ago(h);
  const commit = (hash, h) => ({ id: hash, hash, at: at(h), subject: `fix(a): ${hash}`, what: hash, says: [new Set(['long'])], by: '', files: ['a', 'b'] });
  const list = sessionsOf({
    events: [{ runId: 'r1', at: at(50), title: 'Is it safe?' }, { chatId: 'c', at: at(2), title: 'Bread boxes?' }, { chatId: 'c', at: at(1), title: 'And cakes?' }],
    commits: [commit('ccc', 0.5), commit('bbb', 48.5), commit('aaa', 49), commit('zzz', 80)],
  });
  assert.deepEqual(list.map((s) => [s.now, s.asked.map((a) => a.title).join(), s.commits.map((c) => c.hash).join()]), [
    [true, 'Bread boxes?', 'ccc'], [false, 'Is it safe?', 'bbb,aaa'], [false, '', 'zzz'],
  ]);
  assert.deepEqual([list[0].commits[0].files, list[0].commits[0].says], [2, undefined]);
  assert.deepEqual(['feat(login)!: add codes', 'council: Fix: the cart', 'Add tea: green'].map(plainSubject), ['Add codes', 'The cart', 'Add tea: green']);
});

test('the versions of a project: every branch counts, copies nobody said yes to do not, and a folder without Git has none', () => {
  const repo = shop('versions');
  git(repo, 'checkout', '-q', '-b', 'side'); commitAt(repo, 'On the side', ago(3));
  git(repo, 'checkout', '-q', '-b', 'council/try-ab12', 'main'); commitAt(repo, 'Only tried', ago(2));
  git(repo, 'checkout', '-q', 'main');
  assert.deepEqual(recentCommits(repo, { skip: ['council/try-ab12'] }).map((c) => c.what), ['On the side', 'The shop opens']);
  assert.equal(recentCommits(repo).length, 3);
  const plain = path.join(own, 'plain'); fs.mkdirSync(plain);
  assert.deepEqual([recentCommits(plain), recentCommits('__general__')], [[], []]);
});

test('an AI in an editor can say what was solved or dropped there, and Council shows it with who said so', async (t) => {
  const repo = shop('chat');
  answer(repo, '202612250901-0c4a', 10);
  const home = path.join(own, 'chat-home');
  const transport = new StdioClientTransport({
    command: process.execPath, args: [path.resolve(import.meta.dirname, '../src/server.mjs'), '--workspace', repo],
    env: { ...process.env, COUNCIL_HOME: home },
  });
  const client = new Client({ name: 'claude-code', version: '1.0.0' });
  t.after(() => client.close());
  const [{ call }] = await Promise.all([appWith(t, { repo, home }), client.connect(transport)]);
  assert.match(client.getInstructions(), /council_open_points/);
  const use = async (args) => { const r = await client.callTool({ name: 'council_open_points', arguments: { repo_path: repo, ...args } }); return (r.isError ? 'ERROR ' : '') + r.content[0].text; };
  assert.match(await use({}), /^Still open in this project: 2\n- 202612250901-0c4a#agreed0 · Several members warned: A failed payment/);
  assert.match(await use({ op: 'solved', points: ['made-up#agreed0'] }), /^ERROR Not on the list/);
  assert.match(await use({ op: 'solved' }), /^ERROR Say which/);
  const head = git(repo, 'rev-parse', '--short', 'HEAD');
  assert.match(await use({ op: 'solved', points: ['202612250901-0c4a#warned0'], note: 'Five tries, then a break', commit: head }), /^Marked as solved: Nobody limits[^]*Still open in this project: 1$/);
  // The next step of that answer can be let go too, by the question it belongs to
  await use({ op: 'not_needed', points: ['202612250901-0c4a'] });
  const { left } = await call('council_left');
  const gone = left.away.find((p) => p.key.endsWith('#warned0'));
  assert.deepEqual([gone.why, gone.by, gone.note, gone.hash], ['solved', 'Claude Code', 'Five tries, then a break', head]);
  assert.deepEqual([left.waiting, open(left)], [[], ['202612250901-0c4a#agreed0']]);
  assert.match(await use({ op: 'reopen', points: ['202612250901-0c4a#warned0'] }), /^Back on the list/);
  assert.equal(open((await call('council_left')).left).length, 2);
});
