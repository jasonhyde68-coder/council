/**
 * While members answer, the line of stages opens and becomes the screen: the question stands at Ask, what each member found stands
 * at Answers, and the next step comes at the end. One sentence, at the stop where it is, says what goes on and that nobody waits
 * for the person.
 *
 * - Each member has a stop of its own, and its thread ends there. Apart until everyone is done, then all of them run to the next step.
 * - A finding stands there only once that member has really answered. Before that it says what the member is doing, as its own app
 *   reports it, with its last thought under it. Pointing shows the thoughts before that one. Without reports it has the question, no more.
 * - Every row has its room from the start, so nothing somebody reads moves when another answer comes in. Rows open where they stand,
 *   and several can be open. When the next step is there while one is open, it waits for a press.
 * String.raw: no backticks or dollar-braces.
 */
export const LIVE_CSS = String.raw`
#flow.has-path[data-mode="work"] #flowSay{justify-content:flex-start}
#flow.has-path[data-mode="work"] #flowFoot{display:none}
.flow-on #councilTableSub{display:none} /* the line says it */
#flow.has-path[data-mode="work"]:not(.tall) #flowSay{grid-column:4/-1;max-width:780px}
#flow.has-path[data-mode="work"]:not(.tall) #flowPath{display:block;align-self:stretch;height:100%}
#flow.has-path[data-mode="work"]:not(.tall) .flow-stage{position:absolute;left:0;width:100%;height:40px}
#flow.has-path[data-mode="work"]:not(.tall) .flow-stage:not(:first-child)::before{bottom:33px;height:max(0px,calc(var(--up,44px) - 26px))}
#flow.has-path[data-mode="work"]:not(.tall) #flowLines{z-index:1}
#flowPath.opens .flow-stage{transition:top .46s cubic-bezier(.23,1,.32,1),opacity .24s}
#flowPath.opens .flow-stage::before{transition:height .46s cubic-bezier(.23,1,.32,1)}
#flow.opened .flow-stage:not([data-stage="ask"]){cursor:default}
#flow.opened .flow-stage[data-stage="next"][data-state="later"] .flow-tip{display:none} /* it stands there in full */
#flowPane .live-at+.live-at{margin-top:26px}
#flowPane .live-now{display:flex;align-items:center;gap:16px;min-height:24px;color:var(--ink);font-size:15.5px;line-height:24px;font-variant-numeric:tabular-nums}
#flowPane .live-at[data-state="later"] .live-now,#flowPane .live-at[data-state="done"] .live-now{color:var(--muted)}
#flowPane .live-now>p{min-width:0;text-wrap:pretty}
#flowPane .live-now .btn{flex:none;border:1px solid var(--line);min-height:30px;padding:3px 13px;border-radius:999px;font-size:13px;font-weight:600}
#flowPane .live-now .btn{margin-block:-4px} /* a button that comes or goes moves nothing */
#flowPane .live-now .btn.primary{min-height:40px;margin-block:-9px;padding:8px 18px;font-size:14.5px}
#flow.opened #flowPane{margin:-6px 0 0 -12px;padding:6px 0 0 12px} /* room for what reaches out of it */
#flowPane .live-rows{margin-top:10px}
#flowPane .live-row{--own:var(--muted);margin-left:-12px;padding-left:12px;border-radius:12px;transition:background-color .16s}
#flowPane .live-row:has([aria-expanded="true"]){background:color-mix(in srgb,var(--own) 11%,transparent)}
#flowPane .live-top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 14px;align-items:start;box-sizing:border-box;width:100%;min-height:var(--row,52px);padding:var(--row-top,5px) 12px 5px 0;border:0;border-radius:10px;background:none;color:var(--muted);font:inherit;font-size:15px;line-height:21px;text-align:left}
#flowPane .live-top:disabled{cursor:default;opacity:1}
#flowPane .live-top>i{display:none}
#flowPane .live-top>span{display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:2;text-wrap:pretty;overflow-wrap:anywhere}
#flowPane .live-top b{margin-right:8px;font-weight:650}
#flowPane .live-row[data-state="reviewing"] .live-top>span{display:block}
#flowPane .live-row[data-state="reviewing"] .live-top>span>*{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#flowPane .live-row[data-state="reviewing"] .live-top>span b{display:inline}
#flowPane .live-top .live-thought{color:var(--muted);font-size:14px;line-height:20px}
#flowPane .live-row[data-state="reviewing"] .live-top[aria-expanded="true"]>span>.live-thought{display:none}
#flowPane .live-way{box-sizing:border-box;height:128px;margin-bottom:12px;padding-right:8px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
#flowPane .live-way p:not(:last-child){color:var(--muted)}
#flowPane .live-row[data-state="complete"] .live-top{color:var(--ink)}
#flowPane .live-row[data-state="complete"] .live-top b{color:var(--own)}
#flowPane .live-top[aria-expanded]::after{content:'';width:6px;height:6px;margin:6px 3px 0;border-right:1.6px solid;border-bottom:1.6px solid;opacity:.7;transform:rotate(45deg);transition:transform .2s cubic-bezier(.23,1,.32,1)}
#flowPane .live-top[aria-expanded="true"]::after{transform:translateY(4px) rotate(225deg)}
#flowPane .live-top[aria-expanded="true"]>span{display:block}
#flowPane .live-fold{padding:0 12px 14px 0;color:var(--ink);font-size:14.5px;line-height:21px}
#flowPane .live-fold[hidden]{display:none}
#flowPane .live-fold p{max-width:68ch;margin:0 0 6px;text-wrap:pretty}
#flowPane .live-fold .muted{color:var(--muted);font-size:13.5px;line-height:19px}
@media (hover:hover){#flowPane .live-row:has(.live-top[aria-expanded]:hover){background:color-mix(in srgb,var(--own) 11%,transparent)}}
#flowPane .live-top:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
/* The stop of one member, where its thread ends: open while it works, full once it has answered */
.flow-thread .halt{display:none;fill:var(--paper);stroke:var(--own);stroke-width:1.6}
.flow-thread .halt.on{display:block}
.flow-thread .halt.full{fill:var(--own)}
.flow-thread .halt.none{stroke:var(--muted);stroke-dasharray:2 2.4}
/* Narrow: the line lies on top, and what goes on now is the first thing under the question */
#flow.tall #flowPane .live-now{justify-content:space-between;align-items:flex-start;min-height:42px;font-size:14px;line-height:20px}
#flow.tall #flowPane .live-lines{display:flex;flex-direction:column}
#flow.tall #flowPane .live-at+.live-at{margin-top:0}
#flow.tall #flowPane .live-at[data-at="next"]{order:-1}
#flow.tall #flowPane .live-at[data-at="next"][data-state="later"],#flow.tall #flowPane .live-at[data-at="answers"]:not([data-state="now"]) .live-now{display:none}
#flow.tall #flowPane .live-rows{margin-top:4px}
#flow.tall #flowPane .live-row{padding-left:10px;margin-left:-10px}
#flow.tall #flowPane .live-top{grid-template-columns:12px minmax(0,1fr) auto;gap:0 9px;min-height:50px;padding:5px 4px 5px 0;font-size:14px;line-height:20px}
#flow.tall #flowPane .live-top>i{display:block;box-sizing:border-box;width:10px;height:10px;margin-top:5px;border:1.6px solid var(--own);border-radius:50%}
#flow.tall #flowPane .live-row[data-state="complete"] .live-top>i{background:var(--own)}
#flow.tall #flowPane .live-row:is([data-state="failed"],[data-state="cooldown"]) .live-top>i{border:1.4px dashed var(--muted)}
#flow.tall #flowPane .live-fold{padding-left:21px;font-size:13.5px;line-height:19px}
`;

