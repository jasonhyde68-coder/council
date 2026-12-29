/**
 * What only one member saw, shown where that member stands: one short line at its signature, and the whole of it one press away.
 *
 * - Only the best find of a member stands there, with a small number for the rest. What was looked up and holds comes first.
 *   What does not hold never stands at a signature. It stays with the member's own answer, marked as that.
 * - While somebody looks it up, the line says so in the same place, so nothing moves when the answer comes.
 * - A find that is open has one strong button: into the next step when Council does that step, or fixed by itself when not.
 *
 * What is known about a find comes from finds.mjs. String.raw: no backticks or dollar-braces.
 */
export const FINDS_CSS = String.raw`
.flow-find{margin-top:3px;font-size:14px;line-height:19px}
.flow-who>.flow-find{overflow:visible;white-space:normal;text-wrap:balance}
.flow-find:empty{display:none}
.flow-find u{text-decoration-thickness:1px;text-decoration-color:color-mix(in srgb,var(--ink) 38%,transparent);text-underline-offset:4px}
.flow-find small{margin-right:8px;color:var(--muted);font-size:12px}
.flow-find.looks{color:var(--muted);font-size:13px}
@media (hover:hover){.flow-seat:hover .flow-find u{text-decoration-color:currentColor}}
/* Name, model and what it saw. The word for where it stands is for who would do something else: the line stops short there too */
#flow:not(.tall,.close) .flow-seat.has-find:not([data-verdict="against"]) .flow-is{display:none}
.flow-seat.has-find .alone-mark{display:none}
#flow[data-mode="behind"] #flowSeats:has([aria-pressed="true"]) .flow-seat:not([aria-pressed="true"],:hover,:focus-visible){opacity:.42}
/* No room for a line at a signature: the number says it, and a press opens the same */
#flow:is(.tall,.close) .flow-find{display:none}
#flow:is(.tall,.close) .flow-seat.has-find .alone-mark{display:grid}
#flowPane .find-by{color:var(--muted);font-size:13.5px;line-height:20px}
#flowPane .find-head{margin:8px 0 0;font:400 clamp(26px,2.5vw,34px)/1.18 var(--serif);letter-spacing:-.02em;text-wrap:balance;overflow-wrap:anywhere}
#flowPane .find-head.long{font-size:21px;line-height:1.3}
#flowPane .find-open{margin-top:14px;padding:9px 14px;border-radius:11px;background:color-mix(in srgb,var(--amber) 15%,transparent);font-size:14.5px;line-height:20px}
#flowPane .find-open::before{content:'!\00a0\00a0';color:var(--amber);font-weight:700}
#flowPane .find-what{max-width:58ch;margin-top:12px;font-size:16px;line-height:24px;text-wrap:pretty}
#flowPane .find-seen{max-width:62ch;margin-top:12px;color:var(--muted);font-size:14.5px;line-height:21px;text-wrap:pretty}
#flowPane .find-seen b{margin-right:6px;color:var(--ink);font-weight:600}
#flowPane .find-seen b.yes{color:var(--green)}
#flowPane .find-seen b.no{color:var(--rose)}
#flowPane .find-more{display:flex;flex-direction:column;align-items:flex-start;gap:2px;margin-top:22px;padding-top:14px;border-top:1px solid var(--line)}
#flowPane .find-more small{color:var(--muted);font-size:13.5px;line-height:24px}
#flowPane .find-more button{max-width:100%;min-height:28px;padding:2px 0;border:0;background:none;color:var(--ink);font:inherit;text-align:left;text-decoration:underline;text-decoration-thickness:1px;text-decoration-color:color-mix(in srgb,var(--ink) 35%,transparent);text-underline-offset:4px}
#flowPane .find-more button:hover{color:var(--accent)}
#flowPane .find-more button.whole{margin-top:4px;color:var(--muted);text-decoration:none}
#flow.tall #flowPane .find-head{font-size:24px}
#flow.tall #flowPane .find-what{font-size:15px;line-height:22px}
`;

