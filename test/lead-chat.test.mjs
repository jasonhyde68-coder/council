import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { addToChat, changeYou, chatText, loadChats, loadWants, loadYou, talkToLead, WANTS_HEAD, wantsText } from '../src/lead-chat.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { buildContextPacket, filesForCouncil, filesForLead, fitIn, otherFiles, readNamed, suggestFiles } from '../src/context.mjs';
import { buildWorkPrompt } from '../src/do-work.mjs';
import { leadSeat } from '../src/how-to.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { appWith } from './helpers/stand-ins.mjs';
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

test('asked about Council itself, the Lead has the same guide as the app, and in a talk about something else it does not', async () => {
  const guide = /THEY ASK ABOUT USING COUNCIL ITSELF/;
  const start = await say('hi, what do i do here', { next: 'Use the feature spec below', can_do: true, council: { ask: 'Which spec?' } });
  assert.match(start.sent, guide);
  assert.deepEqual([start.turn.how, start.turn.next, start.turn.canDo, start.turn.council], ['start', '', undefined, undefined], 'with the button for it, and never a step to approve');
  assert.match((await say('Does Council work on a Mac?')).sent, guide);
  assert.doesNotMatch((await say('Should I open a small café?')).sent, guide);
  const turns = [{ ask: 'My shop page', answer: 'It needs a price.' }];
  assert.doesNotMatch((await say('how do i change the colors', {}, { turns })).sent, guide, 'the colors of their shop');
  assert.match((await say('how do i add a member in council', {}, { turns })).sent, guide);
});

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

test('the next step belongs to the question, and work that is waiting is only named by its number', async () => {
  let sent = '', given = {};
  const talk = (more) => { given = more; return talkToLead({ question: 'Do you know your role?', seat: { provider: 'claude', name: 'Claude' }, repoPath: own, standing: ['Work is finished and waits for them to keep it or not: the fix', 'Left to fix: the page'], callers: { claude: async (...a) => { sent = JSON.stringify(a); return { parsed: { answer: 'Yes.', next: '', ...given } }; } } }); };
  assert.deepEqual([(await talk({})).waits, (await talk({ waits: 2 })).waits], [0, 0], 'no step, so nothing to open');
  assert.match(sent, /1\. Work is finished[^]*2\. Left to fix/);
  assert.match(sent, /always comes from what they just asked/);
  assert.match(sent, /WHERE THINGS ARE[^]*Your work[^]*at the top left/, 'it knows the screen without anybody naming Council');
  assert.equal((await talk({ next: 'Keep the fix', waits: 1 })).waits, 1);
  assert.equal((await talk({ next: 'Keep the fix', waits: 'the first' })).waits, 0);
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
  assert.match((await talk('Hi', { seats: [{ provider: 'cursor' }] })).error, /None of your members|not/);
  assert.equal(asked.length, 7);
});

/** A project with these files, open in the real app with made-up members. */
function project(name, files) {
  const repo = path.join(own, name);
  for (const [file, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true }); fs.writeFileSync(path.join(repo, file), text); }
  git(repo, 'init', '-q', '-b', 'main');
  return repo;
}
const BREAD = {
  'README.md': '# Bread orders\nRegulars say their orders vanish from the list after a restart of the page.\n', 'package.json': '{ "main": "src/server.mjs" }\n',
  'src/orders.mjs': 'const list = [];\nexport const add = (o) => list.push(o);\n', 'src/server.mjs': "import { add } from './orders.mjs';\n", 'src/page.html': '<h1>Bread</h1>\n',
  'src/api-keys.mjs': 'export const x = 1;\n', 'src/live.mjs': 'export const k = "sk-ant-api03-' + 'a1B2'.repeat(24) + '";\n',
};

