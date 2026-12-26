import fs from 'node:fs';
import path from 'node:path';
import { getCouncilHome, writeJsonAtomic } from './workspace.mjs';
import { loadSavedRun } from './synthesizer.mjs';
import { scanSecrets } from './context.mjs';

function journalMetaPath(councilHome = getCouncilHome()) {
  return path.join(councilHome, 'journal-meta.json');
}

export function loadJournalMeta(councilHome = getCouncilHome()) {
  const file = journalMetaPath(councilHome);
  if (!fs.existsSync(file)) return { starred: {}, pinned: {}, done: {}, updatedAt: null };
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return {
      starred: parsed?.starred && typeof parsed.starred === 'object' ? parsed.starred : {},
      pinned: parsed?.pinned && typeof parsed.pinned === 'object' ? parsed.pinned : {},
      done: parsed?.done && typeof parsed.done === 'object' ? parsed.done : {},
      updatedAt: parsed?.updatedAt || null,
    };
  } catch {
    return { starred: {}, pinned: {}, done: {}, updatedAt: null };
  }
}

export function toggleRunStar({ runId, councilHome = getCouncilHome() }) {
  if (!runId) throw new Error('runId is required.');
  const meta = loadJournalMeta(councilHome);
  if (meta.starred[runId]) delete meta.starred[runId];
  else meta.starred[runId] = new Date().toISOString();
  meta.updatedAt = new Date().toISOString();
  writeJsonAtomic(journalMetaPath(councilHome), meta);
  return { runId, starred: Boolean(meta.starred[runId]), meta };
}

export function toggleRunPin({ runId, councilHome = getCouncilHome() }) {
  if (!runId) throw new Error('runId is required.');
  const meta = loadJournalMeta(councilHome);
  if (meta.pinned[runId]) delete meta.pinned[runId];
  else meta.pinned[runId] = new Date().toISOString();
  meta.updatedAt = new Date().toISOString();
  writeJsonAtomic(journalMetaPath(councilHome), meta);
  return { runId, pinned: Boolean(meta.pinned[runId]), meta };
}

/** Marks a question, or one point from it, as dealt with, or puts it back. Nothing is deleted either way. */
export function markDone({ key, done = true, councilHome = getCouncilHome() }) {
  if (!key) throw new Error('key is required.');
  const meta = loadJournalMeta(councilHome);
  if (done) meta.done[key] = new Date().toISOString();
  else delete meta.done[key];
  meta.updatedAt = new Date().toISOString();
  writeJsonAtomic(journalMetaPath(councilHome), meta);
}

function escHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * Exports a saved Council review in Markdown, HTML (printable to PDF), or JSON.
 * Supports "short" (Guided) and "detailed" (Developer) versions, and scans for secrets before exporting.
 */
