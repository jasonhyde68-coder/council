import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { appWith } from './helpers/stand-ins.mjs';
import { project, review } from './helpers/work-project.mjs';
import { findBrowser, htmlToPdf } from '../src/pdf.mjs';
import { sessionOf, sessionPage } from '../src/save-session.mjs';
import { addToChat } from '../src/lead-chat.mjs';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-save-')));
process.env.COUNCIL_HOME = path.join(own, 'home');
process.env.COUNCIL_RUNS_DIR = path.join(own, 'runs');
after(() => fs.rmSync(own, { recursive: true, force: true }));

const put = (runsDir, run, more = {}) => {
  fs.mkdirSync(path.join(runsDir, run.runId), { recursive: true });
  for (const [name, what] of Object.entries({ run, ...more })) fs.writeFileSync(path.join(runsDir, run.runId, `${name}.json`), JSON.stringify(what));
  return run;
};
const plain = (html) => html.replace(/<style>[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const at = (minute) => new Date(2026, 11, 28, 9, minute);

/** A chat, the answer it led to, a second round, a follow-up, and one answer that has nothing to do with it. */
function session(t) {
  const { repo, runsDir } = project(t), home = path.join(path.dirname(repo), 'home');
  const run = (runId, minute, question, step, extra = {}) => put(runsDir, { ...review(step, extra), runId, question, createdAt: at(minute).toISOString(), workspacePath: repo, parentRunId: extra.parentRunId, replaces: extra.replaces });
  const turn = (minute, what, chatId) => addToChat({ repo, councilHome: home, chatId, turn: what, now: at(minute) });
  const chat = turn(1, { ask: 'Should prices be in euros?', answer: 'Yes. **Most** people pay in euros.\n\n- Shorter\n- Clearer', next: 'Ask the others', by: 'Opus', provider: 'claude', model: 'claude-opus-4-8' });
  run('202612280905-aaaa', 5, 'Is euros right?', 'Show the price in euros', {
    results: [
      { provider: 'Claude', model: 'opus', parsed: { verdict: 'It works <script>alert(1)</script>', bugs_or_risks: [{ issue: 'The till has no paper', check: 'Look at the till' }] } },
      { provider: 'Codex', model: 'gpt-5.6', parsed: { verdict: 'Fine by me' } }],
    synthesis: { case_against: { reviewer: 'Codex', point: 'Visitors bring dollars' }, only_one: [
      { reviewer: 'Claude', point: 'The till has no paper', refs: ['A1'] }, { reviewer: 'Codex', point: 'Discounts count twice on a dozen', refs: ['B1'] }] },
  });
  put(runsDir, JSON.parse(fs.readFileSync(path.join(runsDir, '202612280905-aaaa', 'run.json'))), { finds: { by: 'Sonnet', added: [], points: { 0: { holds: 'yes', where: 'price.txt:1', note: 'No check for paper.' }, 1: { holds: 'no', note: 'It counts once.' } } } });
  turn(5, { runId: '202612280905-aaaa', ask: 'Is euros right?', step: 'Show the price in euros' }, chat.id);
  run('202612280910-bbbb', 10, 'Is euros right?', 'Show both prices', { parentRunId: '202612280905-aaaa', influencedRound: 2 });
  run('202612280915-cccc', 15, 'And on the receipt?', 'Print euros on the receipt', { parentRunId: '202612280910-bbbb' });
  run('202612280916-dddd', 16, 'What colour is the door?', 'Paint it green');
  return { repo, runsDir, home, chat, open: (from) => sessionOf({ repo, runsDir, councilHome: home, ...from }) };
}

test('any answer of a session, or its chat, brings the whole session, in order and nothing else', (t) => {
  const { chat, open } = session(t);
  const steps = (from) => open(from).said.map((e) => e.run?.synthesis.do_first || e.turn.next);
  const all = ['Ask the others', 'Show the price in euros', 'Show both prices', 'Print euros on the receipt'];
  for (const from of [{ chatId: chat.id }, { runId: '202612280905-aaaa' }, { runId: '202612280915-cccc' }]) assert.deepEqual(steps(from), all);
  assert.deepEqual(steps({ runId: '202612280916-dddd' }), ['Paint it green']);
});

test('an answer that was asked again counts once, as it is now', (t) => {
  const { runsDir, repo, open } = session(t);
  put(runsDir, { ...review('Show euros, large'), runId: '202612280906-eeee', question: 'Is euros right?', createdAt: at(6).toISOString(), workspacePath: repo, replaces: '202612280905-aaaa', results: [{ provider: 'Claude', parsed: {} }, { provider: 'Codex', parsed: {} }] });
  const steps = open({ runId: '202612280905-aaaa' }).said.map((e) => e.run?.synthesis.do_first || e.turn.next);
  assert.ok(steps.includes('Show euros, large') && !steps.includes('Show the price in euros'), steps.join(' | '));
});

test('page one says where it ended, what was found and whether it was looked up', (t) => {
  const { open, chat } = session(t);
  const { html, filename } = sessionPage(open({ chatId: chat.id }), { now: at(30) });
  const [one, rest] = plain(html).split('Everything that was said');
  assert.match(one, /Where it ended Print euros on the receipt/);
  assert.match(one, /The till has no paper Claude only\. It holds, says Sonnet who looked it up \(price\.txt:1\)/);
  assert.doesNotMatch(one, /Discounts count twice/, 'what is not so is never on page one');
  assert.match(rest, /Discounts count twice on a dozen Not so, says Sonnet who looked it up: It counts once\./, 'and never lost either');
  assert.match(rest, /What could be wrong, says Codex: Visitors bring dollars/);
  assert.match(rest, /everyone again, with the points of the others/);
  assert.match(one, /Opus \(claude-opus-4-8\)/);
  assert.match(one, /Claude \(opus, version unconfirmed\)/, 'a name alone is not a model');
  assert.match(html, /<li>Shorter<\/li><li>Clearer<\/li>/);
  assert.equal(filename, 'Council - Should prices be in euros - 2026-12-28.pdf');
});

test('nothing in an answer can run or load anything, and keys are hidden', (t) => {
  const { repo, home, chat, open } = session(t), key = 'sk-ant-api03-1234567890abcdef1234567890abcdef';
  addToChat({ repo, councilHome: home, chatId: chat.id, turn: { ask: `My key is ${key} <img src="http://bad.example/x">`, answer: 'Take it out.', by: 'Opus' }, now: at(20) });
  const { html, hidden } = sessionPage(open({ chatId: chat.id }));
  assert.ok(!html.includes(key) && hidden === 1);
  assert.match(plain(html), /1 thing that looked like a key or password is hidden/);
  assert.doesNotMatch(html, /<(script|img|iframe|link)/);
  assert.match(html, /default-src 'none'/);
});

test('one press gives the page a PDF with a name, and the page itself when no browser can make one', async (t) => {
  const { repo } = project(t);
  const { call, ask, options } = await appWith(t, { repo, home: process.env.COUNCIL_HOME });
  options.makePdf = async (html) => { assert.match(html, /Show the price in euros/); return Buffer.from('%PDF-made-up'); };
  const { review: r } = await call('council_ask', { question: 'Is the price clear?', approved: true, diff_mode: 'none', files: [] });
  const out = await call('council_save_session', { run_id: r.runId });
  assert.equal(Buffer.from(out.pdf, 'base64').toString(), '%PDF-made-up');
  assert.match(out.filename, /^Council - Is the price clear - \d{4}-\d\d-\d\d\.pdf$/);
  // The computer's own window asks first, so the name is there before the file is made
  assert.deepEqual([await call('council_save_session', { run_id: r.runId, as: 'name' })].map((o) => [o.pdf, /^Council - Is the price clear - [\d-]+$/.test(o.filename)]), [[true, true]]);
  const text = await call('council_save_session', { run_id: r.runId, as: 'txt' });
  assert.match(text.filename, /\.txt$/);
  assert.match(text.text, /Is the price clear\?[^]*Where it ended[^]*Show the price in euros[^]*Everything that was said/);
  assert.doesNotMatch(text.text, /<\/?\w|&(lt|gt|amp|quot);|\n{3}/, 'nothing of the page is left in it');
  assert.match((await call('council_save_session', { run_id: r.runId, as: 'html' })).html, /^<!doctype html>/);
  options.makePdf = async () => null;
  assert.match((await call('council_save_session', { run_id: r.runId })).html, /^<!doctype html>/);
  assert.match((await ask('council_save_session', { chat_id: 'none' })).error, /nothing in this session/);
});

test('the browser on this computer makes a real PDF and leaves nothing behind', { skip: !findBrowser() && 'no browser here' }, async () => {
  const left = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('council-pdf-')).length, before = left();
  const pdf = await htmlToPdf('<!doctype html><title>x</title><p>Hello');
  assert.equal(pdf?.subarray(0, 4).toString(), '%PDF');
  assert.ok(left() <= before);
  assert.equal(await htmlToPdf('x', { browser: '' }), null);
  assert.equal(await htmlToPdf('x', { browser: path.join(os.tmpdir(), 'no-such-browser') }), null);
});
