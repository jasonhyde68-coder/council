import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  buildPromptCraftQuestion,
  deletePrompt,
  listPrompts,
  recordPromptUse,
  savePrompt,
  togglePromptFavorite,
} from '../src/prompts.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

test('Prompt Library saves, versions without losing history, favorites, searches, and deletes cleanly', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-prompts-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));

  const p1 = savePrompt({
    title: 'Calm luxury UI critic',
    body: 'Critique layout hierarchy, whitespace rhythm, and typographic restraint.',
    tags: ['design', 'craft'],
    mode: 'converge',
    councilHome: home,
  });
  assert.equal(p1.version, 1);
  assert.equal(p1.favorite, false);

  const fav = togglePromptFavorite({ id: p1.id, councilHome: home });
  assert.equal(fav.favorite, true);

  // Updating body increments version and preserves prior version in history
  const v2 = savePrompt({
    id: p1.id,
    title: 'Calm luxury UI critic',
    body: 'Critique visual hierarchy, micro-typography, contrast, and calm motion.',
    tags: ['design', 'craft'],
    councilHome: home,
  });
  assert.equal(v2.version, 2);
  assert.equal(v2.history.length, 1);
  assert.match(v2.history[0].body, /whitespace rhythm/);

  const p2 = savePrompt({
    title: 'Security threat model',
    body: 'Enumerate trust boundaries and fail-closed authorization paths.',
    tags: ['security'],
    councilHome: home,
  });

  // Favorites sort first; search filters by title/body/tag
  const all = listPrompts({ councilHome: home });
  assert.equal(all[0].id, p1.id);
  assert.equal(all[1].id, p2.id);

  assert.equal(listPrompts({ query: 'trust boundaries', councilHome: home }).length, 1);
  assert.equal(listPrompts({ favoritesOnly: true, councilHome: home }).length, 1);

  const used = recordPromptUse({ id: p1.id, councilHome: home });
  assert.equal(used.uses, 1);

  deletePrompt({ id: p2.id, councilHome: home });
  assert.equal(listPrompts({ councilHome: home }).length, 1);
});

test('buildPromptCraftQuestion supports both Converge and Vary Wildly modes', () => {
  const conv = buildPromptCraftQuestion({ roughIntent: 'make my app feel high craft', style: 'converge' });
  assert.match(conv, /CONVERGE ON ONE EXPERT PROMPT/);
  assert.match(conv, /make my app feel high craft/);

  const vary = buildPromptCraftQuestion({ roughIntent: 'make my app feel high craft', style: 'vary' });
  assert.match(vary, /VARY WILDLY/);
  assert.match(vary, /make my app feel high craft/);
});

test('standalone council_prompts API round-trips and UI wires Prompt Library + Craft prompt', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-prompts-web-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  execFileSync('git', ['init', '-q'], { cwd: repo });

  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: path.join(dir, 'home') });
  try {
    const call = async (args) =>
      (await fetch(app.url + '/api/tool', {
        method: 'POST',
        headers: { 'x-council-token': app.sessionToken },
        body: JSON.stringify({ name: 'council_prompts', arguments: args }),
      })).json();

    const saved = await call({ op: 'save', title: 'My brought-in prompt', body: 'Act as a systems architect.', tags: 'arch' });
    assert.equal(saved.ok, true);
    assert.equal(saved.result.structuredContent.prompts.length, 1);

    const brief = await call({ op: 'craft_brief', rough_intent: 'calm design', style: 'vary' });
    assert.equal(brief.ok, true);
    assert.match(brief.result.structuredContent.question, /VARY WILDLY/);

    const html = renderInteractiveFlightCard();
    const script = html.split('<script>')[1].split('</script>')[0];
    assert.doesNotThrow(() => new Function(script));
    assert.match(html, /id="railPromptsBtn"/);
    assert.match(html, /id="viewPrompts"/);
    assert.match(html, /id="craftPromptBtn"/);
    assert.match(html, /id="saveReviewPromptBtn"/);
  } finally {
    app.server.close();
  }
});
