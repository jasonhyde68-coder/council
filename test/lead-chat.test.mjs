import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { addToChat, changeYou, chatText, loadChats, loadWants, loadYou, talkToLead, WANTS_HEAD, wantsText } from '../src/lead-chat.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { buildWorkPrompt } from '../src/do-work.mjs';
import { leadSeat } from '../src/how-to.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { git } from './helpers/work-project.mjs';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-lead-chat-')));
Object.assign(process.env, { COUNCIL_HOME: path.join(own, 'home'), COUNCIL_RUNS_DIR: path.join(own, 'runs') });
after(() => fs.rmSync(own, { recursive: true, force: true }));

const seat = { provider: 'claude', model: 'claude-cli', name: 'Claude' };
/** One message to a made-up Lead. Returns what came back, and what was sent. */
async function say(question, given, more = {}) {
  let sent = '';
  const out = await talkToLead({ question, seat, repoPath: own, callers: { claude: async (...a) => { sent = JSON.stringify(a); return { parsed: { answer: 'No.', next: '', ...given }, usage: {} }; } }, ...more });
  return { ...out, sent };
}

test('the Lead sits where its card says, with the model on the card', () => {
  const ready = { ready: true, cliAvailable: true, cliSignedIn: true };
  const seats = [{ provider: 'claude', model: 'claude-cli:claude-opus-5-6', reasoningEffort: 'high' }, { provider: 'codex', model: 'codex-cli' }];
  const lead = leadSeat({ seats, providers: { claude: ready, codex: ready } });
  assert.deepEqual([lead.model, lead.reasoningEffort, lead.chair, lead.name], ['claude-cli:claude-opus-5-6', 'high', 0, 'Claude']);
  assert.equal(leadSeat({ seats, providers: { claude: { ...ready, ready: false, cliSignedIn: false }, codex: ready } }).provider, 'codex');
  assert.equal(leadSeat({ seats: [], providers: {} }), null);
});

test('it leads, challenges and guides, and sees the chat, what is open and nothing else', async () => {
  const { turn, sent } = await say('Second shop?', { answer: 'Not yet.\n\n\n\nTest it first.', next: ' Book  a stall ', council: { ask: 'Lease now or test first?', why: 'hard to undo' } }, {
    turns: [{ ask: 'We bake bread', answer: 'Good margins.', next: '' }, { runId: 'r', ask: 'Rent?', step: 'Wait' }], standing: ['A goal they set: open in spring'],
  });
  assert.deepEqual([turn.answer, turn.next, turn.by, turn.provider, turn.council], ['Not yet.\n\nTest it first.', 'Book a stall', 'Claude', 'claude', { ask: 'Lease now or test first?', why: 'hard to undo' }]);
  for (const part of ['They: We bake bread', 'The Council answered', 'open in spring', 'Second shop?', 'take a position', 'Never agree just to be agreeable']) assert.ok(sent.includes(part), part);
  await assert.rejects(say('Hi', { answer: '' }), /could not answer/);
  await assert.rejects(say('my key sk-ant-api03-' + 'a1B2'.repeat(24), {}), /secret/);
});

test('an idea someone moved on from is kept until it is settled, and a forgetful answer loses nothing', async () => {
  const open = [{ what: 'Let regulars pay for a coffee for a stranger', by: 'them' }, { what: 'Check how long gift cards stay valid by law', by: 'lead' }];
  const kept = await say('What about tea?', {}, { turns: [{ ask: 'a', answer: 'b' }], open });
  assert.deepEqual(kept.open, open);
  assert.match(kept.sent, /1\. \(their idea\) Let regulars[^]*2\. \(you raised it\) Check how long/);
  const more = await say('What about tea?', { next: 'Order one kilo of green tea', settled: [2, 9, 'x'], open: [
    { what: 'A tea tasting on the first Sunday of the month', by: 'them' }, { what: 'Order one kilo of green tea', by: 'you' }, { what: 'Regulars could pay a coffee for a stranger', by: 'them' }, { what: 'Paint the shop front dark blue', by: 'them' }, { what: '' }, null,
  ] }, { turns: [{ ask: 'a', answer: 'b' }], open, dropped: ['paint the shop front dark blue'] });
  assert.deepEqual(more.open.map((o) => o.what), [open[0].what, 'A tea tasting on the first Sunday of the month'], 'not the next step, not twice, and not what they took off the list');
});

