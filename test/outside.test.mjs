import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createDoor } from '../door/door.mjs';
import { askMembers, keepDoor, outsideDoor, seatsForOutside } from '../src/outside.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { doorAtHome } from './helpers/door-at-home.mjs';

// Never the members of whoever runs this
const own = fs.mkdtempSync(path.join(os.tmpdir(), 'council-outside-'));
Object.assign(process.env, { COUNCIL_HOME: own, COUNCIL_RUNS_DIR: path.join(own, 'runs') });
after(() => fs.rmSync(own, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));

const BACK = 'http://127.0.0.1:9/back';
const newKey = () => crypto.randomBytes(32).toString('hex');
const until = async (is, what) => { for (let i = 0; i < 300; i++) { if (await is()) return; await new Promise((r) => setTimeout(r, 10)); } assert.fail(what); };

/** A chat that connects the way ChatGPT does it, with the official MCP client: find the sign-in, register, PKCE, tokens. */
function chat(address) {
  const kept = {};
  const provider = {
    redirectUrl: BACK, clientMetadata: { redirect_uris: [BACK], client_name: 'ChatGPT', token_endpoint_auth_method: 'none' }, state: () => 'the-state',
    clientInformation: () => kept.client, saveClientInformation: (c) => { kept.client = c; }, tokens: () => kept.tokens, saveTokens: (t) => { kept.tokens = t; },
    redirectToAuthorization: (url) => { kept.url = url; }, saveCodeVerifier: (v) => { kept.verifier = v; }, codeVerifier: () => kept.verifier,
  };
  const transport = () => new StreamableHTTPClientTransport(new URL(address + '/mcp'), { authProvider: provider });
  const typeCode = async (code) => {
    const form = await (await fetch(kept.url)).text();
    const fields = new URLSearchParams([...form.matchAll(/type="hidden" name="(\w+)" value="([^"]*)"/g)].map(([, name, value]) => [name, value.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n))]));
    fields.set('code', code);
    return fetch(address + '/authorize', { method: 'POST', body: fields, redirect: 'manual' });
  };
  return {
    kept,
    typeCode,
    async knock() { const t = transport(); await assert.rejects(new Client({ name: 'chat', version: '1' }).connect(t), /unauthorized/i); return t; },
    async connect(code) {
      const first = await this.knock();
      const back = new URL((await typeCode(code)).headers.get('location'));
      assert.deepEqual([back.origin + back.pathname, back.searchParams.get('state'), back.searchParams.get('iss')], [BACK, 'the-state', address]);
      kept.grant = back.searchParams.get('code');
      await first.finishAuth(kept.grant);
      this.client = new Client({ name: 'chat', version: '1' });
      await this.client.connect(transport());
      return this;
    },
    async use(name, args) { const said = await this.client.callTool({ name, arguments: args }); return { text: said.content[0].text, wrong: Boolean(said.isError) }; },
  };
}

async function setUp(t, { ask, ...options } = {}) {
  const door = await doorAtHome(options);
  const asked = [];
  const home = keepDoor({ address: door.address, key: newKey(), pause: 20, ask: async (q) => { asked.push(q); return ask ? ask(q) : `Council says: ${q.question}`; } });
  t.after(async () => { await home.stop(); await door.close(); });
  await until(() => home.state.connected, 'the computer reaches the door');
  return { door, home, asked };
}

test('a chat signs in with the code from the computer, asks, and gets Council\'s own answer', async (t) => {
  const { door, home, asked } = await setUp(t);
  const { code } = await home.code();
  assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  const it = await chat(door.address).connect(code.toLowerCase());
  assert.deepEqual((await it.client.listTools()).tools.map((tool) => tool.name), ['council_ask', 'council_answer']);
  assert.match(it.client.getInstructions(), /Never write an answer in Council's name/);
  assert.deepEqual(await it.use('council_ask', { question: 'Boat or car?', background: 'Two people.' }), { text: 'Council says: Boat or car?', wrong: false });
  assert.deepEqual(asked, [{ question: 'Boat or car?', background: 'Two people.' }]);
  assert.ok(![...door.records.values()].some((r) => r.question), 'the question is not kept once it was picked up');
});

test('a long question keeps the chat waiting without an answer made up in between', async (t) => {
  let ready;
  const { door, home } = await setUp(t, { hold: 60, ask: () => new Promise((done) => { ready = () => done('The real answer'); }) });
  const it = await chat(door.address).connect((await home.code()).code);
  const first = await it.use('council_ask', { question: 'Which way?' });
  assert.match(first.text, /still working[\s\S]*council_answer[\s\S]*Do not answer in Council's name/);
  const id = first.text.match(/question_id "([^"]+)"/)[1];
  assert.match((await it.use('council_answer', { question_id: id })).text, /still working/);
  ready();
  await until(async () => (await it.use('council_answer', { question_id: id })).text === 'The real answer', 'the answer arrives');
  const stranger = keepDoor({ address: door.address, key: newKey(), pause: 20, ask: () => '' });
  t.after(() => stranger.stop());
  const other = await chat(door.address).connect((await stranger.code()).code);
  assert.match((await other.use('council_answer', { question_id: id })).text, /does not know this question/, 'nobody else can fetch it');
});

test('when Council is closed or fails, the chat is told so and told not to answer for it', async (t) => {
  const door = await doorAtHome();
  t.after(() => door.close());
  const home = keepDoor({ address: door.address, key: newKey(), pause: 20, ask: () => { throw new Error('No AI plan is connected.'); } });
  const it = await chat(door.address).connect((await home.code()).code);
  const failed = await it.use('council_ask', { question: 'Which way?' });
  assert.deepEqual([failed.wrong, /No AI plan is connected\.[\s\S]*Do not answer in Council's name/.test(failed.text)], [true, true]);
  await home.stop();
  const closed = await it.use('council_ask', { question: 'Which way now?' });
  assert.deepEqual([closed.wrong, /not open on this person's computer[\s\S]*Do not answer in Council's name/.test(closed.text)], [true, true]);
  assert.ok(![...door.records.values()].some((r) => r.question || r.answer), 'nothing that was said stays behind');
});

test('closing the door puts every connected chat out at once', async (t) => {
  const { door, home, asked } = await setUp(t);
  const it = await chat(door.address).connect((await home.code()).code);
  await home.close();
  const before = asked.length;
  await assert.rejects(it.use('council_ask', { question: 'Still there?' }));
  const again = await fetch(door.address + '/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: it.kept.tokens.refresh_token }) });
  assert.deepEqual([again.status, asked.length], [400, before]);
});

test('Council shows a code, then "connected" by itself, comes back after a restart, and closes for good', async (t) => {
  const door = await doorAtHome();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-door-'));
  const make = () => outsideDoor({ address: door.address, councilHome: home, pause: 20, ask: async () => 'Yes.' });
  let here = make();
  t.after(async () => { await here.stop(); await door.close(); fs.rmSync(home, { recursive: true, force: true }); });
  assert.deepEqual([here.view(), fs.existsSync(path.join(home, 'door.json'))], [{ state: 'off' }, false], 'nothing goes online before the press');
  const shown = await here.open();
  assert.deepEqual([shown.state, shown.address], ['waiting', door.address + '/mcp']);
  const it = await chat(door.address).connect(shown.code);
  await until(async () => (await here.look()).state === 'connected', 'it says connected without a press');

  await here.stop();
  here = make();
  here.resume();
  await until(async () => (await here.look()).state === 'connected', 'still connected after a restart');
  assert.equal((await it.use('council_ask', { question: 'Still there?' })).text, 'Yes.');

  const another = await here.open();
  assert.equal(another.state, 'waiting', 'a chat that was there before does not count as the new one');
  const late = chat(door.address);
  await late.knock();
  const pressed = Date.now();
  assert.deepEqual(await here.close(), { state: 'off' });
  assert.ok(Date.now() - pressed < 900, 'closing takes effect at once');
  assert.equal(fs.existsSync(path.join(home, 'door.json')), false);
  assert.equal((await late.typeCode(another.code)).status, 400, 'a code from before is worth nothing');
  await assert.rejects(it.use('council_ask', { question: 'And now?' }));
});

test('without its address Council says so, and tries again on the next press', async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-door-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const here = outsideDoor({ address: 'http://127.0.0.1:9', councilHome: home, pause: 20 });
  assert.deepEqual([await here.open(), fs.readdirSync(home)], [{ state: 'off', problem: true }, []]);
  assert.equal(outsideDoor({ address: '', councilHome: home }).offered, false);
});

test('only Council\'s own window on this computer can open the door, and it is not offered before there is one', async (t) => {
  const door = await doorAtHome();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-door-'));
  const start = (address) => startStandaloneWebApp({ port: 0, councilHome: home, appsHome: home, outside: { address, pause: 20, ask: async () => 'Yes.' } });
  const [without, app] = await Promise.all([start(''), start(door.address)]);
  t.after(async () => {
    await Promise.all([without, app].map(({ server }) => new Promise((down) => { server.close(down); server.closeAllConnections(); })));
    await door.close();
    fs.rmSync(home, { recursive: true, force: true });
  });
  const page = async (it) => (await fetch(it.url)).text();
  assert.match(await page(without), /door: null \}/);
  assert.match(await page(app), /door: \{"state":"off"\} \}/);
  const press = (headers) => fetch(app.url + '/api/tool', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ name: 'council_door', arguments: { do: 'open' } }) });
  assert.notEqual((await press({})).status, 200, 'without the window\'s own token');
  const said = await (await press({ 'x-council-token': app.sessionToken, origin: app.url })).json();
  assert.equal(said.result?.structuredContent?.state, 'waiting', JSON.stringify(said).slice(0, 200));
});

