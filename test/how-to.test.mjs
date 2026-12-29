import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runInNewContext } from 'node:vm';
import { aboutCouncil, askLead, findHowTo, guideText, HOW_TO, howWords, leadFor } from '../src/how-to.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { PLAIN_WORDS } from '../src/plain-words.mjs';
import { ideaCast } from '../src/ideas.mjs';

const page = renderInteractiveFlightCard();
const topicOf = (q, how) => findHowTo(q, how) || (aboutCouncil(q) ? 'lead' : '');

test('Council recognizes questions about using it, however loosely they are typed', () => {
  const asked = {
    start: [' what do i do here', 'wat do i do', 'where do i start', 'help', "I'm lost", 'now what', 'what goes in this box'],
    tour: [' how do i use this properly', 'how do i use this proprly', 'how does this work', 'tutoral', 'show me around', 'how does counsil work'],
    why: [' what does this do foe me that my plan on claude doesnt', "What does this do for me that my Claude plan doesn't?", 'why not just use chatgpt', 'what is this for', 'isnt this the same as claude'],
    folder: ['how do i add a folder', 'can i upload a folder here'], files: ['can i attach a picture', 'can you read word documents'],
    members: ['how do i change the model', 'can i use gemini instead'], cost: ['how much is this', 'is this free', 'are you going to charge me'], left: ['how much claude do i have left'],
    private: ['who can see my files', 'do you save what i type'], safe: ['will this change my files'], work: ['can council do the work for me'], past: ['where did my last question go'],
    connect: ['how do i log into codex'], colors: ['how do i change the background'], details: ['what is developer mode', 'where are the file names'], who: ['who are these robots'], time: ['how long does it take'],
    again: ['how do i start over'], pause: ['how do i turn council off'], elsewhere: ['how do i use council in claude code'], ideas: ['how do i get ideas'],
    needed: ['what did i leave unfinished', 'what did i forget', 'what is still needed', 'show me what i never finished'], talk: ['when do i ask my lead and when the council', 'whats the difference between the lead and the council', 'should i ask the lead or everyone, which is better'],
    idea_path: ['how does council follow an idea', 'how do you track my ideas'],
    lead: ['does council work on a mac?', 'can council help me run a bakery', 'how does council decide who to ask'],
  };
  for (const [id, list] of Object.entries(asked)) for (const q of list) assert.equal(topicOf(q), id, q);
  assert.deepEqual(HOW_TO.map((t) => t.id).filter((id) => !asked[id]), [], 'every topic can be reached by asking');
});

test('real questions go to the whole table', () => {
  for (const q of ['How do I add a folder in Python?', 'How much does a website cost?', 'Is this contract safe?', 'What do I do if my boss yells at me?', 'Where do I start with learning Spanish?', 'Write a tutorial on baking bread', 'Is this ready to ship?',
    'What is in this folder?', 'what does this file do', 'Look at the files in this folder and tell me ', 'I want this checked:\n\n', 'Help me decide: should I ', 'How do I pay my council tax?', 'Should the city council approve this plan?', 'What should council build next?',
    'Review council for blind spots', 'why is my wifi so slow', 'can you check this', 'explain this function to me', 'what is wrong with this plan', 'How do I use claude to write a novel?', '', '???']) assert.equal(topicOf(q), '', q);
  assert.equal(findHowTo('what does this do', { attached: true }), '', 'with a file attached it is about the file');
  const project = { project: true };
  for (const q of ['add dark mode', 'can you add dark mode', 'can you open the folder picker with a button']) assert.equal(findHowTo(q, project), '', 'in a code project this is work: ' + q);
  assert.deepEqual([' what do i do here', ' how do i use this properly', ' what does this do foe me that my plan on claude doesnt'].map((q) => findHowTo(q, project)), ['start', 'tour', 'why']);
});

