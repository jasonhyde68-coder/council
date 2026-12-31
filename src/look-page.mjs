/**
 * A quick look: pointing at a button that leads somewhere fans out what is there, right where the button stands. Leaving closes it.
 * Pointing only shows. It never sends, starts, approves or spends anything; that takes a press, and the card has the button for it.
 * What somebody really looked at is a card at the edge of the page from then on, so it can be found again.
 * String.raw: no backticks or dollar-braces.
 */
export const LOOK_CSS = String.raw`
.one-screen #folderList[data-look]{width:min(384px,calc(100vw - 16px));padding:8px 8px 13px;border-radius:15px}
.one-screen #folderList[data-look]>:not(.flow-shot){margin-right:8px;margin-left:8px}
.one-screen #folderList[data-look]>.look-kind:first-child{margin-top:6px}
.one-screen #folderList[data-look] .flow-shot{margin:0 auto 9px}
.one-screen #folderList[data-look] .look-kind{display:block;color:var(--accent);font-size:13px;font-weight:600;line-height:18px}
.one-screen #folderList[data-look][data-waits] .look-kind{color:var(--amber)}
.one-screen #folderList[data-look] .look-head{display:block;margin:3px 8px 0;color:var(--ink);font:400 19px/1.28 var(--serif);text-wrap:pretty}
.one-screen #folderList[data-look][data-waits]{border-color:var(--amber);box-shadow:0 0 0 1px var(--amber),0 14px 38px rgb(0 0 0/.3)}
.one-screen #folderList[data-look] .look-row{display:flex;gap:9px;margin:9px 8px 0;padding:0;border:0;color:var(--ink);font-size:14px;line-height:20px}
.one-screen #folderList[data-look] .look-row b{flex:none;min-width:58px;color:var(--muted);font-weight:600}
.one-screen #folderList[data-look] .look-row span{flex:1 1 0;min-width:0;overflow-wrap:anywhere}
.one-screen #folderList[data-look] .look-row small{color:var(--muted);font-size:13px}
.one-screen #folderList[data-look] .look-do{display:flex;align-items:center;gap:12px;margin:13px 8px 2px}
.one-screen #folderList[data-look] .look-do button{flex:none;width:auto;min-height:38px;padding:7px 20px;border-radius:999px;background:var(--blaze);color:var(--on-blaze,var(--paper));font-size:14.5px;font-weight:650}
.one-screen #folderList[data-look] .look-do button.quiet{border:1px solid var(--line);background:none;color:var(--ink);font-weight:600}
.one-screen #folderList[data-look] .look-do button.quiet:hover{border-color:var(--accent);color:var(--accent)}
.one-screen #folderList[data-look] .look-do small{white-space:normal}
.one-screen #folderList[data-look] .look-wait{margin:6px 8px 0;padding:0;border:0;color:var(--muted);font-size:14px}
.flow-edge.took .flow-grip i{animation:look-took .7s ease-out}
@keyframes look-took{0%{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 34%,var(--card))}}
`;

