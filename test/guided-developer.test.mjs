import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { pageWords } from './helpers/page-words.mjs';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { renderInteractiveFlightCard, renderMcpAppHtml } from '../src/card-ui.mjs';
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
  assert.match(standaloneHtml, /id="tonePlainBtn"[^>]*>Guided<\/button>/);
  assert.match(standaloneHtml, /id="toneTechBtn"[^>]*>Developer<\/button>/);
  assert.match(standaloneHtml, /Configured:/);
});

test('Guided and Developer render one canonical review with zero provider calls, preserving draft, selections, and participant honesty', async () => {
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
    };
    return el;
  }

  const textOf = (node) => {
    if (typeof node === 'string') return node;
    if (!node) return '';
    return (node.textContent || '') + (Array.isArray(node.children) ? node.children.map(textOf).join(' ') : '');
  };

  const state = {
    detailLevel: 'plain',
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
    mcpHostReady: false,
    hostCapabilities: null,
    seatToneClass: (x) => String(x || '').toLowerCase(),
    addFix: () => false, offerTicked() {},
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

  // 1. Guided view (default): concise, hides devMetaPanel & fullDetails, distinguishes configured vs actual participants
  api.renderReviewView();
  assert.equal(els.devMetaPanel.classList.contains('hidden'), true);
  assert.equal(els.reviewFullDetails.classList.contains('hidden'), true);
  assert.equal(els.reviewDoFirst.textContent, 'Keep tab restoration scoped by explicit workspace and run ID.');
  const partGuided = textOf(els.participantBreakdown);
  assert.match(partGuided, /Participated:\s*Codex/);
  assert.match(partGuided, /Configured:\s*Claude, Codex, Gemini/);
  assert.match(partGuided, /Unavailable:\s*Claude \(cooldown\)/);

  // Uncheck the second finding before switching modes
  const boxes1 = els.reviewCatches.querySelectorAll('input[type=checkbox]');
  assert.equal(boxes1.length, 2);
  boxes1[1].checked = false;
  boxes1[1].onchange();

  // 2. Switch to Developer view: zero provider calls, shows paths/lines/evidence/authority, keeps same next action & checkbox selection
  state.detailLevel = 'technical';
  await ctx.callMcpTool('council_set_prefs', { detail_level: 'technical' });
  api.renderReviewView();
  assert.equal(providerCalls.length, 0);
  assert.equal(els.devMetaPanel.classList.contains('hidden'), false);
  assert.equal(els.reviewFullDetails.classList.contains('hidden'), false);
  assert.equal(els.reviewDoFirst.textContent, 'Keep tab restoration scoped by explicit workspace and run ID.');
  const devText = textOf(els.devMetaPanel);
  assert.match(devText, /202612241801-a179/);
  assert.match(devText, /src\/web-app\.mjs:77/);
  assert.match(devText, /permissions unchanged/i);
  const boxes2 = els.reviewCatches.querySelectorAll('input[type=checkbox]');
  assert.equal(boxes2[0].checked, true);
  assert.equal(boxes2[1].checked, false);

  // 3. Switch back to Guided: preserves unsent draft, parentRunId, and checkbox state with 0 provider calls
  state.detailLevel = 'plain';
  api.renderReviewView();
  assert.equal(providerCalls.length, 0);
  assert.equal(state.objective, 'unsent follow-up draft');
  assert.equal(state.parentRunId, 'run-parent-1');
  assert.equal(els.devMetaPanel.classList.contains('hidden'), true);
});

test('Guided/Developer preference persists across standalone reload with zero provider calls', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'council-pref-reload-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const repo = join(dir, 'app');
  mkdirSync(repo);
  execFileSync('git', ['init', '-q'], { cwd: repo });

  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: join(dir, 'home') });
  try {
    // Switch to Developer preference
    const res = await fetch(app.url + '/api/tool', {
      method: 'POST',
      headers: { 'x-council-token': app.sessionToken },
      body: JSON.stringify({ name: 'council_set_prefs', arguments: { detail_level: 'technical' } }),
    });
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.result.structuredContent.detailLevel, 'technical');

    // Reload GET / and confirm Developer preference persisted in initial payload
    const html = await (await fetch(app.url)).text();
    assert.match(html, /"detailLevel":"technical"/);
    assert.match(html, /id="toneTechBtn" class="seg-btn active"/);
  } finally {
    app.server.close();
  }
});