export const FINDS_JS = String.raw`
// ---- What only one member saw, at its signature ----
const FIND_RANK = { yes: 0, idea: 1, unclear: 2, no: 4 }, FIND_WEIGHT = { high: 0, medium: 1, low: 2 };
/** Everything one member saw alone, the best first: what holds, then what is an idea, then what nobody could tell. */
function findsBy(a, r = state.review) {
  const known = r.finds?.points || {}, rank = (o) => (o.seen ? FIND_RANK[o.seen.holds] : 3) * 3 + (FIND_WEIGHT[o.severity] ?? 1);
  return (r.onlyOne || []).map((o, i) => ({ ...o, i, seen: known[i] || null })).filter((o) => o.reviewer === a.name && !o.putBack).sort((x, y) => rank(x) - rank(y));
}
/** The few words for a find. The one who compared wrote them, or else the one who looked it up. Too long is none at all, never cut. */
const shortOf = (o) => [o.short, o.seen?.short].map((s) => String(s || '').trim().replace(/[.]+$/, '')).find((s) => s && s.length <= 40) || '';
const findsWait = (r) => Boolean(r.finds?.busy || r.finds?.fresh);
const lookedBy = (r) => r.finds?.busy || r.finds?.by || r.finds?.reader || 'A member';
/** What stands at one signature. */
function findAt(a, r = state.review) {
  if (!a || a.failed) return { n: 0 };
  const all = findsBy(a, r).filter((o) => o.seen?.holds !== 'no');
  if (findsWait(r) && all.some((o) => !o.seen)) return { n: all.length, best: all[0], looks: true };
  const best = all.find(shortOf) || all[0], words = best ? shortOf(best) : '';
  return { n: all.length, best, words, more: words ? all.length - 1 : 0 };
}
function drawFind(b, a) {
  const box = b.querySelector('.flow-find'), at = findAt(a), said = state.review?.work ? at : {}, key = JSON.stringify([said.looks, said.words, said.more]); // beside a decision it stands in the bands
  b.classList.toggle('has-find', Boolean(said.looks || said.words));
  if (box.dataset.shown !== key) {
    box.dataset.shown = key;
    box.classList.toggle('looks', Boolean(said.looks));
    box.replaceChildren(...(said.looks ? ['Looking it up\u2026'] : said.words ? [...(said.more ? [el('small', '', '+' + said.more)] : []), el('u', '', said.words)] : []));
  }
  return at;
}
/** What is known about a find, in words: a mark, and who looked and what it saw. */
function findSeen(o, r = state.review) {
  const by = lookedBy(r), note = o.seen?.note ? ': ' + o.seen.note : '.';
  if (!o.seen) {
    if (findsWait(r)) return ['', '', by + ' is looking it up in your project\u2026'];
    return ['', 'Not looked up', r.finds?.problem || 'So far this is only what this member says.'];
  }
  if (o.seen.holds === 'yes') return ['yes', '\u2713 True', by + ' looked it up in your project' + note];
  if (o.seen.holds === 'no') return ['no', '\u2715 Not so', by + ' looked it up in your project' + note];
  if (o.seen.holds === 'idea') return ['', 'An idea', 'There is nothing to look up.'];
  return ['', 'Not certain', by + ' looked, and could not tell' + note];
}
const findNote = (o, r) => { const [, mark, text] = findSeen(o, r); return o.seen ? mark + ' \u00b7 ' + text : ''; };
const openFind = (r) => (readsOf(r) && Number.isInteger(state.saidBy.find) ? findsBy({ name: readsOf(r) }, r).find((o) => o.i === state.saidBy.find) : null);
function findPane(pane, r, a, o) {
  const words = shortOf(o), what = cleanPoint(o.point), [tone, mark, text] = findSeen(o, r), seen = el('p', 'find-seen');
  pane.append(el('p', 'find-by', 'Only this member saw it'), el('h3', 'find-head' + (words ? '' : ' long'), words || what));
  if (words) pane.append(el('p', 'find-what', what));
  seen.append(...(mark ? [el('b', tone, mark)] : []), text);
  pane.append(seen);
  if (state.details && o.seen?.where) pane.append(el('small', 'said-foot', o.seen.where));
  const more = el('div', 'find-more'), others = findsBy(a, r).filter((x) => x.i !== o.i && x.seen?.holds !== 'no');
  const link = (label, go, look) => { const b = el('button', look, label); b.type = 'button'; b.onclick = go; more.append(b); };
  if (others.length) more.append(el('small', '', 'Also from this member'));
  others.forEach((x) => link(shortOf(x) || cleanPoint(x.point), () => readSeat(a.name, x.i)));
  link('Its whole answer', () => readSeat(a.name), 'whole');
  pane.append(more);
}
/** The one thing to do with a find, and the way back. */
function findButtons(r, o) {
  const back = ['More', (b) => openMore(b), 'more'], held = o.seen?.holds;
  if (!o.seen && r.finds?.reader && !findsWait(r)) return [['Look it up', (b) => { b.disabled = true; askFinds(r, 'look'); }, 'primary', r.finds.reader + ' reads your project for it, on its plan.'], back];
  if (!o.seen && findsWait(r) || held === 'no') return [back];
  const key = r.runId + '#warned' + o.i, now = standaloneCfg && typeof pointNow === 'function' ? pointNow(key) : null, who = nowFixes[key] || r.fixers?.warned?.[o.i];
  if (standaloneCfg && !r.work && r.decisionBrief?.nextAction?.type === 'do_work') {
    return (r.finds?.added || []).includes(o.i)
      ? [['Take it out of the step', (b) => { b.disabled = true; askFinds(r, 'remove', o.i); }], back]
      : [['Add it to the next step', async (b) => { b.disabled = true; if (await askFinds(r, 'add', o.i)) openStage('next'); }, 'primary'], back];
  }
  if (now) return [[now.words, () => (now.runId ? openWork({ runId: now.runId }) : now.hash && openCommit(now.hash))], back];
  if (held === 'yes' && who) return [['Fix it', (b) => fixPoints([key], who, b), 'primary', doesIt(who)], back];
  return [[keptPoints.has(r.runId + '#' + o.point) ? '\u2713 Kept' : 'Keep it for later', (b) => keepPoint(b, o.point)], back];
}
/** Takes over what is known now. The step comes along, because what was added stands in it. */
function takeFinds(runId, out) {
  const r = state.review;
  if (r?.runId !== runId) return;
  // Whoever opened a member while its finds were being looked up goes along to its best one
  const was = openFind(r), seat = { name: readsOf(r) }, follow = was && !was.seen && findAt(seat, r).best?.i === was.i;
  r.finds = out.finds;
  if (follow) state.saidBy.find = findAt(seat, r).best?.i ?? was.i;
  if (out.finds.step) {
    if (r.decisionBrief?.nextAction?.headline === r.doFirst) r.decisionBrief.nextAction.headline = out.finds.step;
    r.doFirst = out.finds.step;
  }
  r.agreedStep = out.finds.tweak ? out.agreedStep || r.agreedStep : '';
  if (out.worker && r.decisionBrief?.nextAction?.type === 'do_work') r.decisionBrief.nextAction.worker = out.worker;
  renderAll();
}
const findsWatched = new Set(), findsAsked = new Set();
async function askFinds(r, op, point, quiet = false) {
  if (op === 'look' && r.finds) { r.finds.busy = r.finds.reader; renderAll(); } // at once, because the copy to read takes a moment
  const res = await callMcpTool('council_finds', { run_id: r.runId, op, point, session_id: sessionForFolder(currentFolder()) });
  const out = res.result?.structuredContent;
  if (res.ok && out?.finds) { takeFinds(r.runId, out); return true; }
  if (r.finds) Object.assign(r.finds, { fresh: false, busy: '' });
  renderAll();
  if (!quiet) setToast(res.error || 'That did not work. Try it once more.');
  return false;
}
/** A new answer is looked up by itself. An old one only when someone asks, because it uses some of a plan. */
function keepLooking(r) {
  if (!standaloneCfg || !r?.finds) return;
  if (r.finds.fresh && !findsAsked.has(r.runId)) { findsAsked.add(r.runId); askFinds(r, 'look', undefined, true); }
  if (!r.finds.busy || r.finds.fresh || findsWatched.has(r.runId)) return;
  findsWatched.add(r.runId);
  setTimeout(() => { findsWatched.delete(r.runId); if (state.review?.runId === r.runId) askFinds(state.review, 'status', undefined, true); }, 1500);
}
`;
