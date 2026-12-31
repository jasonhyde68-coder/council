/**
 * What is left, in two steps. The row under the header has one number per plan, of the session limit people work against, on every screen with the table: a look is enough.
 * On the full page it stands in the bar under the header, between the two switches, and that bar is the same on every page.
 * Pointing at an orb opens a small glass bubble with the rest, and moving away folds it up again. The seats themselves carry no gauges.
 *
 * String.raw: no backticks or dollar-braces.
 */

export const PLAN_ROW_CSS = String.raw`
.plan-row{display:flex;flex:none;align-items:center;justify-content:center;gap:2px 10px;min-width:0;padding:2px 10px 0;font-size:13px}
.plan-row:empty,main.workspace:has(>#viewStart.hidden) .plan-row{display:none}
.plan-chip{display:flex;align-items:center;gap:7px;min-width:0;min-height:30px;padding:3px 11px;border:0;border-radius:999px;background:none;color:var(--ink);font:inherit;font-weight:600;line-height:1.3;white-space:nowrap;cursor:pointer}
.plan-chip:is(:hover,:focus-visible,[aria-describedby],[aria-expanded]){background:rgb(var(--glow) / .11)}
.plan-chip .left:empty{display:none!important}
.plan-chip .left{display:flex;gap:8px;color:var(--muted);font-weight:500;font-variant-numeric:tabular-nums}
.plan-chip .left b{color:var(--ink);font-weight:650}
.plan-chip .left .warn{color:var(--amber)}
.plan-chip .left .low{color:var(--spent,var(--rose))}
.plan-chip .left .do{color:var(--accent)}
.plan-chip .left .quiet{color:inherit;font-weight:500}
.plan-chip.extra{color:var(--muted)}
@media (max-width:760px){
.plan-row{flex-wrap:wrap;gap:0 2px;padding:0 4px;font-size:12px}
.plan-chip{gap:5px;min-height:28px;padding:2px 7px}
.plan-chip .left{gap:5px}
.plan-chip :is(.word,.more){display:none}
}
@media (max-height:560px){
.plan-row{padding-top:0;font-size:12px}
.plan-chip{min-height:24px;padding-block:1px}
}

/* The bar under the header: what you do on the left, what is left in the middle, how much detail on the right. Both switches are the same size, so the middle is the middle. They hang from the header like tabs: they belong to the page, not to the menu */
.page-bar{display:grid;flex:none;grid-template-columns:minmax(max-content,1fr) auto minmax(max-content,1fr);align-items:start;gap:5px 12px;padding:0 22px}
body.no-table .page-bar,.page-bar:not(:has(>*)){display:none}
.page-does{display:flex;grid-column:1;justify-self:start;gap:10px;min-width:0;max-width:100%}
.page-bar .plan-row{grid-column:2;grid-row:1;margin-top:6px;padding-block:0}
.page-bar>.segmented{grid-column:3;grid-row:1;justify-self:end}
.page-bar #navTabs{border:1px solid var(--line);background:var(--side)}
#pageBar :is(#askModes,#navTabs,.segmented){box-sizing:border-box;flex:none;align-items:stretch;justify-content:center;width:184px;height:36px;margin:0;padding:3px;border-top:0;border-radius:0 0 18px 18px}
#pageBar :is(#askModes,.segmented),#pageBar #navTabs:not(.hidden){display:flex}
#pageBar #navTabs{gap:0;width:auto;min-width:184px;overflow:visible}
#pageBar :is(.ask-modes .btn,.nav-tab,.seg-btn){flex:1 1 0;min-width:0;padding:0 4px;border-radius:6px 6px 15px 15px;font-size:13px;font-weight:600}
#pageBar #navTabs .nav-tab{flex:1 0 auto;padding:0 12px}
#pageBar :is(.ask-modes .btn[aria-pressed="true"],.nav-tab.active,.seg-btn.active){border-color:transparent;background:var(--bar-chosen,var(--card));color:var(--bar-ink,var(--ink));box-shadow:0 1px 3px rgb(var(--shade,20 30 50) / .2)}
/* Review or Ideas is a choice for the question box. While an answer lies on the table there is none to choose for */
main.workspace:has(>#viewStart.hidden,#navTabs:not(.hidden)):has(>#viewStart.hidden,#composerCard.hidden) #pageBar #askModes{display:none}
.page-bar.tight .plan-row{gap:0 4px}
.page-bar.tight .plan-chip{padding-right:7px}
.page-bar.tight .plan-chip :is(.word,.more){display:none}
.page-bar.two{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.page-bar.two>.segmented{grid-column:2}
.page-bar.two .plan-row{grid-column:1/-1;grid-row:2;justify-self:center;max-width:100%}
/* No room for everything on the left: what there is to read gets the first line */
.page-bar.own .page-does{display:contents}
.page-bar.own #navTabs{grid-column:1/-1;grid-row:1;justify-self:center}
.page-bar.own :is(#askModes,.segmented){grid-row:2}
.page-bar.own .plan-row{grid-row:3}
@media (max-width:640px){
.page-bar{padding:0 10px}
.page-bar.two .plan-row{margin-top:0}
#pageBar :is(#askModes,.segmented){width:154px}
#pageBar #navTabs{min-width:154px}
#pageBar #navTabs .nav-tab{padding:0 9px}
/* A side pane: both switches are in the menu, one under the other, and the page keeps the room */
#pageBar{display:flex;justify-content:center}
#pageBar .plan-row{max-width:100%;margin-top:4px}
}
/* In the menu the switches stand one under the other */
.top-right .page-does{flex:1 1 100%;flex-direction:column;gap:var(--s-2)}
body.one-screen header .top-right :is(#askModes:not(.hidden),#navTabs:not(.hidden),.segmented){display:flex;box-sizing:border-box;width:100%;height:36px;margin:0;padding:2px;gap:2px;border:1px solid var(--line);border-radius:999px;background:var(--side)}
body.one-screen header .top-right :is(.ask-modes .btn,.nav-tab:not(.hidden),.seg-btn){flex:1 1 auto;min-width:0;padding:0 6px;border:0;border-radius:999px;background:none;box-shadow:none;color:var(--muted);font-size:12px;font-weight:600;justify-content:center;white-space:nowrap}
body.one-screen header .top-right :is(.ask-modes .btn[aria-pressed="true"],.nav-tab.active,.seg-btn.active){background:var(--card);color:var(--ink);box-shadow:0 1px 3px rgb(0 0 0 / .18)}
body.one-screen header .top-right .icon-btn{border-radius:12px}
body.one-screen:has(#viewStart.hidden) header .top-right #askModes#askModes,body.one-screen:has(#navTabs:not(.hidden)):has(#composerCard.hidden) header .top-right #askModes#askModes{display:none}

/* The bubble comes out of the orb it belongs to and has a little of its color */
#orbBubble{position:fixed;z-index:60;top:0;left:0;box-sizing:border-box;width:max-content;min-width:178px;max-width:min(246px,calc(100vw - 16px));padding:11px 15px 12px;
  border:1px solid color-mix(in srgb,var(--orb-tint) 38%,var(--lip,var(--line)));border-radius:22px;color:var(--ink);font-size:12.5px;line-height:1.4;pointer-events:none;
  background:radial-gradient(circle 120px at var(--from-x) var(--from-y),color-mix(in srgb,var(--orb-tint) 20%,transparent),transparent),linear-gradient(155deg,var(--pane,transparent),transparent 55%),color-mix(in srgb,var(--card) 86%,transparent);
  backdrop-filter:blur(20px) saturate(150%);box-shadow:inset 0 1px var(--gleam,transparent),0 12px 34px -10px rgb(0 10 24 / .5);
  transform-origin:var(--from-x) var(--from-y);opacity:0;scale:.86;visibility:hidden;transition:opacity .11s,scale .11s ease-in,visibility 0s .11s}
#orbBubble.open{opacity:1;scale:1;visibility:visible;transition:opacity .12s,scale .22s cubic-bezier(.2,1.1,.3,1),visibility 0s}
.calm-mode #orbBubble{scale:1}
#orbBubble>*{display:block}
#orbBubble .who{margin-bottom:2px;color:var(--ink);font-weight:700}
#orbBubble .state{color:var(--green);font-weight:650}
#orbBubble.warn .state{color:var(--amber)}
#orbBubble:is(.low,.cooldown) .state{color:var(--spent,var(--rose))}
#orbBubble .chair-fuel{margin:5px 0 4px}
#orbBubble :is(.pulse-metric,.pulse-sub):empty{display:none}
#orbBubble .pulse-sub{text-wrap:balance}
#orbBubble .about{color:var(--muted)}
/* The Lead has answered: what it found and its step. This one can be pointed into, as its button works */
#orbBubble.brief{width:min(290px,calc(100vw - 16px));max-width:none;padding:14px 16px;font-size:14px;line-height:20px}
#orbBubble.brief.open{pointer-events:auto}
#orbBubble.brief :is(.who,.about,.label){font-size:12.5px;line-height:17px}
#orbBubble.brief .who{margin-bottom:6px;color:var(--muted);font-weight:500}
#orbBubble.brief .label{margin-top:10px;color:var(--accent);font-weight:650}
#orbBubble.brief .step{font-weight:650}
#orbBubble.brief .btn{margin-top:9px}
#orbBubble.brief .about{margin-top:10px}
@media (prefers-reduced-motion:reduce){#orbBubble{scale:1}}
@media (prefers-reduced-transparency:reduce){#orbBubble{background:var(--card);backdrop-filter:none}}
`;

