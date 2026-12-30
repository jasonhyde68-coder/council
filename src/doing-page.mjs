/**
 * What each AI is really doing while members answer: a small line at the side with the last thing that happened, which grows into
 * everything that is known when somebody points at it, and into the whole page when they press it. Putting it away leaves its sign.
 *
 * Only what Council knows for certain stands here: when the question went out, what went along, who has answered and after how long,
 * who is at a limit, and who compares. An AI app says nothing on its way to an answer, so that is what it says here too. Nothing is
 * made to look busy. String.raw: no backticks or dollar-braces.
 */
export const DOING_CSS = String.raw`
#flowDoing{position:absolute;z-index:3;bottom:10px;left:16px;display:flex;align-items:center;max-width:min(330px,calc(100% - 32px));border:1px solid var(--line);border-radius:999px;background:var(--card)}
#flowDoing[hidden]{display:none}
#flow:not(.tall) #flowDoing{right:var(--doing-right,16px);left:auto}
#flow.has-doing #flowSay{padding-bottom:58px}
#flowDoing>button{display:flex;align-items:center;gap:9px;width:auto;min-width:0;min-height:36px;margin:0;padding:6px 4px 6px 13px;border:0;border-radius:999px;background:none;color:var(--ink);font:inherit;font-size:13.5px;line-height:18px;text-align:left}
#flowDoing>button>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#flowDoing svg,#flowDoingBox .doing-top svg{flex:none;width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#flowDoing>button:first-child svg{color:var(--muted)}
#flowDoing>button:last-child{flex:none;justify-content:center;width:36px;padding:0;color:var(--muted)}
#flowDoing>button:last-child svg{width:14px;height:14px}
#flowDoing>button:hover{color:var(--accent)}
#flowDoing[data-away] .doing-last,#flowDoing[data-away]>button:last-child{display:none}
#flowDoing[data-away]>button:first-child{padding:6px 10px}
#flowDoingBox{position:fixed;inset:auto;box-sizing:border-box;width:min(400px,calc(100vw - 16px));max-height:min(560px,calc(100dvh - 24px));margin:0;padding:12px 16px 14px;border:1px solid var(--line);border-radius:18px;background:var(--card);color:var(--ink);box-shadow:0 18px 50px rgb(0 0 0/.34);overflow:auto;overscroll-behavior:contain;font-size:14.5px;line-height:21px;cursor:zoom-in}
#flowDoingBox .doing-top{display:flex;align-items:center;gap:4px;min-height:34px}
#flowDoingBox .doing-top h2{flex:1 1 auto;margin:0;font:400 19px/1.25 var(--serif)}
#flowDoingBox .doing-top button{display:grid;place-items:center;flex:none;width:34px;height:34px;min-height:0;padding:0;border:0;border-radius:10px;background:none;color:var(--muted)}
#flowDoingBox .doing-top button:hover{color:var(--accent)}
#flowDoingBox ol,#flowDoingBox ul{display:grid;align-content:start;gap:8px;margin:8px 0 0;padding:0;list-style:none}
#flowDoingBox ol li{display:grid;grid-template-columns:42px minmax(0,1fr);gap:0 8px;overflow-wrap:anywhere}
#flowDoingBox time{color:var(--muted);font-variant-numeric:tabular-nums}
#flowDoingBox li[data-now] b{font-weight:600}
#flowDoingBox small{display:block;color:var(--muted);font-size:13px;line-height:18px}
#flowDoingBox .doing-more{display:none}
#flowDoingBox .doing-end{margin:13px 0 0;padding-top:11px;border-top:1px solid var(--line);color:var(--muted);font-size:13.5px;line-height:19px}
#flowDoingBox .doing-go{display:flex;margin-top:12px}
#flowDoingBox[data-full]{inset:14px;width:auto;height:auto;max-height:none;padding:22px clamp(18px,4vw,56px) 26px;border-radius:22px;font-size:16px;line-height:24px;cursor:auto}
#flowDoingBox[data-full] .doing-top h2{font-size:clamp(23px,2.6vw,32px)}
#flowDoingBox[data-full] .doing-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:26px clamp(24px,5vw,72px);max-width:1180px;margin-top:14px}
#flowDoingBox[data-full] .doing-more{display:grid;align-content:start;gap:22px}
#flowDoingBox[data-full] h3{margin:0 0 4px;color:var(--ink);font-size:14.5px;font-weight:650}
#flowDoingBox[data-full] ol,#flowDoingBox[data-full] ul{gap:12px}
#flowDoingBox .doing-who li{display:grid;grid-template-columns:30px minmax(0,1fr);gap:0 11px;align-items:start}
#flowDoingBox .doing-who b{font-weight:650}
#flowDoingBox .doing-went{overflow-wrap:anywhere}
#flowDoingBox[data-full] .doing-went{gap:5px}
#flowDoingBox[data-full] .doing-end{max-width:1180px}
@media (max-width:700px){#flowDoingBox[data-full]{inset:8px;padding:12px 16px 20px;font-size:15px;line-height:22px}#flowDoingBox[data-full] .doing-body{grid-template-columns:minmax(0,1fr)}}
@media (hover:none){#flowDoingBox{cursor:auto}}
`;

