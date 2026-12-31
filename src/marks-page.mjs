/**
 * How the work was checked, as marks instead of sentences. Green with a checkmark is only for what was proven: the project's own tests
 * ran and pass. An eye in the color of a member says that it looked and found nothing, which is an opinion. Pointing at a mark says
 * who, what and how. String.raw: no backticks or dollar-braces.
 */
export const MARKS_CSS = String.raw`
.flow-marks{display:flex;flex-wrap:wrap;gap:4px 18px;margin:10px 0 0}
.flow-mark{display:inline-flex;align-items:center;gap:8px;min-height:32px;margin:0;padding:0 6px 0 0;border:0;border-radius:16px;background:none;color:var(--ink);font:inherit;font-size:15px;font-weight:600;line-height:20px;cursor:pointer}
.flow-mark:hover{color:var(--accent)}
.flow-mark>i{display:grid;place-items:center;flex:none;box-sizing:border-box;width:22px;height:22px;border:1.6px solid var(--at,var(--muted));border-radius:50%;color:var(--at,var(--muted));font-size:13px;font-style:normal;font-weight:700;line-height:1}
.flow-mark>i svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.flow-mark[data-tone="proved"]>i{border-color:var(--green);background:var(--green);color:var(--card)}
.flow-mark[data-tone="proved"].fresh>i{animation:stageComes .4s ease-out}
.flow-mark[data-tone="bad"]{--at:var(--rose)}
.flow-mark[data-tone="flag"]{--at:var(--amber)}
#flowPane .work-steps [data-state="proved"]>i{border-color:var(--green);background:var(--green);box-shadow:0 0 0 2.5px color-mix(in srgb,var(--green) 26%,transparent)}
#flowPane .work-steps button{display:inline;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
#flowPane .work-steps button:hover{color:var(--accent)}
`;

export const MARKS_JS = String.raw`
/* ---- How the work was checked, at a glance ---- */
const MARK_EYE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.6 8S4 3.9 8 3.9 14.4 8 14.4 8 12 12.1 8 12.1 1.6 8 1.6 8z"/><circle cx="8" cy="8" r="1.7"/></svg>';
/** Each check that really happened: its tone, one word or two, and what to say about it when somebody points at it. */
function checksOf(w) {
  const d = w?.details || {}, l = w?.look, out = [];
  if (w?.status !== 'done' || w.next || !d.changedFiles?.length) return out;
  const tests = d.brokeRule ? null : d.tests === 'passed' ? (d.editedTests ? ['flag', 'Tests rewritten', 'The tests pass, but this change rewrote or removed some of them'] : w.kept && d.testedAsKept === false ? ['open', 'Tests', 'They passed on the copy. Your project changed after that, so run them once more'] : ['proved', 'Tests', 'Your project\u2019s own tests pass'])
    : { failed: ['bad', 'Tests fail', 'Your project\u2019s own tests fail with this change'], timeout: ['open', 'Tests didn\u2019t finish', 'Time ran out before they were through. That says nothing about the work'], already_failing: ['open', 'Tests failed before too', 'They already failed before this change, so they prove nothing about it'], setup: ['open', 'Tests couldn\u2019t run', 'They could not run: your project could not be set up'], rewired: ['open', 'Tests altered', 'This change altered how they run, so a pass would prove nothing'], text: ['open', 'Not tested', 'Only text changed, so the tests were not run'] }[d.tests] || ['open', 'No tests', 'No tests could check this'];
  if (tests) out.push({ id: 'tests', tone: tests[0], word: tests[1], head: tests[2], kind: 'Your computer', rows: d.tests === 'text' ? [['', 'None of your tests mention the file. You can still run them, under More.']] : d.tests === 'none' || !d.tests ? [] : [['', 'They ran on the separate copy, with this change in it. No AI was at work.']] });
  if (l?.name) {
    const n = l.found?.length || 0;
    out.push({ id: 'look', tone: l.problem ? 'open' : n ? 'flag' : 'seen', by: l.by || '', word: l.name, kind: l.name, head: l.problem || (n ? 'Found ' + (n === 1 ? 'something' : n + ' things') : 'Looked at the work and found nothing wrong'), rows: l.problem ? [] : [['', 'It did not do this work and was not told who did.' + (n ? '' : ' That is its opinion, no proof.')]] });
  }
  return out;
}
/** The tests could still say something, and have not yet. Then running them comes before keeping it. */
const unproven = (w) => w?.status === 'done' && !w.kept && !w.canRetry && !w.next && Boolean(w.copies?.length) && ['timeout', 'already_failing', 'setup'].includes(w.details?.tests);
/** What a second look had found and somebody has put right since. Whether it is really gone is what the next look says, never the one who did it. */
function putRight(w) {
  const was = (w?.tries || []).at(-1), l = w?.look;
  if (!was?.found?.length || w.status !== 'done' || w.next || w.canRetry || l?.found?.length) return null;
  return { found: was.found, by: was.foundBy, gone: Boolean(l && !l.problem) };
}
/** Whether every check there is came out well, so no sentence has to say more. */
const allWell = (w) => { const all = checksOf(w); return all.some((c) => c.tone === 'proved') && all.every((c) => ['proved', 'seen'].includes(c.tone)); };
function markRow(w) {
  const all = checksOf(w);
  if (!all.length) return null;
  const row = el('div', 'flow-marks');
  row.append(...all.map((c) => {
    const b = el('button', 'flow-mark', ''), sign = el('i', '', { proved: '\u2713', bad: '\u2715', flag: '!', open: '\u2013' }[c.tone] || '');
    b.type = 'button';
    b.dataset.tone = c.tone;
    if (c.tone === 'seen') { sign.innerHTML = MARK_EYE; b.style.setProperty('--at', 'var(--ai-' + (c.by || 'other') + ')'); }
    b.append(sign, el('span', '', c.word));
    b.setAttribute('aria-label', c.kind + ': ' + c.head);
    return smallLook(b, () => c);
  }));
  return row;
}
/** A card with a few lines, for something that has no page of its own. A press keeps it. */
function smallLook(b, about) {
  const open = (stays) => {
    if (listFrom?.spot === b && listOpen()) { if (stays) peek.on = false; return; }
    const c = about();
    openList(b, () => { folderList.dataset.look = '1'; folderList.setAttribute('aria-label', c.kind); folderList.replaceChildren(...lookBox('', c.kind, c.head, c.rows)); }, !stays);
    looks.card = null;
  };
  b.looks = true;
  b.peeks = () => open(false);
  b.onclick = () => open(true);
  return b;
}
`;