export const LOOK_JS = String.raw`
/* ---- A quick look at what is behind a button ---- */
const looks = { runs: new Map(), card: null, since: 0, busy: false };
const LOOKED_MS = 450; // the mouse going by is no look
const LOOK_READY_MS = 350;
/** 'what' says where the button leads: an answer or a piece of work, or lines this page knows already. */
function lookInto(b, what) {
  b.looks = true;
  b.peeks = () => openLook(b, what);
  b.addEventListener('click', () => { if (listFrom?.spot === b && listOpen()) { looks.card = null; folderList.hidePopover(); } }, true); // it opens for real now
  return b;
}
const lookRow = ([name, text, small]) => { const row = el('p', 'look-row'), words = el('span', '', text); if (small) words.append(' ', el('small', '', small)); row.append(...(name ? [el('b', '', name)] : []), words); return row; };
/** A small card, like those at the edge: what the page looked like when it was last open, if it was, and its main lines to read. */
function lookBox(key, kind, head, rows) { const shot = shotOf({ key }, Math.min(366, innerWidth - 34), .5); if (shot) goesCloser(shot); return [...(shot ? [shot] : []), el('span', 'look-kind', kind), ...(head ? [el('span', 'look-head', head)] : []), ...rows.map(lookRow)]; }
const lookKey = (r, at) => ['r', r.runId, at, '', ''].join('|');
/** Moving on into the picture makes it grow, and a press on it opens the page itself. */
function goesCloser(shot) {
  const card = () => looks.card && { ...looks.card, folder: currentFolder(), ask: cards.ask, scroll: {} };
  const grow = () => { const c = card(); if (c && !looks.busy) goCloser(c, shot, (pic) => pullOpen(c, null, 1, pic)); };
  whenMouseSettles(shot, 14, grow);
  shot.onclick = () => { const c = card(); if (!c || looks.busy) return; const going = pullOpen(c, null, 1, shot); folderList.hidePopover(); return going; };
}
/** An answer in short: its step, and what each member said. Work in short: what is different, and what was found out about it. */
function runLook(r) {
  const w = r.work, stages = w ? journeyOf({ work: w }).stages : [], at = w ? journeyOf({ work: w }).at : 'next';
  const waits = waitsAt({ runId: r.runId }); // what is asked of them stands on top, so the last line would only say it again
  const rows = w ? stages.filter((s) => ['work', 'check', ...(waits ? [] : ['done'])].includes(s.id) && s.state !== 'later').map((s) => [nameOfStage(s.id, r), stageSays(s.id, s.state, r)])
    : r.fromLead ? [] : everyoneAsked(r).map((a) => [ownName(a.name), a.parsed?.recommended_action || a.parsed?.verdict || (verdictOf(a, r)?.words || 'No answer')]);
  return lookBox(lookKey(r, at), waits || cardName(r, at), w?.status === 'done' && w.summary?.changed ? w.summary.changed : r.doFirst || '', rows);
}
/** The one thing that can be decided right here, with the same functions as on the page itself. Anything less clear than this opens the page. */
function lookAct(r) {
  const w = r.work, next = w ? null : nextOf(r);
  if (!standaloneCfg || !isIdle() || state.chatAsk || !waitsAt({ runId: r.runId })) return null;
  if (w?.status === 'done' && !w.kept && !w.canRetry && !w.next && w.copies?.length && !w.look?.found?.length && !unproven(w)) return ['Keep it', '', async (b, says) => { await finishWork(r, 'keep', says); }];
  if (next?.type === 'do_work' && next.executable !== false && next.worker) return ['Do it', doesIt(next.worker), (b) => startStep({ key: r.runId, worker: next.worker }, b)];
  return null;
}
function lookButton(r) {
  const act = lookAct(r);
  if (!act) return [];
  const row = el('div', 'look-do'), b = el('button', 'btn primary', act[0]), says = el('small', '', act[1]), from = performance.now();
  b.type = 'button';
  b.onclick = async () => {
    if (looks.busy || performance.now() - from < LOOK_READY_MS) return; // a press meant for what stood here before
    b.disabled = true;
    looks.runs.delete(r.runId);
    peek.on = false; // it stays while it is at it, wherever the mouse goes
    looks.busy = true;
    try { await act[2](b, says); } finally { looks.busy = false; if (inCloser(row)) closeCloser(false); if (listOpen() && folderList.contains(row)) folderList.hidePopover(); }
  };
  row.append(b, says);
  return [row];
}
/** Something somebody may do with what they read here. Quieter than a step that waits for them. */
function lookAside(go) {
  if (!go || !standaloneCfg) return [];
  const row = el('div', 'look-do'), b = el('button', 'btn quiet', go[0]), from = performance.now();
  b.type = 'button';
  b.title = go[1];
  b.onclick = () => { if (performance.now() - from < LOOK_READY_MS) return; looks.card = null; folderList.hidePopover(); go[2](); };
  row.append(b);
  return [row];
}
/**
 * What is behind each row of the menu, to read by pointing at it. A press on the row opens the real thing, where it can be changed.
 * What only switches something on or off has nothing to show, so it waits for a press.
 */
function menuLooks() {
  const MOST = 7, few = (rows, none) => (rows.length ? [...rows.slice(0, MOST), ...(rows.length > MOST ? [['', 'and ' + (rows.length - MOST) + ' more']] : [])] : [['', none]]);
  const seats = () => state.seats || [], name = (s) => formatChairLabels(s).providerLabel;
  const shown = (n) => n.getAttribute('hidden') === null && !n.classList.contains('hidden');
  const looks = {
    modeBadge: ['Members', () => few(seats().map((s, i) => [name(s), formatChairLabels(s).modelLabel, leadNow()?.chair === i ? 'Lead' : '']), 'Nobody yet.')],
    healthTogglePill: ['Member health', () => few(seats().map((s) => [name(s), leftNow(s).parts.map((p) => [p[0], p[1], p[3]].filter(Boolean).join(' ')).join(', '), leftNow(s).needs ? 'needs you' : '']), 'Nobody yet.')],
    activityBtn: ['Messages', () => few((state.activityLog || []).map((m) => [m.at, m.title]), 'No messages.')],
    railShiplistBtn: ['Goals & ideas', () => few(openGoals().map((g) => ['', g.title || g.objective || g.words || '']), 'None saved yet.')],
    railPromptsBtn: ['Saved prompts', () => few((state.prompts || []).map((p) => ['', p.title]), 'None saved yet.')],
    guideBtn: ['How Council works', () => few(HOW_TO.map((t) => ['', t.ask]), '')],
    prefsBtn: ['Settings', () => [['Colors', document.querySelector('#prefsMenu .style-pick[aria-pressed="true"]')?.innerText.trim() || document.querySelector('#prefsMenu .style-pick[aria-pressed="true"]')?.textContent.trim() || ''], ...[...document.querySelectorAll('#prefsMenu .prefs-row')].filter((n) => shown(n) && getComputedStyle(n).display !== 'none').map((n) => ['', n.firstElementChild.firstChild.textContent.trim()])]],
  };
  for (const [id, [kind, rows]] of Object.entries(looks)) {
    const b = document.getElementById(id);
    if (!b) continue;
    b.looks = true;
    b.peeks = () => openList(b, () => { folderList.dataset.look = '1'; folderList.setAttribute('aria-label', kind); folderList.replaceChildren(...lookBox('', kind, '', rows())); }, true);
  }
}
/** Asks for it once, and again only when it can have changed. Nothing is started by it. */
async function runFor(runId) {
  if (state.review?.runId === runId) return state.review;
  const had = looks.runs.get(runId);
  if (had && Date.now() - had.at < (had.r.work?.status === 'working' ? 3000 : 20000)) return had.r;
  const res = await callMcpTool('council_open_run', { run_id: runId, folder: state.scope === 'general' ? '__general__' : state.repoPath });
  const r = res.result?.structuredContent?.review;
  if (r) { looks.runs.set(runId, { r, at: Date.now() }); if (looks.runs.size > 20) looks.runs.delete(looks.runs.keys().next().value); }
  return r || null;
}
async function openLook(b, what) {
  let r = null, failed = false;
  const folder = currentFolder(), draw = () => {
    if (looks.busy) return; // the button on it was pressed, and says how far it is
    folderList.dataset.look = '1';
    const waits = !what.lines && r ? waitsAt({ runId: r.runId }) : '';
    if (waits) folderList.dataset.waits = '1';
    folderList.setAttribute('aria-label', 'A quick look');
    folderList.replaceChildren(...(what.lines ? [...lookBox(what.card.key, what.kind, what.head || '', what.lines()), ...lookAside(what.go)] : r ? [...runLook(r), ...lookButton(r)] : [el('p', 'look-wait', failed ? 'This cannot be shown right now.' : 'Opening\u2026')]));
  };
  if (listFrom?.spot === b && listOpen()) return;
  openList(b, draw, true); // the look that stood open before goes to its edge first
  looks.card = null;
  const seen = (card) => { looks.card = card; looks.since = performance.now(); };
  if (what.lines) return seen(what.card);
  r = await runFor(what.runId).catch(() => null);
  if (listFrom?.spot !== b || !listOpen() || folder !== currentFolder()) return;
  failed = !r;
  draw();
  placeList();
  if (r) { const at = r.work ? journeyOf({ work: r.work }).at : 'next'; seen({ key: lookKey(r, at), label: cardName(r, at), view: 'start', runId: r.runId, chatId: '', at, who: '', find: null, details: false, head: r.doFirst || thoughtOf(r.question) }); }
}
/** Called when the look closes. What was really looked at goes to the edge, and the box goes there too. */
function tuckLook() {
  const c = looks.card, open = cards.trail.at(-1);
  looks.card = null;
  if (!c || performance.now() - looks.since < LOOKED_MS || open?.key === c.key) return null;
  const had = cards.all.find((x) => x.key === c.key && x.folder === currentFolder()), card = had || { ...c, folder: currentFolder(), ask: cards.ask, scroll: {} };
  if (had) had.head = c.head;
  cards.all = [...cards.all.filter((x) => x !== card && x !== open), card, ...(open && cards.all.includes(open) ? [open] : [])].slice(-40);
  drawEdge();
  keepCards();
  const box = flowEl('cardEdge');
  if (!box || box.hidden || !edgeCards().includes(card)) return null; // it belongs to another ask, and waits at the edge there
  box.classList.remove('took');
  requestAnimationFrame(() => box.classList.add('took'));
  return box.firstChild;
}
`;
