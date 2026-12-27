import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const page = read('COUNCIL.md');

test('everything COUNCIL.md sends someone to is there', () => {
  const files = [...page.matchAll(/\]\(([^)#:]+)\)/g), ...page.matchAll(/`((?:src|scripts|desktop)\/[^`]+)`/g)].map((m) => m[1]);
  assert.ok(files.length > 20, 'the page still says where to go');
  for (const file of files) assert.ok(fs.existsSync(new URL('../' + file, import.meta.url)), file + ' is named on COUNCIL.md and does not exist');
});

test('it stays one page, so everyone reads all of it', () => {
  assert.ok(page.split('\n').length <= 100 && page.length <= 7500, 'COUNCIL.md is getting long: put something in place of what is there, or in the page it belongs to');
});

test('whoever opens the project is sent to COUNCIL.md', () => {
  for (const file of ['README.md', 'AGENTS.md', 'CLAUDE.md', 'GEMINI.md']) assert.match(read(file), /COUNCIL\.md/, file);
});

test('what COUNCIL.md says about Council is still so', () => {
  const most = [...new Set([...read('src/server.mjs').matchAll(/ANY_SEAT\)\.min\(2\)\.max\((\d+)\)/g)].map((m) => m[1]))];
  assert.deepEqual(most, ['7'], 'the page says up to seven members');
  assert.match(page, /Up to seven, the Lead included/);
  assert.match(read('src/desktop-app.mjs'), /PUBLISHED = \{ win32: '', darwin: '', linux: '' \}/, 'the installers are out: take that line off COUNCIL.md');
  assert.match(page, /One invocation\. Multiple minds\. One direction\./);
});
