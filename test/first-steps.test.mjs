// What a new person meets first: the setup in the terminal, the folder it starts in, and an answer without a panel.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-first-'));
process.env.COUNCIL_HOME = home;
delete process.env.COUNCIL_ALLOWED_WORKSPACES;
const { addTrustedWorkspace, detectHostIde, findTable, hostLeads, resolveAskPreflight, resolveAuthorizedWorkspace } = await import('../src/workspace.mjs');
const { askWhoIsSignedIn } = await import('../src/sign-in.mjs');
const { setupWords } = await import('../src/setup.mjs');
const { chatGuide } = await import('../src/how-to.mjs');
const { FLOW_JS } = await import('../src/flow-page.mjs');
const { renderInteractiveFlightCard } = await import('../src/card-ui.mjs');
const { forTheChat, renderCompactCard } = await import('../src/synthesizer.mjs');
const own = fs.realpathSync.native(path.resolve(import.meta.dirname, '..'));
const inFolder = (dir, run) => {
  const before = process.cwd();
  process.chdir(dir);
  try { return run(); } finally { process.chdir(before); }
};
test.after(() => fs.rmSync(home, { recursive: true, force: true }));

test("Council's own folder is never someone's project by itself, only once they add it", () => {
  inFolder(own, () => {
    assert.equal(resolveAuthorizedWorkspace('', null, { councilHome: home }), '__general__');
    assert.equal(inFolder(path.join(own, 'src'), () => resolveAuthorizedWorkspace('', null, { councilHome: home })), '__general__', 'nor a folder inside it');
    assert.throws(() => resolveAuthorizedWorkspace(own, null, { councilHome: home }), /has not been added/);
    const theirs = fs.mkdtempSync(path.join(home, 'shop-'));
    addTrustedWorkspace(theirs, home);
    assert.equal(path.basename(resolveAuthorizedWorkspace('', null, { councilHome: home })), path.basename(theirs), 'their own project comes first');
    addTrustedWorkspace(own, home);
    assert.equal(resolveAuthorizedWorkspace('', null, { councilHome: home }).toLowerCase(), own.toLowerCase(), 'who works on Council can add it, and then starts in it');
  });
});

test('the setup ticks only an AI that can answer', () => {
  const plan = { ready: true, cliAvailable: true, billingType: 'plan' };
  const text = setupWords({
    providers: { claude: { ...plan, cliSignedIn: false }, codex: { ...plan, cliSignedIn: true }, gemini: {}, openrouter: {} },
    apps: [{ id: 'codex', name: 'Codex', state: 'works' }, { id: 'cursor', name: 'Cursor', state: 'broken', why: 'no answer' }],
  });
  assert.match(text, /○ Claude +installed, not signed in yet/);
  assert.match(text, /✓ Codex +ready, on your plan/);
  assert.match(text, /○ Antigravity +not found on this computer/);
  assert.doesNotMatch(text, /OpenRouter|API_KEY|cursor-agent/, 'what they do not have is not their problem now');
  assert.match(text, /✓ Codex +connected/);
  assert.match(text, /✗ Cursor +Council does not start there/);
  assert.equal(text.match(/^Next: /gm).length, 1);
  assert.match(text, /Next: +npm run app\nThat opens Council\.\n/);
  const nobody = setupWords({ providers: { claude: { ...plan, cliSignedIn: false } } });
  assert.doesNotMatch(nobody, /✓/);
  assert.match(nobody, /where you sign in to one of them/);
  assert.match(setupWords({ providers: { claude: { ...plan, cliSignedIn: true, cooldownUntil: '5 PM' } } }), /○ Claude +signed in, at its limit until 5 PM/);
  assert.match(setupWords({ providers: { openrouter: { ready: true, billingType: 'api' } } }), /✓ OpenRouter +ready, with your key\. Each question costs/);
});

test('the setup asks each app itself who is signed in, and never opens a sign-in', async () => {
  const pretend = path.join(home, 'pretend.mjs');
  const log = path.join(home, 'asked.txt');
  fs.writeFileSync(pretend, "import fs from 'node:fs'; const [id, log, ...asked] = process.argv.slice(2); fs.appendFileSync(log, id + ' ' + asked.join(' ') + '\\n'); if (id === 'claude') console.log('Not logged in'); process.exit(id === 'gemini' ? 0 : 1);");
  const said = {};
  await askWhoIsSignedIn({ find: (id) => ({ exe: process.execPath, before: [pretend, id, log] }), signedIn: (id, yes) => { said[id] = yes; } });
  assert.deepEqual(said, { claude: false, gemini: true }, 'an app that does not know the question said nothing about it');
  assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n').sort(), ['claude auth status', 'codex login status', 'gemini login --status']);
});

