/**
 * Going closer: the picture on a card grows while the mouse goes into it, first large enough to read, then the whole page with
 * everything on it unfolded. Leaving folds it back into the card. A click docks it: then it is the real page, where buttons work.
 * It is a picture until then, so looking never starts, sends or spends anything. String.raw: no backticks or dollar-braces.
 */
export const CLOSER_CSS = String.raw`
.one-screen #closeUp{position:fixed;inset:auto;margin:0;padding:7px;box-sizing:border-box;overflow:hidden;border:1px solid var(--accent);border-radius:16px;background:var(--card);color:var(--ink);box-shadow:0 20px 70px rgb(0 0 0/.46);cursor:pointer;transform-origin:0 0}
.one-screen #closeUp.waits{border-color:var(--amber);box-shadow:0 0 0 1px var(--amber),0 20px 70px rgb(0 0 0/.46)}
.one-screen #closeUp .close-line{display:flex;align-items:center;gap:14px;box-sizing:border-box;height:50px;padding:7px 8px 0;font-size:14px}
.one-screen #closeUp .close-line>b{overflow:hidden;font-weight:600;text-overflow:ellipsis;white-space:nowrap}
.one-screen #closeUp.waits .close-line>b{color:var(--amber)}
.one-screen #closeUp .close-line>small{flex:none;margin-left:auto;color:var(--muted);font-size:13px}
.one-screen #closeUp .look-do{display:flex;align-items:center;gap:12px;min-width:0}
.one-screen #closeUp .look-do button{flex:none;min-height:36px;padding:5px 18px;border-radius:999px;font-size:14px;font-weight:650}
.one-screen #closeUp .look-do small{overflow:hidden;color:var(--muted);font-size:13px;line-height:16px;max-height:32px}
.one-screen #folderList[data-look] .flow-shot{pointer-events:auto;cursor:pointer}
@media (max-width:700px){.one-screen #closeUp .close-line>small,.one-screen #closeUp .look-do small{display:none}}
`;

