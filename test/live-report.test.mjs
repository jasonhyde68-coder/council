import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { READ_LINE, lastThought, liveReport, partNow } from '../src/live-report.mjs';
import { codexSaid, fanOutBlind } from '../src/providers.mjs';

const ANSWER = JSON.stringify({ assumes: [{ what: 'Visitors pay in euros. ', checked: 'price.txt' }], case_against: 'Dollars are what they know. It costs nothing to wait.', verdict: 'Do it.', key_points: ['One "small" change'],
  bugs_or_risks: [{ location: 'price.txt', issue: 'The font may lack the sign' }], recommended_action: 'Show the price in euros', my_case: 'It is small', confidence: 'high' }, null, 2);
const upTo = (word) => partNow('```json\n' + ANSWER.slice(0, ANSWER.indexOf(word) + word.length));

test('the talk with the Lead shows what it does right now, without drawing the talk anew', () => {
  const src = fs.readFileSync(new URL('../src/lead-page.mjs', import.meta.url), 'utf8'), part = src.slice(src.indexOf('function leadThinks() {'), src.indexOf('\n}', src.indexOf('function leadThinks() {')) + 2);
  const thing = () => ({ textContent: '', kids: 0, replaceChildren(b) { this.kids += 1; this.textContent = b.textContent; this.b = b; }, animate() {} });
  const says = thing(), spot = thing(), state = { chatAsk: 'x', asking: [{ name: 'Claude' }] };
  const leadThinks = new Function('state', 'document', 'LIVE_DOING', 'el', 'smallLook', 'restsNow', part + ';return leadThinks')(state,
    { hidden: true, querySelector: () => ({ parentElement: { querySelector: () => says, lastChild: spot } }) }, { thinking: 'is thinking', other: 'writes its answer' }, (tag, c, text) => ({ ...thing(), textContent: text }), (b) => b, () => true);
  leadThinks();
  assert.equal(spot.kids, 0, 'nothing is made up when its app says nothing');
  const now = (doing) => { state.liveProgress = { seats: [{ doing }] }; leadThinks(); };
  now({ part: 'thinking', words: 'The tag comes first.', way: ['The tag comes first.'] });
  assert.deepEqual([says.textContent, spot.textContent, spot.b.disabled], ['Claude is thinking\u2026', 'The tag comes first.', true]);
  now({ part: 'thinking', words: 'The tag comes first.', way: ['The tag comes first.'] });
  assert.equal(spot.kids, 1, 'the same thought is not drawn twice');
  now({ part: 'other', words: '', way: ['The tag comes first.'] });
  assert.deepEqual([says.textContent, spot.textContent], ['Claude writes its answer\u2026', 'The tag comes first.'], 'the last thought stays');
});

test('which part a member is in comes from what it has written so far', () => {
  assert.deepEqual(['Visitors pay', 'they know. ', 'Do it', 'One \\"small', 'font may', 'Show the', 'It is small', '"high'].map((w) => upTo(w).part),
    ['assumes', 'case_against', 'verdict', 'key_points', 'bugs_or_risks', 'recommended_action', 'my_case', 'confidence']);
  assert.equal(upTo('they know. ').words, 'Dollars are what they know. ');
  assert.equal(upTo('font may').words, 'The font may', 'only the risk itself, not where it is');
  assert.equal(upTo('One \\"small').words, 'One "small');
  for (const w of ['Do it', 'Show the', 'It is small']) assert.equal(upTo(w).words, '', 'what it comes to is not told before it is done');
  assert.deepEqual([partNow('').part, partNow('Sure, here').part, partNow('{"ver').part, partNow('{"answer": "x').part], ['', '', '', 'other']);
});

test('a thought is the last finished sentence, without marks or secrets', () => {
  assert.equal(lastThought('**Weighing the price**\n\nI look at the cost of 3.5 euros. Now I'), 'I look at the cost of 3.5 euros.');
  assert.equal(lastThought('**Weighing the price**\n'), 'Weighing the price');
  assert.equal(lastThought('Not finished yet'), '');
  const key = ['sk', 'ant', 'api03', 'a1B2'.repeat(12)].join('-');
  assert.doesNotMatch(lastThought(`The file holds ${key} in plain sight.\n`), /a1B2a1B2/);
  assert.ok(lastThought('word '.repeat(90) + '.\n').length <= 181);
});

test('each app is understood in its own form, and nothing strange gets in the way', () => {
  const hear = (app, lines) => { const got = [], r = liveReport((d) => got.push([d.part, d.words]), { every: 0 }); for (const l of lines) READ_LINE[app](l, r); r.end(); return got; };
  const claude = (event) => ({ type: 'stream_event', event, parent_tool_use_id: null }), delta = (d) => claude({ type: 'content_block_delta', delta: d });
  assert.deepEqual(hear('claude', [{ type: 'system', subtype: 'init' }, claude({ type: 'message_start' }), claude({ type: 'content_block_start', content_block: { type: 'thinking' } }), delta({ type: 'thinking_delta', thinking: 'Who pays? ' }),
    delta({ type: 'signature_delta', signature: 'x' }), claude({ type: 'content_block_start', content_block: { type: 'text' } }), delta({ type: 'text_delta', text: '{"case_against": "Wait' }), delta({ type: 'text_delta', text: ' a week. Then' }), { type: 'system', subtype: 'api_retry' }]),
  [['started', ''], ['thinking', ''], ['thinking', 'Who pays?'], ['case_against', ''], ['case_against', 'Wait a week.'], ['retrying', '']]);
  assert.deepEqual(hear('codex', [{ type: 'thread.started' }, { type: 'turn.started' }, { type: 'item.completed', item: { type: 'reasoning', text: '**Comparing two prices**' } }, { type: 'turn.completed', usage: {} }]),
    [['started', ''], ['thinking', 'Comparing two prices']]);
  const step = (s) => ({ event: 'step_update', step_update: s });
  assert.deepEqual(hear('antigravity', [{ event: 'init', init: {} }, step({ step_type: 'user_input', state: 'DONE' }), step({ step_type: 'agent_response', state: 'ACTIVE' }), step({ step_type: 'agent_response', state: 'ACTIVE', text_delta: '{"verdict": "Yes' }), step({ step_type: 'tool', tool_name: 'read_file' })]),
    [['started', ''], ['verdict', ''], ['looking', '']]);
});

