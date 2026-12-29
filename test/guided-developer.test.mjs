import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { pageWords } from './helpers/page-words.mjs';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { renderInteractiveFlightCard, renderMcpAppHtml } from '../src/card-ui.mjs';
import { whoAnswered } from '../src/own-service.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';

test('companion sidebar complements host chat without duplicating standalone composer', () => {
  const standaloneHtml = renderInteractiveFlightCard(
    { snapshot: { repoName: 'council', branch: 'main', dirtyFiles: [] } },
    { claude: { ready: true }, codex: { ready: true }, gemini: { ready: true } }
  );
  const companionHtml = renderMcpAppHtml(
    { snapshot: { repoName: 'council', branch: 'main', dirtyFiles: [] } },
    { claude: { ready: true }, codex: { ready: true }, gemini: { ready: true } }
  );

  // Both surfaces produce valid inline JS
  for (const html of [standaloneHtml, companionHtml]) {
    const script = html.split('<script>')[1].split('</script>')[0];
    assert.doesNotThrow(() => new Function(script));
  }

  assert.match(standaloneHtml, /data-surface="standalone"/);
  assert.match(companionHtml, /data-surface="companion"/);
  assert.match(companionHtml, /id="composerCard" class="composer"/); // the chamber stands open in the panel too
  assert.match(companionHtml, /id="companionOverview"/);
  assert.doesNotMatch(standaloneHtml, /tonePlainBtn|toneTechBtn/, 'one view for everyone');
  assert.match(standaloneHtml, /id="toggleDetailsBtn"/);
  assert.match(standaloneHtml, /Configured:/);
});

