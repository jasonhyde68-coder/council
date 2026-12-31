import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { computeActionCertainty, recommendExecutionModel, renderDecisionBrief } from '../src/synthesizer.mjs';
import { renderInteractiveFlightCard, renderMcpAppHtml, MODEL_CATALOG } from '../src/card-ui.mjs';
import { checkProviderStatus } from '../src/providers.mjs';
import { buildAutoRoster, detectHostIde } from '../src/workspace.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';

test('computeActionCertainty flags single-voice responses and explains why seats are missing', () => {
  const run = {
    results: [{ seatLabel: 'Gemini', provider: 'gemini', parsed: { conclusion: 'Do X' } }],
    failures: [
      { provider: 'codex', error: '429 rate limit exceeded', isQuota: true },
      { provider: 'claude', error: 'Request timed out' },
    ],
    synthesis: { do_first: 'Do X', agree: [], conflicts: [], only_one: [] },
    evidenceProvenance: { summaryOnly: false, includedFilesCount: 2, diffHunks: 1 },
  };
  const cert = computeActionCertainty(run);
  assert.equal(cert.singleVoice, true);
  assert.ok(cert.pct <= 25, `expected low single-voice pct, got ${cert.pct}`);
  assert.match(cert.label, /Single voice/i);
  assert.equal(cert.whyMissing.length, 2);
  assert.match(cert.whyMissing[0].reason, /limit|cooldown/i);
  assert.match(cert.whyMissing[1].reason, /Timed out/i);

  const creditRun = {
    results: [
      { seatLabel: 'Claude', provider: 'claude', parsed: { conclusion: 'A' } },
      { seatLabel: 'Codex', provider: 'codex', parsed: { conclusion: 'A' } },
    ],
    failures: [{ provider: 'gemini', error: 'Gemini HTTP 402: {"error":{"code":402,"message":"Your prepayment credits are depleted"}}' }],
    synthesis: { do_first: 'A', agree: [{ point: 'A', reviewers: ['Claude', 'Codex'] }], conflicts: [], only_one: [] },
    evidenceProvenance: { summaryOnly: true },
  };
  const creditCert = computeActionCertainty(creditRun);
  assert.match(creditCert.whyMissing[0].reason, /prepaid credits/i);
  assert.equal(creditCert.whyMissing[0].actionUrl, 'https://aistudio.google.com/projects');
  assert.match(creditCert.whyMissing[0].actionLabel, /AI Studio/i);

  const brief = renderDecisionBrief(run, 'founder');
  assert.equal(brief.certainty.singleVoice, true);
  assert.equal(brief.certainty.pct, cert.pct);
});

test('computeActionCertainty scores full code-backed consensus highly without faking 100%', () => {
  const run = {
    results: [
      { seatLabel: 'Claude', provider: 'claude', parsed: { conclusion: 'Fix A' } },
      { seatLabel: 'Codex', provider: 'codex', parsed: { conclusion: 'Fix A' } },
      { seatLabel: 'Gemini', provider: 'gemini', parsed: { conclusion: 'Fix A' } },
    ],
    failures: [],
    synthesis: {
      do_first: 'Fix A first',
      agree: [{ point: 'Fix A first', reviewers: ['Claude', 'Codex', 'Gemini'] }],
      conflicts: [],
      only_one: [],
    },
    evidenceProvenance: { summaryOnly: false, includedFilesCount: 3, diffHunks: 2 },
  };
  const cert = computeActionCertainty(run);
  assert.equal(cert.singleVoice, false);
  assert.equal(cert.band, 'high');
  assert.ok(cert.pct >= 80 && cert.pct < 100, `expected 80..99, got ${cert.pct}`);
});

