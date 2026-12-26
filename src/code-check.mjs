/**
 * Checks whether a line a reviewer quoted is really in the code that was sent (0ms, no model calls).
 * This proves the reviewer looked at a real line. It does not prove the finding about that line is right.
 */

const squash = (s) => String(s || '').replace(/\s+/g, ' ').trim();

/** Splits what was sent into blocks of consecutive lines, each line keeping its real file and number. */
export function indexSentCode(sources = []) {
  const blocks = [];
  for (const src of sources || []) {
    if (src?.kind === 'file') {
      const lines = String(src.text || '').split(/\r?\n/);
      blocks.push(makeBlock(src.file, false, lines.map((text, i) => ({ text, line: (src.startLine || 1) + i }))));
    } else if (src?.kind === 'diff') {
      blocks.push(...indexDiff(src.text));
    }
  }
  return blocks.filter((b) => b.text);
}

function indexDiff(diff) {
  const blocks = [];
  let file = '';
  let oldFile = '';
  let kept = [];
  let removed = [];
  let oldNo = 0;
  let newNo = 0;
  let inHunk = false;
  const flush = () => {
    if (kept.length) blocks.push(makeBlock(file || oldFile, false, kept));
    if (removed.length) blocks.push(makeBlock(oldFile || file, true, removed));
    kept = [];
    removed = [];
  };
  for (const raw of String(diff || '').split(/\r?\n/)) {
    const hunk = raw.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (raw.startsWith('diff --git ')) {
      flush();
      inHunk = false;
      file = '';
      oldFile = '';
    } else if (hunk) {
      flush();
      inHunk = true;
      oldNo = Number(hunk[1]);
      newNo = Number(hunk[2]);
    } else if (!inHunk) {
      const head = raw.match(/^(---|\+\+\+) (?:[ab]\/)?(.+?)\t?$/);
      if (head && head[2] !== '/dev/null') {
        if (head[1] === '---') oldFile = head[2];
        else file = head[2];
      }
    } else if (raw[0] === '+') {
      kept.push({ text: raw.slice(1), line: newNo++ });
    } else if (raw[0] === '-') {
      removed.push({ text: raw.slice(1), line: oldNo++ });
    } else if (raw[0] === ' ') {
      kept.push({ text: raw.slice(1), line: newNo++ });
      oldNo += 1;
    }
  }
  flush();
  return blocks;
}

function makeBlock(file, removed, lines) {
  let text = '';
  const starts = [];
  for (const l of lines) {
    const t = squash(l.text);
    if (!t) continue;
    if (text) text += ' ';
    starts.push({ at: text.length, line: l.line });
    text += t;
  }
  return { file: String(file || ''), removed, text, starts };
}

function lineAt(block, offset) {
  let line = block.starts[0]?.line;
  for (const s of block.starts) {
    if (s.at > offset) break;
    line = s.line;
  }
  return line;
}

export function checkQuote(quote, blocks, claimedLocation = '') {
  if (!blocks?.length) return { status: 'not_checked', why: 'no_code' };
  const q = squash(String(quote || '').replace(/^\s*[`"']+|[`"']+\s*$/g, '').replace(/^(?:\.{3}|…)|(?:\.{3}|…)$/g, ''));
  const bare = squash(quote);
  // A bracket or a lone keyword is in every file, so finding it would prove nothing.
  if ((q.match(/[\p{L}\p{N}]/gu) || []).length < 6) return { status: 'not_checked', why: 'no_quote' };

  const hits = [];
  for (const block of blocks) {
    // Lines copied out of a diff often keep their leading + or -
    for (const needle of new Set([bare, q, q.replace(/^[+-]\s*/, '')])) {
      let at = block.text.indexOf(needle);
      while (at !== -1 && hits.length < 200) {
        hits.push({ file: block.file, line: lineAt(block, at), removed: block.removed });
        at = block.text.indexOf(needle, at + 1);
      }
      if (hits.length) break;
    }
  }
  if (!hits.length) return { status: 'not_checked', why: 'not_found', quote: q.slice(0, 200) };

  const claimed = String(claimedLocation || '').replaceAll('\\', '/').match(/([\w./@-]+\.\w+)(?::(\d+))?/);
  const sameFile = claimed ? hits.filter((h) => h.file.endsWith(claimed[1])) : [];
  const pool = sameFile.length ? sameFile : hits;
  const wanted = Number(claimed?.[2]) || 0;
  const live = pool.some((h) => !h.removed) ? pool.filter((h) => !h.removed) : pool;
  const best = [...live].sort((a, b) => Math.abs(a.line - wanted) - Math.abs(b.line - wanted))[0];
  const places = new Set(live.map((h) => `${h.file}:${h.line}`));
  const certain = places.size === 1 || (sameFile.length > 0 && wanted > 0);
  return {
    status: 'found',
    where: certain ? `${best.file}:${best.line}` : new Set(live.map((h) => h.file)).size === 1 ? best.file : '',
    removed: best.removed || undefined,
    quote: q.slice(0, 200),
  };
}

export const CHECK_LEGEND =
  '"Found at" means the line it quotes is really in your code. It doesn\'t prove the finding is right.';

/** The words shown beside a finding. */
export function describeCheck(check) {
  if (check?.status === 'found') {
    return `Found ${check.removed ? 'in a line you removed' + (check.where ? ', ' : '') : check.where ? 'at ' : ''}${check.where || (check.removed ? '' : 'in several places')}`;
  }
  return check?.why === 'not_found' ? "Not found: it quotes a line that isn't in the code you sent" : 'Not checked';
}

/**
 * Puts a codeCheck on every finding. `refs` maps the ids the comparer was given (A1, B2...) to the
 * reviewer's own finding; without a usable ref, only that reviewer's identical wording counts.
 */
export function attachCodeChecks(synthesis, { refs = {}, results = [], sources = [] } = {}) {
  const blocks = indexSentCode(sources);
  const rank = { found: 0, not_found: 1, no_quote: 2, no_code: 3 };
  const own = [];
  for (const r of results) {
    const risks = Array.isArray(r?.parsed?.bugs_or_risks) ? r.parsed.bugs_or_risks : [];
    for (const risk of risks) if (risk?.issue) own.push({ reviewer: r.seatLabel || r.provider || '', risk });
  }
  const check = (item, reviewers, text) => {
    const names = reviewers.filter(Boolean);
    const allowed = (name) => names.length === 0 || names.includes(name);
    let risks = (item.refs || []).map((id) => refs[id]).filter((e) => e && allowed(e.reviewer));
    if (!risks.length) {
      const said = squash(text).toLowerCase();
      risks = own.filter((e) => {
        const issue = squash(e.risk.issue).toLowerCase();
        return allowed(e.reviewer) && issue.length >= 12 && said.includes(issue);
      });
    }
    const checks = risks.map((e) => checkQuote(e.risk.quote, blocks, e.risk.location));
    checks.push({ status: 'not_checked', why: blocks.length ? 'no_quote' : 'no_code' });
    return checks.sort((a, b) => rank[a.why || 'found'] - rank[b.why || 'found'])[0];
  };
  const mark = (item, reviewers, text) => {
    const codeCheck = check(item, reviewers, text);
    return { ...item, codeCheck, checkNote: describeCheck(codeCheck) };
  };
  return {
    ...synthesis,
    only_one: (synthesis.only_one || []).map((o) => mark(o, [o.reviewer], o.point)),
    agree: (synthesis.agree || []).map((a) => mark(a, a.reviewers || [], a.point)),
  };
}
