import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { ownService, readAddress, SERVICES, serviceDesk, whoAnswered, whoSaid } from '../src/own-service.mjs';
import { callCustom, checkProviderStatus } from '../src/providers.mjs';
import { explainMiss } from '../src/synthesizer.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { standIns } from './helpers/stand-ins.mjs';

const KEY = 'made-up-' + 'service-key', OTHER = 'made-up-' + 'second-key';
const NAMES = ['COUNCIL_HOME', 'COUNCIL_CUSTOM_BASE_URL', 'COUNCIL_CUSTOM_MODEL', 'COUNCIL_CUSTOM_API_KEY'];

/** A made-up service on this computer, and a Council home of its own. `reply` is what it does with a question. */
async function made(t, { key = '', models = ['small-one', 'big-one', 'text-embed-1', { id: 'a-picture', type: 'image' }], reply = () => ({}) } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-service-')), before = NAMES.map((n) => [n, process.env[n]]), heard = [];
  for (const n of NAMES) delete process.env[n];
  process.env.COUNCIL_HOME = home;
  const server = http.createServer(async (req, res) => {
    let text = '';
    for await (const part of req) text += part;
    const body = text ? JSON.parse(text) : null;
    heard.push({ path: req.url, key: req.headers.authorization || '', body });
    const said = key && req.headers.authorization !== `Bearer ${key}` ? { status: 401 }
      : req.url.endsWith('/models') ? (models ? { data: { data: models.map((m) => (m.id ? m : { id: m })) } } : { status: 404 }) : reply(body);
    res.writeHead(said.status || 200, { 'content-type': 'application/json' });
    res.end(said.text ?? JSON.stringify(said.data || { model: said.model, choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ verdict: 'Fine.', recommended_action: 'Ship it' }) } }] }));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => {
    server.close();
    server.closeAllConnections();
    for (const [n, v] of before) if (v === undefined) delete process.env[n]; else process.env[n] = v;
    fs.rmSync(home, { recursive: true, force: true });
  });
  const file = path.join(home, '.env');
  return { home, file, heard, server, address: `http://127.0.0.1:${server.address().port}/v1`, desk: serviceDesk(), text: () => fs.readFileSync(file, 'utf8') };
}

test('an address is read the way people paste it, and only this computer can do without a secure line', () => {
  assert.equal(readAddress('localhost:11434/v1/').href, 'http://localhost:11434/v1');
  assert.equal(readAddress(' https://api.example.com/v1/chat/completions ').href, 'https://api.example.com/v1');
  assert.equal(readAddress('api.example.com/v1').href, 'https://api.example.com/v1');
  for (const [bad, why] of [['', /no address/], ['http://example.com/v1', /without https/], ['http://localhost.example.com/v1', /without https/], ['ftp://example.com', /start with https/],
    ['https://me:pass@example.com/v1', /address itself/], ['https://example.com/v1?key=1', /address itself/], ["https://example.com/a'b", /whole address/], ['https://', /whole address/]]) assert.throws(() => readAddress(bad), why, bad);
  for (const s of SERVICES) assert.equal(readAddress(s.address).href, s.address, s.name);
});

test('connecting asks for the models only, and keeps address and key together', async (t) => {
  const { desk, address, heard, text, file } = await made(t, { key: KEY });
  fs.writeFileSync(file, 'OTHER=1\n');
  await assert.rejects(desk.save(address), /needs a key/);
  await assert.rejects(desk.save(address, OTHER), (err) => /does not accept this key/.test(err.message) && !err.message.includes(OTHER));
  assert.equal(text(), 'OTHER=1\n', 'a clear no saves nothing');
  assert.deepEqual((await desk.save(address, KEY)).models, ['small-one', 'big-one'], 'what cannot talk is not offered');
  assert.equal(text(), `OTHER=1\nCOUNCIL_CUSTOM_BASE_URL=${address}\nCOUNCIL_CUSTOM_API_KEY=${KEY}\n`);
  assert.ok(heard.every((h) => h.path === '/v1/models' && !h.body), 'no question went out');
  await desk.save(address);
  assert.equal(ownService().key, KEY, 'the same address keeps its key');
  assert.equal(checkProviderStatus().custom.ready, true);
  assert.doesNotMatch(JSON.stringify(checkProviderStatus()), new RegExp(KEY));
  desk.remove();
  assert.equal(text(), 'OTHER=1\n');
  assert.equal(ownService(), null);
});