test('computeActionCertainty and page fallback never call an answer with an open disagreement Strong consensus', () => {
  const run = {
    results: [
      { seatLabel: 'Claude', provider: 'claude', parsed: { conclusion: 'Fix A' } },
      { seatLabel: 'Codex', provider: 'codex', parsed: { conclusion: 'Fix A' } },
      { seatLabel: 'Gemini', provider: 'gemini', parsed: { conclusion: 'Fix B' } },
    ],
    failures: [],
    synthesis: {
      do_first: 'Fix A first',
      agree: [{ point: 'Fix A first', reviewers: ['Claude', 'Codex'] }],
      conflicts: [{ topic: 'Retry backoff', positions: [{ reviewer: 'Claude', stance: 'Fixed' }, { reviewer: 'Gemini', stance: 'Exponential' }] }],
      only_one: [],
    },
    evidenceProvenance: { summaryOnly: false, includedFilesCount: 3, diffHunks: 2 },
  };
  const cert = computeActionCertainty(run);
  assert.notEqual(cert.band, 'high', 'open disagreement must not be band=high');
  assert.ok(!/strong consensus/i.test(cert.label), `must not say Strong consensus, got: ${cert.label}`);
  assert.ok(cert.pct <= 72, `expected pct <= 72 with open disagreement, got ${cert.pct}`);
  assert.match(cert.shortReason, /1 open disagreement remains/, 'singular grammar should be "disagreement remains"');

  const html = renderInteractiveFlightCard({ detailLevel: 'technical', snapshot: { repoName: 'council', branch: 'main', repoPath: process.cwd() } }, {}, []);
  assert.match(html, /const hasOpenDisagreement = conflictCount > 0;/);
  assert.match(html, /const pct = hasOpenDisagreement \? Math\.min\(rawPct, 72\) : rawPct;/);
});

test('a member who would do something else is never counted as consensus, also when no conflict is listed', () => {
  const run = (against, conflicts = []) => ({
    results: ['Claude', 'Codex', 'Gemini'].map((n) => ({ seatLabel: n, provider: n.toLowerCase(), parsed: { verdict: 'Rent the hall', case_against: 'It could rain' } })),
    failures: [],
    synthesis: { do_first: 'Rent the hall', agree: [{ point: 'The hall fits', reviewers: ['Claude', 'Codex'] }], conflicts, only_one: [], ...(against ? { against_step: against } : {}) },
    evidenceProvenance: { summaryOnly: false, includedFilesCount: 3, diffHunks: 2 },
  });
  const cert = computeActionCertainty(run(['Gemini']));
  assert.doesNotMatch(cert.label, /strong|moderate/i);
  assert.match(cert.label, /^No consensus/);
  assert.notEqual(cert.band, 'high');
  assert.ok(cert.pct <= 72);
  assert.match(cert.shortReason, /1 of 3 would do something else/);
  // The same with a listed conflict, and nothing is counted twice
  const both = computeActionCertainty(run(['Gemini'], [{ topic: 'Where', positions: [{ reviewer: 'Claude', stance: 'hall' }, { reviewer: 'Gemini', stance: 'garden' }] }]));
  assert.equal(both.label, cert.label);
  assert.equal(both.pct, cert.pct);
  // All of them behind it is a consensus. An answer from before this was asked is not called one: nobody knows
  const all = run([]);
  all.synthesis.step_from = [{ part: 'Rent the hall', reviewers: ['Claude', 'Codex', 'Gemini'] }];
  assert.equal(computeActionCertainty(all).label, 'Strong consensus');
  assert.equal(computeActionCertainty(run(null)).label, 'Strong agreement');
  // Whoever does the work hears of it too
  const directive = { directive_body: 'Change one word on the page' };
  const calm = recommendExecutionModel(directive, { certaintyBand: 'high', synthesis: run([]).synthesis, against: [] });
  const split = recommendExecutionModel(directive, { certaintyBand: 'high', synthesis: run(['Gemini']).synthesis, against: ['Gemini'] });
  assert.equal(calm.tier, 'fast');
  assert.equal(split.tier, 'flagship');
});

