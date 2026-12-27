import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { pageWords } from './helpers/page-words.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';
import { extractRateLimitInfo } from '../src/providers.mjs';
import { searchSavedRuns } from '../src/synthesizer.mjs';

test('three-ring logo has symmetric bounds, reduced-motion guard, focus-visible styles, and narrow-screen rules', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));

  assert.match(html, /<symbol id="mark" viewBox="0 0 80 74">/);
  assert.match(html, /<symbol id="markSmall" viewBox="0 0 80 74">/, 'its own drawing for small sizes');
  for (const leaf of [1, 2, 3]) assert.ok(html.includes('stroke:var(--leaf-' + leaf + ',currentColor)'), 'one color per leaf');
  assert.match(html, /<circle cx="40" cy="38" r="3\.4" fill="currentColor"\/>/);
  assert.match(html, /<circle class="core-dot" cx="40" cy="38" r="3\.4" fill="var\(--accent\)"\/>/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /@media \(max-width: 520px\)/);
  assert.match(html, /id="srAnnouncer"[^>]*aria-live="polite"/);
  assert.match(html, /id="activityDrawer"/);
  assert.match(html, /id="activityBtn"/);
  assert.match(html, /id="closeModelsBtn"/);
  assert.match(script, /if \(!providerKey && panel && state\.view === 'start' && !state\.proseMode && !state\.paused && panel\.open\)[\s\S]*panel\.open = false;/);
  assert.match(script, /function syncPulseGridVisibility\(\)/);
  assert.match(script, /function replaceUnavailableSeat\(providerId\)/);
  assert.match(script, /Replace seat/);
  assert.match(html, /repeat\(auto-fit, minmax\(195px, 1fr\)\)/);
  assert.match(html, /@keyframes councilIdleOrbit/);
  assert.match(html, /@keyframes composerRimPulse/);
  assert.match(html, /\.composer\.thinking/);
});

test('Activity feed deduplicates notifications, keeps persistent warnings on clear, and supports dismissal', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  const code = script.slice(
    script.indexOf('function announceAccessible('),
    script.indexOf('function toggleRail(')
  );

  const els = {};
  const makeEl = () => {
    const classes = new Set(['hidden']);
    return {
      style: {},
      children: [],
      textContent: '',
      className: '',
      attrs: {},
      classList: {
        toggle(c, f) {
          const on = f === undefined ? !classes.has(c) : Boolean(f);
          if (on) classes.add(c); else classes.delete(c);
          return on;
        },
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        contains(c) { return classes.has(c); },
      },
      setAttribute(k, v) { this.attrs[k] = v; },
      addEventListener(ev, fn) { this['on' + ev] = fn; },
      append(...items) { this.children.push(...items); },
      appendChild(item) { this.children.push(item); return item; },
      set innerHTML(v) { if (v === '') this.children = []; },
    };
  };

  const state = { activityLog: [], activityUnread: 0 };
  const announced = [];
  const body = makeEl(); // what went wrong is also said on a narrow page, where nothing else is
  const api = runInNewContext(code + '\n({ recordActivity, renderActivityFeed, setToast })', {
    state,
    ...pageWords(state),
    document: {
      getElementById: (id) => (els[id] ??= makeEl()),
      createElement: () => makeEl(),
      body,
    },
    clearTimeout() {},
    setTimeout: (fn, wait) => {
      if (wait > 100) return;
      fn();
      if (els.srAnnouncer?.textContent) announced.push(els.srAnnouncer.textContent);
    },
  });

  // What people just did themselves is said once and leaves nothing to check
  for (const words of ['Developer view', 'Guided view', 'Copied Markdown.', 'Opened council', 'Saved. At the table: Claude, Gemini.', 'Nothing here is limited or an error.']) api.setToast(words);
  assert.deepEqual([state.activityLog.length, state.activityUnread], [0, 0]);
  assert.equal(body.classList.contains('went-wrong'), false);
  assert.equal(els.toast.textContent, 'Nothing here is limited or an error.', 'it still shows for a moment');
  api.setToast('That did not work. Your review has not changed.');
  assert.equal(body.classList.contains('went-wrong'), true);
  state.activityLog.length = 0;
  state.activityUnread = 0;
  assert.ok(announced.includes('Developer view'), 'and is still read out');

  // Deduplication: the same news twice creates 1 entry with count 2
  let opened = 0;
  const open = ['Open it', () => { opened += 1; }];
  api.setToast('Answer ready.', open);
  api.setToast('Answer ready.', open);
  assert.equal(state.activityLog.length, 1);
  assert.equal(state.activityLog[0].count, 2);
  assert.equal(state.activityUnread, 1);

  // Its next step is a button right there, and using it settles the alert
  const step = () => els.activityLogList.children[0].children.find((b) => b.textContent === 'Open it');
  step().onclick();
  assert.deepEqual([opened, state.activityLog.length], [1, 0]);
  api.setToast('Answer ready.', open);

  // Persistent warning stays even when Clear is clicked
  api.setToast('Codex unavailable (cooldown until 3:52 PM).');
  assert.equal(state.activityLog.length, 2);
  assert.equal(state.activityLog[0].persistent, true);
  assert.ok(announced.some((t) => t.includes('Codex unavailable')));

  els.clearActivityBtn.onclick();
  assert.equal(state.activityLog.length, 1);
  assert.match(state.activityLog[0].title, /Codex unavailable/);

  // Opening Activity drawer resets unread badge
  els.activityBtn.onclick();
  assert.equal(state.activityUnread, 0);
  assert.equal(els.activityBadge.classList.contains('hidden'), true);
});