test('a code works once, a wrong one does not, and a sign-in cannot be taken over', async (t) => {
  const { door, home } = await setUp(t);
  const { code } = await home.code();
  const it = chat(door.address);
  await it.knock();
  const wrong = await it.typeCode('AAAA-AAAA');
  assert.deepEqual([wrong.status, /That code does not work/.test(await wrong.text())], [400, true]);
  await it.connect(code);
  assert.equal((await it.typeCode(code)).status, 400, 'used');

  const token = (fields) => fetch(door.address + '/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', redirect_uri: BACK, client_id: it.kept.client.client_id, code_verifier: it.kept.verifier, ...fields }) });
  assert.equal((await token({ code: it.kept.grant })).status, 400, 'the same sign-in twice');
  const fresh = chat(door.address);
  await fresh.knock();
  const grant = new URL((await fresh.typeCode((await home.code()).code)).headers.get('location')).searchParams.get('code');
  assert.equal((await token({ code: grant, client_id: fresh.kept.client.client_id, code_verifier: 'someone-else'.repeat(5) })).status, 400, 'without the proof');

  const mcp = (bearer) => fetch(door.address + '/mcp', { method: 'POST', headers: { authorization: `Bearer ${bearer}` }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' });
  const [text, seal] = it.kept.tokens.access_token.split('.');
  assert.deepEqual([(await mcp(`${text}.${seal}`)).status, (await mcp(`${text}x.${seal}`)).status, (await mcp(it.kept.tokens.refresh_token)).status], [200, 401, 401]);
  assert.match((await mcp('')).headers.get('www-authenticate'), /resource_metadata="[^"]+oauth-protected-resource"/);
});