test('Details show more of the same answer: nothing is asked again, and the draft and the ticks stay', async () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  const reviewCode = script.slice(
    script.indexOf('function renderParticipantBreakdown('),
    script.indexOf('function renderShipView()')
  );

  const els = {};
  function makeEl(tag = 'div') {
    const classes = new Set();
    const el = {
      tagName: tag.toUpperCase(),
      style: {},
      dataset: {},
      children: [],
      textContent: '',
      value: '',
      checked: false,
      hidden: false,
      className: '',
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        toggle(c, force) {
          const on = force === undefined ? !classes.has(c) : Boolean(force);
          if (on) classes.add(c); else classes.delete(c);
          return on;
        },
        contains(c) { return classes.has(c); },
      },
      append(...items) { this.children.push(...items); },
      appendChild(item) { this.children.push(item); return item; },
      querySelectorAll(sel) {
        if (sel === 'input[type=checkbox]') {
          const out = [];
          const walk = (n) => {
            if (!n || typeof n !== 'object') return;
            if (n.tagName === 'INPUT' && n.type === 'checkbox') out.push(n);
            if (Array.isArray(n.children)) n.children.forEach(walk);
          };
          walk(this);
          return out;
        }
        return [];
      },
      get childNodes() { return this.children; },
      set innerHTML(v) { if (v === '') this.children = []; },
      replaceChildren(...items) { this.children = items; },
      setAttribute() {},
    };
    return el;
  }

  const textOf = (node) => {
    if (typeof node === 'string') return node;
    if (!node) return '';
    return (node.textContent || '') + (Array.isArray(node.children) ? node.children.map(textOf).join(' ') : '');
  };

  const state = {
    details: false,
    scope: 'repo',
    repoPath: '/repo/council',
    branch: 'main',
    objective: 'unsent follow-up draft',
    parentRunId: 'run-parent-1',
    showFullDetails: false,
    uncheckedCatches: {},
    usageOneLiner: 'Today: $0.00 (local)',
    providers: {
      claude: { ready: true },
      codex: { ready: true },
      gemini: { ready: true },
    },
    review: {
      runId: '202612241801-a179',
      parentRunId: 'run-parent-1',
      workspacePath: '/repo/council',
      workstreamId: 'ws-1',
      allowedProviders: ['codex'],
      manifest: { includedFiles: ['src/web-app.mjs'], diffMode: 'none', diffHunks: 0 },
      question: 'Verify restoration safety',
      respondedCount: 1,
      totalSeats: 2,
      failures: [{ provider: 'Claude', status: 'cooldown' }],
      doFirst: 'Keep tab restoration scoped by explicit workspace and run ID.',
      onlyOne: [
        { reviewer: 'Codex', point: 'Shared live state leaks across tabs.' },
        { reviewer: 'Codex', point: 'Latest-run fallback collides across sessions.' },
      ],
      conflicts: [{ topic: 'Order of slices', settle_check: 'Fix restoration first.' }],
      agree: [{ point: 'Preserve passing offline tests.' }],
      rawSeats: [
        {
          id: 'codex-1',
          provider: 'Codex',
          model: 'codex-cli',
          durationMs: 1400,
          parsed: {
            verdict: 'Fix isolation first.',
            bugs_or_risks: [{ severity: 'high', location: 'src/web-app.mjs:77', issue: 'Shared liveUiState leaks review.' }],
          },
        },
      ],
    },
  };

  const providerCalls = [];
  const prefsCalls = [];
  const ctx = {
    state,
    ...pageWords(state),
    standaloneCfg: true,
    appLook: true,
    mcpHostReady: false,
    hostCapabilities: null,
    seatToneClass: (x) => String(x || '').toLowerCase(),
    addFix: () => false, offerTicked() {}, whoAnswered,
    document: {
      getElementById: (id) => (els[id] ??= makeEl('div')),
      createElement: (tag) => makeEl(tag),
      createTextNode: (t) => String(t),
    },
    callMcpTool: async (name, args) => {
      if (name === 'council_ask' || name === 'council_verify') providerCalls.push(name);
      if (name === 'council_set_prefs') prefsCalls.push(args);
      return { ok: true };
    },
    setToast() {},
    renderAll() { api.renderReviewView(); },
  };

  const api = runInNewContext(
    reviewCode + '\n({ renderReviewView, renderParticipantBreakdown, renderDeveloperMeta })',
    ctx
  );

  // 1. Details closed: the step, and who gave no answer
  api.renderReviewView();
  assert.equal(els.reviewFullDetails.classList.contains('hidden'), true);
  assert.equal(els.reviewDoFirst.textContent, 'Keep tab restoration scoped by explicit workspace and run ID.');
  assert.equal(textOf(els.participantBreakdown), 'No answer from Claude (at its limit)');

  // Untick the second finding before opening Details
  const boxes1 = els.reviewCatches.querySelectorAll('input[type=checkbox]');
  assert.equal(boxes1.length, 2);
  boxes1[1].checked = false;
  boxes1[1].onchange();

  // 2. Details open: files, lines, models and times, with the same step and the same ticks
  state.details = true;
  api.renderReviewView();
  assert.equal(providerCalls.length, 0);
  assert.equal(els.devMetaPanel.classList.contains('hidden'), false);
  assert.equal(els.reviewFullDetails.classList.contains('hidden'), false);
  assert.equal(els.reviewDoFirst.textContent, 'Keep tab restoration scoped by explicit workspace and run ID.');
  const devText = textOf(els.devMetaPanel);
  assert.match(devText, /202612241801-a179/);
  assert.match(devText, /src\/web-app\.mjs:77/);
  assert.match(devText, /codex-cli\s+1\.4 s/);
  assert.match(devText, /Order of slices/);
  assert.match(devText, /Covered by your plans/);
  const boxes2 = els.reviewCatches.querySelectorAll('input[type=checkbox]');
  assert.equal(boxes2[0].checked, true);
  assert.equal(boxes2[1].checked, false);

  // 3. Closed again: the unsent draft and what it follows up on are still there
  state.details = false;
  api.renderReviewView();
  assert.equal(providerCalls.length, 0);
  assert.equal(state.objective, 'unsent follow-up draft');
  assert.equal(state.parentRunId, 'run-parent-1');
  assert.equal(els.reviewFullDetails.classList.contains('hidden'), true);
});

test('who had Developer on before finds Details open, and everyone gets the same page', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'council-pref-reload-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const repo = join(dir, 'app');
  mkdirSync(repo);
  execFileSync('git', ['init', '-q'], { cwd: repo });

  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: join(dir, 'home') });
  try {
    // Saved by an earlier version
    const res = await fetch(app.url + '/api/tool', {
      method: 'POST',
      headers: { 'x-council-token': app.sessionToken },
      body: JSON.stringify({ name: 'council_set_prefs', arguments: { detail_level: 'technical' } }),
    });
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.result.structuredContent.detailLevel, 'technical');

    const html = await (await fetch(app.url)).text();
    assert.match(html, /"detailLevel":"technical"/);
    const first = html.match(/state\.details = (.*);/)[1];
    const open = (saved, detailLevel) => runInNewContext(first, { state: { detailLevel }, localStorage: { getItem: () => saved } });
    assert.deepEqual([open(null, 'technical'), open(null, 'plain'), open('closed', 'technical'), open('open', 'plain')], [true, false, false, true], 'the last choice wins');
  } finally {
    app.server.close();
  }
});