test('what the project has to be is kept in their own words, and only their own words', async () => {
  const said = 'Fine, but it has to feel like a neighbourhood shop, never a chain. Add tea?';
  const { wants } = await say(said, { wants: ['it has to feel like a neighbourhood shop, never a chain', 'The shop must maximise revenue', 'chain'], took_back: [2] }, { wants: [{ what: 'open seven days a week' }, { what: 'no online orders at all' }] });
  assert.deepEqual(wants, { said: ['it has to feel like a neighbourhood shop, never a chain'], gone: ['no online orders at all'] });
  const councilHome = path.join(own, 'wants');
  const add = (w) => addToChat({ repo: own, councilHome, turn: { ask: 'q', answer: 'a' }, wants: w });
  add({ said: ['no online orders at all'], gone: [] });
  add(wants);
  add({ said: wants.said, gone: [] });
  add(null);
  assert.deepEqual(loadWants(own, councilHome).map((w) => w.what), wants.said, 'once, and the one they took back is gone');
  assert.equal(loadChats(own, councilHome).length, 4);

  const text = wantsText(loadWants(own, councilHome));
  assert.ok(text.startsWith(WANTS_HEAD) && renderInteractiveFlightCard().includes(`'${WANTS_HEAD}\\n'`), 'the page words it the same way');
  assert.match(buildWorkPrompt({ question: 'q', synthesis: { do_first: 'Add tea' } }, [], { wants: wants.said }), /WHAT THE OWNER WANTS THIS PROJECT TO BE[^]*never a chain/);
  assert.doesNotMatch(buildWorkPrompt({ question: 'q', synthesis: { do_first: 'Add tea' } }), /WHAT THE OWNER WANTS/);
});

test('notes on how someone works: few, removable, and a removed one stays away', async () => {
  const { you, sent } = await say('ok', { about_them: ['Reads the first two lines and moves on', 'sk-ant-api03-' + 'a1B2'.repeat(24), 'x'], not_true: [1] }, { you: [{ what: 'Likes long answers' }] });
  assert.deepEqual(you, { add: ['Reads the first two lines and moves on'], gone: ['Likes long answers'] });
  assert.match(sent, /1\. Likes long answers/);
  const councilHome = path.join(own, 'you');
  changeYou({ councilHome, add: you.add });
  changeYou({ councilHome, add: ['Decides fast, checks the cost last'] });
  changeYou({ councilHome, remove: you.add[0] });
  changeYou({ councilHome, add: ['Moves on after reads of the first two lines'] });
  assert.deepEqual(loadYou(councilHome).notes.map((n) => n.what), ['Decides fast, checks the cost last']);
  for (let i = 0; i < 30; i++) changeYou({ councilHome, add: [String.fromCharCode(97 + (i % 26)).repeat(5) + String.fromCharCode(98 + (i % 24)).repeat(6) + ' ' + String.fromCharCode(110 - (i % 13)).repeat(5) + 'q' + (i > 12 ? 'z' : 'w')] });
  assert.equal(loadYou(councilHome).notes.length, 10);
});

test('a long chat sends its newest messages, and a broken file starts over', () => {
  const text = chatText([...Array(40)].map((_, i) => ({ ask: `ask ${i}`, answer: 'x'.repeat(1000) })));
  assert.ok(text.length < 25_000 && text.includes('ask 39') && !text.includes('ask 3\n'));
  const councilHome = path.join(own, 'broken');
  addToChat({ repo: own, councilHome, turn: { ask: 'a', answer: 'b' } });
  const [file] = fs.readdirSync(councilHome, { recursive: true }).filter((f) => f.endsWith('chats.json'));
  fs.writeFileSync(path.join(councilHome, file), '{');
  assert.deepEqual([loadChats(own, councilHome), loadWants(own, councilHome)], [[], []]);
});

