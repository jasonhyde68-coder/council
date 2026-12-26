import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { findLocalCliOnPath } from '../src/providers.mjs';

const own = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-programs-')));
const before = process.env.PATH;
test.after(() => { process.env.PATH = before; fs.rmSync(own, { recursive: true, force: true }); });
const windows = process.platform === 'win32';
const put = (dir, name) => {
  const file = path.join(own, dir, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, windows ? '@echo off\r\n' : '#!/bin/sh\n', { mode: 0o755 });
  return file;
};

test('programs are found where the computer itself would find them', () => {
  const name = 'council-made-up-tool';
  const real = put('second', name + (windows ? '.cmd' : ''));
  put('third', name + (windows ? '.cmd' : ''));
  fs.mkdirSync(path.join(own, 'first', name), { recursive: true }); // a folder of that name is no program
  process.env.PATH = ['first', 'missing', 'second', 'third'].map((d) => path.join(own, d)).join(path.delimiter) + path.delimiter + before;
  assert.equal(findLocalCliOnPath(name), real);
  assert.equal(execFileSync(windows ? 'where.exe' : 'which', [name], { encoding: 'utf8' }).split(/\r?\n/)[0].trim(), real, 'the same one');
  assert.equal(findLocalCliOnPath('council-not-there'), '');
  fs.rmSync(real);
  assert.match(findLocalCliOnPath(name), /third/, 'and it notices at once when one is gone');
});
