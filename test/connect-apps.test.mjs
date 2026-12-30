import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { CONNECT_JS } from '../src/connect-page.mjs';
import { CHAT_MESSAGE, COUNCIL_SKILL_MD, appsHere, connectAndTry, connectApps, howToStart, tryApps } from '../src/setup.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { aboutMyCode } from '../src/your-work.mjs';
import { standIns } from './helpers/stand-ins.mjs';

const computer = (t, files = {}) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-pc-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(home, name)), { recursive: true });
    fs.writeFileSync(path.join(home, name), text);
  }
  return home;
};
const read = (home, name) => fs.readFileSync(path.join(home, name), 'utf8');
const states = (home) => Object.fromEntries(appsHere({ home }).map((a) => [a.id, a.state]));

test('one press connects every AI app on the computer and leaves the rest of its settings alone', (t) => {
  const home = computer(t, {
    '.claude.json': '\uFEFF' + JSON.stringify({ theme: 'dark', mcpServers: { other: { command: 'x' } }, projects: { a: 1 } }),
    '.codex/config.toml': 'model = "m"\n\n[mcp_servers.other]\ncommand = "x"\n',
    '.gemini/config/config.json': '{}',
  });
  assert.deepEqual(states(home), { claude: 'off', codex: 'off', antigravity: 'off' }, 'Cursor is not on this computer');
  const { apps, failed } = connectApps({ home });
  assert.deepEqual([apps.map((a) => a.state), failed], [['on', 'on', 'on'], []]);
  const claude = JSON.parse(read(home, '.claude.json'));
  assert.deepEqual([claude.theme, claude.projects, claude.mcpServers.other, claude.mcpServers.council], ['dark', { a: 1 }, { command: 'x' }, howToStart()]);
  assert.match(read(home, '.codex/config.toml'), /^model = "m"\n\n\[mcp_servers\.other\]\ncommand = "x"\n\n\[mcp_servers\.council\]\ncommand = "node"\nargs = \["[^"]+server\.mjs"\]\n$/);
  for (const skill of ['.claude/skills', '.agents/skills', '.gemini/config/skills']) assert.equal(read(home, skill + '/council/SKILL.md'), COUNCIL_SKILL_MD, skill);
  assert.equal(fs.existsSync(path.join(home, '.cursor')), false, 'an app that is not there gets nothing');
  assert.deepEqual(fs.readdirSync(home).filter((f) => f.includes('council-new')), [], 'nothing is left lying around');
  assert.match(read(home, '.claude.json.bak'), /"theme":"dark"/, 'what was there is kept beside it');

  const before = fs.statSync(path.join(home, '.claude.json')).mtimeMs;
  connectApps({ home });
  assert.equal(fs.statSync(path.join(home, '.claude.json')).mtimeMs, before, 'a second press changes nothing');
});

test('an app that lost Council, or has an old /council, says so and is put right', (t) => {
  const home = computer(t, {
    '.codex/config.toml': '[mcp_servers.council]\ncommand = "node"\nargs = [\n  "C:/gone/server.mjs",\n]\nstartup_timeout_sec = 30\n\n[mcp_servers.council.tools.council_ask]\napproval_mode = "approve"\n\n[tui]\nx = 1\n',
    '.cursor/mcp.json': '{}',
  });
  assert.deepEqual(states(home), { codex: 'old', cursor: 'off' });
  connectApps({ home });
  assert.deepEqual(states(home), { codex: 'on', cursor: 'on' });
  const toml = read(home, '.codex/config.toml');
  assert.doesNotMatch(toml, /gone/);
  assert.equal(toml.split('[mcp_servers.council]').length, 2);
  for (const kept of ['startup_timeout_sec = 30', '[mcp_servers.council.tools.council_ask]', 'approval_mode = "approve"', '[tui]\nx = 1']) assert.ok(toml.includes(kept), kept);

  fs.writeFileSync(path.join(home, '.agents/skills/council/SKILL.md'), 'an older one');
  assert.equal(states(home).codex, 'old');
  assert.equal(connectApps({ home }).apps[0].state, 'on');

  // Another copy of Council that works is left as it is
  fs.writeFileSync(path.join(home, 'server.mjs'), '');
  const other = { mcpServers: { council: { command: 'node', args: [path.join(home, 'server.mjs')] } } };
  fs.writeFileSync(path.join(home, '.cursor/mcp.json'), JSON.stringify(other));
  fs.writeFileSync(path.join(home, '.cursor/skills/council/SKILL.md'), 'its own');
  connectApps({ home });
  assert.deepEqual([states(home).cursor, JSON.parse(read(home, '.cursor/mcp.json')), read(home, '.cursor/skills/council/SKILL.md')], ['on', other, 'its own']);
});

test('settings that cannot be read are never written over, and the other apps still get connected', (t) => {
  const home = computer(t, { '.claude.json': '{ "half": ', '.cursor/mcp.json': '{}' });
  assert.equal(states(home).claude, 'unreadable');
  const { apps, failed } = connectApps({ home });
  assert.deepEqual([failed.map((f) => f.id), apps.map((a) => a.state), read(home, '.claude.json')], [['claude'], ['unreadable', 'on'], '{ "half": ']);
});

test('the installed app starts Council by itself, so nobody needs Node', () => {
  const start = howToStart({ electron: '35', exe: 'C:\\Apps\\Council.exe' });
  assert.deepEqual([start.command, start.env], ['C:/Apps/Council.exe', { ELECTRON_RUN_AS_NODE: '1' }]);
  assert.equal(howToStart({ electron: '' }).command, 'node');
});

/** A stand-in for Council that an app could have listed: it answers with the tools it is given, or does something worse. */
const listed = (home, name, does) => {
  const file = path.join(home, name + '.mjs');
  const answers = (tools) => `import readline from 'node:readline';
readline.createInterface({ input: process.stdin }).on('line', (line) => {
  const { id, method, params } = JSON.parse(line);
  const result = method === 'initialize' ? { protocolVersion: params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'x', version: process.env.MARK || '1' } }
    : { tools: ${JSON.stringify(tools)}.filter(() => !process.env.EMPTY).map((name) => ({ name, inputSchema: { type: 'object' } })) };
  if (id !== undefined) console.log(JSON.stringify({ jsonrpc: '2.0', id, result }));
});`;
  fs.writeFileSync(file, Array.isArray(does) ? answers(does) : does);
  return file.replaceAll('\\', '/');
};
const withSkills = (home, ...folders) => folders.forEach((f) => {
  fs.mkdirSync(path.join(home, f, 'council'), { recursive: true });
  fs.writeFileSync(path.join(home, f, 'council/SKILL.md'), COUNCIL_SKILL_MD);
});

test('an app counts as connected only after Council, started its way, has answered', async (t) => {
  const home = computer(t, { '.claude.json': '{}', '.cursor/mcp.json': '{}', '.gemini/config/x': '', '.codex/x': '' });
  withSkills(home, '.claude/skills', '.cursor/skills', '.gemini/config/skills', '.agents/skills');
  const list = (file, council) => fs.writeFileSync(path.join(home, file), JSON.stringify({ mcpServers: { council } }));
  const good = listed(home, 'good', ['council_ask']);
  const tried = async (wait) => Object.fromEntries((await tryApps({ home, wait })).map((a) => [a.id, a.why || a.state]));

  list('.claude.json', { command: 'node', args: [good] });
  list('.cursor/mcp.json', { command: 'no-such-program-here', args: [good] });
  list('.gemini/config/mcp_config.json', { command: 'node', args: [listed(home, 'stops', 'process.exit(1)')] });
  fs.writeFileSync(path.join(home, '.codex/config.toml'), `[mcp_servers.council]\ncommand = 'node'\nargs = [\n  "${listed(home, 'other', ['weather'])}",\n]\n`);
  assert.deepEqual(states(home), { claude: 'on', cursor: 'on', antigravity: 'on', codex: 'on' }, 'their settings all look fine');
  assert.deepEqual(await tried(), { claude: 'works', cursor: 'missing', antigravity: 'stopped', codex: 'other' });

  // Started exactly as listed: switched off, and with the settings that go along
  list('.claude.json', { command: 'node', args: [good], disabled: true });
  list('.cursor/mcp.json', { command: 'node', args: [good], env: { EMPTY: '1' } });
  list('.gemini/config/mcp_config.json', { command: 'node', args: [listed(home, 'silent', 'setInterval(() => {}, 1000)')] });
  fs.writeFileSync(path.join(home, '.codex/config.toml'), `[mcp_servers.council]\ncommand = "node"\nargs = ["${good}"]\n\n[mcp_servers.council.env]\nEMPTY = "1"\n`);
  assert.deepEqual(await tried(5000), { claude: 'off', cursor: 'other', antigravity: 'slow', codex: 'other' });
});

test('one press repairs an app where Council does not start, and keeps what someone added', async (t) => {
  const home = computer(t, {
    '.cursor/mcp.json': JSON.stringify({ mcpServers: { council: { command: 'no-such-program-here', args: ['x'], cwd: '/gone', disabled: true, env: { MY_KEY: 'mine' }, alwaysAllow: ['council_ask'] } } }),
    '.codex/config.toml': '[mcp_servers.council]\ncommand = "no-such-program-here"\nargs = ["x"]\nenabled = false\nenv = { MY_KEY = "mine" }\nstartup_timeout_sec = 30\n\n[tui]\nx = 1\n',
  });
  withSkills(home, '.cursor/skills', '.agents/skills');
  const { apps, failed } = await connectAndTry({ home });
  assert.deepEqual([apps.map((a) => [a.id, a.state]), failed], [[['codex', 'works'], ['cursor', 'works']], []], 'the real Council answered in both');
  const { command, args } = howToStart({ exact: true });
  assert.deepEqual([command, path.isAbsolute(command)], [process.execPath.replaceAll('\\', '/'), true], 'not a name that has to be found first');
  assert.deepEqual(JSON.parse(read(home, '.cursor/mcp.json')).mcpServers.council, { alwaysAllow: ['council_ask'], command, args, env: { MY_KEY: 'mine' } });
  assert.equal(read(home, '.codex/config.toml'), `[mcp_servers.council]\ncommand = "${command}"\nargs = ["${args[0]}"]\nenv = { MY_KEY = "mine" }\nstartup_timeout_sec = 30\n\n[tui]\nx = 1\n`);
});

test('the screen says Checking before it says Connected, and what is wrong comes with a button', async () => {
  const parts = {};
  const node = () => ({ classList: { set: new Set(), toggle(name, on) { this.set[on ? 'add' : 'delete'](name); } }, dataset: {}, kids: [], append(...k) { this.kids.push(...k); }, replaceChildren(...k) { this.kids = k; }, showModal() {}, addEventListener() {}, focus() { this.focused = true; }, querySelector: () => null });
  const answers = [];
  const page = vm.createContext({
    standaloneCfg: { apps: [{ id: 'claude', name: 'Claude Code', state: 'on' }, { id: 'codex', name: 'Codex', state: 'on' }] },
    document: { getElementById: (id) => (parts[id] ??= node()), createElement: node, querySelectorAll: () => [], querySelector: () => null },
    say: (dev, plain) => plain, closeGuideDialog() {}, setToast() {}, callMcpTool: (name) => new Promise((done) => answers.push([name, done])),
  });
  vm.runInContext(CONNECT_JS, page);
  page.drawConnectKey = () => {}; // the space for a key has its own tests
  const shown = () => [parts.connectApps.kids.map((box) => box.kids[1].textContent), parts.connectSays.textContent, parts.connectAllBtn.classList.set.has('hidden') ? '' : parts.connectAllBtn.textContent];
  const answer = async (apps) => { answers.shift()[1](apps && { ok: true, result: { structuredContent: { apps, failed: [] } } }); await new Promise(setImmediate); };
  const [claude, codex] = [{ id: 'claude', name: 'Claude Code', state: 'works' }, { id: 'codex', name: 'Codex', state: 'works' }];

  parts.connectPill.onclick();
  assert.deepEqual(shown(), [['Checking…', 'Checking…'], 'Starting Council the way each app does…', '']);
  assert.equal(answers[0][0], 'council_try_apps');
  await answer([claude, { ...codex, state: 'silent', why: 'missing' }]);
  assert.deepEqual(shown(), [['Connected', 'Does not start'], 'Codex: the program that starts it is missing.', 'Fix Codex']);
  assert.deepEqual([parts.connectPill.textContent, parts.connectAllBtn.focused], ['Fix /council', true]);

  parts.connectAllBtn.onclick();
  assert.equal(answers[0][0], 'council_connect_apps');
  await answer([claude, codex]);
  assert.deepEqual(shown(), [['Connected', 'Connected'], 'Done, Council answered. An app that is open now needs a restart before /council works there.', '']);

  parts.connectPill.onclick();
  await answer(null);
  assert.deepEqual(shown()[0], ['Set up, not tested yet', 'Set up, not tested yet'], 'a test that did not run proves nothing');
  parts.connectPill.onclick();
  await answer([claude, codex]);
  assert.match(shown()[1], /open before the last update needs a restart first/);
});

test('ChatGPT is connected by following one button, which is always the next step', async () => {
  const parts = {};
  const node = () => ({ classList: { set: new Set(), toggle(name, on) { this.set[on ? 'add' : 'delete'](name); } }, dataset: {}, append() {}, replaceChildren() {}, showModal() { this.open = true; }, addEventListener() {}, focus() {}, querySelector: () => null });
  const did = [];
  const ticks = [];
  let door = { state: 'off' };
  let allowed = true;
  const page = vm.createContext({
    standaloneCfg: { apps: [{ id: 'codex', name: 'Codex', state: 'off' }], door },
    document: { getElementById: (id) => (parts[id] ??= node()), createElement: node, querySelectorAll: () => [], querySelector: () => null },
    window: { open: (url) => (did.push(url), allowed ? {} : null) }, navigator: { clipboard: { writeText: async (text) => { did.push(text); } } },
    setTimeout: (go) => ticks.push(go), clearTimeout() {},
    say: (dev, plain) => plain, closeGuideDialog() {}, setToast() {},
    callMcpTool: async (name, { do: what }) => {
      if (what === 'open') door = { state: 'waiting', address: 'https://council.example/mcp', code: 'ABCD-2345' };
      if (what === 'close') door = { state: 'off' };
      return door && { ok: true, result: { structuredContent: door } };
    },
  });
  vm.runInContext(CONNECT_JS, page);
  page.drawConnectKey = () => {};
  const settle = () => new Promise(setImmediate);
  const orange = () => ['connectAllBtn', 'gptBtn', 'connectCopyBtn'].filter((id) => parts[id].classList.set.has('primary')).map((id) => parts[id].textContent);
  const press = async () => { did.length = 0; parts.gptBtn.onclick(); await settle(); return did; };

  parts.connectBtn.onclick();
  await settle();
  assert.deepEqual([parts.gptBtn.textContent, orange()], ['Connect ChatGPT', ['Connect Codex']]);
  allowed = false;
  assert.deepEqual(await press(), ['https://council.example/mcp', 'https://chatgpt.com/plugins'], 'the address is copied and the right page opens');
  assert.deepEqual(orange(), ['Open ChatGPT'], 'when the browser stops that, one more press does it');
  allowed = true;
  await press();
  assert.deepEqual([parts.gptCode.textContent, orange()], ['ABCD-2345', ['Copy the code']]);
  assert.deepEqual(await press(), ['ABCD-2345']);
  door = { state: 'connected' };
  ticks.pop()();
  await settle();
  assert.match(parts.gptSays.textContent, /^Connected/);
  assert.deepEqual([parts.gptBtn.textContent, parts.gptCode.textContent, orange()], ['Open ChatGPT', '', ['Connect Codex']], 'it changes by itself');
  parts.gptAlsoBtn.onclick();
  await settle();
  assert.deepEqual([parts.gptBtn.textContent, /^Disconnected/.test(parts.gptSays.textContent)], ['Connect ChatGPT', true]);
});

test('only a press in the window on this computer can change other apps', async (t) => {
  const home = computer(t, { '.cursor/mcp.json': '{}' });
  const app = await startStandaloneWebApp({ port: 0, councilHome: path.join(home, 'council'), standIns: standIns({}).options, appsHome: home });
  t.after(() => app.server.close());
  const page = await (await fetch(app.url)).text();
  assert.equal(page.match(/ apps: (.*?), app: /)?.[1], '[{"id":"cursor","name":"Cursor","state":"off"}]');
  const token = page.match(/__COUNCIL_STANDALONE__ = \{ token: "(\w+)"/)[1];
  const call = (headers, name = 'council_connect_apps') => fetch(app.url + '/api/tool', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ name, args: {} }) });
  assert.equal((await call({}, 'council_try_apps')).ok, false);
  assert.equal((await call({})).ok, false, 'a page without the token gets nowhere');
  assert.equal(states(home).cursor, 'off');
  const res = await call({ 'x-council-token': token });
  assert.deepEqual((await res.json()).result?.structuredContent?.apps, [{ id: 'cursor', name: 'Cursor', state: 'works' }]);
  const tools = fs.readFileSync(new URL('../src/server.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(tools, /council_(?:connect|try)_apps/, 'a model cannot call them');
});

test('the message for other chats forbids playing Council, and its answer comes back as a question to check', () => {
  assert.match(CHAT_MESSAGE, /tools you really have/);
  assert.match(CHAT_MESSAGE, /Never act as Council/);
  for (const line of ['QUESTION:', 'NEXT STEP:', 'WHY:', 'NOT CHECKED:', 'WHAT WOULD CHANGE MY MIND:']) assert.ok(CHAT_MESSAGE.includes('\n' + line), line);
  const from = CONNECT_JS.indexOf('function isBroughtIn'), to = CONNECT_JS.indexOf("document.getElementById('northStar')");
  const [bring, isBroughtIn] = vm.runInNewContext(CONNECT_JS.slice(from, to) + '; [fromAnotherApp, isBroughtIn]');
  const answer = '**Not connected to Council. This is one opinion, mine.**\r\n\r\nQUESTION: Raise prices?\r\nNEXT STEP: Try one product first.\r\nWHY: It is easy to undo.\r\nNOT CHECKED: Your costs.\r\nWHAT WOULD CHANGE MY MIND: Regulars leaving.';
  const asked = bring(answer);
  assert.match(asked, /^Another AI app gave me the answer below\. Which parts/);
  assert.match(asked, /QUESTION: Raise prices\?\nNEXT STEP: Try one product first\./);
  assert.doesNotMatch(asked, /Not connected/);
  assert.deepEqual([isBroughtIn(asked), isBroughtIn('Raise prices?')], [true, false], 'the button for the whole Council is the next step for it');
  assert.deepEqual([aboutMyCode(asked), aboutMyCode(bring(answer.replace('Raise prices?', 'Is my login code safe?')))], [false, true], 'only a question about code takes code along');
  assert.equal(bring('Why am I not connected to Council?'), '', 'an ordinary question stays as it was typed');
  assert.equal(bring(CHAT_MESSAGE), '', 'the message itself is not an answer');
  const html = renderInteractiveFlightCard();
  assert.ok(html.includes(JSON.stringify(CHAT_MESSAGE)), 'the button copies exactly this message');
  assert.match(html, /<button id="connectPill" type="button" class="app-pill hidden">/);
});