test('the AI app Council is called from leads, whoever was chosen before, and nobody is added for it', () => {
  const chosen = [{ provider: 'codex', model: 'a' }, { provider: 'claude', model: 'b' }, { provider: 'claude', model: 'c' }];
  assert.deepEqual(hostLeads(chosen, 'claude').map((s) => s.model), ['b', 'a', 'c']);
  assert.equal(chosen[0].model, 'a', 'their own choice stays as it is');
  assert.deepEqual(hostLeads(chosen, 'gemini'), chosen);
  assert.deepEqual(hostLeads(chosen, null), chosen);
  const plan = { ready: true, cliAvailable: true, cliSignedIn: true, billingType: 'plan' };
  const providers = { claude: plan, codex: plan, gemini: plan };
  for (const hostProvider of ['claude', 'codex', 'gemini']) {
    assert.equal(resolveAskPreflight({ state: {}, providers, hostProvider }).activeSeats[0].provider, hostProvider);
    assert.equal(findTable(providers, { hostProvider }).seats[0].provider, hostProvider, 'also the first time');
  }
  assert.equal(detectHostIde({ name: 'claude-code' }, { ANTIGRAVITY_LS_ADDRESS: 'x' }).provider, 'claude', "in another app's terminal it is still Claude Code");
  assert.equal(detectHostIde(null, { ANTIGRAVITY_LS_ADDRESS: 'x' }).provider, 'gemini');
  assert.match(forTheChat('r-1'), /you are the Lead here.*never decide which member was right/s);
});

test('the Lead in a chat knows Council, and on a first visit offers a question instead of asking it', () => {
  const first = chatGuide({ first: true }), later = chatGuide();
  for (const text of [first, later]) assert.match(text, /You are the Lead[\s\S]*Never make up a feature[\s\S]*# GUIDE/);
  assert.match(first, /THEIR FIRST TIME[\s\S]*wait for a yes/);
  assert.doesNotMatch(later, /THEIR FIRST TIME/);
});

test('the sidebar introduces itself once, and after that goes on from what the chat is about', () => {
  const from = FLOW_JS.indexOf('function besideChat() {'), code = FLOW_JS.slice(from, FLOW_JS.indexOf('\n}\n', from) + 3);
  const says = (state, inEditor = true) => new Function('state', 'inEditor', code + 'return besideChat()')({ seats: [], ...state }, inEditor);
  const host = { hostIde: { provider: 'claude' }, firstVisit: true }, goes = 'Members see what you write here, not the chat.';
  assert.match(says({ ...host, seats: [{ provider: 'claude' }] }), /^Keep talking with Claude in your chat\. It is your Lead here too\. When something matters/);
  assert.match(says({ ...host, seats: [{ provider: 'codex' }] }), /^Your chat goes on as before\./, 'it is not called the Lead while another one stands there as Lead');
  assert.equal(says({ hostIde: host.hostIde }), goes, 'nobody who knows Council gets the introduction');
  assert.equal(says({ chatNow: { what: 'The till prints receipts.', decided: 'Euros only' } }), 'In your chat: The till prints receipts. Decided: Euros only. ' + goes);
  assert.equal(says({ chatNow: { what: 'x' } }, false), '', "Council's own window is not beside a chat");
});

test('the sidebar fills the editor where that is allowed, and opens the window with the same answer where it is not', async () => {
  const code = FLOW_JS.slice(FLOW_JS.indexOf('const panelIsFull = '), FLOW_JS.indexOf('async function openSetUp()'));
  const panel = (hostContext, answer = { ok: true, result: { mode: 'fullscreen' } }) => {
    const did = [], button = { setAttribute() {}, removeAttribute() {}, getAttribute: () => null }, state = { review: { runId: 'r-1', question: 'Euros?', doFirst: 'Show euros' } };
    const api = new Function('hostContext', 'hostCapabilities', 'state', 'askHost', 'callMcpTool', 'flowEl', 'tellEditor', 'setToast', 'inEditor', 'isIdle', 'consensus', code + 'toldChat = ""; return { growPanel, goBeside, drawPanelSize, tellChat }')(
      hostContext, { updateModelContext: {} }, state, async (method, params) => { did.push([method, params]); return answer; }, async (name, args) => { did.push([name, args]); return { ok: true }; }, () => button, () => {}, () => {}, true, () => true, () => false);
    return { ...api, did, button, hostContext, state };
  };
  const can = panel({ displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] });
  can.drawPanelSize();
  assert.equal(can.button.title, 'More room');
  await can.growPanel();
  assert.deepEqual(can.did, [['ui/request-display-mode', { mode: 'fullscreen' }]]);
  assert.equal(can.button.title, 'Back into the chat');
  const both = { displayMode: 'inline', availableDisplayModes: ['inline', 'fullscreen'] };
  const fresh = panel({ ...both });
  await fresh.goBeside(Date.now());
  await fresh.growPanel(); // back into the chat, by hand
  await fresh.goBeside(Date.now());
  assert.deepEqual(fresh.did.map(([, p]) => p.mode), ['fullscreen', 'inline'], 'it goes beside the chat by itself once, and never against the person');
  for (const [context, at] of [[both, Date.now() - 60000], [both, undefined], [{ displayMode: 'inline', availableDisplayModes: ['inline'] }, Date.now()]]) {
    const stays = panel({ ...context });
    await stays.goBeside(at);
    assert.deepEqual(stays.did, [], 'an old chat, another app, or no place for it: nothing moves');
  }
  const refused = panel({ ...both }, { ok: true, result: { mode: 'inline' } });
  await refused.goBeside(Date.now());
  assert.equal(refused.button.title, 'More room', 'a no leaves it in the chat, with the button still there');
  const cannot = panel({});
  cannot.drawPanelSize();
  assert.equal(cannot.button.title, 'Open in its own window');
  await cannot.growPanel();
  assert.deepEqual(cannot.did, [['council_open_table', { window: true, setup: true, run_id: 'r-1' }]]);
  cannot.did.length = 0;
  cannot.tellChat(); cannot.tellChat();
  assert.equal(cannot.did.length, 1, 'the chat hears of an answer once');
  assert.match(cannot.did[0][1].content[0].text, /Question: Euros\?\nNext step: Show euros/);
});

