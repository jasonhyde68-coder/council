import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { getActiveCliWarning, getActiveCooldown, inspectCliOutputForWarnings, ownWords } from '../src/providers.mjs';
import { appWith } from './helpers/stand-ins.mjs';

function throwaway(t) {
  const own = fs.mkdtempSync(path.join(os.tmpdir(), 'council-look-'));
  const before = { COUNCIL_HOME: process.env.COUNCIL_HOME, COUNCIL_RUNS_DIR: process.env.COUNCIL_RUNS_DIR };
  Object.assign(process.env, { COUNCIL_HOME: path.join(own, 'home'), COUNCIL_RUNS_DIR: path.join(own, 'runs') });
  t.after(() => {
    for (const [k, v] of Object.entries(before)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    fs.rmSync(own, { recursive: true, force: true, maxRetries: 5 });
  });
  return own;
}

test('asked for only a look, the app shows what would go out and asks nobody', async (t) => {
  const own = throwaway(t), repo = path.join(own, 'shop');
  fs.mkdirSync(repo);
  fs.writeFileSync(path.join(repo, 'price.txt'), 'Coffee: 3 dollars');
  for (const args of [['init', '-q'], ['add', '.'], ['-c', 'user.name=T', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', 'Shop']]) execFileSync('git', args, { cwd: repo, stdio: 'ignore' });
  const { call, sent } = await appWith(t, { repo, home: path.join(own, 'home') });
  const ask = { question: 'Euros or dollars?', files: ['price.txt'], seats: [{ provider: 'claude' }, { provider: 'codex' }] };
  const look = await call('council_ask', { ...ask, preview: true });
  assert.equal(sent.length, 0, 'nobody was asked');
  assert.deepEqual(look.manifest.includedFiles, ['price.txt']);
  assert.ok(look.cost);
  assert.equal(look.review, undefined);
  assert.equal(fs.existsSync(path.join(own, 'runs')) ? fs.readdirSync(path.join(own, 'runs')).length : 0, 0, 'and nothing was saved');
  assert.ok((await call('council_ask', ask)).review);
  assert.ok(sent.length > 0, 'without the look it does ask');
});

// Codex writes the whole question to its log, with the files that went along
const file = '- **What broke:** agents hit usage limits (*"You\'re out of usage until 10:50 AM"*).';
const log = (end) => ['OpenAI Codex', '--------', 'user', '# QUESTION', 'What do you think of this file?', '  ' + file, '--------', end].join('\r\n');
const sentText = '# QUESTION\nWhat do you think of this file?\n' + file;

test('a file that mentions a usage limit is not a warning from Codex', (t) => {
  throwaway(t);
  inspectCliOutputForWarnings('codex', log('codex\nThe usage limit in this file is an example.\ntokens used'), 'The usage limit in this file is an example.', false, sentText);
  assert.equal(getActiveCliWarning('codex'), null);
  inspectCliOutputForWarnings('codex', log('ERROR: network is down'), '', true, sentText);
  assert.equal(getActiveCooldown('codex'), null, 'another failure does not make it a usage limit either');
});

test('a real usage limit is still seen, with its own time and not the one in the file', (t) => {
  throwaway(t);
  const soon = new Date(Date.now() + 40 * 60_000), at = soon.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  inspectCliOutputForWarnings('codex', log("ERROR: You've hit your usage limit. Try again at " + at + '.'), '', true, sentText);
  assert.equal(getActiveCooldown('codex').resetLabel, at);
  assert.match(getActiveCliWarning('codex').message, /You've hit your usage limit/);
});

test('every app is checked against what it was sent', () => {
  assert.equal(ownWords('one\r\n  two  \nthree', 'two', undefined), 'one\nthree');
  const calls = fs.readFileSync(new URL('../src/providers.mjs', import.meta.url), 'utf8').match(/^ +inspectCliOutputForWarnings\(.*\);$/gm);
  assert.equal(calls.length, 3);
  for (const line of calls) assert.match(line, /(fullPrompt|packetText\}`)\);$/);
});
