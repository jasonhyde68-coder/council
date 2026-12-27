/**
 * What is left, in two steps. The row under the header has one number per plan, of the session limit people work against, on every screen with the table: a look is enough.
 * Pointing at an orb opens a small glass bubble with the rest, and moving away folds it up again. The seats themselves carry no gauges.
 *
 * String.raw: no backticks or dollar-braces.
 */

export const PLAN_ROW_CSS = String.raw`
.plan-row{display:flex;flex:none;align-items:center;justify-content:center;gap:2px 10px;min-width:0;padding:2px 10px 0;font-size:13px}
.plan-row:empty,main.workspace:has(>#viewStart.hidden)>.plan-row,body:is(.no-table,.picking) .plan-row{display:none}
.plan-chip{display:flex;align-items:center;gap:7px;min-width:0;padding:3px 11px 3px 5px;border:0;border-radius:999px;background:none;color:var(--ink);font:inherit;font-weight:600;line-height:1.3;white-space:nowrap;cursor:pointer}
.plan-chip:is(:hover,:focus-visible,[aria-describedby]){background:rgb(var(--glow) / .11)}
.plan-chip svg{flex:none;width:26px;height:26px;margin:0}
.plan-chip .left{display:flex;gap:8px;color:var(--muted);font-weight:500;font-variant-numeric:tabular-nums}
.plan-chip .left b{color:var(--ink);font-weight:650}
.plan-chip .left .warn{color:var(--amber)}
.plan-chip .left .low{color:var(--spent,var(--rose))}
.plan-chip .left .quiet{color:inherit;font-weight:500}
.plan-chip.extra{color:var(--muted)}
.plan-chip.extra svg{opacity:.75}
@media (max-width:760px){
.plan-row{gap:0 2px;padding:0 4px;font-size:12px}
.plan-chip{gap:4px;padding:2px 7px 2px 3px}
.plan-chip svg{width:19px;height:19px}
.plan-chip .left{gap:5px}
.plan-chip :is(.word,.more),.plan-row[data-count="4"] .plan-chip .name,.plan-row:is([data-count="5"],[data-count="6"],[data-count="7"]) .plan-chip .name{display:none}
}
@media (max-height:560px){
.plan-row{padding-top:0;font-size:12px}
.plan-chip{padding-block:1px}
.plan-chip svg{width:18px;height:18px}
}

/* The bubble comes out of the orb it belongs to and has a little of its color */
#orbBubble{position:fixed;z-index:60;top:0;left:0;box-sizing:border-box;width:max-content;min-width:178px;max-width:min(270px,calc(100vw - 16px));padding:11px 15px 12px;
  border:1px solid color-mix(in srgb,var(--orb-tint) 38%,var(--lip,var(--line)));border-radius:22px;color:var(--ink);font-size:12.5px;line-height:1.4;pointer-events:none;
  background:radial-gradient(circle 120px at var(--from-x) var(--from-y),color-mix(in srgb,var(--orb-tint) 20%,transparent),transparent),linear-gradient(155deg,var(--pane,transparent),transparent 55%),color-mix(in srgb,var(--card) 86%,transparent);
  backdrop-filter:blur(20px) saturate(150%);box-shadow:inset 0 1px var(--gleam,transparent),0 12px 34px -10px rgb(0 10 24 / .5);
  transform-origin:var(--from-x) var(--from-y);opacity:0;scale:.86;visibility:hidden;transition:opacity .11s,scale .11s ease-in,visibility 0s .11s}
#orbBubble.open{opacity:1;scale:1;visibility:visible;transition:opacity .12s,scale .22s cubic-bezier(.2,1.1,.3,1),visibility 0s}
.calm-mode #orbBubble{scale:1}
#orbBubble>*{display:block}
#orbBubble .state{color:var(--green);font-weight:650}
#orbBubble.warn .state{color:var(--amber)}
#orbBubble:is(.low,.cooldown) .state{color:var(--spent,var(--rose))}
#orbBubble .chair-fuel{margin:5px 0 4px}
#orbBubble :is(.pulse-metric,.pulse-sub):empty{display:none}
#orbBubble .pulse-sub{text-wrap:balance}
#orbBubble .about{color:var(--muted)}
@media (prefers-reduced-motion:reduce){#orbBubble{scale:1}}
@media (prefers-reduced-transparency:reduce){#orbBubble{background:var(--card);backdrop-filter:none}}
`;

