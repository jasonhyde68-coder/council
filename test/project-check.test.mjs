import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { pickKeyFiles } from '../src/context.mjs';
import { filesRead } from '../src/your-work.mjs';
import { appWith } from './helpers/stand-ins.mjs';
import { git } from './helpers/work-project.mjs';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-check-')));
Object.assign(process.env, { COUNCIL_HOME: path.join(own, 'home'), COUNCIL_RUNS_DIR: path.join(own, 'runs') });
after(() => fs.rmSync(own, { recursive: true, force: true }));

const put = (repo, files) => { for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); fs.writeFileSync(path.join(repo, f), text); } };
/** A shop with far more files than fit. The ones that matter are last in the alphabet. */
function bigShop(name, more = {}) {
  const repo = path.join(own, name);
  const filler = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`src/a${i}-label.mjs`, `export const label${i} = '${'words '.repeat(180)}';\n`]));
  put(repo, {
    '.github/workflows/test.yml': 'on: push\n', 'ARTICLE.md': 'A story.\n'.repeat(300), 'package.json': JSON.stringify({ main: 'src/server.mjs' }),
    'package-lock.json': '{}\n', 'test/zcart.test.mjs': "import '../src/zcart.mjs';\n", ...filler,
    'src/server.mjs': "import { total } from './zcart.mjs';\nimport { signIn } from './zlogin.mjs';\ncreateServer(() => total()).listen(80);\n",
    'src/zlogin.mjs': "import { total } from './zcart.mjs';\nexport const signIn = (password) => fetch('/login', password);\n",
    'src/zcart.mjs': 'export const total = (items) => items.length;\n', ...more,
  });
  git(repo, 'init', '-q', '-b', 'main');
  for (const [k, v] of [['user.name', 'Test'], ['user.email', 'test@council.local'], ['core.autocrlf', 'false']]) git(repo, 'config', k, v);
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'start');
  return repo;
}
const SEATS = [{ provider: 'claude', model: 'claude-cli:claude-sonnet-5-6' }, { provider: 'codex', model: 'codex-cli' }];
const checked = async ({ call }, args) => {
  const plan = await call('council_sweep', { op: 'preview', seats: SEATS, ...args });
  const { review } = await call('council_sweep', { seats: SEATS, ...args, preview_key: plan.previewKey });
  return { plan, review };
};

test('the files that matter go along, not the first ones in the alphabet', () => {
  const repo = bigShop('pick');
  const got = pickKeyFiles(repo);
  assert.deepEqual(new Set(got.files.slice(0, 4)), new Set(['package.json', 'src/server.mjs', 'src/zcart.mjs', 'src/zlogin.mjs']));
  assert.ok(!got.files.some((f) => /ARTICLE|package-lock|test\.yml/.test(f)), got.files.join());
  assert.equal(got.total, 67);
  assert.ok(got.read < got.total);

  const small = path.join(own, 'small');
  put(small, { 'index.html': '<h1>Bread</h1>\n', 'notes.md': 'Open on Sunday\n', 'secret-plans.md': 'x\n' });
  assert.deepEqual(pickKeyFiles(small), { files: ['index.html', 'notes.md'], read: 2, inPart: 0, total: 3 }, 'a small project goes along whole, except names that sound private');
});

test('how much was read is said as it is', () => {
  assert.equal(filesRead({ read: 12, total: 99 }), '12 of 99 files');
  assert.equal(filesRead({ read: 12, total: 99, inPart: 3 }), '12 of 99 files, 3 of them in part');
  assert.equal(filesRead({ read: 5, total: 5 }), 'all 5 files');
  assert.equal(filesRead({ read: 1, total: 1, inPart: 1 }), 'all 1 file, each in part');
});

