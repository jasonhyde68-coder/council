/** The page's half of the trail (trail.mjs). String.raw: no backticks or dollar-braces. */
export const TRAIL_JS = String.raw`
/* ---- The trail: what was pressed, what appeared, and what sits wrong ---- */
const trail = { rows: [], send: 0, look: 0, last: '' };
const trailBox = (n) => { const r = n.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
/** Many buttons carry a question as their name. Those are their own words, so only that it was one is noted. */
function notTheirs(name) {
  const own = [state.objective, state.review?.question, state.chat?.title, ...allAsks().flatMap((a) => [a.title, a.words, ...a.parts.flatMap((p) => [p.title, p.words])])];
  const flat = (t) => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase(), all = flat(name);
  return own.map(flat).some((t) => t.length > 3 && all.includes(t.slice(0, 24))) ? 'Something they asked' : String(name || '').replace(/\s+/g, ' ').trim().slice(0, 120);
}
const trailName = (n) => n.matches('.flow-thumb') ? 'Card: ' + (n.querySelector('small') || n).textContent : notTheirs(n.getAttribute('aria-label') || n.title || (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName) ? n.placeholder || n.name : n.innerText) || n.id || String(n.className) || n.tagName);
function trailRow(row) {
  if (!state.trail) return;
  trail.rows.push({ at: new Date().toISOString(), card: cards.trail.at(-1)?.label || (state.view === 'start' ? 'Home' : state.view), run: state.review?.runId || '', ...row });
  clearTimeout(trail.send);
  trail.send = setTimeout(sendTrail, 1200);
}
function sendTrail() {
  const events = trail.rows.splice(0, 200);
  if (events.length) callMcpTool('council_trail', { op: 'add', events }).catch(() => {});
}
const UP = 'dialog[open],[role="dialog"],[role="menu"],[role="tooltip"],#contextMenu,#prefsMenu,#memberPulseGrid,#activityDrawer,.flow-edge.open .flow-fan,#rail.open';
const shows = (n) => n.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) && n.getBoundingClientRect().width > 3 && n.getBoundingClientRect().height > 3;
/** What can be measured: out of the window, covered, cut off or not in the middle. Whether it feels right cannot. */
function sitsWrong(up) {
  const off = [], say = (n, is) => { if (off.length < 12) off.push({ what: trailName(n), is, box: trailBox(n) }); };
  const scrolls = (n, way) => { for (let p = n.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll/.test(way === 'x' ? s.overflowX : s.overflowY) && (way === 'x' ? p.scrollWidth > p.clientWidth : p.scrollHeight > p.clientHeight)) return true; } return false; };
  if (document.documentElement.scrollWidth > innerWidth + 1) off.push({ what: 'The page', is: 'can be moved sideways', box: [0, 0, document.documentElement.scrollWidth, innerHeight] });
  for (const n of up) { const r = n.getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) say(n, 'sticks out of the window'); }
  const modal = [...document.querySelectorAll('dialog[open]')].findLast((d) => d.matches(':modal'));
  for (const n of (modal || document.body).querySelectorAll('button,a[href],textarea,select,summary,input:not([type="hidden"])')) {
    if (!shows(n) || Number(getComputedStyle(n).opacity) < .05) continue;
    const r = n.getBoundingClientRect(), s = getComputedStyle(n), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if ((r.left < -1 || r.right > innerWidth + 1) && !scrolls(n, 'x')) { say(n, 'sticks out at the side'); continue; }
    if ((r.bottom < 1 || r.top > innerHeight - 1) && !scrolls(n, 'y')) { say(n, 'is outside the window'); continue; }
    if (s.overflowX === 'hidden' && s.textOverflow !== 'ellipsis' && n.scrollWidth > n.clientWidth + 2) say(n, 'is cut off');
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight || s.pointerEvents === 'none') continue;
    const top = document.elementFromPoint(x, y);
    if (top && !n.contains(top) && !top.contains(n) && !(n.labels && [...n.labels].some((l) => l.contains(top))) && !up.some((u) => u.contains(top)) && !top.closest('#railBackdrop,.flow-sheet') && !scrolls(n, 'y')) say(n, 'is covered by ' + trailName(top));
  }
  const head = document.getElementById('flowHead');
  if (head && shows(head) && getComputedStyle(head).textAlign === 'center') { const g = document.createRange(); g.selectNodeContents(head); const r = g.getBoundingClientRect(), p = document.getElementById('flow').getBoundingClientRect(), by = Math.round((r.left + r.right - p.left - p.right) / 2); if (Math.abs(by) > 8) say(head, Math.abs(by) + ' px off the middle'); }
  return off;
}
function lookAround() {
  if (!state.trail || document.hidden) return;
  const up = [...document.querySelectorAll(UP)].filter(shows), off = sitsWrong(up);
  const row = { kind: 'screen', mode: flow.on ? flow.mode : state.view, size: innerWidth + 'x' + innerHeight, up: up.map((n) => ({ what: notTheirs(n.getAttribute('aria-label') || n.querySelector('h2,h3')?.textContent || n.id || String(n.className)), box: trailBox(n) })), off };
  const key = JSON.stringify([row, cards.trail.at(-1)?.key]);
  if (key === trail.last) return;
  trail.last = key;
  trailRow(row);
}
const lookSoon = () => { if (!state.trail) return; clearTimeout(trail.look); trail.look = setTimeout(lookAround, 650); }; // once everything stands still
function setUpTrail() {
  if (!standaloneCfg) return;
  const row = document.getElementById('trailRow'), b = row.querySelector('button'), draw = () => { b.textContent = state.trail ? 'On' : 'Off'; b.setAttribute('aria-pressed', String(Boolean(state.trail))); };
  row.classList.remove('hidden');
  draw();
  b.onclick = async () => {
    const on = !state.trail, res = await callMcpTool('council_trail', { op: on ? 'on' : 'off' });
    if (!res.ok) return setToast(res.error || 'That could not be saved.');
    state.trail = on;
    trail.last = '';
    draw();
    if (on) { setToast('From now on Council notes what you open and what appears. Only on this computer, and never what you type.'); lookSoon(); }
    else setToast('Off. What was noted is still on this computer.', ['Delete it', () => callMcpTool('council_trail', { op: 'drop' }).then((r) => setToast(r.ok ? 'Deleted.' : r.error || 'That could not be deleted.'))]);
  };
  document.addEventListener('click', (e) => { const n = e.target.closest?.('button,a,summary,select,[role="button"],[role="menuitem"],[role="switch"],label'); if (state.trail && n) trailRow({ kind: 'press', what: trailName(n), id: n.id, box: trailBox(n) }); lookSoon(); }, true);
  document.addEventListener('change', (e) => { if (state.trail && e.target.matches?.('input,textarea')) trailRow({ kind: 'typed', id: e.target.id || e.target.type, letters: String(e.target.value || '').length }); }, true);
  new MutationObserver(lookSoon).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'class', 'hidden'] });
  addEventListener('resize', lookSoon);
  addEventListener('pagehide', sendTrail);
  lookSoon();
}
`;