export const PLAN_ROW_JS = String.raw`
/* ---- What is left: a row under the header, and a bubble at an orb ---- */
/** What is left with one AI in as few words as it takes: of this session, because that is what someone works against (see workLimit). Developer has the week next to it. */
function leftNow(seat) {
  const info = state.providers?.[String(seat.provider || '').toLowerCase()] || {};
  const pq = planLeft(seat), money = creditLeft(seat), pays = paidBy(seat);
  const under = signWord(seat.provider);
  if (under) return { needs: true, signIn: true, parts: [under] };
  if ((pays === 'plan' || pays === 'credits') && info.cliAvailable && info.cliSignedIn === false) return { needs: true, signIn: true, parts: [['', 'Sign in', 'do']] };
  if (info.cooldownUntil || pq?.backAtIso) return { needs: true, parts: [['', backWords(info.cooldownUntil || pq.backLabel), 'low']] };
  const limit = pq && workLimit(pq);
  if (limit || pq?.sessionOverLabel) {
    // A new session is not a full one: someone may have worked in that app since. An older number is about right at most; from when it is stands in the bubble.
    const parts = [!limit ? ['', 'Not checked', '', 'yet'] : [limit.week ? limit.name : '', (pq.seenLabel ? '~' : '') + limit.left + '%', fuelTone(limit.left), limit.week ? '' : 'left']]; // the week is in the bubble too
    return { parts };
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

const AI_ORDER = ['claude', 'codex', 'gemini', 'grok', 'openrouter', 'cursor', 'custom'];
/** One name per plan with its number, always in the same order, so each number stays where it was. After them the AIs this computer has that do not sit at the table yet.
    Before there is a table, only who is signing in stands here. */
function drawPlanRow(show) {
  const row = document.getElementById('planRow');
  if (!row) return;
  const seats = show ? state.seats : [...signing.keys()].map((provider) => ({ provider }));
  const chips = seats.map((seat, at) => ({ seat, at })).filter(({ seat, at }) => seats.findIndex((s) => samePlan(s, seat)) === at);
  chips.sort((a, b) => AI_ORDER.indexOf(a.seat.provider) - AI_ORDER.indexOf(b.seat.provider));
  if (show && seats.length < 7) for (const provider of AI_ORDER) {
    const has = state.providers?.[provider] || {};
    if ((has.cliAvailable || has.apiAvailable || has.ready) && !seats.some((s) => s.provider === provider)) chips.push({ seat: { provider }, at: -1 });
  }
  row.dataset.count = String(chips.length);
  const had = row.contains(document.activeElement) && document.activeElement.dataset.ai;
  row.replaceChildren(...chips.map(({ seat, at }) => {
    const name = formatChairLabels(seat).providerLabel;
    const { needs, signIn, parts } = leftNow(seat);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'plan-chip' + (at < 0 ? ' extra' : '');
    chip.dataset.ai = seat.provider;
    // No icon: everyone's icon is at the start of its thread, and once is enough
    chip.innerHTML = '<span class="name"></span><span class="left"></span>';
    chip.querySelector('.name').textContent = (at < 0 ? '+ ' : '') + name;
    for (const [before, number, tone, after, more] of parts) {
      if (!number && before === 'Plan') continue; // the line under the question box says that. What costs money stays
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
    chip.setAttribute('aria-label', (at < 0 ? 'Add ' + name + ' as a member. ' : name + ': ') + (needs || !pq ? chip.lastChild.textContent || 'Plan' : planLeftWords(pq, true)));
    if (show) chip.dataset.plan = at < 0 ? seat.provider : String(at);
    // Signing in, and with another account, is all done here. Someone else who cannot answer, or is not there yet: their seat has the next step
    const account = standaloneCfg && ['plan', 'credits'].includes(paidBy(seat)) && ['claude', 'codex', 'gemini', 'grok'].includes(seat.provider) && state.providers?.[seat.provider]?.cliSignedIn;
    chip.onclick = () => {
      if (at < 0) return chooseChair(state.seats.length, seat.provider);
      if (signIn) return pressSignIn(seat.provider);
      if (needs) return chooseChair(at);
      if (!account) return openBubble(chip);
      shutBubble(true);
      pressSignIn(seat.provider, memberHealth(seat).details);
    };
    return chip;
  }));
  if (had) signChip(had)?.focus({ preventScroll: true });
  followBubble();
  placeSignIn();
  firstSignIn();
}
/** The numbers stay exactly in the middle between the two switches. Without the room for that they lose their words first, then they get a row of their own. */
function fitPageBar() {
  const bar = document.getElementById('pageBar'), row = document.getElementById('planRow'), left = bar?.firstElementChild;
  if (!bar?.clientWidth || !left || row.parentElement !== bar) return; // in a wide window the row is in the header
  const cramped = () => {
    const b = bar.getBoundingClientRect(), r = row.getBoundingClientRect();
    return bar.scrollWidth > bar.clientWidth + 1 || row.scrollWidth > row.clientWidth + 1 || left.scrollWidth > left.clientWidth + 1 || (r.width > 0 && Math.abs(r.left + r.right - b.left - b.right) > 3);
  };
  bar.classList.remove('tight', 'two', 'own');
  for (const step of [['tight'], ['two'], ['two', 'tight'], ['two', 'tight', 'own']]) {
    if (!cramped()) return;
    bar.classList.remove('tight', 'two');
    bar.classList.add(...step);
  }
}

const bubble = { el: null, at: null, find: '', timer: 0, closed: 0 };
// Not at a seat that shows what it made of the answer: a press there has all of it
const HAS_BUBBLE = '.table-chair.occupied[data-seat]:not([data-verdict]),.seat-card[data-seat],.flow-seat[data-seat]:not([data-verdict]),.plan-chip[data-plan]';
/** Beside a member, over its thread, so nobody else is behind it; anywhere else below what it belongs to. */
function seatBubble() {
  const { el, at } = bubble;
  const zoom = el.currentCSSZoom || 1;
  const orb = boxOf(at.querySelector('.chair-face,.seat-face,.flow-sign,svg') || at), all = boxOf(at);
  const w = el.offsetWidth * zoom, h = el.offsetHeight * zoom, gap = 9, edge = 8;
  const midX = orb.x + orb.w / 2, midY = orb.y + orb.h / 2;
  let x, y;
  const member = at.matches('.flow-seat') && !at.closest('.tall');
  if (at.closest('.on-rim') || member) {
    const right = member || at.closest('.on-rim').dataset.side !== 'right';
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
/** In a small window the words at a seat, or in the row, have no room. Then the bubble says who it is. */
function nameless(at) {
  if (at.closest('.sidebar-table .on-rim:not([data-side="lead"])')) return true;
  const words = at.querySelector?.('.chair-model,.flow-model,.name');
  return words?.getClientRects?.().length === 0;
}
/** What the Lead just said, at its icon. How it stands on its plan is in the row at the top. */
function fillBrief(el, seat, brief) {
  const line = (name, words) => Object.assign(document.createElement('span'), { className: name, textContent: words });
  const chair = formatChairLabels(seat), does = document.querySelector('#leadTalk .talk-turn:last-child .talk-next .btn');
  const list = [line('who', chair.providerLabel + ' · ' + chair.modelLabel)];
  if (brief.said) list.push(line('said', brief.said));
  if (brief.next) list.push(line('label', 'Next step'), line('step', brief.next));
  // The same button as in the talk, so there is one way it works
  if (brief.next && does) list.push(Object.assign(document.createElement('button'), { type: 'button', className: 'btn primary', tabIndex: -1, textContent: does.textContent, onclick: () => { shutBubble(); does.click(); } }));
  if (brief.read) list.push(line('about', brief.read));
  el.className = 'brief open';
  el.style.setProperty('--orb-tint', ORB_COLORS.lead);
  el.replaceChildren(...list);
}
function fillBubble() {
  const { el, at } = bubble;
  const whole = at.dataset.plan !== undefined; // the plan itself, not one member on it
  const index = Number(whole ? at.dataset.plan : at.dataset.seat);
  const seat = state.seats[index] || { provider: at.dataset.plan }; // or an AI that is not a member yet
  const health = memberHealth(seat);
  const brief = at.dataset.told && leadBrief();
  if (brief) return fillBrief(el, seat, brief);
  const line = (name, words) => { const s = document.createElement('span'); s.className = name; s.textContent = words; return s; };
  const effort = seat.reasoningEffort || 'medium';
  const about = whole
    ? [state.seats.filter((s) => samePlan(s, seat)).length].filter((n) => n > 1).map((n) => n + ' members use it').concat(planLeft(seat) ? ['Counts all you do on this plan, also outside Council'] : [])
    : [{ plan: 'On your plan', credits: 'Costs extra, from your credits' }[paidBy(seat)] || (seat.provider === 'cursor' ? 'On your plan' : seat.provider === 'custom' ? 'Council cannot see what this costs' : 'Costs extra, for each question'), jobWords(seat.roleLens), effort !== 'medium' && effortWords(effort), state.details && seat.model, state.details && formatChairLabels(seat).modelSource].filter(Boolean);
  el.className = (health.tone || '') + ' open';
  el.style.setProperty('--orb-tint', ORB_COLORS[index === 0 && !whole ? 'lead' : orbKind(seat.provider)]);
  const chair = formatChairLabels(seat);
  const hidden = at.querySelector?.('.flow-model[data-unsure]'); // not on the page once an ask is under way, so it is said here
  const who = hidden && !hidden.getClientRects().length ? [line('who', hidden.title)] : nameless(at) ? [line('who', whole ? chair.providerLabel : chair.providerLabel + ' · ' + chair.modelLabel)] : [];
  const moves = index > 0 && !whole && at.matches('.flow-seat') && ['ask', 'ideas'].includes(flow.mode) ? [line('about moves', 'Drag it onto the Lead to swap them')] : [];
  el.replaceChildren(...who, line('state', health.words), ...health.details, ...(about.length ? [line('about', about.join(' · '))] : []), ...moves);
}
function openBubble(at) {
  clearTimeout(bubble.timer);
  if (bubble.at === at || (typeof carry === 'object' && carry.on) || at.getAttribute?.('aria-expanded')) return; // its card is open
  shutBubble(true);
  if (!bubble.el) {
    bubble.el = document.createElement('div');
    bubble.el.id = 'orbBubble';
    bubble.el.setAttribute('role', 'tooltip');
    bubble.el.addEventListener('pointerenter', () => clearTimeout(bubble.timer));
    bubble.el.addEventListener('pointerleave', () => { bubble.timer = setTimeout(shutBubble, 200); });
    document.body.append(bubble.el);
  }
  bubble.at = at;
  bubble.find = at.dataset.plan !== undefined ? '.plan-chip[data-plan="' + at.dataset.plan + '"]' : (at.matches('.seat-card') ? '.seat-card' : at.matches('.flow-seat') ? '.flow-seat' : '.table-chair') + '[data-seat="' + at.dataset.seat + '"]';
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
  // A short wait, so nothing pops up along the way of the pointer. From one orb to the next it is shorter
  const points = (e) => {
    const at = from(e);
    if (!at || e.pointerType === 'touch' || e.buttons || Date.now() - carry.done < 600) return; // not right after an orb was put down
    clearTimeout(bubble.timer);
    if (bubble.at === at) return;
    bubble.timer = onceAtRest(() => at.isConnected && openBubble(at), bubble.at || Date.now() - bubble.closed < 250 ? 60 : 240);
  };
  // A page that changed under a mouse that lies still points at nobody. The first real movement does
  let missed = false;
  document.addEventListener('pointerover', (e) => { missed = lying; if (!lying) points(e); });
  document.addEventListener('pointermove', (e) => { if (missed && (e.movementX || e.movementY)) { missed = false; points(e); } });
  document.addEventListener('pointerout', (e) => {
    const at = from(e);
    if (!at || e.pointerType === 'touch' || at.contains(e.relatedTarget)) return;
    clearTimeout(bubble.timer);
    bubble.timer = setTimeout(shutBubble, bubble.at?.dataset.told ? 320 : 60); // time to move into it
  });
  document.addEventListener('pointerdown', (e) => { if (bubble.el?.contains(e.target)) return; if (from(e) !== bubble.at || !bubble.at?.matches('.plan-chip')) shutBubble(); }, true);
  document.addEventListener('focusin', (e) => { if (bubble.el?.contains(e.target)) return; const at = from(e); if (at?.matches(':focus-visible')) openBubble(at); else if (!e.target.closest?.('.plan-chip')) shutBubble(); });
  document.addEventListener('focusout', (e) => { if (from(e) === bubble.at) shutBubble(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') shutBubble(); });
  document.addEventListener('scroll', () => shutBubble(), true);
  window.addEventListener('resize', () => shutBubble());
  window.addEventListener('blur', () => shutBubble());
}
setUpBubble();
`;