test('the Lead gets to know a small project whole, and a big one by what matters', () => {
  const repo = project('bread', BREAD);
  const q = 'Regulars say their orders vanish. What should I do first?';
  assert.deepEqual(filesForLead(repo, q).sort(), ['README.md', 'package.json', 'src/orders.mjs', 'src/page.html', 'src/server.mjs'], 'nothing that sounds private or holds a key');
  assert.ok(!filesForLead(repo, q, { without: ['src/orders.mjs'] }).includes('src/orders.mjs'), 'what was unticked stays out');
  assert.ok(suggestFiles(repo, q).includes('src/orders.mjs'), 'the Council does not make do with the README either');
  assert.deepEqual(otherFiles(repo, ['src/orders.mjs:1-2', 'README.md']).sort(), ['package.json', 'src/live.mjs', 'src/page.html', 'src/server.mjs']);
  assert.deepEqual(fitIn(repo, ['../shop/price.mjs', 'gone.mjs', 'src/live.mjs', 'src/orders.mjs', 'src/orders.mjs:1-1']), ['src/orders.mjs']);

  const long = Array.from({ length: 4000 }, (_, i) => `export const row${i} = "nothing to see here";`);
  long[3000] = '// refund a cancelled wedding cake';
  const big = project('big', { ...BREAD, 'src/refunds.mjs': long.join('\n'), ...Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`src/part${i}.mjs`, long.slice(0, 200).join('\n')])) });
  const picked = filesForLead(big, 'Why does the refund of a wedding cake fail?');
  assert.match(picked[0], /^src\/refunds\.mjs:\d+-\d+$/, 'what the question is about comes first');
  assert.ok(picked.includes('package.json') && picked.length <= 12);
  const { manifest } = buildContextPacket({ question: 'q', repoPath: big, files: picked });
  assert.deepEqual([manifest.droppedFiles, manifest.estimatedTokens < 8600], [[], true]);
  const [part] = readNamed(big, ['src/refunds.mjs', 'src/live.mjs', '../shop/price.mjs', 'src/api-keys.mjs'], 'refund a wedding cake');
  const [, from, to] = part.match(/^src\/refunds\.mjs:(\d+)-(\d+)$/).map(Number);
  assert.ok(from <= 3001 && to >= 3001, part);
  assert.equal(readNamed(big, ['src/live.mjs', '../shop/price.mjs', 'src/api-keys.mjs']).length, 0);
});

test('what a project says about itself always goes along, and a file someone names is never dropped', () => {
  const lines = (n, word) => Array.from({ length: n }, (_, i) => `Line ${i + 1} about the ${word} and how it is meant to work here.`).join('\n');
  const repo = project('farm', {
    'farm.md': '# Farm\nRead this first. Nothing is ever saved on the device.\n', 'HANDOFF.md': '# Handoff\nLast updated: May 3\n' + lines(900, 'barn'),
    'notes/random.md': 'Milk\n', 'src/barn.mjs': 'export const barn = 1;\n', 'SECRETS.md': '# Farm\nread this first\n',
    ...Object.fromEntries([1, 2, 3, 4].map((i) => [`witness/00${i}/README.md`, `# Prototype ${i}\n` + lines(150, `prototype ${i}`)])),
  });
  const names = (found) => found.map((f) => f.replace(/:\d+-\d+$/, ''));
  const general = filesForCouncil(repo, 'Which parts of this answer are wrong? Add accounts and a database.');
  assert.deepEqual([names(general.files), general.about], [['farm.md', 'HANDOFF.md'], 0]);
  assert.match(general.files[1], /^HANDOFF\.md:1-\d+$/, 'from the top, where the rules are');
  assert.deepEqual(names(filesForCouncil(repo, 'Which parts are wrong?', { without: ['HANDOFF.md'] }).files), ['farm.md'], 'kept back stays back');
  const asked = filesForCouncil(repo, 'Compare HANDOFF.md with the four README files in the witness folder.');
  for (const f of ['HANDOFF.md', 'farm.md', ...[1, 2, 3, 4].map((i) => `witness/00${i}/README.md`)]) assert.ok(names(asked.files).includes(f), f + ' is missing from ' + asked.files);
  assert.ok(asked.files.every((f) => !/\d\.\d/.test(f.split(':')[1] || '')), 'whole line numbers only: ' + asked.files);
  const { manifest } = buildContextPacket({ question: 'q', repoPath: repo, files: asked.files });
  assert.deepEqual(manifest.droppedFiles, []);
});