export const PLAN_ROW_JS = String.raw`
/* ---- What is left: a row under the header, and a bubble at an orb ---- */
/** What is left with one AI in as few words as it takes: of this session, because that is what someone works against (see workLimit). Developer has the week next to it. */
function leftNow(seat) {
  const info = state.providers?.[String(seat.provider || '').toLowerCase()] || {};
  const pq = planLeft(seat), money = creditLeft(seat), pays = paidBy(seat);
  if ((pays === 'plan' || pays === 'credits') && info.cliAvailable && info.cliSignedIn === false) return { needs: true, parts: [['', 'Sign in', 'low']] };
  if (info.cooldownUntil || pq?.backAtIso) return { needs: true, parts: [['', backWords(info.cooldownUntil || pq.backLabel), 'low']] };
  const limit = pq && workLimit(pq), guided = isGuided();
  if (limit || pq?.sessionOverLabel) {
    const parts = [!limit ? [guided ? '' : '5h', guided ? 'Fresh' : 'fresh', '', guided ? 'again' : ''] : [guided && !limit.week ? '' : limit.name, limit.left + '%', fuelTone(limit.left), guided && !limit.week ? 'left' : '']];
    if (!guided && !limit?.week && pq.weeklyPct !== null) parts.push(['Week', pq.weeklyPct + '%', 'quiet', '', true]);
    return { parts: limit && pq.seenLabel ? [...parts, ['last seen', '']] : parts };
  }
  if (money) return { parts: [['', '$' + money.left.toFixed(2), money.low > 1 ? 'low' : money.low ? 'warn' : '', 'left']] };
  if (info.sessionWarning) return { parts: [['', 'Near its limit', 'warn']] };
  return { parts: [[pays === 'plan' || seat.provider === 'cursor' ? 'Plan' : pays === 'credits' ? 'Credits' : 'API', '']] };
}
/** The same for one member, where everyone sits in a row above the chat and there is no room for a second row. A percentage is of a plan, an amount is money; without either it says who pays. */
function leftTag(seat) {
  const [before, number, tone] = leftNow(seat).parts.find((part) => !part[4]);
  const tag = document.createElement('span');
  tag.textContent = number || before;
  tag.className = 'chair-left ' + (tone || '') + (tag.textContent.length > 7 ? ' worded' : '');
  return tag;
}
const backWords = (back) => back ? say('Reset ' + back, 'Back ' + atTime(back)) : say('At limit');
/** Two members on one plan share what is left of it. */
const samePlan = (a, b) => a.provider === b.provider && paidBy(a) === paidBy(b);

const AI_ORDER = ['claude', 'codex', 'gemini', 'openrouter', 'cursor', 'custom'];
/** One orb per plan with its number, always in the same order, so each number stays where it was. After them the AIs this computer has that do not sit at the table yet. */
function drawPlanRow(show) {
  const row = document.getElementById('planRow');
  if (!row) return;
  const seats = show ? state.seats : [];
  const chips = seats.map((seat, at) => ({ seat, at })).filter(({ seat, at }) => seats.findIndex((s) => samePlan(s, seat)) === at);
  chips.sort((a, b) => AI_ORDER.indexOf(a.seat.provider) - AI_ORDER.indexOf(b.seat.provider));
  if (show && seats.length < 7) for (const provider of AI_ORDER) {
    const has = state.providers?.[provider] || {};
    if ((has.cliAvailable || has.apiAvailable || has.ready) && !seats.some((s) => s.provider === provider)) chips.push({ seat: { provider }, at: -1 });
  }
  row.dataset.count = String(chips.length);
  row.replaceChildren(...chips.map(({ seat, at }) => {
    const name = formatChairLabels(seat).providerLabel;
    const { needs, parts } = leftNow(seat);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'plan-chip' + (at < 0 ? ' extra' : '');
    chip.innerHTML = memberFace(seat.provider, '', '', 1) + '<span class="name"></span><span class="left"></span>';
    chip.querySelector('.name').textContent = (at < 0 ? '+ ' : '') + name;
    for (const [before, number, tone, after, more] of parts) {
      const part = document.createElement('span');
      const b = document.createElement('b');
      b.textContent = number;
      if (tone) b.className = tone;
      if (more) part.className = 'more'; // a narrow window has room for one
      part.append(before ? before + (number ? ' ' : '') : '', b);
      if (after) {
        const word = document.createElement('span');
        word.className = 'word';
        word.textContent = ' ' + after;
        part.append(word);
      }
      chip.lastChild.append(part);
    }
    const pq = planLeft(seat);
    chip.setAttribute('aria-label', (at < 0 ? 'Add ' + name + ' to the table. ' : name + ': ') + (needs || !pq ? chip.lastChild.textContent : planLeftWords(pq, true)));
    if (at >= 0) chip.dataset.plan = String(at);
    // Someone at the table: the bubble has the details. Someone who cannot answer, or is not there yet: their seat has the next step
    chip.onclick = () => (at < 0 ? chooseChair(state.seats.length, seat.provider) : needs ? chooseChair(at) : openBubble(chip));
    return chip;
  }));
  followBubble();
}

const bubble = { el: null, at: null, find: '', timer: 0, closed: 0 };
const HAS_BUBBLE = '.table-chair.occupied[data-seat],.seat-card[data-seat],.plan-chip[data-plan]';
/** Beside an orb on the rim, on the side of the table; anywhere else below what it belongs to. */
function seatBubble() {
  const { el, at } = bubble;
  const zoom = el.currentCSSZoom || 1;
  const orb = boxOf(at.querySelector('.chair-face,.seat-face,svg') || at), all = boxOf(at);
  const w = el.offsetWidth * zoom, h = el.offsetHeight * zoom, gap = 9, edge = 8;
  const midX = orb.x + orb.w / 2, midY = orb.y + orb.h / 2;
  let x, y;
  if (at.closest('.on-rim')) {
    const right = at.closest('.on-rim').dataset.side !== 'right';
    x = right ? orb.x + orb.w + gap : orb.x - gap - w;
    y = midY - h / 2;
  } else {
    x = midX - 26;
    y = all.y + all.h + 5;
    if (y + h > innerHeight - edge) y = all.y - h - 5;
  }
  x = Math.max(edge, Math.min(x, innerWidth - w - edge));
  y = Math.max(edge, Math.min(y, innerHeight - h - edge));
  el.style.left = x / zoom + 'px';
  el.style.top = y / zoom + 'px';
  el.style.setProperty('--from-x', (midX - x) / zoom + 'px');
  el.style.setProperty('--from-y', (midY - y) / zoom + 'px');
}
function fillBubble() {
  const { el, at } = bubble;
  const whole = at.dataset.plan !== undefined; // the plan itself, not one member on it
  const index = Number(whole ? at.dataset.plan : at.dataset.seat);
  const seat = state.seats[index];
  const health = memberHealth(seat);
  const line = (name, words) => { const s = document.createElement('span'); s.className = name; s.textContent = words; return s; };
  const effort = seat.reasoningEffort || 'medium';
  const about = whole
    ? [state.seats.filter((s) => samePlan(s, seat)).length].filter((n) => n > 1).map((n) => n + ' members use it')
    : [jobWords(seat.roleLens), effort !== 'medium' && effortWords(effort), !isGuided() && seat.model].filter(Boolean);
  el.className = (health.tone || '') + ' open';
  el.style.setProperty('--orb-tint', ORB_COLORS[index === 0 && !whole ? 'lead' : orbKind(seat.provider)]);
  el.replaceChildren(line('state', health.words), ...health.details, ...(about.length ? [line('about', about.join(' · '))] : []));
}
function openBubble(at) {
  clearTimeout(bubble.timer);
  if (bubble.at === at || (typeof carry === 'object' && carry.on)) return;
  shutBubble(true);
  if (!bubble.el) {
    bubble.el = document.createElement('div');
    bubble.el.id = 'orbBubble';
    bubble.el.setAttribute('role', 'tooltip');
    document.body.append(bubble.el);
  }
  bubble.at = at;
  bubble.find = at.dataset.plan !== undefined ? '.plan-chip[data-plan="' + at.dataset.plan + '"]' : (at.matches('.seat-card') ? '.seat-card' : '.table-chair') + '[data-seat="' + at.dataset.seat + '"]';
  at.setAttribute('aria-describedby', 'orbBubble');
  fillBubble();
  seatBubble();
}
function shutBubble(next) {
  clearTimeout(bubble.timer);
  if (!bubble.at) return;
  bubble.at.removeAttribute('aria-describedby');
  bubble.at = null;
  bubble.closed = next ? 0 : Date.now();
  bubble.el.classList.remove('open');
}
/** The table is drawn anew while someone points at an orb: the bubble stays with that member, with its newest numbers. */
function followBubble() {
  if (!bubble.at || bubble.at.isConnected) return;
  const at = [...document.querySelectorAll(bubble.find)].find((el) => el.matches(HAS_BUBBLE) && el.getClientRects().length);
  if (!at) return shutBubble();
  bubble.at = at;
  at.setAttribute('aria-describedby', 'orbBubble');
  fillBubble();
  seatBubble();
}
function setUpBubble() {
  const from = (e) => e.target.closest?.(HAS_BUBBLE);
  // A short wait, so nothing pops up along the way of the pointer. From one orb to the next there is none
  document.addEventListener('pointerover', (e) => {
    const at = from(e);
    if (!at || e.pointerType === 'touch' || e.buttons || Date.now() - carry.done < 600) return; // not right after an orb was put down
    clearTimeout(bubble.timer);
    if (bubble.at === at) return;
    bubble.timer = setTimeout(() => at.isConnected && openBubble(at), bubble.at || Date.now() - bubble.closed < 250 ? 0 : 130);
  });
  document.addEventListener('pointerout', (e) => {
    const at = from(e);
    if (!at || e.pointerType === 'touch' || at.contains(e.relatedTarget)) return;
    clearTimeout(bubble.timer);
    bubble.timer = setTimeout(shutBubble, 60);
  });
  document.addEventListener('pointerdown', (e) => { if (from(e) !== bubble.at || !bubble.at?.matches('.plan-chip')) shutBubble(); }, true);
  document.addEventListener('focusin', (e) => { const at = from(e); if (at?.matches(':focus-visible')) openBubble(at); else if (!e.target.closest?.('.plan-chip')) shutBubble(); });
  document.addEventListener('focusout', (e) => { if (from(e) === bubble.at) shutBubble(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') shutBubble(); });
  document.addEventListener('scroll', () => shutBubble(), true);
  window.addEventListener('resize', () => shutBubble());
  window.addEventListener('blur', () => shutBubble());
}
setUpBubble();
`;
