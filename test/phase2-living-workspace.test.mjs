import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { exportRunJournal, loadJournalMeta, toggleRunPin, toggleRunStar } from '../src/journal.mjs';
import { startStandaloneWebApp } from '../src/web-app.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

test('Journal stars, pins, and exports reviews in Markdown, HTML, and JSON with secret redaction', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-journal-'));
  const home = path.join(dir, 'home');
  const runsDir = path.join(dir, 'runs');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const runId = '202612241500-abcd';
  fs.mkdirSync(path.join(runsDir, runId), { recursive: true });
  fs.writeFileSync(
    path.join(runsDir, runId, 'run.json'),
    JSON.stringify({
      runId,
      createdAt: '2026-12-24T15:00:00Z',
      workspacePath: '/repo/council',
      question: 'Verify export with synthetic key sk-ant-api03-1234567890abcdef1234567890abcdef',
      synthesis: {
        do_first: 'Keep secret redaction enabled on exports.',
        agree: [{ point: 'Redact keys before exporting.' }],
        conflicts: [],
        only_one: [{ reviewer: 'Claude', point: 'Verify HTML export escapes tags.' }],
      },
      results: [{ provider: 'Claude', model: 'claude-sonnet', parsed: { verdict: 'Safe.', bugs_or_risks: [] } }],
      failures: [],
    })
  );

  // Star & pin persist
  const s1 = toggleRunStar({ runId, councilHome: home });
  assert.equal(s1.starred, true);
  const p1 = toggleRunPin({ runId, councilHome: home });
  assert.equal(p1.pinned, true);
  assert.ok(loadJournalMeta(home).starred[runId]);
  assert.ok(loadJournalMeta(home).pinned[runId]);

  // Export Markdown (short), HTML (detailed), JSON (detailed) — synthetic secret redacted!
  const md = exportRunJournal({ runId, format: 'markdown', detail: 'short', runsDir });
  assert.match(md.filename, /\.md$/);
  assert.ok(!md.content.includes('sk-ant-api03-1234567890abcdef1234567890abcdef'));
  assert.ok(md.redactedSecretCount >= 1);

  const html = exportRunJournal({ runId, format: 'html', detail: 'detailed', runsDir });
  assert.match(html.content, /<!doctype html>/i);
  assert.match(html.content, /Findings &amp; Dissent/);

  const js = exportRunJournal({ runId, format: 'json', detail: 'detailed', runsDir });
  const parsed = JSON.parse(js.content);
  assert.equal(parsed.runId, runId);
  assert.equal(parsed.rawSeats.length, 1);
});

test('Full-screen Living Workspace wires Shiplist, Ideas Inbox, Star, and Export cleanly', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-p2-web-'));
  const oldRuns = process.env.COUNCIL_RUNS_DIR;
  const runsDir = (process.env.COUNCIL_RUNS_DIR = path.join(dir, 'runs'));
  t.after(() => {
    if (oldRuns === undefined) delete process.env.COUNCIL_RUNS_DIR;
    else process.env.COUNCIL_RUNS_DIR = oldRuns;
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  execFileSync('git', ['init', '-q'], { cwd: repo });
  fs.mkdirSync(path.join(runsDir, '202612241501-cafe'), { recursive: true });
  fs.writeFileSync(
    path.join(runsDir, '202612241501-cafe', 'run.json'),
    JSON.stringify({ runId: '202612241501-cafe', workspacePath: repo, question: 'Export test', synthesis: { do_first: 'Ship it.' }, results: [] })
  );

  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repo], councilHome: path.join(dir, 'home') });
  try {
    const call = async (name, args = {}) =>
      (await fetch(app.url + '/api/tool', {
        method: 'POST',
        headers: { 'x-council-token': app.sessionToken },
        body: JSON.stringify({ name, arguments: { repo_path: repo, ...args } }),
      })).json();

    const starred = await call('council_journal', { op: 'star', run_id: '202612241501-cafe' });
    assert.equal(starred.ok, true);
    assert.equal(starred.result.structuredContent.starred, true);

    const exported = await call('council_journal', { op: 'export', run_id: '202612241501-cafe', format: 'markdown', detail: 'short' });
    assert.equal(exported.ok, true);
    assert.match(exported.result.structuredContent.content, /Ship it\./);

    const html = renderInteractiveFlightCard();
    const script = html.split('<script>')[1].split('</script>')[0];
    assert.doesNotThrow(() => new Function(script));
    assert.match(html, /id="railShiplistBtn"/);
    assert.match(html, /id="viewShiplist"/);
    assert.match(html, /id="starReviewBtn"/);
    assert.match(html, /id="exportReviewBtn"/);
  } finally {
    app.server.close();
  }
});