test('the Lead can ask for a file by name, and one thing comes at a time', async () => {
  const given = { next: 'Save orders in a file', read: ['src/server.mjs', '../../etc/passwd', 'made-up.mjs', 'src/server.mjs'], council: { ask: 'File or database?', why: 'hard to undo' } };
  const { turn, sent } = await say('Why?', given, { others: ['src/server.mjs', 'src/page.html'] });
  assert.deepEqual([turn.read, turn.next, turn.council], [['src/server.mjs'], '', undefined]);
  assert.match(sent, /which you have not read:\\\\n- src\/server\.mjs|which you have not read:\\n- src\/server\.mjs/);
  const none = (await say('Why?', given)).turn;
  assert.deepEqual([none.read, none.next, none.council.ask], [undefined, 'Save orders in a file', 'File or database?'], 'no list, nothing to ask for');
});

test('names are shown once for each AI, and what was unticked is not offered or asked for again', async (t) => {
  const repo = project('seen', BREAD);
  const home = path.join(own, 'seen-home');
  let read = [];
  const { sent, call } = await appWith(t, { repo, home, say: { lead: () => ({ answer: 'Orders live in memory.', next: '', read }) } });
  const seats = [{ provider: 'claude', model: 'claude-cli' }, { provider: 'codex', model: 'codex-cli' }];
  const look = (for_lead, more) => call('council_preview', { question: 'My orders vanish', suggest: true, check_context: true, diff_mode: 'none', for_lead, ...more });
  const first = await look('claude');
  assert.deepEqual([first.seen, first.alone, first.others], [false, false, 1]);
  assert.ok(first.suggested.includes('src/orders.mjs'));

  read = ['src/live.mjs', 'src/server.mjs', 'src/page.html'];
  const files = ['README.md', 'src/orders.mjs'];
  const one = await call('council_lead', { question: 'My orders vanish', seats, diff_mode: 'none', files, kept_back: ['src/page.html'] });
  assert.match(sent[0].text, /const list = \[\]/);
  assert.doesNotMatch(sent[0].text, /page\.html/, 'not even its name');
  assert.deepEqual([one.chat.turns[0].read, one.chat.context.read, one.chat.context.tokens > 0], [['src/live.mjs', 'src/server.mjs'], files, true]);
  assert.equal((await look('claude')).seen, false, 'two files are still new to it');
  assert.ok(!(await look('claude')).suggested.includes('src/page.html'));

  // One press shows what it asked for. A file with a key in it stays here, whatever it is called
  read = [];
  const two = await call('council_lead', { question: 'Have a look at them.', seats, chat_id: one.chat.id, read_asked: true });
  assert.match(sent[1].text, /# FILE: src\/server\.mjs/);
  assert.match(sent[1].text, /# FILE: src\/orders\.mjs/);
  assert.doesNotMatch(sent[1].text, /# FILE: src\/live|sk-ant/);
  assert.equal(two.chat.context.files[0], 'src/server.mjs');
  await call('council_lead', { question: 'So?', seats, chat_id: one.chat.id });
  assert.match(sent[2].text, /# FILE: src\/server\.mjs/, 'it stays with the chat');

  await call('council_lead', { question: 'Anything else?', seats, diff_mode: 'none', files: ['README.md', 'package.json', 'src/orders.mjs', 'src/server.mjs'] });
  assert.equal((await look('claude')).seen, true, 'nothing new, so the next chat is not stopped');
  assert.equal((await look('codex')).seen, false, 'another AI is another matter');
  await call('council_lead', { question: 'What about flour prices?', seats, diff_mode: 'none', files: [] });
  assert.deepEqual([(await look('claude')).alone, sent.at(-1).text.includes('orders.mjs')], [true, false]);
  assert.equal(loadChats(repo, home).length, 3, 'the chats are all still there');

  const everyone = await look(undefined, { chat_files: ['src/server.mjs', 'src/live.mjs', 'gone.mjs'] });
  assert.deepEqual([everyone.suggested, everyone.notes, everyone.about], [['src/server.mjs', 'README.md'], ['README.md'], 1], 'the Council starts from what the Lead read, and knows the project');
});