export function exportRunJournal({
  runId,
  format = 'markdown',
  detail = 'short',
  runsDir = undefined,
  allowRedact = true,
}) {
  const run = loadSavedRun(runId, runsDir ? { runsDir } : {});
  const isDetailed = detail === 'detailed';
  const validFormat = ['markdown', 'html', 'json'].includes(format) ? format : 'markdown';

  const provNote = run.evidenceProvenance?.note || (run.manifest?.includedFiles?.length
    ? `Source inspected (${run.manifest.includedFiles.length} files)`
    : 'Summary-only (no files attached)');
  const participants = (run.results || []).map((r) => `${r.seatLabel || r.provider} (${r.model || 'default'})`);
  const failures = (run.failures || []).map((f) => `${f.provider || f.id}: ${f.error || 'unavailable'}`);

  const record = {
    runId: run.runId,
    createdAt: run.createdAt || null,
    workspacePath: run.workspacePath || '',
    provenance: provNote,
    participants,
    unavailable: failures,
    question: run.question || '',
    recommendedNextAction: run.synthesis?.do_first || '',
    topRisks: run.decisionBrief?.topRisks || (run.synthesis?.only_one || []).slice(0, 3),
    ...(isDetailed
      ? {
          agreement: run.synthesis?.agree || [],
          disagreements: run.synthesis?.conflicts || [],
          uniqueFindings: run.synthesis?.only_one || [],
          integrityNotes: run.integrityNotes || [],
          manifest: run.manifest || null,
          rawSeats: (run.results || []).map((r) => ({
            provider: r.seatLabel || r.provider,
            model: r.model,
            durationMs: r.durationMs || 0,
            verdict: r.parsed?.verdict || '',
            bugsOrRisks: r.parsed?.bugs_or_risks || [],
          })),
        }
      : {}),
  };

  let rawContent = '';
  let mimeType = 'text/markdown; charset=utf-8';
  let ext = 'md';

  if (validFormat === 'json') {
    rawContent = JSON.stringify(record, null, 2);
    mimeType = 'application/json; charset=utf-8';
    ext = 'json';
  } else if (validFormat === 'html') {
    mimeType = 'text/html; charset=utf-8';
    ext = 'html';
    const risksHtml = (record.topRisks || [])
      .map((r) => `<li><strong>${escHtml(r.reviewer || 'Reviewer')}:</strong> ${escHtml(r.point || '')}</li>`)
      .join('');
    const detailedHtml = isDetailed
      ? `<h2>Findings &amp; Dissent</h2>
         <ul>${(record.uniqueFindings || []).map((o) => `<li><strong>${escHtml(o.reviewer || '')}:</strong> ${escHtml(o.point || '')}</li>`).join('')}</ul>
         <h2>Raw Reviewer Verdicts</h2>
         <ul>${(record.rawSeats || []).map((s) => `<li><strong>${escHtml(s.provider)} (${escHtml(s.model)}):</strong> ${escHtml(s.verdict)}</li>`).join('')}</ul>`
      : '';
    rawContent = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Council Export — ${escHtml(run.runId)}</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:760px;margin:32px auto;padding:0 20px;color:#111;line-height:1.55;}h1{font-size:22px;}h2{font-size:15px;margin-top:22px;text-transform:uppercase;letter-spacing:.04em;color:#555;}.meta{font-size:13px;color:#555;border-bottom:1px solid #ddd;padding-bottom:12px;margin-bottom:18px;}.card{background:#f7f7f8;border:1px solid #e2e2e5;border-radius:10px;padding:14px 16px;}</style>
</head>
<body>
<h1>Council Review Export</h1>
<div class="meta">Run: ${escHtml(run.runId)} · ${escHtml(provNote)} · Participated: ${escHtml(participants.join(', ') || 'None')}</div>
<div class="card"><strong>Recommended Next Action</strong><p>${escHtml(record.recommendedNextAction)}</p></div>
<h2>Question</h2><p>${escHtml(record.question)}</p>
${risksHtml ? `<h2>Key Watch-Outs</h2><ul>${risksHtml}</ul>` : ''}
${detailedHtml}
</body></html>`;
  } else {
    const lines = [
      `# Council Review Export (${run.runId})`,
      '',
      `- **Provenance:** ${provNote}`,
      `- **Participated:** ${participants.join(', ') || 'None'}`,
      ...(failures.length ? [`- **Unavailable:** ${failures.join('; ')}`] : []),
      '',
      '## Recommended Next Action',
      record.recommendedNextAction || '(none)',
      '',
      '## Question',
      record.question || '(none)',
    ];
    if (record.topRisks?.length) {
      lines.push('', '## Key Watch-Outs');
      record.topRisks.forEach((r) => lines.push(`- **${r.reviewer || 'Reviewer'}:** ${r.point || ''}`));
    }
    if (isDetailed) {
      if (record.agreement?.length) {
        lines.push('', '## Agreement');
        record.agreement.forEach((a) => lines.push(`- ${typeof a === 'string' ? a : a.point}`));
      }
      if (record.disagreements?.length) {
        lines.push('', '## Disagreements');
        record.disagreements.forEach((c) => lines.push(`- **${c.topic || 'Split'}:** ${c.settle_check || c.how_to_settle || ''}`));
      }
      if (record.rawSeats?.length) {
        lines.push('', '## Reviewer Verdicts');
        record.rawSeats.forEach((s) => lines.push(`- **${s.provider} (${s.model}):** ${s.verdict}`));
      }
    }
    rawContent = lines.join('\n');
  }

  const secretCheck = scanSecrets(rawContent, Boolean(allowRedact));
  const foundCount = (secretCheck.findings || []).reduce((sum, f) => sum + (f.count || 0), 0);
  if (foundCount > 0 && !allowRedact) {
    throw new Error(
      `Export blocked by secret gate: ${foundCount} potential secret(s) detected. Retry with allow_redact: true to redact before exporting.`
    );
  }
  return {
    runId: run.runId,
    format: validFormat,
    detail: isDetailed ? 'detailed' : 'short',
    filename: `council-${run.runId}-${isDetailed ? 'detailed' : 'short'}.${ext}`,
    mimeType,
    redactedSecretCount: allowRedact ? foundCount : 0,
    content: secretCheck.text || rawContent,
  };
}