test('a key never goes to another address than its own', async (t) => {
  const first = await made(t, { key: KEY });
  await first.desk.save(first.address, KEY);
  const heard = [], next = http.createServer((req, res) => { heard.push(req.headers.authorization); res.end('{"data":[]}'); });
  await new Promise((done) => next.listen(0, '127.0.0.1', done));
  t.after(() => { next.close(); next.closeAllConnections(); });
  const address = `http://127.0.0.1:${next.address().port}/v1`;
  process.env.COUNCIL_CUSTOM_BASE_URL = address;
  assert.equal(ownService().key, '', 'an address set for the whole computer does not get the key of the saved one');
  await assert.rejects(first.desk.save(first.address), /set for this whole computer/);
  delete process.env.COUNCIL_CUSTOM_BASE_URL;
  await first.desk.save(address);
  assert.deepEqual(heard, [undefined]);
  assert.doesNotMatch(first.text(), /API_KEY/);
});

test('an address where nothing answers is said right away, and a service without a list still connects', async (t) => {
  const quiet = await made(t, { models: null });
  assert.deepEqual((await quiet.desk.save(quiet.address)).models, []);
  assert.equal(ownService().address, quiet.address);
  quiet.server.close();
  quiet.server.closeAllConnections();
  await assert.rejects(quiet.desk.save(quiet.address), /Nothing answers at 127\.0\.0\.1:\d+\. Start it/);
  await assert.rejects(callCustom('Hi', { modelOverride: 'small-one' }), /Nothing answers at 127/);
  await assert.rejects(quiet.desk.save('https://api.groq.com/openai/v1'), /Groq needs a key/, 'known before anybody is asked');
});

test('the model that answered is told apart from the one asked for', async (t) => {
  let model = 'maker/small-one:latest';
  const { desk, address, heard } = await made(t, { reply: () => ({ model }) });
  await desk.save(address);
  const ask = () => callCustom('Is it right?', { modelOverride: 'small-one' });
  const same = await ask();
  assert.deepEqual([same.model, same.answeredBy, whoAnswered(same)], ['small-one', model, model], 'the next round still asks for the same one');
  assert.equal(heard.at(-1).body.model, 'small-one');
  assert.equal(whoSaid({ ...same, seatLabel: 'Custom #1' }), 'Custom #1 at ' + new URL(address).host, 'an answer keeps the service it came from');
  model = 'cheap-one';
  assert.equal(whoAnswered(await ask()), 'cheap-one, asked for small-one');
  model = undefined;
  assert.equal(whoAnswered(await ask()), 'small-one, unconfirmed');
  assert.equal(whoAnswered({ model: 'claude-opus-5-6' }), 'claude-opus-5-6', 'other members stay as they were');
});

test('a model with a temperature of its own is asked once more, and a no says what to do', async (t) => {
  let status = 400;
  const { desk, address, heard } = await made(t, { reply: (body) => (status === 400 && !('temperature' in body) ? { model: 'small-one' } : { status, text: 'temperature is fixed' }) });
  await desk.save(address);
  assert.equal((await callCustom('Hi', { modelOverride: 'small-one' })).parsed.verdict, 'Fine.');
  assert.equal(heard.filter((h) => h.body).length, 2);
  const why = async () => { try { await callCustom('Hi', { modelOverride: 'small-one' }); } catch (err) { return explainMiss({ id: 'custom', error: err.message }); } };
  status = 404;
  assert.deepEqual([(await why()).reason, (await why()).fix], [`${new URL(address).host} does not know small-one`, 'swap']);
  status = 401;
  assert.equal((await why()).fix, 'signin');
});

test('only the page of the app connects a service, and its key never comes back', async (t) => {
  const { desk, address, home } = await made(t, { key: KEY }), repo = path.join(home, 'shop');
  fs.mkdirSync(repo);
  const { options } = standIns();
  const start = async () => { const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: home, standIns: options }); t.after(() => app.server.close()); return app; };
  const send = (app, args, token = app.sessionToken) => fetch(app.url + '/api/tool', { method: 'POST', headers: { connection: 'close', 'content-type': 'application/json', 'x-council-token': token }, body: JSON.stringify({ name: 'council_service', arguments: args }) });
  assert.match(await (await send(await start(), { op: 'save', address })).text(), /keeps no addresses/, 'a practice Council keeps none');
  options.service = desk;
  const app = await start();
  assert.equal((await send(app, { op: 'save', address, key: KEY }, 'wrong')).status, 403);
  const answer = await (await send(app, { op: 'save', address, key: KEY })).text();
  assert.match(answer, /small-one/);
  assert.doesNotMatch(answer, new RegExp(KEY));
  assert.match(await (await send(app, { op: 'models' })).text(), /big-one/);
  assert.doesNotMatch(fs.readFileSync(new URL('../src/server.mjs', import.meta.url), 'utf8'), /council_service|serviceDesk/, 'no AI app can hand one in');
});

test('the window has the form, and no setting to look up anymore', () => {
  const page = renderInteractiveFlightCard();
  for (const words of ['Its address', 'Hugging Face', 'The key goes only to this address', 'does not say which models it has']) assert.ok(page.includes(words), words);
  assert.doesNotMatch(page, /COUNCIL_CUSTOM/);
});
