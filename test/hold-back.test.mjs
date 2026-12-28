import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildContextPacket, filterGitDiff } from '../src/context.mjs';
import { isExcludedPath, loadCouncilIgnore, scanSecrets } from '../src/hold-back.mjs';

const folder = (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'council-hold-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};

// Git itself is the judge here: whatever Git leaves out by these rules, Council leaves out too
test('.councilignore leaves out everything the same lines in .gitignore would', (t) => {
  const dir = folder(t);
  const files = ['app.log', 'logs/a.log', 'logs/deep/b.log', 'private/plan.md', 'apps/private/plan.md', 'private.md', 'data/a.csv', 'data/more/b.csv', 'data/keep.csv',
    'src/x.js', 'src/a/x.js', 'src/a/b/x.js', 'docs/one/two.md', 'a1.txt', 'ab.txt', 'a-.txt', 'notes.txt', 'sub/notes.txt', '#odd.md', '!odd.md', 'with space/f.md', 'a+b(1).md', 'logs/keep.log'];
  for (const f of files) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), 'x'); }
  const git = (...args) => execFileSync('git', ['-c', 'core.ignorecase=false', ...args], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  git('init', '-q');
  const kept = [];
  for (const rules of [['*.log'], ['private'], ['private/'], ['/private/'], ['data/*.csv'], ['data/**'], ['**/x.js'], ['src/**/x.js'], ['/notes.txt'], ['notes.txt'], ['a?.txt'], ['a[0-9].txt'], ['a[!0-9].txt'],
    ['*.csv', '!keep.csv'], ['data/', '!data/keep.csv'], ['*.log', '!logs/keep.log'], ['\\#odd.md'], ['\\!odd.md'], ['with space/'], ['a+b(1).md'], ['*'], ['docs/**/two.md'], ['# only a note'], ['**/private/**'], ['*'], ['**'], ['**/'], ['/*'], ['*o*s*.txt'], ['*.*'], ['p*e'], ['a[b-z].txt'], ['src/*/x.js'], ['/**/x.js'], ['logs/**/*.log'], ['*/a.csv'], ['private*']]) {
    fs.writeFileSync(path.join(dir, '.gitignore'), rules.join('\n') + '\n');
    fs.writeFileSync(path.join(dir, '.councilignore'), rules.join('\n') + '\n');
    const mine = loadCouncilIgnore(dir);
    const left = git('ls-files', '-z', '--others', '--ignored', '--exclude-standard').split('\0').filter((f) => files.includes(f));
    for (const f of left) assert.ok(isExcludedPath(f, mine), `${rules.join(' + ')} has to hold back ${f}`);
    for (const f of files) if (!left.includes(f) && isExcludedPath(f, mine)) kept.push(`${rules.join(' + ')}: ${f}`);
  }
  assert.deepEqual(kept, [], 'and nothing more than Git does');
});

test('the ways a rule used to do nothing without a word', (t) => {
  const dir = folder(t), at = path.join(dir, '.councilignore');
  for (const [how, bytes] of Object.entries({
    'UTF-16, as Windows PowerShell writes it': Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('*.log\r\nprivate\r\n', 'utf16le')]),
    'the other way round': Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from('*.log\r\nprivate\r\n', 'utf16le').swap16()]),
    'UTF-8 with a mark in front': Buffer.from('\uFEFF*.log\nprivate\n'),
  })) {
    fs.writeFileSync(at, bytes);
    assert.ok(isExcludedPath('app.log', loadCouncilIgnore(dir)) && isExcludedPath('private/a.md', loadCouncilIgnore(dir)), how);
  }
  assert.ok(isExcludedPath('private/a.md', ['private\\']), 'a Windows slash');
  assert.ok(isExcludedPath('data/old/a.csv', ['data\\old']));
  assert.ok(isExcludedPath('Private/a.md', ['private/']), 'big or small letters');
  assert.ok(isExcludedPath('apps/src/x.js', ['src/x.js']), 'held back in deeper folders before, and still');
  assert.ok(isExcludedPath('private\\a.md', ['private/']));
  assert.ok(!isExcludedPath('src/app.js', []));
});

test('changes are held back too: in a merge, and in a project inside a bigger repository', (t) => {
  const merging = 'diff --cc private/a.md\nindex 1,2..3\n+secret plan\ndiff --git a/ok.js b/ok.js\n+fine\n';
  const { filtered, excludedFromDiff } = filterGitDiff(merging, ['private/']);
  assert.ok(!filtered.includes('secret plan') && filtered.includes('fine'));
  assert.equal(excludedFromDiff.length, 1);

  const top = folder(t), shop = path.join(top, 'apps', 'shop');
  const files = ['private/plan.md', 'data/a.csv', 'ok.js'];
  const put = (text) => files.forEach((f) => { fs.mkdirSync(path.dirname(path.join(shop, f)), { recursive: true }); fs.writeFileSync(path.join(shop, f), `${text} ${f}\n`); });
  put('old');
  fs.writeFileSync(path.join(shop, '.councilignore'), '/private/\ndata/*.csv\n');
  const git = (...args) => execFileSync('git', args, { cwd: top, stdio: 'ignore' });
  git('init', '-q'); git('config', 'user.name', 'T'); git('config', 'user.email', 't@council.local'); git('add', '-A'); git('commit', '-qm', 'x');
  put('CHANGED');
  const sent = JSON.stringify(buildContextPacket({ question: 'q', repoPath: shop, diffMode: 'head' }));
  assert.ok(sent.includes('CHANGED ok.js'));
  assert.ok(!sent.includes('CHANGED private') && !sent.includes('CHANGED data'));
});

