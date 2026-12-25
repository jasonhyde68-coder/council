import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { checkImageCompatibility, fanOutBlind, validateImages } from '../src/providers.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';

const TINY_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ZkAAAAASUVORK5CYII=';

test('UI replaces Add diff with Add context > Current code changes, removable chips, and screenshot handlers', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));

  assert.match(html, /id="attachDiffLabel">Add context<\/span>/);
  assert.match(html, /Current code changes/);
  assert.match(html, /Uncommitted changes since the last commit/);
  assert.match(html, /id="ctxAddScreenshotBtn"/);
  assert.match(html, /id="imageFileInput"/);
  assert.match(html, /id="contextChipsBar"/);
  assert.match(html, /id="imageCompatNotice"/);
  assert.match(script, /addEventListener\('paste'/);
  assert.match(script, /addEventListener\('drop'/);
  assert.match(script, /Use vision-capable reviewers only/);
});

test('validateImages and checkImageCompatibility enforce safe limits and never silently omit unsupported seats', () => {
  const valid = validateImages([{ name: 'ui.png', mimeType: 'image/png', dataBase64: TINY_PNG_B64 }]);
  assert.equal(valid.length, 1);
  assert.equal(valid[0].name, 'ui.png');
  assert.equal(valid[0].mimeType, 'image/png');

  assert.throws(() => validateImages([{ name: 'bad.svg', mimeType: 'image/svg+xml', dataBase64: TINY_PNG_B64 }]), /Unsupported image type/i);
  assert.throws(
    () => validateImages(Array.from({ length: 5 }, (_, i) => ({ name: `s${i}.png`, mimeType: 'image/png', dataBase64: TINY_PNG_B64 }))),
    /At most 4/i
  );

  const compatMixed = checkImageCompatibility(
    [
      { id: 'claude', provider: 'claude', model: 'anthropic/claude-sonnet-5.6' },
      { id: 'cursor', provider: 'cursor', model: 'cursor:auto' },
      { id: 'gemini', provider: 'gemini', model: 'gemini-3.8-flash' },
    ],
    {
      claude: { transport: 'OpenRouter (Anthropic Claude)' },
      cursor: { transport: 'Cursor Agent' },
      gemini: { transport: 'Gemini REST API' },
    }
  );
  assert.equal(compatMixed.allSupported, false);
  assert.deepEqual(compatMixed.supportedSeats.map((s) => s.provider), ['claude', 'gemini']);
  assert.deepEqual(compatMixed.unsupportedSeats.map((s) => s.provider), ['cursor']);

  const compatVisionOnly = checkImageCompatibility(
    [
      { id: 'claude', provider: 'claude', model: 'anthropic/claude-sonnet-5.6' },
      { id: 'gemini', provider: 'gemini', model: 'gemini-3.8-flash' },
    ],
    {
      claude: { transport: 'OpenRouter (Anthropic Claude)' },
      gemini: { transport: 'Gemini REST API' },
    }
  );
  assert.equal(compatVisionOnly.allSupported, true);
});

test('fanOutBlind delivers attached screenshots to every supported reviewer and records imagesDelivered', async () => {
  const received = {};
  const customCallers = {
    claude: async (_pkt, opts) => {
      received.claude = opts.images;
      return { provider: 'Claude', model: 'claude-sonnet', parsed: { verdict: 'Saw screenshot.', bugs_or_risks: [] } };
    },
    gemini: async (_pkt, opts) => {
      received.gemini = opts.images;
      return { provider: 'Gemini', model: 'gemini-3.8-flash', parsed: { verdict: 'Saw screenshot.', bugs_or_risks: [] } };
    },
  };

  const fan = await fanOutBlind(
    'Inspect this layout bug',
    ['claude', 'gemini'],
    'quick',
    customCallers,
    null,
    2,
    null,
    [{ name: 'bug.png', mimeType: 'image/png', dataBase64: TINY_PNG_B64 }]
  );

  assert.equal(fan.results.length, 2);
  assert.equal(received.claude.length, 1);
  assert.equal(received.claude[0].name, 'bug.png');
  assert.equal(received.gemini.length, 1);
  assert.equal(received.gemini[0].dataBase64, TINY_PNG_B64);
  assert.ok(fan.results.every((r) => r.imagesDelivered === 1));
});

test('standalone council_ask refuses to silently omit screenshots when an incompatible reviewer is selected', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-img-gate-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  execFileSync('git', ['init', '-q'], { cwd: repo });

  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: path.join(dir, 'home') });
  try {
    const res = await fetch(app.url + '/api/tool', {
      method: 'POST',
      headers: { 'x-council-token': app.sessionToken },
      body: JSON.stringify({
        name: 'council_ask',
        arguments: {
          repo_path: repo,
          question: 'Review this screenshot',
          seats: [
            { id: 'cursor-1', provider: 'cursor', model: 'cursor:auto' },
            { id: 'custom-2', provider: 'custom', model: 'local-llama' },
          ],
          images: [{ name: 'screen.png', mimeType: 'image/png', dataBase64: TINY_PNG_B64 }],
        },
      }),
    });
    const data = await res.json();
    assert.equal(data.ok, false);
    assert.match(data.error || '', /Screenshots cannot be sent|No reviewers|ready/i);
  } finally {
    app.server.close();
  }
});