test('only chats Council knows can sign people in', async () => {
  const door = createDoor({ address: 'https://council.example', secret: 'x'.repeat(32), store: { get: async () => null, set: async () => {} } });
  const register = async (uri) => (await door(new Request('https://council.example/register', { method: 'POST', body: JSON.stringify({ redirect_uris: [uri] }) }))).status;
  assert.equal(await register('https://chatgpt.com/connector_platform_oauth_redirect'), 201);
  assert.equal(await register('https://chatgpt.com/connector/oauth/abc-123'), 201);
  for (const uri of ['https://chatgpt.com.evil.example/connector/oauth/a', 'https://evil.example/?https://chatgpt.com/connector/oauth/a', 'https://chatgpt.com/connector/oauth/a/../../x']) assert.equal(await register(uri), 400, uri);
  assert.throws(() => createDoor({ address: 'https://council.example', secret: 'short', store: {} }), /secret/);
});

test('the day has a limit, and answers do not stay at the door', async (t) => {
  let ahead = 0;
  const { door, home } = await setUp(t, { perDay: 2, now: () => Date.now() + ahead });
  const it = await chat(door.address).connect((await home.code()).code);
  await it.use('council_ask', { question: 'First one' });
  await it.use('council_ask', { question: 'Second one' });
  assert.match((await it.use('council_ask', { question: 'Third one' })).text, /2 questions from outside today/);
  ahead = 11 * 60_000;
  await until(() => ![...door.records.values()].some((r) => r.answer), 'answers are gone after ten minutes');
});

test('a question from outside goes to Council\'s own members, without a project', async () => {
  const plan = { billingType: 'plan', cliAvailable: true, cliSignedIn: true, ready: true };
  process.env.COUNCIL_HOME = fs.mkdtempSync(path.join(own, 'nobody-chosen-')); // the app started above saves the members of this computer
  const shown = await askMembers({ question: 'Boat or car?', background: 'Two people.' }, { providers: { claude: plan, codex: plan }, preview: true });
  assert.match(shown, /claude/i);
  assert.match(shown, /codex/i);
  await assert.rejects(askMembers({ question: 'Boat or car?' }, { providers: {} }), /No AI plan is connected/);
});

test('questions from outside never reach a member that is paid per question', () => {
  const plan = { billingType: 'plan', cliAvailable: true, cliSignedIn: true, ready: true };
  const providers = { claude: plan, codex: plan, gemini: { billingType: 'api', apiAvailable: true, ready: true }, openrouter: { billingType: 'api', apiAvailable: true, ready: true } };
  const own = [{ provider: 'claude', model: 'claude-cli:claude-opus-5-6' }, { provider: 'openrouter', model: 'x/y' }, { provider: 'codex', model: 'codex-cli' }, { provider: 'gemini', model: 'gemini-3.8-flash' }];
  assert.deepEqual(seatsForOutside(providers, own).map((s) => s.provider), ['claude', 'codex']);
  assert.deepEqual(seatsForOutside({ openrouter: providers.openrouter }, own), []);
});
