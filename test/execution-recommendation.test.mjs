import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recommendExecutionModel } from '../src/synthesizer.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

test('recommendExecutionModel suggests Fast & Cheap for narrow, low-risk, high-consensus fixes', () => {
  const rec = recommendExecutionModel(
    {
      directive_body: 'Update the button label in src/card-ui.mjs to show the exact model name and add a unit test in test/quick-guide.test.mjs.',
      verified_findings: [],
      unresolved_concerns: [],
      authorization_withheld: false,
      scope_expansion_detected: false,
    },
    { certaintyBand: 'high', failedVerifyCount: 0 }
  );
  assert.equal(rec.tier, 'fast');
  assert.equal(rec.label, 'Fast & Cheap');
  assert.ok(rec.models.length >= 2);
  assert.equal(rec.bumpedFromFailure, false);
  assert.match(rec.supervision, /Drift Detection \+ Verify/i);
});

test('recommendExecutionModel suggests Balanced for multi-file or stateful changes', () => {
  const rec = recommendExecutionModel(
    {
      directive_body: 'Update src/card-ui.mjs, src/web-app.mjs, and src/server.mjs to pass the new display flag through.',
      verified_findings: [],
      unresolved_concerns: [],
    },
    { certaintyBand: 'high', failedVerifyCount: 0 }
  );
  assert.equal(rec.tier, 'balanced');
  assert.equal(rec.label, 'Balanced');
});

test('recommendExecutionModel keeps Flagship for security, billing, concurrency, protected paths, or unresolved dissent', () => {
  const sec = recommendExecutionModel(
    {
      directive_body: 'Fix path traversal and CSRF token handling in src/web-app.mjs.',
      verified_findings: [],
      unresolved_concerns: [],
    },
    { certaintyBand: 'high' }
  );
  assert.equal(sec.tier, 'flagship');
  assert.equal(sec.label, 'Keep Flagship');
  assert.match(sec.reason, /security\/auth/i);

  const conflict = recommendExecutionModel(
    {
      directive_body: 'Adjust footer padding in src/card-ui.mjs.',
      verified_findings: [],
      unresolved_concerns: ['Disagreement on mobile breakpoint'],
    },
    { certaintyBand: 'high' }
  );
  assert.equal(conflict.tier, 'flagship');

  const protectedHit = recommendExecutionModel(
    {
      directive_body: 'Edit src/core/engine.mjs to tweak retry delay.',
      verified_findings: [],
      unresolved_concerns: [],
    },
    { protectedPaths: ['src/core/'] }
  );
  assert.equal(protectedHit.tier, 'flagship');
  assert.match(protectedHit.reason, /protected paths/i);
});

test('recommendExecutionModel bumps up one tier after a prior verification failure', () => {
  const bumpedFast = recommendExecutionModel(
    {
      directive_body: 'Fix typo in src/card-ui.mjs.',
      verified_findings: [],
      unresolved_concerns: [],
    },
    { certaintyBand: 'high', failedVerifyCount: 1 }
  );
  assert.equal(bumpedFast.tier, 'balanced');
  assert.equal(bumpedFast.bumpedFromFailure, true);
  assert.match(bumpedFast.reason, /prior verification failure/i);

  const bumpedBalanced = recommendExecutionModel(
    {
      directive_body: 'Update src/a.mjs, src/b.mjs, and src/c.mjs.',
      verified_findings: [],
      unresolved_concerns: [],
    },
    { certaintyBand: 'high', failedVerifyCount: 2 }
  );
  assert.equal(bumpedBalanced.tier, 'flagship');
  assert.equal(bumpedBalanced.bumpedFromFailure, true);
});

test('Directive view renders the execution recommendation strip with valid script', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));
  assert.match(html, /id="directExecRec"/);
  assert.match(html, /\.exec-rec-badge\.fast/);
  assert.match(script, /d\.execution_recommendation/);
});