test('UI renders 7-chair Council Table, consensus-first hero, clickable Send, and live companion status', () => {
  const state = {
    detailLevel: 'plain',
    snapshot: { repoName: 'council', branch: 'main', repoPath: process.cwd() },
    recentRuns: [{ runId: 'r1', title: 'Check architecture', respondedCount: 3, totalSeats: 3 }],
  };
  const providers = { claude: { ready: true }, codex: { ready: true }, gemini: { ready: true } };
  const standaloneHtml = renderInteractiveFlightCard(state, providers, []);
  const companionHtml = renderMcpAppHtml(state, providers, []);

  for (const html of [standaloneHtml, companionHtml]) {
    assert.ok(html.includes('id="councilTableStage"'));
    assert.ok(html.includes('function renderCouncilTable()'));
    assert.ok(html.includes('function buildOrbSvg('), 'the same badges in the app and in an editor');
    assert.doesNotMatch(html, /chestLogo|\bm-(?:arm|leg|eye)\b/, 'no figures that wear a mark like a company logo');
    assert.ok(html.includes('@keyframes mascotWalkIn'));
    assert.ok(html.includes('id="certaintyHero"'));
    assert.ok(html.includes('id="certaintyPill"'));
    assert.ok(html.includes('id="certaintyWhyBox"'));
    assert.ok(html.includes('id="sendNextActionBtn"'));
    assert.ok(html.includes('id="guidedSecondaryDetails"'));
    assert.ok(html.includes('chair-billing'));
    assert.ok(html.includes('id="planBurnNotice"'));
  }
  assert.ok(MODEL_CATALOG.some((m) => m.value === 'claude-cli'));
  assert.ok(MODEL_CATALOG.some((m) => m.value === 'claude-cli:claude-opus-5-6'));
  assert.ok(MODEL_CATALOG.some((m) => m.value === 'gemini-cli'));
  assert.ok(MODEL_CATALOG.some((m) => m.value === 'gemini-cli:gemini-4-neon'));
  assert.ok(MODEL_CATALOG.some((m) => m.value === 'codex-cli:gpt-6-luna'));
  const status = checkProviderStatus();
  for (const key of ['claude', 'codex', 'gemini']) {
    assert.ok(['plan', 'api', 'none'].includes(status[key].billingType));
    assert.equal(typeof status[key].billingLabel, 'string');
  }
  assert.ok(companionHtml.includes('id="companionLivePill"'));
  assert.ok(companionHtml.includes('companion-recent-btn'));
});

test('MCP server registers only one global sidebar entrypoint and renders chat tools inline', () => {
  const src = fs.readFileSync(path.resolve('src/server.mjs'), 'utf8');
  const globalRefs = (src.match(/GLOBAL_AND_AUX_PANE_META/g) || []).length;
  // 1 definition + 1 usage on dedicated optional council_open_panel entrypoint
  assert.equal(globalRefs, 2);
  const rawGlobal = (src.match(/type:\s*'global'/g) || []).length;
  assert.equal(rawGlobal, 1);
  // Chat tools (including council_status) use inline-only AUX_PANE_META so they never auto-open the sidebar
  const rawAux = (src.match(/type:\s*'aux_pane'/g) || []).length;
  assert.equal(rawAux, 1);
  assert.match(src, /'council_status'[\s\S]{0,400}_meta:\s*AUX_PANE_META/);
  assert.match(src, /'council_open_panel'[\s\S]{0,1100}_meta:\s*GLOBAL_AND_AUX_PANE_META/);
  assert.ok(src.includes('scrollable: false'));
});

test('standalone web app hardens malformed cookies, one-time pairing expiry, and oversized pair payloads', async () => {
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-hardening-'));
  const app = await startStandaloneWebApp({ port: 0, remoteAuth: true, councilHome: tmpHome });
  try {
    // 1. Malformed percent-encoded cookie must not crash the server
    const badCookieRes = await fetch(`${app.url}/`, {
      headers: { cookie: 'council_device=%E0%A4%A; other=%ZZ' },
    });
    assert.equal(badCookieRes.status, 200);

    // 2. Oversized /api/pair payload returns 413
    const bigRes = await fetch(`${app.url}/api/pair`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: 'A'.repeat(6000) }),
    });
    assert.equal(bigRes.status, 413);

    // 3. First valid pairing succeeds and expires the one-time code
    const firstPair = await fetch(`${app.url}/api/pair`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: app.pairingCode }),
    });
    assert.equal(firstPair.status, 200);

    // 4. Reusing the same one-time pairing code is rejected with 403
    const reusePair = await fetch(`${app.url}/api/pair`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: app.pairingCode }),
    });
    assert.equal(reusePair.status, 403);
  } finally {
    await new Promise((r) => app.server.close(r));
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});

