import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  detectTaskTopic,
  isRetiredModel,
  loadModelIntel,
  loadVerifyStats,
  pickTopicModels,
  recordVerificationOutcome,
  refreshModelIntel,
} from '../src/model-intel.mjs';
import { recommendExecutionModel } from '../src/synthesizer.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

test('isRetiredModel flags legacy GPT-4 / Claude 3 / Gemini 1.5 models and allows current ones', () => {
  assert.ok(isRetiredModel('gpt-4.1')?.retired);
  assert.ok(isRetiredModel('openai/gpt-4o-mini')?.retired);
  assert.ok(isRetiredModel('claude-3.5-sonnet-20241022')?.retired);
  assert.ok(isRetiredModel('gemini-1.5-pro')?.retired);

  assert.equal(isRetiredModel('gpt-5.2-codex'), null);
  assert.equal(isRetiredModel('claude-opus-5-6'), null);
  assert.equal(isRetiredModel('gemini-4-neon'), null);
});

test('detectTaskTopic and pickTopicModels route by domain and prefer connected $0 Plan CLIs', () => {
  const uiTopic = detectTaskTopic('Fix light theme CSS contrast and modal dialog padding', ['src/card-ui.mjs']);
  assert.equal(uiTopic.id, 'ui_visual');

  const secTopic = detectTaskTopic('Patch CSRF token check and auth boundary', ['src/web-app.mjs']);
  assert.equal(secTopic.id, 'security_backend');

  const picked = pickTopicModels({
    topic: uiTopic,
    tier: 'balanced',
    readyProviders: {
      claude: { ready: true, billingType: 'plan' },
      gemini: { ready: true, billingType: 'api' },
      codex: { ready: false, billingType: 'api' },
    },
  });
  assert.equal(picked.filteredToConnected, true);
  assert.equal(picked.planAvailable, true);
  assert.deepEqual(picked.models, ['Sonnet 5.6', 'Gemini 4 Neon Medium']);
});

test('refreshModelIntel refuses network in offline/local mode and caches live active models when enabled', async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-intel-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));

  let fetchCalls = 0;
  const mockFetch = async (url) => {
    fetchCalls++;
    if (String(url).includes('api.openai.com')) {
      return {
        ok: true,
        json: async () => ({
          data: [{ id: 'gpt-4.1' }, { id: 'gpt-5.3-codex' }, { id: 'o4-mini' }],
        }),
      };
    }
    if (String(url).includes('openrouter.ai')) {
      return {
        ok: true,
        json: async () => ({
          data: [
            { id: 'anthropic/claude-opus-5.6', name: 'Claude Opus 5.6', pricing: { prompt: '0.000015', completion: '0.000075' } },
            { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini', pricing: { prompt: '0.00000015', completion: '0.0000006' } },
          ],
        }),
      };
    }
    throw new Error('unexpected url: ' + url);
  };

  // Blocked in local mode
  const blocked = await refreshModelIntel({
    fetchImpl: mockFetch,
    env: { OPENAI_API_KEY: 'sk-test' },
    councilHome: home,
    preset: 'local',
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.skipped, true);
  assert.equal(fetchCalls, 0);

  // Live refresh filters out retired gpt-4.1 / gpt-4o-mini and persists cache
  const live = await refreshModelIntel({
    fetchImpl: mockFetch,
    env: { OPENAI_API_KEY: 'sk-test', OPENROUTER_API_KEY: 'or-test' },
    councilHome: home,
  });
  assert.equal(live.ok, true);
  assert.equal(fetchCalls, 2);
  assert.ok(live.providers.codex.models.includes('gpt-5.3-codex'));
  assert.ok(!live.providers.codex.models.includes('gpt-4.1'));
  assert.ok(live.discoveredCatalog.some((m) => m.value === 'anthropic/claude-opus-5.6' && m.pricing?.in === 15));
  assert.ok(!live.discoveredCatalog.some((m) => m.value === 'openai/gpt-4o-mini'));

  const cached = loadModelIntel(home);
  assert.equal(cached.stale, false);
  assert.ok(cached.discoveredCatalog.length >= 2);
});

test('recommendExecutionModel includes topic profile and UI renders Refresh models button', () => {
  const rec = recommendExecutionModel(
    {
      directive_body: 'Fix modal dialog layout and CSS contrast in src/card-ui.mjs.',
      verified_findings: [],
      unresolved_concerns: [],
    },
    {
      certaintyBand: 'high',
      readyProviders: {
        gemini: { ready: true, billingType: 'plan' },
        claude: { ready: true, billingType: 'plan' },
      },
    }
  );
  assert.equal(rec.tier, 'fast');
  assert.equal(rec.topic.id, 'ui_visual');
  assert.equal(rec.models[0], 'Gemini 3.8 Flash');

  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));
  assert.match(html, /id="refreshModelsBtn"/);
  assert.match(script, /council_refresh_models/);
});

test('local verification calibration boosts providers with higher empirical pass rates', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'council-vstats-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));

  // Claude fails 3 UI verifications; Gemini passes 3 UI verifications
  for (let i = 0; i < 3; i++) {
    recordVerificationOutcome({ provider: 'claude', topicId: 'debugging_refactor', passed: false, councilHome: home });
    recordVerificationOutcome({ provider: 'gemini', topicId: 'debugging_refactor', passed: true, councilHome: home });
  }
  const stats = loadVerifyStats(home);
  assert.equal(stats.byTopic.debugging_refactor.gemini.passed, 3);
  assert.equal(stats.byTopic.debugging_refactor.claude.failed, 3);

  // Even on debugging_refactor (where default prior favors Claude), Gemini's 100% local pass rate promotes it first
  const rec = recommendExecutionModel(
    {
      directive_body: 'Refactor state machine persistence in src/workspace.mjs.',
      verified_findings: [],
      unresolved_concerns: [],
    },
    {
      certaintyBand: 'high',
      readyProviders: {
        claude: { ready: true, billingType: 'plan' },
        gemini: { ready: true, billingType: 'plan' },
      },
      verifyStats: stats,
    }
  );
  assert.equal(rec.models[0], 'Gemini 4 Neon Medium');
  assert.match(rec.calibratedNote, /Gemini \(100% local verify pass rate over 3 runs\)/);
  assert.match(rec.reason, /Calibrated:/);
});