test('a check asks the chosen members the real question, each with its own job', async (t) => {
  const repo = bigShop('ask');
  const app = await appWith(t, { repo, home: process.env.COUNCIL_HOME });
  const { plan, review } = await checked(app, { depth: 'quick' });
  const reviews = app.sent.filter((s) => s.job === 'review');
  assert.deepEqual(reviews.map((s) => s.id).sort(), ['claude', 'codex'], 'nobody else is asked');
  assert.ok(!app.sent.some((s) => s.id === 'gemini'));
  for (const s of reviews) {
    assert.match(s.text, /^# QUESTION\nCheck this project\./);
    assert.match(s.text, /# FILE: src\/zlogin\.mjs/);
    assert.match(s.text, /You see \d+ of 67 files of this project/);
  }
  assert.match(reviews.find((s) => s.id === 'claude').prompt, /RED-TEAMER/);
  assert.match(reviews.find((s) => s.id === 'codex').prompt, /ROOT CAUSE/);
  assert.equal(review.respondedCount, 2);
  assert.deepEqual([review.manifest.filesRead, review.manifest.filesTotal], [plan.read, 67]);

  const { review: again } = await checked(app, { depth: 'distill' });
  assert.equal(again.respondedCount, 2);
  assert.ok(app.sent.filter((s) => s.job === 'review').slice(2).every((s) => /DISTILL/.test(s.prompt) && /can do without/.test(s.text)));
});

test('a deeper check gives every member every job, and each answer keeps its own name', async (t) => {
  const repo = bigShop('deep');
  const app = await appWith(t, { repo, home: process.env.COUNCIL_HOME });
  const { plan, review } = await checked(app, { depth: 'deep' });
  assert.equal(plan.rounds, 3);
  assert.deepEqual(plan.members.map((m) => m.jobs.map((j) => j.plain)), [['Risks', 'Bugs', 'Rough edges'], ['Risks', 'Bugs', 'Rough edges']]);
  assert.equal(app.sent.filter((s) => s.job === 'review').length, 6);
  assert.deepEqual(review.rawSeats.map((s) => s.provider).sort(), ['Claude (bugs)', 'Claude (risks)', 'Claude (rough edges)', 'Codex (bugs)', 'Codex (risks)', 'Codex (rough edges)']);
  assert.equal(new Set(review.rawSeats.map((s) => s.id)).size, 6);
});

test('nothing is sent before who, which files and a hidden secret were seen', async (t) => {
  const repo = bigShop('secret', { 'src/main.mjs': `import './zcart.mjs';\nconst pay = 'sk-ant-${'a1B2'.repeat(12)}';\n` });
  const app = await appWith(t, { repo, home: process.env.COUNCIL_HOME });
  const plan = await app.call('council_sweep', { op: 'preview', seats: SEATS });
  assert.equal(app.sent.length, 0, 'looking is free');
  assert.deepEqual(plan.members, [{ provider: 'claude', model: 'claude-cli:claude-sonnet-5-6', jobs: [{ label: 'Red team', plain: 'Risks' }] }, { provider: 'codex', model: 'codex-cli', jobs: [{ label: 'Bug hunt', plain: 'Bugs' }] }]);
  assert.ok(plan.files.includes('src/main.mjs') && plan.hidden === 1 && plan.estimatedTokens > 500);
  assert.match(plan.readWords, /^\d+ of 68 files/);

  for (const more of [{}, { preview_key: 'made-up' }, { preview_key: plan.previewKey, seats: [...SEATS, { provider: 'gemini' }] }, { preview_key: plan.previewKey, depth: 'deep' }]) {
    assert.match((await app.ask('council_sweep', { seats: SEATS, ...more })).error, /nothing was sent/);
  }
  fs.appendFileSync(path.join(repo, 'src/zcart.mjs'), '// changed since\n');
  assert.match((await app.ask('council_sweep', { seats: SEATS, preview_key: plan.previewKey })).error, /nothing was sent/);
  assert.equal(app.sent.length, 0);

  await checked(app, {});
  assert.ok(app.sent.length > 0 && app.sent.every((s) => !s.text.includes('a1B2a1B2')), 'the secret never goes along');
});

test('when nobody answers it says so, and saves no answer', async (t) => {
  const repo = bigShop('nobody');
  const app = await appWith(t, { repo, home: process.env.COUNCIL_HOME, say: { review: () => new Error('not signed in') } });
  const plan = await app.call('council_sweep', { op: 'preview', seats: SEATS });
  assert.match((await app.ask('council_sweep', { seats: SEATS, preview_key: plan.previewKey })).error, /Nobody could answer[^]*Claude: not signed in/);
});

test('the page offers it for any project with files, shows it first, and never calls a part the whole', async (t) => {
  const repo = bigShop('page');
  const app = await appWith(t, { repo, home: process.env.COUNCIL_HOME });
  assert.equal((await app.call('council_preview', { work_only: true })).files, 67, 'with Git too');
  const html = renderInteractiveFlightCard();
  assert.ok(!/callHostTool/.test(html), 'only calls the page really has');
  assert.ok(!/whole project/i.test(html.slice(html.indexOf('function renderWorkStart('), html.indexOf('function showStart('))));
  const go = html.slice(html.indexOf('async function checkProject('), html.indexOf('function showProjectCheck('));
  const windowOf = html.slice(html.indexOf('function showProjectCheck('), html.indexOf('function selectGuideTab('));
  for (const kind of ["'quick'", "'deep'", "'distill'"]) assert.ok(windowOf.includes('[' + kind), kind + ' can be picked in the window');
  assert.ok(go.indexOf('return checkProject(go)') < go.indexOf('preview_key'), 'another kind shows its own files and price before anything goes out');
  assert.ok(go.indexOf("op: 'preview'") > 0 && go.indexOf("op: 'preview'") < go.indexOf('showProjectCheck(plan)') && go.indexOf('showProjectCheck(plan)') < go.indexOf('preview_key: plan.previewKey'));
});