// Put together here, so no made-up key stands in this file as if it were real
const fake = (...parts) => parts.join('');
const long = 'aB3dE6gH9jK2mN5pQ8sT1vW4xY7zA0cD3fG6';

test('secrets are caught, and taken out whole', () => {
  const secrets = {
    jwt: [fake('ey', 'JhbGciOiJIUzI1NiJ9.', 'ey', 'JzdWIiOiIxMjM0In0.', long)],
    bearer: ['Authorization: Bearer ', long],
    stripe: ['key ', fake('sk_', 'live_', long)],
    github: ['', fake('github_', 'pat_', long)],
    gitlab: ['', fake('gl', 'pat-', long)],
    slack: ['', fake('xo', 'xb-', '1234567890-', long)],
    npm: ['//registry.npmjs.org/:_authToken=', fake('npm', '_', long)],
    google: ['', fake('GOC', 'SPX-', long)],
    'address of a database': ['DATABASE_URL=postgres://shop:', 'hunter2hunter2', '@db.example.com/shop'],
    'longer name': ['DB_PASSWORD=', 'correcthorsebattery'],
    'in a change': ['+DB_PASSWORD=', 'correcthorsebattery'],
    exported: ['export STRIPE_SECRET=', 'q8Zr2LmN0p'],
    yaml: ['  client_secret: ', long],
    code: ['const clientSecret = "', long, '";'],
    json: ['"dbPassword": "', 'Tr0ub4dor&3', '",'],
    aws: ['aws_secret_access_key = ', 'wJalrXUtnFEMIK7MDENGbPxRfiCYzzzzzzKEY1'],
  };
  for (const [kind, [before, secret = '', after = '']] of Object.entries(secrets)) {
    const text = `one\n${before}${secret}${after}\ntwo`, { findings, text: out } = scanSecrets(text, true);
    assert.equal(findings.reduce((n, f) => n + f.count, 0), 1, `${kind}: counted once`);
    assert.ok(!out.includes(secret || before), `${kind}: gone`);
    assert.ok(out.startsWith('one\n') && out.endsWith('\ntwo'), kind);
    assert.equal(scanSecrets(text).text, text, 'without hiding, the text stays as it was');
  }
  const cut = `-----BEGIN PRIVATE KEY-----\n${long}${long}\n${long}${long}\nrest`;
  assert.equal(scanSecrets(cut, true).text, '<REDACTED_SECRET>\nrest', 'a key that was cut off before its end');
  assert.equal(scanSecrets(scanSecrets(cut, true).text).findings.length, 0, 'what was hidden is not found again');
});

test('ordinary code is not taken for a secret', () => {
  for (const line of ['const secret = form.secret;', 'password: process.env.DB_PASS,', 'progressToken: messageId,', '  authToken: userSession', "type: 'password', name: 'new-password'", 'DB_PASSWORD=${DB_PASSWORD}', 'API_TOKEN=<your token>',
    'API_TOKEN=your-api-token-here', "headers: { Authorization: 'Bearer ' + token }", 'Authorization: Bearer YOUR_TOKEN_GOES_HERE_PLEASE', 'postgres://user:password@localhost/db', 'https://example.com:8080/a@b',
    'function resetToken(user) {', 'token: string;', "csrfToken: 'x-csrf-token'", 'maxTokens: 4096', 'const TOKEN_LIMIT = 28000;', '<label>Password: <input></label>', 'secret: true']) {
    assert.deepEqual(scanSecrets(line).findings, [], line);
  }
});

test('a very long line does not hold Council up', () => {
  const t0 = performance.now();
  for (const piece of ['a', 'password', 'token_', 'http://a:', '-----BEGIN PRIVATE KEY-----', 'eyJaaaaaaaaaa.', '${']) scanSecrets(piece.repeat(200_000 / piece.length), true);
  isExcludedPath(`${'a/'.repeat(200)}b`, ['**/a/**/a/**/a/**/c', '*a*a*a*a*a*c', `${'*a'.repeat(20)}*c`]);
  isExcludedPath('a'.repeat(250), [`${'*a'.repeat(20)}*c`]);
  assert.ok(performance.now() - t0 < 4000, String(performance.now() - t0));
});
