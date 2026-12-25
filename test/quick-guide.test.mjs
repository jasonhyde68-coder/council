import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

test('Quick Start Guide modal, top-bar/rail triggers, and first-run banner render cleanly with valid script', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));

  // Entry points stay out of core workflow #navTabs
  const navTabsSection = html.split('id="navTabs"')[1].split('</div>')[0];
  assert.doesNotMatch(navTabsSection, /guide/i);

  // Top bar & left rail triggers
  assert.match(html, /id="guideBtn"/);
  assert.match(html, /id="railGuideBtn"/);

  // Dismissible first-run banner on start screen
  assert.match(html, /id="firstRunBanner"/);
  assert.match(html, /id="firstRunGuideBtn"/);
  assert.match(html, /id="firstRunExampleBtn"/);
  assert.match(html, /id="dismissFirstRunBtn"/);

  // Native <dialog> with 3 tabs and copyable /council commands
  assert.match(html, /<dialog id="guideDialog"/);
  assert.match(html, /data-guide-tab="quickstart"/);
  assert.match(html, /data-guide-tab="ide"/);
  assert.match(html, /data-guide-tab="safety"/);
  assert.match(html, /data-copy-cmd="\/council Is this migration safe\?"/);
  assert.match(html, /data-copy-cmd="\/council start Fix checkout race"/);
  assert.match(html, /data-copy-cmd="\/council off"/);
  assert.match(html, /id="guideTryExampleBtn"/);

  // Wired in script
  assert.match(script, /function renderFirstRunBanner\(/);
  assert.match(script, /function openGuideDialog\(/);
  assert.match(script, /function tryGuideExample\(/);
  assert.match(script, /council_guide_dismissed/);
});

test('chair cards render exact model names instead of generic "Claude Plan" / "Gemini"', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.match(html, /\.chair-model\s*\{/);
  assert.match(script, /function formatChairLabels\(/);
  assert.match(script, /modelEl\.className = 'chair-model'/);
});

test('Session Chronicle card and reload view persistence for Directive/Ship render cleanly', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));

  assert.match(html, /id="sessionBriefCard"/);
  assert.match(html, /id="sessionChronicleList"/);
  assert.match(html, /id="sessionContinueBtn"/);
  assert.match(html, /id="sessionAuditBtn"/);
  assert.match(html, /id="sessionWrapUpBtn"/);
  assert.match(script, /function renderSessionBrief\(/);
  assert.match(script, /saved\.view === 'direct'/);
  assert.match(html, /id="reviewTelemetryStrip"/);
  assert.match(script, /function renderReviewTelemetry\(/);
  assert.match(html, /id="devInspectorPane"/);
  assert.match(html, /id="devInspectorToggleBtn"/);
  assert.match(html, /data-insp-tab="seats"/);
  assert.match(html, /data-insp-tab="files"/);
  assert.match(html, /data-insp-tab="directive"/);
  assert.match(html, /data-insp-tab="chronicle"/);
  assert.match(script, /function renderDevInspector\(/);
});
