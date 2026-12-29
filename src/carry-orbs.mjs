/**
 * Picking up an orb and putting it down at another place, at the table, in a chat and on Models.
 * The orb itself comes along, not a picture of it. Two members change places; on a free place it just sits down. Dropped anywhere else, it goes back.
 * Nothing needs it: "Make this the Lead" is also a button in the window of a seat.
 *
 * String.raw: no backticks or dollar-braces.
 */

export const CARRY_ORBS_CSS = String.raw`
.one-screen #viewStart:is(.orbs,.long) .table-chair.occupied{touch-action:none}
body.carrying,body.carrying *{cursor:grabbing!important;user-select:none}
#councilTableStage.seats-still .table-slot{transition:none!important}
#councilTableStage .table-slot:has(>.carried){z-index:12!important}
body .carried{z-index:12;background:none!important;transform:none!important}
body .carried :is(.chair-face,.seat-face){z-index:12;scale:1.12;animation:none!important;transition:scale .16s cubic-bezier(.2,.8,.2,1)}
body .carried :is(.orb-words,.seat-words){opacity:.35}
/* The places it can go to, and the one it would take */
.one-screen.carrying #viewStart .on-rim .vacant{border-color:var(--accent)}
body.carrying .seat-card.vacant-slot .seat-face{border-color:var(--accent);color:var(--accent)}
@media (hover:hover){#flow:is([data-mode="ask"],[data-mode="ideas"]) .flow-seat[data-seat]:enabled .flow-sign{cursor:grab}}
/* While somebody holds a member, the Lead's place says what it is for */
.one-screen.carrying #flow .flow-seat[data-seat="0"]:not(.carried) .flow-sign{border-radius:50%;box-shadow:0 0 0 4px var(--paper),0 0 0 5.5px color-mix(in srgb,var(--accent) 60%,transparent)}
.one-screen.carrying #flow .flow-seat.drag-over .flow-sign{border-radius:50%;box-shadow:0 0 0 4px var(--paper),0 0 0 7px var(--accent)}
.one-screen.carrying #flow .flow-seat[data-seat="0"]:not(.carried) .flow-model{font-size:0}
.one-screen.carrying #flow .flow-seat[data-seat="0"]:not(.carried) .flow-model::after{content:'Put it here and it leads';color:var(--accent);font-size:14px;font-weight:600}
body .seat-card.drag-over{background:rgb(var(--glow) / .16)}
body .seat-card.drag-over .seat-face{scale:1.08}
.one-screen #viewStart .on-rim .table-chair.drag-over{border-radius:50%;box-shadow:0 0 0 3px rgb(var(--glow) / .6)!important}
`;