export const CLOSER_JS = String.raw`
/* ---- Going closer into a picture ---- */
const closer = { el: null, shot: null, card: null, dock: null, step: 0, from: null, back: null, shut: 0 };
const CLOSER_RESTS_MS = 120, CLOSER_LINE = 50;
const inCloser = (n) => Boolean(closer.step && n && closer.el.contains(n));
/** The mouse went in by 'need' and came to rest there. Only passing over it does nothing. */
function whenMouseSettles(n, need, go) {
  let from = null, wait = 0;
  const off = () => { clearTimeout(wait); from = null; };
  n.addEventListener('pointermove', (e) => {
    clearTimeout(wait);
    if (e.pointerType !== 'mouse' || e.buttons || e.target.closest?.('button')) return;
    from ||= [e.clientX, e.clientY];
    if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) >= need) wait = setTimeout(() => { from = null; go(); }, CLOSER_RESTS_MS);
  });
  n.addEventListener('pointerleave', off);
  n.addEventListener('pointerdown', off);
}
/** How large the picture is at a step. At the last one a rim of the page stays free, so there is somewhere to go to leave it. */
function closerSize(step, shot, from, wide = innerWidth, high = innerHeight) {
  const rim = step === 2 ? (wide < 700 ? 10 : 26) : 8, most = [wide - 2 * rim - 16, high - 2 * rim - 16 - CLOSER_LINE], ratio = shot.h / shot.w;
  const w = Math.floor(Math.min(step === 2 ? most[0] : Math.min(780, wide * .56), most[1] / ratio, most[0], shot.w * 1.5)), h = Math.floor(w * ratio), box = { w: w + 16, h: h + 16 + CLOSER_LINE };
  const put = (at, size, room) => Math.max(rim, Math.min(at, room - size - rim));
  return { shot: w, box: { ...box, x: step === 2 ? (wide - box.w) / 2 : put(from.x, box.w, wide), y: step === 2 ? (high - box.h) / 2 : put(from.y, box.h, high) } };
}
function closerMoves(n, a, b, how) {
  if (restsNow() || !a?.w) return Promise.resolve();
  return n.animate([{ transform: 'translate(' + (a.x - b.x) + 'px,' + (a.y - b.y) + 'px) scale(' + a.w / b.w + ')' }, { transform: 'none' }], { easing: 'cubic-bezier(.23,1,.32,1)', ...how }).finished.catch(() => {});
}
/** One size further in. 'pic' is what it grows out of, and 'dock' opens the real page. */
function goCloser(card, pic, dock, step = 1) {
  const shot = shots.get(card.key), from = pic?.getClientRects().length ? boxOf(pic) : null;
  if (!shot || !from) return;
  if (!closer.el) {
    closer.el = el('div');
    closer.el.id = 'closeUp';
    closer.el.popover = 'manual';
    document.body.append(closer.el);
    whenMouseSettles(closer.el, 22, () => { if (closer.step === 1) goCloser(closer.card, closer.el, closer.dock, 2); });
    closer.el.addEventListener('click', (e) => { if (!e.target.closest('button')) dockCloser(); });
    closer.el.addEventListener('wheel', (e) => { const n = closer.scrolls; if (n) { e.preventDefault(); n.scrollTop += e.deltaY; } }, { passive: false });
  }
  if (!closer.step) Object.assign(closer, { card, dock, back: pic });
  let size = closerSize(step, shot, from);
  if (step === 1 && size.box.w < from.w * 1.3) size = closerSize(step = 2, shot, from); // in a narrow window there is nothing in between
  closer.step = step;
  closer.shot = shotOf(card, size.shot, 9);
  closer.scrolls = null;
  for (const n of closer.shot.shadowRoot.querySelectorAll('#flowDo,#flowRemark')) n.style.visibility = 'hidden'; // drawn buttons do nothing; the one that works stands below
  const waits = waitsAt(card), line = el('div', 'close-line');
  line.append(el('b', '', waits || card.label || ''), el('small', '', 'Click to stay on this page'));
  closer.el.classList.toggle('waits', Boolean(waits));
  closer.el.replaceChildren(closer.shot, line);
  Object.assign(closer.el.style, { left: size.box.x + 'px', top: size.box.y + 'px', width: size.box.w + 'px', height: size.box.h + 'px' });
  if (!closer.el.matches(':popover-open')) closer.el.showPopover();
  if (step === 2) unfoldPicture();
  closerMoves(closer.el, from, size.box, { duration: 280 });
  if (waits) runFor(card.runId).then((r) => { if (r && closer.step && line.isConnected) line.firstChild.after(...lookButton(r)); }).catch(() => {});
}
/** All the way in, what is folded on the page is open, and the wheel goes through it. */
function unfoldPicture() {
  const root = closer.shot.shadowRoot;
  for (const d of root.querySelectorAll('#flowSay details')) d.open = true;
  closer.scrolls = [...root.querySelectorAll('#flowPane,#leadTalk,#flowBands,#flowSay')].find((n) => n.scrollHeight > n.clientHeight + 4) || null;
}
function closeCloser(fold = true) {
  clearTimeout(closer.shut);
  closer.shut = 0;
  if (!closer.step) return;
  const n = closer.el, at = boxOf(n), to = closer.back?.getClientRects().length ? closer.back : flowEl('cardEdge')?.firstChild;
  Object.assign(closer, { step: 0, card: null, dock: null, scrolls: null });
  if (n.matches(':popover-open')) n.hidePopover();
  if (fold && to?.getClientRects().length) goInto(at, boxOf(to), lookOf(n));
  if (!flowEl('cardEdge')?.matches(':hover')) shutFan();
}
/** A click means staying: the picture becomes the page itself, with what was unfolded still open. */
async function dockCloser() {
  const { dock, shot, step } = closer;
  if (!dock || looks.busy) return;
  closer.dock = null;
  const going = dock(shot); // it takes the place of the picture before that goes
  closeCloser(false);
  if (listOpen()) folderList.hidePopover();
  await going;
  if (step === 2) requestAnimationFrame(() => { for (const d of document.querySelectorAll('#flowPane details')) d.open = true; });
}
document.addEventListener('pointermove', (e) => {
  if (!closer.step || e.pointerType !== 'mouse' || looks.busy) return;
  if (inCloser(e.target)) { clearTimeout(closer.shut); closer.shut = 0; }
  else closer.shut ||= setTimeout(closeCloser, 160);
});
document.documentElement.addEventListener('pointerleave', () => { if (!looks.busy) closeCloser(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && closer.step) { e.stopPropagation(); e.preventDefault(); closeCloser(); } }, true);
`;
