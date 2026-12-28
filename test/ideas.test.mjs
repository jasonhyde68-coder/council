import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { MODEL_CATALOG, renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { askForIdeas, ideaCast } from '../src/ideas.mjs';
import { currentPricing } from '../src/usage.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';

// Own folder, so nothing here touches the real Council on this computer
const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-ideas-')));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
after(() => fs.rmSync(own, { recursive: true, force: true }));

const plan = { ready: true, billingType: 'plan' };
const paid = { ready: true, billingType: 'api' };
const table = [
  { provider: 'claude', model: 'claude-cli:claude-opus-5-6' }, { provider: 'claude', model: 'claude-cli:claude-sonnet-5-6' },
  { provider: 'codex', model: 'codex-cli' }, { provider: 'gemini', model: 'gemini-cli' },
];
const pick = (want, providers, seats = table, more = {}) => {
  const { cast, why } = ideaCast({ want, seats, providers, catalog: MODEL_CATALOG, pricing: currentPricing(), ...more });
  return { who: cast.map((m) => m.provider), models: cast.map((m) => m.model), angles: cast.map((m) => m.angles.length), cast, why };
};
const NAME = 'A name for my bakery';
const GROW = 'How do I find more customers for my shop?';

test('a small ask costs one call to a low-cost member, and still gives three angles', () => {
  const { who, models, angles, why } = pick(NAME, { claude: plan, codex: plan, gemini: plan });
  assert.deepEqual([who, models, angles], [['claude'], ['claude-cli:claude-sonnet-5-6'], [3]], 'never the flagship at the table');
  assert.match(why, /just one: Claude Sonnet 5\.6/);
  assert.equal(pick('A name for my business', { claude: plan, codex: plan }).who.length, 1, 'a name is a small ask, whatever it is for');
});

test('a bigger ask brings in different AIs, never the same one twice', () => {
  const all = pick(GROW, { claude: plan, codex: plan, gemini: plan });
  assert.deepEqual([all.who, all.angles], [['claude', 'codex', 'gemini'], [1, 1, 1]]);
  assert.match(all.why, /Claude Sonnet 5\.6, Codex and Gemini/);
  const alone = pick(GROW, { claude: plan }, table.slice(0, 2));
  assert.deepEqual([alone.who, alone.angles], [['claude'], [3]]);
  assert.match(alone.why, /adds cost, not better ideas/);
});

test('someone you pay per question joins only when there is no second view without them', () => {
  const seats = [{ provider: 'gemini', model: 'gemini-4-neon' }, ...table.slice(0, 3)];
  assert.deepEqual(pick(GROW, { claude: plan, codex: plan, gemini: paid }, seats).who, ['claude', 'codex']);
  const needed = pick(GROW, { claude: plan, gemini: paid }, [seats[0], table[0]]);
  assert.deepEqual([needed.who, needed.models[1]], [['claude', 'gemini'], 'gemini-3.8-flash']);
  assert.deepEqual(pick(NAME, { claude: plan, gemini: paid }, [seats[0], table[0]]).who, ['claude'], 'a plan you already have comes first');
});

test('it only asks members who are at your table and can answer', () => {
  const later = { ...plan, cooldownUntil: 'later' };
  assert.deepEqual(pick(NAME, { claude: later, codex: plan, gemini: plan }).who, ['codex']);
  assert.deepEqual(pick(NAME, { claude: { ...plan, cliAvailable: true, cliSignedIn: false }, gemini: plan }, [table[0]]).who, []);
  assert.match(pick(NAME, { claude: later }, [table[0]]).why, /None of your members/);
  assert.deepEqual(pick(NAME, { claude: plan, codex: plan }, table, { justAsked: ['claude'] }).who, ['codex'], 'different ideas come from a different AI when it costs nothing extra');
});

test('the low-cost models it picks are ones Council offers, and your own cheaper choice stays', () => {
  for (const [provider, info] of [['claude', plan], ['codex', plan], ['gemini', plan], ['claude', paid], ['codex', paid], ['gemini', paid]]) {
    const model = pick(NAME, { [provider]: info }, [{ provider, model: info === plan ? `${provider}-cli:big` : 'big' }]).models[0];
    assert.ok(MODEL_CATALOG.some((m) => m.value === model && m.weight <= 2.5), model);
  }
  assert.deepEqual(pick(NAME, { claude: plan }, [{ provider: 'claude', model: 'claude-cli:claude-haiku-4-5' }]).models, ['claude-cli:claude-haiku-4-5']);
});

const idea = (angle, title = `${angle} idea`) => ({ angle, title, idea: 'Do it.', why: 'It works.', first_step: 'Start.' });
const cast = (...members) => members.map(([provider, ...angles]) => ({ provider, model: 'm', name: provider, angles }));

test('ideas come back side by side in the same order, and one silent member does not lose the rest', async () => {
  const heard = [];
  const callers = {
    claude: async (text, opts) => { heard.push([text, opts.systemPrompt]); return { parsed: { ideas: [idea('practical'), idea('bold')] } }; },
    codex: async () => { throw new Error('usage limit reached'); },
  };
  const { want, round } = await askForIdeas({ want: ` ${GROW} `, cast: cast(['claude', 'bold', 'practical'], ['codex', 'people']), seen: ['Free samples'], callers });
  assert.equal(want, GROW);
  assert.deepEqual(round.ideas.map((i) => [i.tag, i.title, i.by]), [['The bold one', 'bold idea', 'claude'], ['The practical one', 'practical idea', 'claude']]);
  assert.deepEqual(round.missed, [{ name: 'codex', fix: 'swap' }]);
  const [text, instructions] = heard[0];
  assert.equal(text, `# WHAT THEY WANT IDEAS FOR\n${GROW}\n\n# ALREADY SUGGESTED, SO COME UP WITH SOMETHING CLEARLY DIFFERENT\n- Free samples`, 'only what was typed is sent');
  assert.match(instructions, /- bold:[\s\S]*- practical:/);
  assert.doesNotMatch(instructions, /- people:|senior engineer/);
});

test('odd answers never show an empty card, and a secret is never sent', async () => {
  const from = async (parsed) => (await askForIdeas({ want: NAME, cast: cast(['claude', 'bold', 'practical', 'people']), callers: { claude: async () => ({ parsed }) } })).round;
  assert.deepEqual((await from([idea('BOLD'), { title: 'No text' }, idea('', 'Unnamed')])).ideas.map((i) => [i.angle, i.title]), [['bold', 'BOLD idea'], ['practical', 'Unnamed']]);
  assert.equal((await from({ ideas: Array(6).fill(idea('bold')) })).ideas.length, 3);
  assert.deepEqual((await from({ verdict: 'Hello' })).missed, [{ name: 'claude', fix: 'ask', unread: true }]);
  let sent = false;
  await assert.rejects(askForIdeas({ want: `Ideas for my key sk-ant-api03-${'a1B2'.repeat(12)}`, cast: cast(['claude', 'bold']), callers: { claude: async () => { sent = true; } } }), /seems to contain a secret/);
  assert.equal(sent, false);
});

test('the page decides exactly as the server does, and only the app shows the Ideas button', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  const inPage = script.slice(script.indexOf('function whoPays('), script.indexOf('function estimateAskCost('));
  const args = { want: GROW, seats: table, providers: { claude: plan, codex: plan }, catalog: MODEL_CATALOG, pricing: currentPricing() };
  assert.equal(JSON.stringify(runInNewContext(`${inPage}; ideaCast(args)`, { args })), JSON.stringify(ideaCast(args)));
  assert.match(html, /id="askModes" class="ask-modes hidden"/);
});