test('cold-review regressions: strict boolean merge approval, fail-closed search, and MCP workstream forwarding', async () => {
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-coldrev-'));
  const app = await startStandaloneWebApp({ port: 0, councilHome: tmpHome, allowedWorkspaces: [process.cwd()] });
  try {
    // String "false" must NOT coerce to true for council_merge
    const mergeRes = await fetch(`${app.url}/api/tool`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-council-token': app.sessionToken },
      body: JSON.stringify({
        name: 'council_merge',
        arguments: { repo_path: process.cwd(), approved_by_developer: 'false', delete_branch: 'false' },
      }),
    });
    const mergeJson = await mergeRes.json();
    assert.equal(mergeJson.ok, false);
    assert.match(String(mergeJson.error || ''), /approval|task|explicit/i);

    // Check MCP server source forwards workstream_id & session_id and clears empty roots
    const srv = fs.readFileSync(path.resolve('src/server.mjs'), 'utf8');
    assert.ok(srv.includes('mcpClientRoots = roots;'));
    assert.ok(srv.includes('workstreamId: workstream_id'));
    assert.ok(srv.includes('sessionId: session_id'));
  } finally {
    await new Promise((r) => app.server.close(r));
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});

test('layout preference defaults to inline, persists via council_set_prefs, and renders Inline/Sidebar/Full controls', async () => {
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'council-layout-'));
  const app = await startStandaloneWebApp({ port: 0, councilHome: tmpHome, allowedWorkspaces: [process.cwd()] });
  try {
    const htmlRes = await fetch(`${app.url}/`);
    const html = await htmlRes.text();
    assert.ok(html.includes('id="layoutInlineBtn"'));
    assert.ok(html.includes('id="layoutSidebarBtn"'));
    assert.ok(html.includes('id="layoutFullscreenBtn"'));
    assert.match(html, /id="layoutInlineBtn" class="seg-btn active"/);

    const setRes = await fetch(`${app.url}/api/tool`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-council-token': app.sessionToken },
      body: JSON.stringify({ name: 'council_set_prefs', arguments: { layout_mode: 'fullscreen' } }),
    });
    const setJson = await setRes.json();
    assert.equal(setJson.ok, true);
    assert.equal(setJson.result.structuredContent.layoutMode, 'fullscreen');

    const htmlAfter = await (await fetch(`${app.url}/`)).text();
    assert.match(htmlAfter, /id="layoutFullscreenBtn" class="seg-btn active"/);
  } finally {
    await new Promise((r) => app.server.close(r));
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});

test('default Seat 1 Orchestrator automatically promotes the detected host IDE model', () => {
  const readyAll = {
    claude: { ready: true },
    codex: { ready: true },
    gemini: { ready: true },
  };
  const agy = detectHostIde({ name: 'antigravity', version: '1.0' }, {});
  assert.equal(agy.provider, 'gemini');
  const agyRoster = buildAutoRoster(readyAll, 'balanced', { hostProvider: agy.provider });
  assert.equal(agyRoster.seats[0].provider, 'gemini');
  assert.equal(agyRoster.seats[0].isHostIde, true);

  const codexHost = detectHostIde({ name: 'codex-cli' }, {});
  assert.equal(codexHost.provider, 'codex');
  const codexRoster = buildAutoRoster(readyAll, 'balanced', { hostProvider: codexHost.provider });
  assert.equal(codexRoster.seats[0].provider, 'codex');
  assert.equal(codexRoster.seats[0].isHostIde, true);

  const html = renderMcpAppHtml({ hostIde: agy }, readyAll);
  assert.ok(html.includes('Host IDE · Orchestrator'));
  assert.ok(html.includes('orchestrator-note'));
  assert.ok(html.includes('drag any chair here or click to change'));
});
