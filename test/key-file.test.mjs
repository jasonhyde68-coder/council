import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { keyDesk, readKey } from '../src/key-file.mjs';
import { resolveSecretKey } from '../src/providers.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { appWith } from './helpers/stand-ins.mjs';

// Made up, and put together here so that nothing in this file looks like a real one
const made = (start, n = 40) => start + 'madeUp0'.repeat(9).slice(0, n);
const ROUTER = made('sk' + '-or-' + 'v1-'), CLAUDE = made('sk' + '-ant-' + 'api03-'), OPENAI = made('sk' + '-proj-'), GEMINI = made('AI' + 'za', 35);

function desk(t, answer = 200) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-key-')), file = path.join(dir, 'home', '.env'), asked = [];
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const fetchImpl = async (url, how) => { asked.push([url, how.headers]); if (answer instanceof Error) throw answer; return { ok: answer === 200, status: answer }; };
  return { file, dir, asked, desk: keyDesk({ file: () => file, fetchImpl }), text: () => fs.readFileSync(file, 'utf8') };
}

test('a key is known by how it starts, also as a whole line from a guide', () => {
  assert.deepEqual([ROUTER, CLAUDE, OPENAI, GEMINI].map((k) => readKey(k).kind.id), ['openrouter', 'claude', 'codex', 'gemini']);
  assert.equal(readKey(`  OPENROUTER_API_KEY="${ROUTER}"\n`).key, ROUTER);
  assert.throws(() => readKey(CLAUDE, 'openrouter'), /a key from Claude, not from OpenRouter/);
  for (const [bad, why] of [['', /no key here/], ['your-key-here', /not a whole key/], [ROUTER + ' and more', /not a whole key/], [ROUTER + '\nX=1', /not a whole key/], ['x'.repeat(40), /does not know whose key/]]) {
    assert.throws(() => readKey(bad), (err) => why.test(err.message) && !(bad && err.message.includes(bad)), String(why));
  }
});

test('a key goes to its own company once, and into the file without touching the rest', async (t) => {
  const { desk: d, file, asked, text } = desk(t);
  assert.deepEqual(await d.save(ROUTER, 'openrouter'), { id: 'openrouter', name: 'OpenRouter', checked: true, other: false });
  assert.equal(text(), `OPENROUTER_API_KEY=${ROUTER}\n`);
  assert.deepEqual(asked, [['https://openrouter.ai/api/v1/key', { authorization: `Bearer ${ROUTER}` }]]);
  fs.writeFileSync(file, '# mine\r\nOTHER=1\r\nexport OPENROUTER_API_KEY=old\r\nOPENROUTER_API_KEY=older\r\nLAST=2\r\n');
  await d.save(ROUTER);
  assert.equal(text(), `# mine\r\nOTHER=1\r\nOPENROUTER_API_KEY=${ROUTER}\r\nLAST=2\r\n`);
  await d.save(CLAUDE);
  assert.match(text(), /LAST=2\r\nANTHROPIC_API_KEY=[^\r\n]+\r\n$/);
  assert.equal(d.remove('openrouter').had, true);
  assert.doesNotMatch(text(), /OPENROUTER/);
  assert.match(text(), /^# mine\r\nOTHER=1\r\nLAST=2\r\nANTHROPIC/);
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['.env'], 'nothing half-written stays behind');
});

test('a clear no saves nothing, and no answer saves it and says so', async (t) => {
  const no = desk(t, 401);
  await assert.rejects(no.desk.save(ROUTER), (err) => /OpenRouter does not accept this key/.test(err.message) && !err.message.includes(ROUTER));
  assert.equal(fs.existsSync(no.file), false);
  for (const answer of [new Error('offline ' + ROUTER), 500, 403]) {
    const { desk: d, text } = desk(t, answer);
    assert.equal((await d.save(ROUTER)).checked, false);
    assert.match(text(), /^OPENROUTER_API_KEY=/);
  }
});

test('Council finds the key where it was put', async (t) => {
  const { desk: d, file } = desk(t), before = { ...process.env };
  t.after(() => { for (const k of ['COUNCIL_HOME', 'OPENROUTER_API_KEY']) if (before[k] === undefined) delete process.env[k]; else process.env[k] = before[k]; });
  delete process.env.OPENROUTER_API_KEY;
  process.env.COUNCIL_HOME = path.dirname(file);
  await d.save(ROUTER);
  assert.equal(resolveSecretKey(['OPENROUTER_API_KEY']), ROUTER);
});

test('the app takes a key from its own page only, and never sends one back', async (t) => {
  const { desk: keys, dir, text } = desk(t), repo = path.join(dir, 'shop');
  fs.mkdirSync(repo);
  const { app, ask, options } = await appWith(t, { repo, home: path.join(dir, 'council') });
  assert.match((await ask('council_key', { op: 'save', key: ROUTER })).error, /keeps no keys/, 'a practice Council keeps none');
  options.keys = keys;
  const { app: second } = { app: await (await import('../src/web-app.mjs')).startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: path.join(dir, 'council'), standIns: options }) };
  t.after(() => second.server.close());
  const send = (headers, key = ROUTER) => fetch(second.url + '/api/tool', { method: 'POST', headers: { connection: 'close', 'content-type': 'application/json', ...headers }, body: JSON.stringify({ name: 'council_key', arguments: { op: 'save', key } }) });
  assert.equal((await send({ 'x-council-token': 'wrong' })).status, 403);
  const answer = await (await send({ 'x-council-token': second.sessionToken })).text();
  assert.match(answer, /"checked":true/);
  assert.doesNotMatch(answer, new RegExp(ROUTER.slice(8)));
  assert.match(text(), /OPENROUTER_API_KEY/);
  assert.doesNotMatch(fs.readFileSync(new URL('../src/server.mjs', import.meta.url), 'utf8'), /council_key|key-file/, 'no AI app can hand one in');
  assert.ok(app);
});

test('the window has a hidden space for the key, and no line to copy anymore', () => {
  const page = renderInteractiveFlightCard();
  assert.match(page, /type: 'password', autocomplete: 'off'/);
  assert.match(page, /Only the company it belongs to gets it/);
  assert.doesNotMatch(page, /your-key-here|Copy the line/);
});