test('the app does it end to end: ask, save one, ask for different ones, and find it all again later', async (t) => {
  const asked = [];
  let answers = true;
  const model = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      asked.push(JSON.parse(body).messages[1].content);
      const n = asked.length;
      res.end(JSON.stringify({ choices: [{ message: { content: answers ? JSON.stringify({ ideas: ['bold', 'practical', 'people'].map((a) => idea(a, `${a} ${n}`)) }) : 'sorry' } }] }));
    });
  });
  await new Promise((done) => model.listen(0, '127.0.0.1', done));
  Object.assign(process.env, { COUNCIL_CUSTOM_BASE_URL: `http://127.0.0.1:${model.address().port}/v1`, COUNCIL_CUSTOM_MODEL: 'local' });
  const repo = path.join(own, 'shop');
  fs.mkdirSync(repo);
  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: process.env.COUNCIL_HOME });
  t.after(() => { app.server.close(); model.close(); });
  const call = async (args) => {
    const out = await (await fetch(app.url + '/api/tool', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-council-token': app.sessionToken },
      body: JSON.stringify({ name: 'council_ideas', arguments: { repo_path: repo, ...args } }),
    })).json();
    return out.result?.structuredContent || out;
  };
  const ask = { op: 'ask', want: NAME, seats: [{ provider: 'custom' }] };

  const first = (await call(ask)).inbox.board;
  assert.deepEqual(first.rounds[0].ideas.map((i) => i.title), ['bold 1', 'practical 1', 'people 1']);
  assert.equal(asked.length, 1, 'three ideas, one call');

  const { id, title } = first.rounds[0].ideas[1];
  await call({ op: 'capture', id, title });
  assert.deepEqual((await call({ op: 'capture', id, title })).inbox.ideas.map((i) => i.title), ['practical 1'], 'saved once, however often it is clicked');

  const more = (await call({ ...ask, more: true })).inbox;
  assert.match(asked[1], /- bold 1\n- practical 1\n- people 1/);
  assert.deepEqual(more.board.rounds.map((r) => r.ideas[0].title), ['bold 2', 'bold 1'], 'the earlier ones are still there');

  answers = false;
  const failed = await call(ask);
  assert.deepEqual([failed.missed, failed.inbox], [[{ name: 'your own model', fix: 'ask', unread: true }], undefined]);
  assert.deepEqual((await call({ op: 'list' })).inbox, more, 'a failed try changes nothing');
  assert.match((await call({ ...ask, seats: [{ provider: 'cursor' }] })).error, /None of your members|not/);
});