test('the guide only names things that are on the screen, and every answer has a button that works', () => {
  const onPage = page.slice(0, page.indexOf('const HOW_TO = ')) + page.slice(page.indexOf('function findHowTo('));
  const plain = new Set(Object.values(PLAIN_WORDS));
  const actions = page.slice(page.indexOf('const HOW_GO = {'), page.indexOf('/** Shows one answer about Council'));
  for (const topic of HOW_TO) {
    for (const [, both] of topic.say.join(' ').matchAll(/\{([^}]+)\}/g)) {
      assert.ok(plain.has(both) || onPage.includes(both) || both === '/council', `${topic.id}: "${both}" is not on the page`);
    }
    assert.match(actions, new RegExp(`^  ${topic.go[1]}: `, 'm'), topic.id);
  }
  assert.equal(howWords('{Choose members} and {API}.'), 'Choose members and API.');
  assert.doesNotMatch(guideText(), /[{}|]/);
});

test('Council says what things are and what comes next, never which button to press and then which', () => {
  const directions = /\b(?:press|click|tap)\b/i;
  const source = fs.readFileSync(new URL('../src/card-ui.mjs', import.meta.url), 'utf8');
  const texts = [...Object.values(PLAIN_WORDS), ...HOW_TO.flatMap((t) => [t.ask, ...t.say, t.go[0]])];
  // What the page says itself, without the first half of say(…), which is only the name of the plain words
  const text = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g;
  for (const line of source.split('\n')) {
    if (/^\s*(?:\/\/|\*)/.test(line)) continue;
    const developer = new Set([...line.matchAll(/say\((.*?'), /g)].flatMap((m) => [...m[1].matchAll(text)].map((s) => s[1] ?? s[2])));
    for (const m of line.matchAll(text)) if (!developer.has(m[1] ?? m[2]) && !((m[1] ?? m[2]) in PLAIN_WORDS)) texts.push(m[1] ?? m[2]);
  }
  for (const [, pane] of source.matchAll(/<div class="guide-pane[^>]*>([^]*?)\n    <\/div>/g)) texts.push(...pane.replace(/<[^>]+>/g, '\n').split('\n'));
  assert.ok(texts.length > 2000);
  assert.deepEqual(texts.filter((s) => directions.test(s) && / /.test(s.trim())), []);
});

test('one member answers what the guide cannot: the Lead, with only the question and the guide', async () => {
  const ready = { claude: { ready: true, cliAvailable: true, cliSignedIn: true }, codex: { ready: true, cliAvailable: true, cliSignedIn: true } };
  const seats = [{ provider: 'claude', model: 'claude-cli:claude-opus-5-6' }, { provider: 'codex', model: 'codex-cli' }];
  const lead = leadFor({ seats, providers: ready });
  assert.deepEqual([lead.provider, lead.model, lead.chair], ['claude', 'claude-cli:claude-sonnet-5-6', 0], 'a lighter model of the Lead is plenty');
  assert.equal(leadFor({ seats, providers: { ...ready, claude: { ...ready.claude, cliSignedIn: false } } }).provider, 'codex', 'the next one, when the Lead cannot');
  assert.equal(leadFor({ seats: [], providers: {} }), null);
  const calls = [];
  const says = (answer) => ({ claude: async (...a) => { calls.push(JSON.stringify(a)); return { parsed: answer, usage: {} }; }, codex: async () => assert.fail('only the Lead is asked') });
  const good = await askLead({ question: 'does council work on a mac?', member: lead, callers: says({ answer: ' Yes. ', topic: 'folder' }) });
  assert.deepEqual(good, { by: lead.name, answer: 'Yes.', topic: 'folder' });
  assert.equal(calls.length, 1);
  assert.match(calls[0], /does council work on a mac\?/);
  const odd = await askLead({ question: 'x y z', member: lead, callers: says({ answer: 'Hm.', topic: 'delete-everything' }) });
  assert.equal(odd.topic, '', 'only buttons Council has');
  await assert.rejects(askLead({ question: 'x y z', member: lead, callers: says({}) }), /couldn't answer/);
  await assert.rejects(askLead({ question: 'is this my key? sk-ant-api03-' + 'a1B2'.repeat(24), member: lead, callers: says({ answer: 'no' }) }), /secret/);
});

test('nothing changes while someone types a question about Council, and only who works is lit', () => {
  const part = page.slice(page.indexOf("let everyone = '';"), page.indexOf('/** Adds a line with the names of buttons'));
  const state = { view: 'start', objective: '', askMode: 'review', activity: 'idle', scope: 'general', seats: [{ provider: 'claude' }, { provider: 'gemini' }], attachedImages: [] };
  const claude = { chair: 0, model: 'light', name: 'Claude' };
  const run = runInNewContext(part + '\n({ howToFor, onlyThese, all: (q) => { everyone = q; } })', {
    state, standaloneCfg: {}, ownName: (name) => name, findHowTo, aboutCouncil, ideaCast, chasedFrom: () => null, leadFor: () => claude, castForIdeas: (want) => ({ cast: want.length > 20 ? [claude, { chair: 1 }] : [claude] }),
  });
  const chairs = () => run.onlyThese()?.map((m) => m.chair) ?? 'everyone';
  const at = (over) => { Object.assign(state, over); return chairs(); };
  assert.equal(at({ objective: 'Should I open a small café?' }), 'everyone');
  assert.equal(at({ objective: 'does council work on a mac?' }), 'everyone', 'no member goes dark halfway a sentence');
  assert.equal(run.howToFor(), 'lead');
  run.all('does council work on a mac?');
  assert.equal(run.howToFor(), '', '"Ask everyone instead" asks everyone');
  assert.equal(at({ objective: 'what do i do next', parentRunId: 'r1' }), 'everyone', 'a follow-up is about the answer');
  assert.deepEqual([...at({ objective: 'A name for my dog', parentRunId: '', askMode: 'ideas' })], [0]);
  assert.deepEqual([...at({ objective: 'Ideas to launch my new business online' })], [0, 1]);
  assert.deepEqual([...at({ activity: 'reviewing', asking: [claude] })], [0]);
  assert.equal(at({ asking: null }), 'everyone');
  assert.match(page, /if \(how\) return how === 'lead' \? askTheLead[^\n]+\n  if \(state\.askMode === 'ideas'\) return getIdeas/, 'nobody is asked before the guide had a look');
});

test('"What do I do here?" never brings up earlier work, and who asks the Lead gets the Lead', () => {
  const now = page.slice(page.indexOf('function whatNow() {'), page.indexOf('function clearQuestion() {'));
  const state = { view: 'start', scope: 'repo', readable: 9, work: { edited: ['a.mjs'], fresh: [] }, left: { waiting: [{ runId: 'old', state: 'keep', step: 'Use the feature spec below' }] } };
  assert.equal(runInNewContext(now + '; whatNow()', { state, leadMember: () => ({ name: 'Claude' }) }), null, 'so it says what Council is for');
  const ask = page.slice(page.indexOf('async function askLead('), page.indexOf("await doJob(job, 'council_lead', args);"));
  assert.doesNotMatch(ask, /showHowTo|askTheLead/);
  assert.match(ask, /!more\.read_asked && !howToFor\(text\) &&/, 'and no window about files comes up for it');
});

test('the tour sends nothing, gives back what was typed, and is offered once', () => {
  const tour = page.slice(page.indexOf('function startTour() {'), page.indexOf('/** A made-up answer, marked as one'));
  assert.ok(tour.includes('class="btn ghost tour-exit">Exit tour'));
  assert.ok(tour.includes("card.querySelector('.tour-exit').onclick = exitTour"));
  assert.ok(tour.includes("e.key === 'Escape'"));
  assert.ok(tour.includes('e.target === dialog'));
  assert.doesNotMatch(tour, /callMcpTool|doJob|copyPrompt'\)\.click/);
  assert.match(tour, /write\(keep \? \{ objective: example \} : before\)/);
  for (const [, id] of tour.matchAll(/at: '#([\w-]+)'/g)) assert.ok(page.includes(`id="${id}"`), id);
  assert.match(page, /textContent: 'Example'/);
  assert.match(page, /!tourTaken\(\) && !state\.recentRuns\?\.length/);
});

test('the motto is on the front page, word for word, in both views and at every size', () => {
  const motto = 'One invocation. Multiple minds. One direction.';
  assert.ok(page.includes(`<p class="motto">${motto}</p>`));
  assert.equal(PLAIN_WORDS[motto], undefined, 'Guided does not reword it');
  assert.match(page, /headerBrand\.append\(document\.querySelector\('\.rail-brand'\), document\.querySelector\('\.motto'\)\)/, 'it lives in the centered header lockup when the headline goes');
  assert.doesNotMatch(page, /(?<!:not\()\.motto[^{};]*\{[^}]*display:none/);
});