test('extractRateLimitInfo captures real provider rate-limit headers and never invents percentages when absent', () => {
  const anth = extractRateLimitInfo({
    'anthropic-ratelimit-tokens-remaining': '75000',
    'anthropic-ratelimit-tokens-limit': '100000',
    'anthropic-ratelimit-tokens-reset': '2026-12-24T15:00:00Z',
  });
  assert.equal(anth.pctRemaining, 75);
  assert.equal(anth.unit, 'tokens');
  assert.equal(anth.reset, '2026-12-24T15:00:00Z');

  const openai = extractRateLimitInfo({
    'x-ratelimit-remaining-requests': '18',
    'x-ratelimit-limit-requests': '100',
    'x-ratelimit-reset-requests': '42s',
  });
  assert.equal(openai.pctRemaining, 18);
  assert.equal(openai.unit, 'requests');

  // Missing or non-numeric headers return null (never fake a percentage)
  assert.equal(extractRateLimitInfo({}), null);
  assert.equal(extractRateLimitInfo({ 'x-ratelimit-remaining': '10' }), null);

  // The Health panel is there, with honest labels
  const html = renderInteractiveFlightCard();
  assert.match(html, /id="memberPulseGrid"/);
  assert.match(html, /Provider does not report % quota/);
  assert.match(html, /provider header/);
});

test('searchSavedRuns greps buried findings with snippets, respects workspaceFilter, and UI wires Ctrl+K + safe highlight callout', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-grep-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const makeRun = (runId, workspacePath, data) => {
    const rdir = path.join(dir, runId);
    fs.mkdirSync(rdir, { recursive: true });
    fs.writeFileSync(path.join(rdir, 'run.json'), JSON.stringify({ runId, workspacePath, createdAt: '2026-12-24T14:00:00Z', ...data }));
  };

  makeRun('202612241400-aaaa', '/ws/council', {
    question: "Find Robert's Rules of Order",
    synthesis: {
      do_first: 'Keep reload restoration scoped per tab.',
      only_one: [{ reviewer: 'Codex', point: 'Shared liveUiState leaks review across workspaces.' }],
      conflicts: [],
      agree: [],
    },
    results: [{ provider: 'Codex', parsed: { verdict: 'Fix liveUiState leak first.', bugs_or_risks: [] } }],
  });
  makeRun('202612241401-bbbb', '/ws/private-other', {
    question: 'Unrelated secret workspace',
    synthesis: { do_first: 'Mentions liveUiState in another workspace.' },
    results: [],
  });

  const hits = searchSavedRuns({
    query: 'liveUiState',
    runsDir: dir,
    workspaceFilter: (ws) => ws === '/ws/council',
  });
  assert.equal(hits.length, 1);
  assert.equal(hits[0].runId, '202612241400-aaaa');
  assert.ok(hits[0].snippets.some((s) => /liveUiState/i.test(s.text)));

  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));
  assert.match(html, /id="railSearchInput"/);
  assert.match(html, /id="reviewMatchCallout"/);
  assert.match(script, /council_search_runs/);
  assert.match(script, /appendHighlightedText/);
});