test('someone who asked for the setup in the sidebar is not asked again in the window', async () => {
  const part = (from, to) => FLOW_JS.slice(FLOW_JS.indexOf(from), FLOW_JS.indexOf(to));
  const panel = (answers) => {
    const did = [], seen = [];
    const api = new Function('callMcpTool', 'chooseChair', 'seen', part("let setsUp = ''", 'const panelIsFull = ') + part('async function openSetUp() {', '/** The panel has no left menu') + 'const renderAll = () => seen.push(panelSetUp()[0]); return { openSetUp, panelSetUp }')(
      async (name, args) => { did.push([name, args]); return answers; }, () => did.push('the picker'), seen);
    return { ...api, did, seen };
  };
  const ok = panel({ ok: true, result: {} });
  assert.equal(ok.panelSetUp()[2][0][0], 'Set up my Council');
  await ok.openSetUp();
  assert.deepEqual(ok.did, [['council_open_table', { window: true, setup: true }]]);
  assert.match(ok.seen[0], /^Opening Council/, 'it shows at once that something happens');
  assert.match(ok.seen[1], /^Go on in the window/);
  const no = panel({ ok: false });
  await no.openSetUp();
  assert.equal(no.did[1], 'the picker', 'an editor somewhere else cannot open a window');
  assert.equal(no.panelSetUp()[2][0][0], 'Set up my Council');

  const page = renderInteractiveFlightCard({}, {}), from = page.indexOf('if (standaloneCfg && /[?&]setup=1'), code = page.slice(from, page.indexOf('\n}\n', from) + 3);
  const opens = (search, unset = true) => {
    const did = [];
    new Function('standaloneCfg', 'location', 'history', 'tableUnset', 'setMyTable', code)({}, { search, pathname: '/' }, { replaceState: (a, b, url) => did.push(url) }, () => unset, () => did.push('looks'));
    return did;
  };
  assert.deepEqual(opens('?lead=claude&setup=1'), ['/?lead=claude', 'looks']);
  assert.deepEqual(opens('?setup=1&run=r-1'), ['/?run=r-1', 'looks']);
  assert.deepEqual(opens('?lead=claude&setup=1', false), ['/?lead=claude'], 'a Council that is there stays as it is');
  assert.deepEqual(opens('?lead=claude'), []);
});

test('an answer in a terminal leads with the next step, and keeps commands out of it', () => {
  const results = ['Claude', 'Codex'].map((seatLabel) => ({ seatLabel, provider: seatLabel.toLowerCase(), model: seatLabel.toLowerCase() + '-cli', parsed: { verdict: 'It works', case_against: 'Visitors may expect dollars' } }));
  const card = (over = {}) => renderCompactCard({
    runId: 'r-1', results, failures: [], manifest: { estimatedTokens: 1200 }, totalDurationMs: 12_400, judgeModel: 'Claude (claude-cli)',
    synthesis: { do_first: 'Show euros', conflicts: [], agree: [], missing_context: [], only_one: [{ reviewer: 'Codex', severity: 'high', point: 'No paper in the till', checkNote: 'Not checked' }, { reviewer: 'Claude', severity: 'low', point: 'Midnight orders', checkNote: 'Not checked' }], ...over },
  });
  const text = card();
  assert.equal(text.split('\n')[2], '**Next step:** Show euros');
  const order = ['Next step', 'What could be wrong', 'Only one member saw this', 'What each one said'].map((w) => text.indexOf(w));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.ok(order[0] > 0);
  assert.match(text, /\*\*Codex\*\*: No paper in the till \*\(serious\)\*/);
  assert.equal(text.match(/checked/gi).length, 1, 'said once, not beside every point');
  assert.doesNotMatch(text, /council_|<!--|deterministic|claude-cli/);
  assert.match(text, /Claude \(model unconfirmed\)/);
  assert.match(card({ only_one: [{ reviewer: 'Codex', point: 'a', checkNote: 'Found at x.mjs:1' }, { reviewer: 'Codex', point: 'b', checkNote: 'Not checked' }] }), /b \*\[Not checked\]\*/, 'where they differ, each says its own');
  assert.match(forTheChat('r-1'), /council_direct with run_id "r-1"/);
});
