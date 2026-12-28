import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { checkProviderStatus, callCursor, callCustom } from '../src/providers.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

test('checkProviderStatus reports cursor, openrouter, and custom separately', () => {
  const status = checkProviderStatus();
  assert.ok(status.cursor && typeof status.cursor.ready === 'boolean');
  assert.ok(status.openrouter && typeof status.openrouter.ready === 'boolean');
  assert.ok(status.custom && typeof status.custom.ready === 'boolean');
  assert.ok(status.claude && status.codex && status.gemini);
});

test('callCursor fails cleanly with setup instructions when cursor-agent is not installed', async () => {
  const prev = process.env.COUNCIL_CURSOR_BIN;
  process.env.COUNCIL_CURSOR_BIN = 'C:\\nonexistent\\cursor-agent.exe';
  try {
    await assert.rejects(
      () => callCursor('Test question', { modelOverride: 'cursor:auto' }),
      /Install cursor-agent/i
    );
  } finally {
    if (prev === undefined) delete process.env.COUNCIL_CURSOR_BIN;
    else process.env.COUNCIL_CURSOR_BIN = prev;
  }
});

test('callCustom talks to a local OpenAI-compatible loopback endpoint and parses JSON review', async () => {
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({
        choices: [{
          finish_reason: 'stop',
          message: {
            content: JSON.stringify({
              verdict: 'Custom local model replied cleanly',
              key_points: ['Local endpoint verified'],
              bugs_or_risks: [],
              recommended_action: 'Proceed with local custom model',
            }),
          },
        }],
        usage: { prompt_tokens: 10, completion_tokens: 12 },
      }));
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const prevUrl = process.env.COUNCIL_CUSTOM_BASE_URL;
  const prevModel = process.env.COUNCIL_CUSTOM_MODEL;
  process.env.COUNCIL_CUSTOM_BASE_URL = `http://127.0.0.1:${port}/v1`;
  process.env.COUNCIL_CUSTOM_MODEL = 'local-llama-test';

  try {
    const status = checkProviderStatus();
    assert.equal(status.custom.ready, true);
    const out = await callCustom('Test custom endpoint', { modelOverride: 'local-llama-test' });
    assert.equal(out.provider, 'Custom');
    assert.equal(out.model, 'local-llama-test');
    assert.equal(out.parsed.verdict, 'Custom local model replied cleanly');
  } finally {
    server.close();
    if (prevUrl === undefined) delete process.env.COUNCIL_CUSTOM_BASE_URL;
    else process.env.COUNCIL_CUSTOM_BASE_URL = prevUrl;
    if (prevModel === undefined) delete process.env.COUNCIL_CUSTOM_MODEL;
    else process.env.COUNCIL_CUSTOM_MODEL = prevModel;
  }
});

test('chair picker renders all 7 chairs, vacant bench, and all 6 provider connections', () => {
  const html = renderInteractiveFlightCard(
    {
      snapshot: { repoName: 'council', branch: 'main', dirtyFiles: [] },
      view: 'start',
      activity: 'idle',
    },
    checkProviderStatus(),
    []
  );
  for (let i = 0; i < 7; i++) {
    assert.ok(html.includes(`id="tableChairSlot${i}"`), `missing slot ${i}`);
  }
  assert.ok(html.includes('id="vacantChairs"'));
  assert.ok(html.includes('function chooseChair('));
  for (const name of ["claude: 'Claude'", "codex: 'Codex'", "gemini: 'Gemini'", "cursor: 'Cursor'", "openrouter: 'OpenRouter'", "custom: say('Custom or local model')"]) assert.ok(html.includes(name), `missing ${name}`);
  assert.ok(html.includes('Use custom model ID'));
});

test('squeezed into a small window, the names stay beside the icons and the columns under each other', async () => {
  const css = (await import('node:fs')).readFileSync(new URL('../src/card-ui.mjs', import.meta.url), 'utf8');
  const tight = css.slice(css.indexOf('.one-screen .member-picker:is(.tight-1,.tight-2,.tight-3) section button{'));
  assert.match(tight, /^[^\n]*\n[^\n]*:has\(>\.pick-orb\)\{[^}]*padding-left:5\dpx/, 'the room for the icon comes back after the squeeze');
  assert.match(css, /@media \(min-width:560px\)\{\.one-screen \.member-picker:is\(\.tight-2,\.tight-3\) \.picks\{grid-template-columns:1fr 1fr/);
});