test('news comes no faster than it can be read, the last thoughts stay, and nothing comes after the end', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000000 }); // a clock of its own, so a busy computer changes nothing
  const got = [], r = liveReport((d) => got.push(d), { every: 40 });
  for (let i = 0; i < 20; i++) r.thinks(`Thought number ${'abcdefghijklmnopqrst'[i]}. `);
  assert.equal(got.length, 1);
  t.mock.timers.tick(41);
  assert.deepEqual([got.length, got[1].words, got[1].way], [2, 'Thought number t.', ['Thought number a.', 'Thought number t.']]);
  r.thinks('One more. ');
  r.end();
  t.mock.timers.tick(100);
  assert.equal(got.length, 2);
});

test('with its reports on, Codex says a limit there, and that is still found', () => {
  const line = (o) => JSON.stringify(o) + '\n', done = line({ type: 'item.completed', item: { type: 'agent_message', text: ANSWER } });
  assert.deepEqual(codexSaid({ stdout: line({ type: 'error', message: 'usage limit reached' }) + line({ type: 'turn.failed', error: { message: 'usage limit reached' } }) }), { text: '', log: 'usage limit reached' });
  assert.equal(codexSaid({ stdout: done }).text, ANSWER, 'the answer is there without its file as well');
  assert.equal(codexSaid({ stdout: done }, ' from the file ').text, 'from the file');
  assert.deepEqual(codexSaid({ stdout: 'plain words', stderr: 'a note' }), { text: '', log: 'a note' });
});

/** A pretend Claude app on this computer: it says what it was started with, and answers without any AI. */
function pretendClaude(t, script) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-pretend-')), windows = process.platform === 'win32';
  fs.writeFileSync(path.join(dir, 'app.mjs'), script);
  if (windows) fs.writeFileSync(path.join(dir, 'claude.cmd'), `@"${process.execPath}" "%~dp0app.mjs" %*\r\n`);
  else fs.writeFileSync(path.join(dir, 'claude'), `#!/bin/sh\nexec "${process.execPath}" "${dir}/app.mjs" "$@"\n`, { mode: 0o755 });
  const env = { PATH: dir + path.delimiter + process.env.PATH, COUNCIL_HOME: dir, COUNCIL_CLAUDE_MODE: 'cli' }, before = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  Object.assign(process.env, env);
  t.after(() => { for (const [k, v] of Object.entries(before)) if (v === undefined) delete process.env[k]; else process.env[k] = v; fs.rmSync(dir, { recursive: true, force: true }); });
}
const SAYS = `const say = (o) => process.stdout.write(JSON.stringify(o) + '\\n'), ev = (event) => say({ type: 'stream_event', event }), wait = (n) => new Promise((r) => setTimeout(r, n));
const answer = ${JSON.stringify(ANSWER)}, end = () => say({ type: 'result', result: answer });`;
const seat = [{ id: 'claude', provider: 'claude', model: 'claude-cli:claude-opus-5-6' }];

test('from the app itself to the screen: what it is doing comes in while it runs, and is gone once it has answered', async (t) => {
  pretendClaude(t, `${SAYS}
ev({ type: 'message_start' }); ev({ type: 'content_block_start', content_block: { type: 'thinking' } }); ev({ type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'First I look at who pays. ' } });
await wait(1700); for (const text of answer.slice(0, 160).match(/[\\s\\S]{1,9}/g)) ev({ type: 'content_block_delta', delta: { type: 'text_delta', text } });
await wait(1700); end();`);
  const seen = [], fan = await fanOutBlind('q', ['claude'], 'quick', null, seat, null, (p) => seen.push(structuredClone(p.seats[0])));
  assert.equal(fan.results[0]?.parsed.recommended_action, 'Show the price in euros', JSON.stringify(fan.failures));
  assert.deepEqual([...new Set(seen.map((s) => s.doing?.part || ''))], ['', 'started', 'thinking', 'case_against']);
  assert.ok(seen.some((s) => s.doing?.words === 'First I look at who pays.'));
  assert.deepEqual([seen.at(-1).status, seen.at(-1).doing], ['complete', undefined]);
  assert.doesNotMatch(JSON.stringify(fan), /First I look at who pays/, 'a thought is not kept with the answer');
});

test('an older app that cannot report answers all the same', async (t) => {
  pretendClaude(t, `${SAYS}
if (process.argv.includes('--thinking-display')) { console.error("error: unknown option '--thinking-display'"); process.exit(1); }
if (!process.argv.includes('--strict-mcp-config')) { console.error('its tools were left on'); process.exit(3); }
end();`);
  const seen = [], fan = await fanOutBlind('q', ['claude'], 'quick', null, seat, null, (p) => seen.push(structuredClone(p.seats[0])));
  assert.equal(fan.results.length, 1, JSON.stringify(fan.failures));
  assert.ok(seen.every((s) => !s.doing));
});
