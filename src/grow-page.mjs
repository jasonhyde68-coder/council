/**
 * Nothing appears from nowhere: a list grows out of the button that was pressed and goes back into it, a small picture of a page
 * becomes that page, and one main button turns into the next. The shape changes, never the letters: they are not stretched.
 * It runs on the springs of smooth-motion.mjs. String.raw: no backticks or dollar-braces.
 */
export const GROW_JS = String.raw`
/* ---- What opens grows out of what was pressed ---- */
/** Where a panel starts when it has the shape and the place of 'from', in its own measures. */
function shapeOf(a, b, zoom = 1) {
  const w = Math.min(a.w, b.w), h = Math.min(a.h, b.h), x = Math.max(0, Math.min(b.w - w, a.x - b.x)), y = Math.max(0, Math.min(b.h - h, a.y - b.y));
  return { dx: (a.x - b.x - x) / zoom, dy: (a.y - b.y - y) / zoom, top: y / zoom, left: x / zoom, right: (b.w - w - x) / zoom, bottom: (b.h - h - y) / zoom, round: h / 2 / zoom };
}
/** At p = 0 it is what was pressed, at 1 it is itself, with room for its shadow. */
const shapeAt = (s, p) => ({ translate: s.dx * (1 - p) + 'px ' + s.dy * (1 - p) + 'px', clipPath: 'inset(' + ['top', 'right', 'bottom', 'left'].map((k) => (s[k] * (1 - p) - 40 * Math.min(1, p) ** 4).toFixed(1) + 'px').join(' ') + ' round ' + (s.round + (15 - s.round) * Math.min(1, p)).toFixed(1) + 'px)' });
function growFrom(panel, from) {
  if (!from?.w || restsNow() || !panel?.getClientRects().length) return; // it can be gone again by now
  if (panel.dataset?.look) return void panel.animate([{ transform: 'translateX(46px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' }); // a card comes from the side, where the cards are
  const s = shapeOf(from, boxOf(panel), panel.currentCSSZoom || 1);
  springPlay(SPRINGS.menu, 0, [{ el: panel, draw: (p) => shapeAt(s, p) }]);
  for (const n of panel.children) n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, delay: 50, fill: 'backwards', easing: 'ease-out' });
}
/** The panel is gone already. Its empty shape goes back to where it came from. */
function goInto(box, to, look) {
  if (!to?.w || !box?.w || restsNow()) return;
  const n = el('div');
  n.setAttribute('aria-hidden', 'true');
  Object.assign(n.style, { position: 'fixed', zIndex: 60, left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px', boxSizing: 'border-box', pointerEvents: 'none', ...look });
  document.body.append(n);
  const s = shapeOf(to, box);
  n.animate([{ ...shapeAt(s, 1), opacity: 1 }, { ...shapeAt(s, 0), opacity: 0 }], { duration: 170, easing: 'cubic-bezier(.3,0,.2,1)' }).finished.catch(() => {}).then(() => n.remove());
}
const lookOf = (panel) => { const c = getComputedStyle(panel); return { background: c.backgroundColor, border: c.borderTopWidth + ' ' + c.borderTopStyle + ' ' + c.borderTopColor, borderRadius: c.borderTopLeftRadius }; };
/** For a list that opens as a popover: 'spot' says what it belongs to right now. */
function growsOutOf(panel, spot, goesTo) {
  let from = null;
  panel.addEventListener('beforetoggle', (e) => {
    const at = spot();
    if (e.newState === 'open') { from = at && boxOf(at); queueMicrotask(() => growFrom(panel, from)); } // it has its place by then
    else {
      const other = goesTo?.();
      if (other) goInto(boxOf(panel), boxOf(other), lookOf(panel));
      else if (at?.isConnected && from) goInto(boxOf(panel), from, lookOf(panel));
    }
  });
}
/** A picture of a page, from its small place to the whole one or back. Both show the same part of it. */
function pictureFrom(sheet, a, back) {
  const b = boxOf(sheet), k = a.w / b.w, end = { transform: 'none', clipPath: 'inset(0 0 0 0 round 18px)', opacity: 1 };
  const small = { transform: 'translate(' + (a.x - b.x) + 'px,' + (a.y - b.y) + 'px) scale(' + k + ')', clipPath: 'inset(0 0 ' + Math.max(0, b.h - a.h / k) + 'px 0 round ' + 10 / k + 'px)', opacity: back ? 0 : 1 };
  sheet.style.transformOrigin = '0 0';
  return sheet.animate(back ? [end, small] : [small, end], { duration: back ? 260 : 320, easing: back ? 'cubic-bezier(.4,0,.3,1)' : 'cubic-bezier(.23,1,.32,1)' }).finished.catch(() => {});
}
`;