test('the app does it end to end: chat, keep what was passed over, tick it off, and never mix two projects', async (t) => {
  const asked = [];
  let reply = {};
  const model = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      asked.push(JSON.parse(body).messages.map((m) => m.content).join('\n'));
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ answer: 'Not yet.', next: '', ...reply }) } }] }));
    });
  });
  await new Promise((done) => model.listen(0, '127.0.0.1', done));
  t.after(() => model.close());
  Object.assign(process.env, { COUNCIL_CUSTOM_BASE_URL: `http://127.0.0.1:${model.address().port}/v1`, COUNCIL_CUSTOM_MODEL: 'local' });
  const [shop, farm] = ['shop', 'farm'].map((n) => path.join(own, n));
  for (const repo of [shop, farm]) { fs.mkdirSync(repo); git(repo, 'init', '-q', '-b', 'main'); git(repo, 'config', 'user.email', 't@example.com'); git(repo, 'config', 'user.name', 't'); }
  fs.writeFileSync(path.join(shop, 'price.mjs'), 'export const price = 3;\n');
  fs.writeFileSync(path.join(shop, 'plan.mjs'), 'export const plan = 1;\n');
  git(shop, 'add', '-A'); git(shop, 'commit', '-q', '-m', 'first');
  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [shop, farm], councilHome: process.env.COUNCIL_HOME });
  t.after(() => app.server.close());
  const call = async (name, args) => {
    const out = await (await fetch(app.url + '/api/tool', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-council-token': app.sessionToken },
      body: JSON.stringify({ name, arguments: { repo_path: shop, ...args } }),
    })).json();
    return out.result?.structuredContent || out;
  };
  const seats = [{ provider: 'custom' }];
  const talk = (question, args = {}) => call('council_lead', { question, seats, ...args });

  reply = { next: 'Ask three regulars first', wants: ['it must never feel like a chain'], open: [{ what: 'A coffee for a stranger, paid by regulars', by: 'them' }], about_them: ['Moves on before reading the whole answer'] };
  const first = await talk('Gift cards? it must never feel like a chain. Also a coffee for a stranger.');
  assert.equal(first.error, undefined);
  assert.equal(first.chat.turns.length, 1);
  assert.deepEqual(first.left.needed.map((s) => s.points.map((p) => [p.kind, p.what])), [[['step', 'Ask three regulars first'], ['said', 'A coffee for a stranger, paid by regulars']]]);
  assert.deepEqual([first.left.wants.map((w) => w.what), first.left.you.map((n) => n.what)], [['it must never feel like a chain'], ['Moves on before reading the whole answer']]);

  reply = {};
  const second = await talk('And tea?', { chat_id: first.chat.id });
  assert.equal(second.chat.turns.length, 2);
  assert.match(asked[1], /They: Gift cards\?[^]*A coffee for a stranger[^]*never feel like a chain/);
  assert.deepEqual((await call('council_lead', { op: 'open', chat_id: first.chat.id })).chat.turns.map((x) => x.ask), second.chat.turns.map((x) => x.ask));

  // Another project hears how they work, and nothing about the shop
  const other = await talk('Sheep or goats?', { repo_path: farm });
  assert.match(asked[2], /Moves on before reading/);
  assert.doesNotMatch(asked[2], /stranger|chain|Gift|tea\?/);
  assert.deepEqual([other.left.needed, other.left.wants], [[], []]);
  await talk('Anything?', { scope: 'general', repo_path: undefined });
  assert.doesNotMatch(asked[3], /stranger|chain|Gift|Sheep/);

  // Off the list, back on it, and off for good
  const { key } = second.left.needed[0].points.find((p) => p.kind === 'said');
  const now = async (args) => (await call('council_left', args)).left.needed.flatMap((s) => s.points.map((p) => p.key));
  assert.ok(!(await now({ op: 'done', point: key })).includes(key));
  assert.ok((await now({ op: 'undo', point: key })).includes(key));
  assert.ok(!(await now({ op: 'done', point: key })).includes(key));
  assert.match((await call('council_left', { op: 'done', point: 'made-up#1' })).error, /not on the list/);
  await talk('And cake?', { chat_id: first.chat.id });
  assert.match(asked[4], /They took these off the list[^]*a coffee for a stranger/);
  assert.deepEqual((await call('council_left', { op: 'forget', want: 'it must never feel like a chain' })).left.wants, []);
  assert.deepEqual((await call('council_left', { op: 'forget', note: 'Moves on before reading the whole answer' })).left.you, []);

  // Files go along once their names were seen, and a new name has to be seen first
  fs.writeFileSync(path.join(shop, 'price.mjs'), 'export const price = 4;\n');
  const withFiles = await talk('Is my price change right?', { diff_mode: 'head' });
  assert.match(asked[5], /price = 4/);
  await talk('Sure?', { chat_id: withFiles.chat.id });
  assert.match(asked[6], /price = 4/);
  fs.writeFileSync(path.join(shop, 'plan.mjs'), 'export const plan = 2;\n');
  assert.deepEqual(await talk('And now?', { chat_id: withFiles.chat.id }), { look: true });
  assert.equal(asked.length, 7, 'nothing was sent');
  assert.match((await talk('key sk-ant-api03-' + 'a1B2'.repeat(24))).error, /secret/);
  assert.match((await talk('Hi', { seats: [{ provider: 'cursor' }] })).error, /Nobody at your table|not/);
  assert.equal(asked.length, 7);
});