const LIST_SIGN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h.01M5 12h.01M5 18h.01M10 6h9M10 12h9M10 18h6"/></svg>';

export const DOING_JS = String.raw`
/* ---- What each AI is really doing ---- */
const doing = { size: '', wait: 0, shut: 0, key: '', compareAt: 0, run: 0, away: (() => { try { return localStorage.getItem('council_doing') === 'away'; } catch { return false; } })() };
const doingOpen = () => Boolean(doing.size);
const clockAt = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
/**
 * What happened, in the order it happened, and at the end what goes on this moment. Nothing in here is a guess.
 * @param p     what Council reported about this question
 * @param rows  the members as the page shows them, with their names
 */
function doingLog(p, rows, now, compareAt = 0) {
  const from = p.startedAt || 0, sent = p.sent, log = [], names = rows.map((r) => r.name);
  if (!from) return log;
  const went = !sent ? '' : (sent.count ? fileCount(sent.count) + ' went along' : 'No files went along') + (sent.lens ? ', with the lens \u201C' + sent.lens + '\u201D' : '');
  log.push({ at: 0, text: 'Your question went to ' + inWords(names) + (names.length > 1 ? ' at the same moment' : ''), small: went });
  for (const r of rows.filter((x) => x.state !== 'reviewing').sort((a, b) => a.took - b.took)) {
    log.push({ at: r.took, text: r.name + ({ complete: ' answered', cooldown: ' is at its limit' }[r.state] || ' did not answer'), small: r.state === 'complete' ? '' : r.note });
  }
  const at = rows.filter((r) => r.state === 'reviewing').map((r) => r.name);
  if (at.length) log.push({ at: now - from, now: true, text: inWords(at) + (at.length > 1 ? ' are at it' : ' is at it'), small: at.length > 1 ? 'They say nothing more until they are done' : 'It says nothing more until it is done' });
  else if (p.compare) log.push({ at: (compareAt || now) - from, now: true, text: aiName(p.compare.by) + ' compares the ' + p.compare.answers + ' answers', small: 'It is not told whose they are' });
  else if (p.phase === 'synthesizing') log.push({ at: now - from, now: true, text: 'The answers are being put together' });
  return log;
}
function doingRows() {
  const seats = state.seats || [];
  return liveRows().map((r) => {
    const s = r.told;
    return { i: r.i, name: r.name, state: r.state, took: s.durationMs || 0, note: s.note || '', provider: s.provider || '', model: seats[r.i]?.provider === s.provider ? formatChairLabels(seats[r.i]).modelLabel : '' };
  });
}
/** Called with the page, and once a second while it can be seen. */
function drawDoing() {
  const pill = flowEl('flowDoing'), box = flowEl('flowDoingBox'), p = state.liveProgress || {}, on = lineOpen() && Boolean(p.startedAt), page = flowEl('flow');
  clearTimeout(doing.run);
  pill.hidden = !on;
  if (!on) {
    page.classList.toggle('has-doing', lineOpen()); // its room is there from the start, so nothing moves when it comes
    doing.key = '';
    doing.compareAt = 0;
    return sizeDoing('');
  }
  if (p.compare) doing.compareAt ||= Date.now();
  const now = Date.now(), rows = doingRows(), log = doingLog(p, rows, now, doing.compareAt), last = log.findLast((l) => !l.now) || log[0], ready = Boolean(live.ready);
  page.classList.add('has-doing');
  // On a wide page it stands on the right, where the rows are mostly empty, and beside the button for notes when there is one
  const stage = flowEl('flowStage').getBoundingClientRect(), say = flowEl('flowSay').getBoundingClientRect(), note = document.getElementById('noteHost')?.shadowRoot?.getElementById('noteBar')?.getBoundingClientRect();
  pill.style.setProperty('--doing-right', (stage.right - Math.min(say.right, note?.width ? note.left - 12 : Infinity)) / (pill.currentCSSZoom || 1) + 'px');
  pill.toggleAttribute('data-away', doing.away);
  const words = pill.querySelector('.doing-last'), short = clockAt(last.at) + ' \u00b7 ' + (last.at || log.some((l) => l.at && !l.now) ? last.text : 'Sent to ' + (rows.length > 1 ? 'all ' + rows.length : last.text.split(' to ')[1]));
  if (words.textContent !== short) words.textContent = short;
  if (doing.size) fillDoing(box, p, rows, log, ready);
  if (!document.hidden) doing.run = setTimeout(() => { if (flow.on) drawDoing(); }, 1000);
}
function fillDoing(box, p, rows, log, ready) {
  const sent = p.sent, full = doing.size === 'full', key = JSON.stringify([full, ready, rows, sent, log.map((l) => [l.text, l.small])]);
  const times = () => log.map((l) => clockAt(l.at));
  if (doing.key === key) { box.querySelectorAll('ol time').forEach((t, i) => { t.textContent = times()[i]; }); return; } // only the clock went on
  doing.key = key;
  const head = el('div', 'doing-top'), list = el('ol'), more = el('div', 'doing-more'), body = el('div', 'doing-body'), rest = box.scrollTop;
  const sign = (label, path, go) => { const b = el('button'); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>'; b.onclick = (e) => { e.stopPropagation(); go(); }; return b; };
  head.append(el('h2', '', 'What is really happening'),
    ...(full ? [] : [sign('Full page', 'M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7', () => sizeDoing('full'))]),
    sign(full ? 'Back to the page' : 'Put this away', 'M6 6l12 12M18 6L6 18', () => (full ? sizeDoing('') : putDoingAway(true))));
  list.append(...log.map((l, i) => { const li = el('li'), text = el('div'); if (l.now) li.dataset.now = '1'; text.append(el(l.now ? 'b' : 'span', '', l.text)); if (l.small) text.append(el('small', '', l.small)); li.append(el('time', '', times()[i]), text); return li; }));
  if (full) {
    const who = el('section'), went = el('section'), each = el('ul', 'doing-who'), with_ = el('ul', 'doing-went');
    each.append(...rows.map((r) => { const li = el('li'), text = el('div'); li.innerHTML = memberFace(r.provider, '', '', 1); text.append(el('b', '', r.name), el('small', '', r.model)); li.append(text); return li; }));
    who.append(el('h3', '', 'Who was asked'), each);
    with_.append(...(!sent ? [] : [...(sent.files.length ? sent.files : ['No files']), ...(sent.count > sent.files.length ? ['and ' + (sent.count - sent.files.length) + ' more'] : []), ...(sent.changes ? ['The changes in your project'] : [])].map((t) => el('li', '', t))));
    went.append(el('h3', '', 'What went along with your question'), with_);
    if (sent?.held) went.append(el('small', '', 'Your Lead already suggested a step. Nobody gets it before all have answered.'));
    more.append(who, ...(sent ? [went] : []));
  }
  body.append(list, more);
  box.replaceChildren(head, body, el('p', 'doing-end', 'They work from what went along, and none of them changes anything on your computer. What an AI thinks on its way to an answer is not reported to Council.'));
  if (ready) { const row = el('div', 'doing-go'), b = el('button', 'btn primary', 'Show it \u2192'); b.type = 'button'; b.onclick = (e) => { e.stopPropagation(); sizeDoing(''); live.ready?.(); }; row.append(b); box.append(row); }
  box.scrollTop = rest;
}
/** '' is the small line, 'near' is what pointing shows, 'full' stays until somebody closes it. */
function sizeDoing(size) {
  const pill = flowEl('flowDoing'), box = flowEl('flowDoingBox'), was = doing.size;
  clearTimeout(doing.wait); clearTimeout(doing.shut);
  doing.wait = doing.shut = 0;
  if (size === was) return;
  const from = was ? boxOf(box) : boxOf(pill);
  doing.size = size;
  if (!size) {
    const look = lookOf(box), held = box.contains(document.activeElement);
    box.hidePopover();
    if (pill.getClientRects().length) { goInto(from, boxOf(pill), look); if (held) pill.firstElementChild.focus({ preventScroll: true }); }
    return;
  }
  box.toggleAttribute('data-full', size === 'full');
  drawDoing();
  if (!was) box.showPopover();
  const at = boxOf(pill), zoom = box.currentCSSZoom || 1, wide = Math.min(400, innerWidth - 16), tall = flowEl('flow').classList.contains('tall');
  Object.assign(box.style, size === 'full' ? { left: '', right: '', top: '', bottom: '' } : {
    left: Math.max(8, Math.min(tall ? at.x : at.x + at.w - wide, innerWidth - wide - 8)) / zoom + 'px', right: 'auto',
    top: 'auto', bottom: (innerHeight - at.y - at.h) / zoom + 'px',
  });
  growFrom(box, from);
  if (size === 'full') box.querySelector('.doing-top button').focus({ preventScroll: true });
}
function putDoingAway(away) {
  doing.away = away;
  try { localStorage.setItem('council_doing', away ? 'away' : ''); } catch {}
  sizeDoing('');
  flowEl('flowDoing').toggleAttribute('data-away', away);
}
function setUpDoing() {
  const pill = flowEl('flowDoing'), box = flowEl('flowDoingBox'), [show, away] = pill.children;
  const mouse = (e) => e.pointerType === 'mouse';
  show.addEventListener('pointermove', (e) => { // a mouse that lies still when the line comes up under it opens nothing
    if (!mouse(e) || e.buttons || doing.size || doing.wait || !reallyMoved(e)) return;
    doing.wait = setTimeout(() => { doing.wait = 0; sizeDoing('near'); }, 140);
  });
  show.addEventListener('pointerleave', () => { clearTimeout(doing.wait); doing.wait = 0; });
  show.onclick = () => { if (doing.away) putDoingAway(false); sizeDoing('full'); };
  away.onclick = () => putDoingAway(true);
  box.addEventListener('click', (e) => { unfolded.at = [e.screenX, e.screenY]; }, true); // what lies under it when it is gone was not pointed at
  box.addEventListener('pointerenter', () => clearTimeout(doing.shut));
  box.addEventListener('pointerleave', (e) => { if (mouse(e) && doing.size === 'near') doing.shut = setTimeout(() => { if (doing.size === 'near') sizeDoing(''); }, 220); });
  box.addEventListener('click', () => { if (doing.size === 'near' && !String(getSelection?.() || '')) sizeDoing('full'); });
  document.addEventListener('pointerdown', (e) => { if (doing.size && !box.contains(e.target) && !pill.contains(e.target)) sizeDoing(''); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && doing.size) { e.stopPropagation(); e.preventDefault(); sizeDoing(''); } }, true);
  addEventListener('resize', () => { if (doing.size === 'near') sizeDoing(''); });
}
`;
export const DOING_HTML = `<div id="flowDoing" hidden><button type="button" aria-label="What is really happening" aria-haspopup="dialog">${LIST_SIGN}<span class="doing-last"></span></button><button type="button" aria-label="Put this away" title="Put this away"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
        <div id="flowDoingBox" popover="manual" role="dialog" aria-label="What is really happening"></div>`;
