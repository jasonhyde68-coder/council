/**
 * A fork in the line of stages: a member would have gone another way than the step that was taken. While the step is only a proposal,
 * that member's thread and its band say so. Once the work has begun those are gone, and this small strand at Answers keeps it in sight.
 * It says where and who. What the other way was stands on the card that every button here has, and nothing is judged: "another way",
 * never "a better one". There is at most one, and it waits for nobody.
 * String.raw: no backticks or dollar-braces.
 */
export const FORK_CSS = String.raw`
#flowForkLine{fill:none;stroke:var(--own);stroke-width:1.7;stroke-linecap:round}
#flowForkLight{fill:var(--own)}
#flowFork{position:absolute;z-index:2;display:flex;align-items:center;box-sizing:border-box;width:auto;max-width:92px;min-height:24px;margin:0;padding:0 6px 0 13px;border:0;border-radius:8px;background:none;color:color-mix(in srgb,var(--own) 72%,var(--ink));font:inherit;font-size:12.5px;font-weight:600;line-height:16px;transform:translateY(-50%);animation:flowForkIn .4s ease-out backwards}
#flowFork[hidden]{display:none}
#flowFork span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#flowFork:is(:hover,:focus-visible,[aria-expanded="true"]) span{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
#flowFork:focus-visible{outline:2px solid var(--own);outline-offset:1px}
#flow.tall #flowFork{max-width:150px;min-height:30px}
#flow.tall.forks #flowPath{margin-bottom:20px}
@keyframes flowForkIn{from{opacity:0}}
.calm-mode #flow #flowFork{animation:none}
@media (prefers-reduced-motion:reduce){#flowFork{animation:none}}
`;

export const FORK_JS = String.raw`
/* ---- Another way than the step that was taken ---- */
/** Who would have done something else, with what and why. Only once there is a line to stand on: before that, the bands say it. */
function forkAt(r = state.review) {
  if (!r?.work || r.fromLead) return [];
  return answersAtSeats(r).map((a, i) => ({ a, i })).filter(({ a }) => a && !a.failed && verdictOf(a, r)?.tone === 'against' && cleanPoint(a.parsed?.recommended_action).trim())
    .map(({ a, i }) => ({ a, i, name: memberName({ seat: a.name }), way: cleanPoint(a.parsed.recommended_action).trim() }));
}
/** Everything there is to read about it, in the card that opens at the strand. */
function forkLines(all) {
  const rows = [], other = inRoom(cleanPoint(all[0].a.parsed?.case_against), 40), why = reasonOf(all[0].a, 45);
  if (why) rows.push(['Why', why]);
  if (other) rows.push(['Against it', other]);
  for (const x of all.slice(1)) rows.push([x.name, inRoom(x.way, 32)]);
  return rows;
}
const forkSays = (all) => (all.length > 1 ? inWords(all.map((x) => x.name)) + ' would have gone another way' : all[0].name + ' would have gone another way');
function drawFork(zero) {
  const b = flowEl('flowFork'), r = state.review, page = flowEl('flow'), all = flow.journey && flow.mode !== 'work' ? forkAt(r) : [], svg = flowEl('flowLines'), key = all.length ? r.runId + all.map((x) => x.i).join() : '';
  page.classList.toggle('forks', all.length > 0);
  b.hidden = !all.length;
  for (const id of ['flowForkLine', 'flowForkLight']) svg.querySelector('#' + id).toggleAttribute('hidden', !all.length);
  if (!all.length) { b.dataset.key = ''; return; }
  const first = all[0], own = 'var(--ai-' + orbKind(seatsOf(r)[first.i]?.provider || '') + ')';
  if (b.dataset.key !== key) {
    b.dataset.key = key;
    b.replaceChildren(el('span', '', first.name + (all.length > 1 ? ' +' + (all.length - 1) : '')));
    b.setAttribute('aria-label', forkSays(all) + '. Show what it said');
    b.style.setProperty('--own', own);
    b.onclick = () => readSeat(first.a.name);
    b.what = { kind: forkSays(all), head: inRoom(first.way, 40), lines: () => forkLines(all), go: ['Chase this', CHASE_SAYS, () => chaseWay(first.way)],
      card: { key: ['r', r.runId, 'answers', first.a.name, ''].join('|'), label: first.name + ' answered', view: 'start', runId: r.runId, chatId: '', at: 'answers', who: first.a.name, find: null, details: Boolean(state.details), head: first.way } };
  }
  const tall = page.classList.contains('tall'), at = (id) => { const c = boxOf(flowEl('flowPath').querySelector('[data-stage="' + id + '"] .flow-dot')); return [c.x - zero.x + c.w / 2, c.y - zero.y + c.h / 2]; };
  const [x, y] = at('answers'), next = at('next'), line = svg.querySelector('#flowForkLine'), light = svg.querySelector('#flowForkLight');
  let end, way;
  if (tall) { // it slips down between the two names, to a row of its own
    const nav = boxOf(flowEl('flowPath')), from = (x + next[0]) / 2;
    end = [from + 7, nav.y - zero.y + nav.h + 9];
    way = 'M' + (from - 9) + ' ' + y + 'C' + (from + 1) + ' ' + (y + 2) + ' ' + (from - 1) + ' ' + (end[1] - 5) + ' ' + end[0] + ' ' + end[1];
  } else {
    const long = next[1] - y;
    end = [x + 19, y + long * .52 + 1];
    way = 'M' + x + ' ' + (y + Math.min(12, long * .28)) + 'C' + x + ' ' + (end[1] - 1) + ' ' + (x + 7) + ' ' + end[1] + ' ' + end[0] + ' ' + end[1];
  }
  for (const n of [line, light]) n.style.setProperty('--own', own);
  line.setAttribute('d', way);
  light.setAttribute('cx', end[0]);
  light.setAttribute('cy', end[1]);
  const zoom = b.currentCSSZoom || 1;
  b.style.left = (end[0] - 4) / zoom + 'px';
  b.style.top = end[1] / zoom + 'px';
}
function setUpFork() {
  const b = flowEl('flowFork');
  b.looks = true;
  b.peeks = () => openLook(b, b.what);
  b.addEventListener('click', () => { if (listFrom?.spot === b && listOpen()) { looks.card = null; folderList.hidePopover(); } }, true);
  // Its member stands out with it, like at a stage
  const near = (on) => { flow.pick = on ? forkAt()[0]?.i ?? -1 : -1; lightThread(); };
  let soon = 0;
  b.addEventListener('pointerenter', () => { soon = onceAtRest(() => near(true), 120); });
  b.addEventListener('pointerleave', () => { clearTimeout(soon); near(false); });
}
`;