export const LIVE_JS = String.raw`
/* ---- While members answer: the line opens, and what each of them found stands at its own stop ---- */
const live = { key: '', open: new Set(), peek: new Set(), ready: null, size: '', stop: false };
const lineOpen = () => Boolean(flow.mode === 'work' && flow.journey && !state.holding);
/** The same AI more than once: its number is the one it has in the answer as well. */
function liveNumber(i) {
  const seats = state.seats || [], asked = onlyThese()?.map((m) => m.chair) || seats.map((_, n) => n), same = asked.filter((n) => seats[n]?.provider === seats[i]?.provider);
  return same.length > 1 && same.includes(i) ? ' #' + (same.indexOf(i) + 1) : '';
}
/** Before anyone is asked, two of the same AI are told apart the same way. */
function tableNumber(i) {
  const same = (state.seats || []).map((s, n) => [s.provider, n]).filter(([p]) => p === state.seats[i]?.provider);
  return same.length > 1 ? ' #' + (same.findIndex(([, n]) => n === i) + 1) : '';
}
/** In a later round only those who answered are asked, so the place comes from where each one sat. */
function chairAsked(s, k) {
  const seats = state.seats || [], n = Number(String(s.seatKey || '').match(/-(\d+)$/)?.[1]) - 1, fits = (i) => seats[i]?.provider === s.provider;
  return fits(n) ? n : fits(k) ? k : Math.max(k, seats.findIndex((x, i) => fits(i)));
}
/** What a member is doing, in words, for each thing its app reports. */
const LIVE_DOING = { started: 'has started', thinking: 'is thinking', looking: 'is looking at a file', retrying: 'waits for its own company, which is busy',
  assumes: 'checks what it takes for granted', case_against: 'argues the other side', verdict: 'forms its answer', key_points: 'writes down its main points', bugs_or_risks: 'looks for what could go wrong',
  recommended_action: 'picks the next step', my_case: 'makes its case for that step', fine_touch: 'adds one small detail', missing_context: 'notes what it could not check', confidence: 'says how sure it is', other: 'writes its answer' };
/** Everyone who was asked, in the order they stand in, with what is really known of each right now. */
function liveRows() {
  const seats = state.seats || [], only = onlyThese(), order = seatRows(seats.length, 0).at;
  return (state.liveProgress?.seats || []).map((s, k) => {
    const i = only ? only[k]?.chair ?? k : roundHere() ? chairAsked(s, k) : k, seat = seats[i], known = seat?.provider === s.provider, label = known ? formatChairLabels(seat) : { providerLabel: ownName(s.label || aiName(s.provider)) };
    const doing = s.status === 'reviewing' && s.doing, way = doing?.way || [];
    const p = s.said || {}, found = s.status === 'complete' && inRoom(cleanPoint(p.step || p.why), 60);
    return { i, told: s, state: s.status, name: label.providerLabel + (known ? liveNumber(i) : ''), said: p,
      text: found || { complete: 'has answered', cooldown: 'is at its limit', failed: 'did not answer' }[s.status] || LIVE_DOING[doing?.part] || 'has your question', thought: doing?.words || '', way, opens: Boolean(found ? p.why || p.against : way.length) };
  }).sort((a, b) => (order[a.i] ?? a.i) - (order[b.i] ?? b.i));
}
function liveFold(row) {
  if (row.way.length) { const list = el('div', 'live-way'); list.append(...row.way.map((t) => el('p', '', t))); return [list]; }
  const p = row.said, why = inRoom(cleanPoint(p.step ? p.why : ''), 90);
  return [why && foldText(why, '', 'Why'), p.against && foldText(inRoom(cleanPoint(p.against), 60), 'muted', 'What speaks against that'), p.open && foldText(cleanPoint(p.open), 'muted', 'Not checked')].filter(Boolean);
}
const howFar = (rows) => { const n = rows.length, done = rows.filter((r) => r.state === 'complete').length; return done && done === n ? 'All ' + n + ' have answered' : done + ' of ' + n + ' have answered'; };
/** What stands at the stop where it is now, and at the ones before and after it. */
function liveSays(rows, at) {
  // Asked in the chat, nobody counts the seconds here
  const secs = waiting.size && document.getElementById('chamberElapsed').textContent.match(/^\d+/)?.[0], calm = (secs ? ' \u00b7 ' + secs + 's' : '') + ' \u00b7 Nothing needed from you';
  const says = { answers: (roundHere()?.second ? 'Second round \u00b7 ' : '') + howFar(rows), next: 'Comes when everyone has answered' }, by = state.liveProgress?.compare;
  if (live.ready) says.next = 'Your next step is ready.';
  else if (at === 'next') says.next = by ? aiName(by.by) + ' compares the ' + by.answers + ' answers, without their names' : 'The answers are being put together';
  return { ...says, calm: live.ready ? '' : calm };
}
function livePane() {
  const pane = flowEl('flowPane'), page = flowEl('flow'), on = lineOpen();
  page.classList.toggle('opened', on);
  if (!on) {
    if (flow.shown !== 'live-closed') pane.replaceChildren();
    flow.shown = 'live-closed';
    return;
  }
  const rows = liveRows(), at = flow.journey.at, key = 'live' + rows.map((r) => r.i + r.name).join('|');
  if (flow.shown !== key) {
    flow.shown = live.key = key;
    live.size = '';
    const lines = el('div', 'live-lines');
    lines.append(...['answers', 'next'].map((id) => {
      const part = el('div', 'live-at'), now = el('div', 'live-now'), line = el('p'), says = el('span');
      part.dataset.at = id;
      says.setAttribute('role', 'status'); // without the seconds, or it would be read out every time
      line.append(says, el('span'));
      now.append(line);
      part.append(now);
      if (id === 'answers') { const list = el('div', 'live-rows'); list.append(...rows.map(liveRow)); part.append(list); }
      return part;
    }));
    pane.replaceChildren(el('div', 'live-went'), lines);
  }
  const went = pane.querySelector('.live-went'), facts = flow.live === 'ask' ? liveStage('ask', 'done') : null, told = JSON.stringify(facts);
  if (went.dataset.told !== told) { went.dataset.told = told; went.replaceChildren(...(facts ? [el('p', 'live-says', facts.says), factRows(facts.rows)] : [])); went.style.marginBottom = facts ? '18px' : ''; }
  const says = liveSays(rows, at);
  for (const part of pane.querySelectorAll('.live-at')) {
    const id = part.dataset.at, now = part.firstChild, here = at === id;
    part.dataset.state = here ? 'now' : id === 'answers' ? 'done' : 'later';
    const put = (n, text) => { if (n.textContent !== text) n.textContent = text; };
    put(now.firstChild.firstChild, says[id]);
    put(now.firstChild.lastChild, here ? says.calm : '');
    const press = !here ? '' : live.ready ? 'Show it \u2192' : id === 'answers' && standaloneCfg && askGoing() ? 'Stop' : '';
    if ((now.dataset.press || '') !== press) {
      now.dataset.press = press;
      now.querySelector('.btn')?.remove();
      if (press) {
        const b = el('button', 'btn' + (live.ready ? ' primary' : ' ghost'), press);
        b.type = 'button';
        b.onclick = live.ready ? () => live.ready?.() : () => stopAsk(b);
        if (!live.ready) b.title = 'Back to your ' + (roundHere() ? 'answer' : 'question') + '. What they have used of your plans so far stays used.';
        now.append(b);
      }
    }
  }
  const list = [...pane.querySelectorAll('.live-row')];
  rows.forEach((r, n) => fillRow(list[n], r));
}
function liveRow(r) {
  const row = el('div', 'live-row'), top = el('button', 'live-top'), words = el('span'), fold = el('div', 'live-fold');
  row.dataset.by = r.i;
  top.type = 'button';
  top.append(el('i'), words);
  fold.hidden = true;
  row.append(top, fold);
  return row;
}
function fillRow(row, r) {
  const top = row.firstChild, words = top.children[1], fold = row.lastChild, key = JSON.stringify([r.state, r.text, r.said, r.way]), open = r.opens && (live.open.has(r.i) || live.peek.has(r.i));
  row.style.setProperty('--own', 'var(--ai-' + orbKind(state.seats[r.i]?.provider || '') + ')');
  if (row.dataset.key !== key) {
    const came = row.dataset.state && row.dataset.state !== r.state, was = words.querySelector('.live-thought')?.textContent, old = fold.querySelector('.live-way'), low = !old || old.scrollTop + old.clientHeight > old.scrollHeight - 30, stood = old?.scrollTop;
    Object.assign(row.dataset, { key, state: r.state });
    if (r.state === 'reviewing') { const now = el('span', '', r.text); now.prepend(el('b', '', r.name)); words.replaceChildren(now, ...(r.thought ? [el('span', 'live-thought', r.thought)] : [])); }
    else words.replaceChildren(el('b', '', r.name), r.text);
    if (r.state === 'reviewing' && r.thought && r.thought !== was && !restsNow() && !document.hidden) words.lastChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    top.disabled = !r.opens;
    Object.assign(row, { low, stood });
    fold.replaceChildren(...(r.opens ? liveFold(r) : []));
    // The light runs down its thread first, and the words come up where it arrives
    if (came && !restsNow() && !document.hidden) words.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: r.state === 'complete' ? 620 : 0, fill: 'backwards', easing: 'ease-out' });
    top.onclick = () => {
      if (live.open.delete(r.i)) live.peek.delete(r.i);
      else live.open.add(r.i);
      renderAll();
      if (live.open.has(r.i) && !restsNow()) fold.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' });
      if (live.open.has(r.i)) row.scrollIntoView({ block: 'nearest' });
    };
  }
  if (r.opens) top.setAttribute('aria-expanded', String(open)); else top.removeAttribute('aria-expanded');
  const shut = fold.hidden, list = fold.querySelector('.live-way');
  fold.hidden = !open;
  if (list && open && (shut || !list.dataset.placed)) { list.scrollTop = shut || row.low !== false ? list.scrollHeight : row.stood; list.dataset.placed = '1'; } // the last thought is in sight, unless somebody went back to read
}
/** The question that is on its way now, when it was asked here. */
const askGoing = () => [...waiting.values()].find((job) => (job.kind === 'review' || goesRound(job)) && jobIsHere(job) && !job.stopped);
/** Members are asked about an answer that is there already: a second round, or the same question with more files. */
const goesRound = (job) => job.kind === 'round2' || (job.kind === 'step' && /reconvene$/.test(job.args?.action_type || ''));
const roundHere = () => [...waiting.values()].find((job) => goesRound(job) && jobIsHere(job));
async function stopAsk(b) {
  const job = askGoing();
  if (!job) return;
  b.disabled = true;
  job.stopped = true;
  const res = await callMcpTool('council_stop', { session_id: sessionForFolder() });
  if (res.result?.structuredContent?.stopped) return; // the question itself comes back as stopped, and the box is there again
  job.stopped = false;
  setToast('Everyone has answered already. Your next step is on its way.');
  renderAll();
}
const reading = () => live.open.size + live.peek.size > 0 || doingOpen();
/** The mouse opens one answer after the other on its way down, and nothing above it moves. They fold when it leaves them all. */
function setUpLive() {
  const pane = flowEl('flowPane');
  let wait = 0, next = -1, shut = 0;
  const leave = () => { clearTimeout(wait); next = -1; if (live.peek.size && !shut) shut = setTimeout(() => { shut = 0; live.peek.clear(); if (lineOpen()) renderAll(); }, LEAVE_MS); };
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons || !lineOpen()) return;
    const row = e.target.closest?.('.live-row'), rows = e.target.closest?.('.live-rows');
    if (!rows) return leave();
    clearTimeout(shut); shut = 0;
    if (!row || !reallyMoved(e)) return;
    const i = Number(row.dataset.by);
    if (row.firstChild.disabled) { clearTimeout(wait); next = -1; return; } // nothing there yet. Once there is, the mouse is still on it
    if (i === next) return;
    clearTimeout(wait);
    next = i;
    if (live.open.has(i) || live.peek.has(i)) return;
    wait = onceAtRest(() => {
      if (!lineOpen() || !row.isConnected) return;
      live.peek.add(i);
      renderAll();
      if (!restsNow()) row.lastChild.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' });
    });
  });
  pane.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') leave(); });
  document.addEventListener('wheel', (e) => { if (live.peek.size && !e.target.closest?.('.live-rows')) leave(); }, { passive: true });
}
/** Somebody has an answer open. The next step waits for a press, so nothing goes away while it is being read. */
function whileReading(job) {
  if (!lineOpen() || !reading() || document.hidden) return Promise.resolve();
  return new Promise((done) => {
    let since = 0; // how long nothing is open any more. Never while somebody is on the way to the button
    const go = () => { clearInterval(watch); live.ready = null; done(); };
    const watch = setInterval(() => {
      since = reading() || document.querySelector('.live-now .btn:hover') ? 0 : since + 250;
      if (!jobIsHere(job) || !lineOpen() || since > 1000) go();
    }, 250);
    state.activity = 'synthesizing';
    live.ready = go;
    renderAll();
  });
}
/** Where a part stands on the stage, wherever it is on its way to. */
function placeOf(n) {
  let y = 0;
  for (let e = n; e && e.id !== 'flowStage'; e = e.offsetParent) y += e.offsetTop - (e === n ? 0 : e.scrollTop);
  return y;
}
const lineHalf = (n) => Math.min(n.offsetHeight, parseFloat(getComputedStyle(n).lineHeight) || n.offsetHeight) / 2;
/** On a wide page each stop stands at the height of what belongs to it. */
function placeStops() {
  const nav = flowEl('flowPath'), page = flowEl('flow'), wide = flow.mode === 'work' && flow.journey && !page.classList.contains('tall');
  let at = 0;
  [...nav.children].forEach((b, n) => {
    if (!wide) { b.style.top = ''; return b.style.removeProperty('--up'); }
    const id = b.dataset.stage, part = id === 'ask' ? flowEl('flowHead') : lineOpen() && flowEl('flowPane').querySelector('[data-at="' + id + '"] .live-now');
    const y = Math.round(Math.max(part?.offsetHeight ? placeOf(part) - placeOf(nav) + (id === 'ask' ? lineHalf(part) : 12) : at + 46, n ? at + 44 : 20));
    b.style.top = y - 20 + 'px';
    b.style.setProperty('--up', y - at + 'px');
    at = y;
  });
}
/** The stop of each member, as long as its row can be seen. */
function haltsAt(zero, x) {
  if (!lineOpen() || flowEl('flow').classList.contains('tall')) return null;
  const pane = flowEl('flowPane').getBoundingClientRect(), halts = {};
  for (const row of flowEl('flowPane').querySelectorAll('.live-row')) {
    const top = row.getBoundingClientRect().top + 10.5 + (parseFloat(getComputedStyle(row.firstChild).paddingTop) || 5), seen = top > pane.top && top < pane.bottom;
    halts[row.dataset.by] = { x, y: Math.max(pane.top, Math.min(pane.bottom, top)) - zero.y, seen, state: row.dataset.state };
  }
  return halts;
}
/** One size and one place for the whole run: set when it starts and when the window changes, never because an answer came in or was opened. */
function fitLive(tall) {
  const say = flowEl('flowSay'), head = flowEl('flowHead'), pane = flowEl('flowPane'), stage = flowEl('flowStage'), size = [stage.clientWidth, stage.clientHeight, tall, live.key, Boolean(state.holding), head.textContent.length].join();
  if (live.size === size && head.style.getPropertyValue('--head')) return;
  live.size = size;
  const folds = [...pane.querySelectorAll('.live-fold:not([hidden]),.live-went')], text = head.textContent.length;
  folds.forEach((f) => { f.style.display = 'none'; });
  pane.style.flex = 'none';
  say.style.paddingTop = head.style.maxHeight = '';
  const list = pane.querySelector('.live-rows'), room = (px) => { pane.style.setProperty('--row', px + 'px'); pane.style.setProperty('--row-top', Math.max(5, Math.min(px / 2 - 10.5, px - 47)) + 'px'); };
  room(tall ? 50 : 52);
  const css = getComputedStyle(say), inside = (tall ? stage.clientHeight - say.offsetTop - 12 : say.clientHeight - 24) - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
  const long = () => { const parts = [...say.children].filter((p) => p.offsetHeight), last = parts.at(-1); return last ? last.offsetTop + last.offsetHeight - parts[0].offsetTop : 0; };
  const sizes = tall ? [24, 21, 18.5, 16.5] : [34, 29, 25, 21, 18.5];
  for (const px of sizes.slice(Math.min(text > 300 ? 3 : text > 200 ? 2 : text > 110 ? 1 : 0, sizes.length - 1))) {
    head.style.setProperty('--head', px + 'px');
    if (long() <= inside) break;
  }
  if (head.offsetHeight > inside * .4) head.style.maxHeight = Math.max(84, Math.round(inside * .4)) + 'px';
  if (!tall && list) { // each answer at the height of the member it came from, as far as there is room
    const pitch = parseFloat(stage.style.getPropertyValue('--pitch')) || 52, count = list.childElementCount || 1;
    room(Math.max(52, Math.min(pitch, 52 + Math.floor((inside - long()) / count))));
    const rests = inside - long(), middle = placeOf(list) + list.offsetHeight / 2 - placeOf(say);
    say.style.paddingTop = Math.max(0, Math.min(rests, Math.round(say.clientHeight / 2 - middle))) + 'px';
  } else if (!tall) say.style.paddingTop = Math.max(0, Math.round((inside - long()) / 2)) + 'px';
  pane.style.flex = '';
  folds.forEach((f) => { f.style.display = ''; });
}
/** The question is really on its way: the line opens from where it stood. */
function openLine(old) {
  if (restsNow() || !old?.width) return;
  const nav = flowEl('flowPath'), head = flowEl('flowHead'), now = head.getBoundingClientRect(), out = 'cubic-bezier(.23,1,.32,1)';
  head.animate([{ transform: 'translateY(' + (old.top - now.top) + 'px)' }, { transform: 'none' }], { duration: 460, easing: out });
  [...flowEl('flowPane').querySelectorAll('.live-now,.live-row')].forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 140 + i * 55, easing: out, fill: 'backwards' }));
  const until = performance.now() + 520, along = () => { if (!flow.on || !flow.now) return; drawThreads(flow.now); if (performance.now() < until) requestAnimationFrame(along); else nav.classList.remove('opens'); };
  requestAnimationFrame(along);
}
`;