export const CARRY_ORBS_JS = String.raw`
/* ---- Picking up an orb ---- */
const carry = { on: false, missed: false, press: null, done: 0 };
const orbOf = (el) => el.querySelector('.chair-face,.seat-face,.flow-sign,.add') || el;
const zoomed = (el, n) => (n / (el.currentCSSZoom || 1)).toFixed(2) + 'px';
/** Glides the orb of a seat from where it was let go, or from the place it had, to where it sits now. */
function glideOrb(room, index, from) {
  const seat = document.querySelector('#' + room + ' [data-seat="' + index + '"]');
  if (!seat?.getClientRects().length || noMotion()) return;
  const orb = orbOf(seat), to = boxOf(orb);
  const dx = from.x + from.w / 2 - to.x - to.w / 2, dy = from.y + from.h / 2 - to.y - to.h / 2;
  springPlay(SPRINGS.open, 0, [{ el: orb, draw: (p) => ({ translate: zoomed(orb, dx * (1 - p)) + ' ' + zoomed(orb, dy * (1 - p)), scale: String(from.w / to.w + (1 - from.w / to.w) * p) }) }]);
  const words = seat.querySelector('.orb-words,.seat-words,.flow-who');
  words?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
}
/** Where an orb that is let go here would sit: the nearest place, when it is near enough. */
function nearestPlace(places, x, y) {
  let near = null, least = Infinity;
  for (const p of places) {
    const far = Math.hypot(p.x - x, p.y - y);
    if (far < least && far < p.reach) { near = p; least = far; }
  }
  return near;
}
function lift(press) {
  const room = press.el.closest('#councilTableStage,#seatList,#flowSeats');
  const lead = press.el.dataset.seat === '0';
  carry.on = true;
  shutBubble();
  press.room = room.id;
  // The Lead always sits at the head of the table, so it can only change places with someone
  press.places = [...room.querySelectorAll('[data-chair]')].filter((el) => el !== press.el && !el.disabled && el.getClientRects().length && (el.dataset.seat !== undefined || !lead))
    .map((el) => { const b = boxOf(orbOf(el)); return { el, x: b.x + b.w / 2, y: b.y + b.h / 2, reach: Math.max(52, b.w) }; });
  const b = boxOf(press.orb);
  press.mid = [b.x + b.w / 2, b.y + b.h / 2];
  press.el.classList.add('carried');
  document.body.classList.add('carrying');
  try { press.el.setPointerCapture(press.id); } catch {}
}
function putDown(cancelled) {
  const { el, orb, room, to, dx, dy } = carry.press;
  const from = Number(el.dataset.seat);
  const was = boxOf(orb), other = to?.el.dataset.seat, theirs = other !== undefined && boxOf(orbOf(to.el));
  carry.on = false;
  carry.press = null;
  carry.done = Date.now();
  to?.el.classList.remove('drag-over');
  el.classList.remove('carried');
  document.body.classList.remove('carrying');
  orb.style.translate = '';
  // Letting go is not a press on the seat
  const quiet = (e) => { e.stopPropagation(); e.preventDefault(); };
  window.addEventListener('click', quiet, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', quiet, true), 60);
  const missed = carry.missed;
  carry.missed = false;
  if (!to || cancelled) {
    if (missed) renderAll();
    return glideOrb(room, from, was);
  }
  const stage = document.getElementById('councilTableStage');
  stage.classList.add('seats-still');
  if (other === undefined) takeChair(from, Number(to.el.dataset.chair));
  else swapTableChairs(from, Number(other));
  glideOrb(room, other === undefined ? from : Number(other), was);
  if (theirs) glideOrb(room, from, theirs);
  requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove('seats-still')));
}
function setUpCarry() {
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest?.('.table-chair.occupied[data-seat],.seat-card[data-seat],.flow-seat[data-seat]:not([data-verdict])');
    // A finger moves an orb at the table in the app window. On Models, and in a panel inside another app, it scrolls
    if (!el || el.disabled || e.button || !e.isPrimary || (e.pointerType === 'touch' && !el.closest('.one-screen :is(#councilTableStage,#flowSeats)'))) return;
    carry.press = { el, orb: orbOf(el), id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, to: null };
  });
  document.addEventListener('pointermove', (e) => {
    const press = carry.press;
    if (!press || e.pointerId !== press.id) return;
    press.dx = e.clientX - press.x;
    press.dy = e.clientY - press.y;
    if (!carry.on) {
      if (Math.hypot(press.dx, press.dy) < 6) return;
      if (!press.el.isConnected) return void (carry.press = null);
      lift(press);
    }
    press.orb.style.translate = zoomed(press.orb, press.dx) + ' ' + zoomed(press.orb, press.dy);
    if (flow.on) drawFlow(); // its thread comes along
    const to = nearestPlace(press.places, press.mid[0] + press.dx, press.mid[1] + press.dy);
    if (to === press.to) return;
    press.to?.el.classList.remove('drag-over');
    to?.el.classList.add('drag-over');
    press.to = to;
  });
  document.addEventListener('pointerup', (e) => { if (e.pointerId === carry.press?.id) carry.on ? putDown() : carry.press = null; });
  document.addEventListener('pointercancel', (e) => { if (e.pointerId === carry.press?.id) carry.on ? putDown(true) : carry.press = null; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && carry.on) { e.preventDefault(); e.stopPropagation(); putDown(true); } }, true);
  document.addEventListener('dragstart', (e) => { if (e.target.closest?.('.table-chair,.seat-card,.flow-seat')) e.preventDefault(); });
}
setUpCarry();
`;
