/**
 * What the members found, in color: one band for everyone behind the step, and one for each member who would do something else, saw
 * something alone or has a doubt. Each fact stands here once, with who said it and why, and a band leads to that member.
 * String.raw: no backticks or dollar-braces.
 */
export const BANDS_CSS = String.raw`
#flowBands{display:flex;flex-direction:column;gap:6px;max-width:640px;max-height:min(330px,42vh)}
#flowBands.short{max-height:96px}
#flow:not([data-mode="answer"]) #flowBands,#flow.tweaking #flowBands{display:none}
#flowBands.opens{overflow:visible;-webkit-mask:none;mask:none}
#flowBands .flow-band{--of:var(--muted);flex:none;box-sizing:border-box;width:100%;border-radius:11px;background:color-mix(in srgb,var(--of) 15%,transparent);color:var(--ink);font-size:14.5px;line-height:20px;transition:background-color .16s}
#flowBands .flow-band:is(.open,:hover,:focus-within){background:color-mix(in srgb,var(--of) 24%,transparent)}
#flowBands .band-top{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:0 10px;align-items:baseline;box-sizing:border-box;width:100%;padding:9px 14px;border:0;border-radius:11px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
#flowBands .band-top>i{color:var(--of);font-style:normal;font-weight:700}
#flowBands b{font-weight:600}
#flowBands .band-top span span{display:block;opacity:.86;text-wrap:pretty}
#flowBands .flow-band.open:not(.keeps) .band-top span span{display:none}
#flowBands .band-top::after{content:'\2192';color:var(--of);opacity:.8}
#flowBands .band-top[aria-expanded]::after{content:'';align-self:center;width:6px;height:6px;margin-right:3px;border-right:1.6px solid;border-bottom:1.6px solid;transform:translateY(-2px) rotate(45deg);transition:transform .2s cubic-bezier(.23,1,.32,1)}
#flowBands .band-top[aria-expanded="true"]::after{transform:translateY(2px) rotate(225deg)}
#flowBands .band-top:disabled{cursor:default}
#flowBands .band-top:disabled::after{content:''}
#flowBands .band-fold{box-sizing:border-box;padding:0 14px 11px;overflow:hidden auto;overscroll-behavior:contain}
#flowBands .band-fold[hidden]{display:none}
#flowBands .band-fold p{margin:0 0 6px;text-wrap:pretty}
#flowBands .band-fold .muted{color:var(--muted);font-size:13px;line-height:18px}
#flowBands .band-by{display:grid;grid-template-columns:26px minmax(0,1fr);gap:0 8px;padding:5px 0}
#flowBands .band-by svg{width:26px;height:26px;margin-top:-2px}
#flowBands .band-by p{margin:0}
#flowBands .said-go{margin-top:2px}
#flowBands .flow-band[data-tone="agrees"]{--of:var(--green)}
#flowBands .flow-band[data-tone="against"]{--of:var(--rose)}
#flowBands .flow-band:is([data-tone="found"],[data-tone="partly"]){--of:var(--amber)}
#flowBands .flow-band[data-tone="new"]{--of:var(--accent)}
#flowBands .flow-band[data-tone="doubt"]:not(.open){background:none}
#flowBands .flow-band[data-tone="doubt"] .band-top{padding-block:3px;font-size:13.5px}
#flowBands .flow-band[data-tone="doubt"] .band-top span span{display:inline}
#flowBands .flow-band[data-tone="doubt"].open .band-top{padding-top:9px}
#flow.tall #flowBands :is(.band-top,.band-fold){padding-inline:12px;font-size:13.5px;line-height:18px}
#flow.tall #flowBands .band-top{padding-block:7px}
@container flowbox (max-width:300px){#flow.tall[data-mode="answer"] #flowDo{gap:6px}#flow.tall[data-mode="answer"] #flowDo .btn{padding-inline:9px;font-size:13px}}
#flow.tall #flowBands.short:not(.opens){max-height:72px}
#flow.tall #flowBands.opens .flow-band.open~.flow-band{display:none} /* what stands above it does not move */
#flow.brief #flowBands .band-top{padding-block:4px}
#flow.brief #flowBands .band-top span span,#flow.brief #flowBands .flow-band[data-tone="doubt"]:not(.open){display:none}
.one-screen #folderList button.more-row{min-height:38px;font-size:14px}
`;

export const BANDS_JS = String.raw`
/* ---- What the members found, in color ---- */
const COUNTS = { agrees: '\u25cf', partly: '\u2248', against: '\u2715', found: '!', new: '+', doubt: '' };
const reasonOf = (a, most = 24) => inRoom(cleanPoint(madeCase(a) || a?.parsed?.verdict), most);
/** One line for each thing somebody may want to know before a yes. Nothing is judged here: it is all in what the members said. */
function bandsOf(r) {
  if (!r || r.work || r.fromLead) return [];
  const at = answersAtSeats(r), all = at.map((a, i) => (a && !a.failed ? { a, i, name: memberName({ seat: a.name }), tone: verdictOf(a, r)?.tone } : null)).filter(Boolean);
  if (!all.length) return [];
  const away = all.filter((x) => x.tone === 'against'), back = all.filter((x) => x.tone !== 'against'), plain = (t) => cleanPoint(t).trim().toLowerCase().replace(/[\s.]+$/, '');
  const same = back.find((x) => plain(x.a.parsed?.recommended_action) === plain(r.agreedStep || r.doFirst) && reasonOf(x.a)) || back.find((x) => reasonOf(x.a)), why = same && reasonOf(same.a);
  const sure = ['agrees', 'partly'].includes(back[0]?.tone), rows = [{ tone: sure ? 'agrees' : 'said', by: back.map((x) => x.i), says: howSure(r.decisionBrief?.certainty || {}, r), text: why ? (all.length > 1 ? same.name + ': ' : '') + why : '', fold: () => foldAll(r, back) }];
  for (const x of away) {
    const step = inRoom(cleanPoint(x.a.parsed?.recommended_action), 24), because = reasonOf(x.a);
    rows.push({ tone: 'against', by: [x.i], says: x.name + ' would do something else', text: [step && step.replace(/[.\s]*$/, '.'), because].filter(Boolean).join(' '), fold: () => foldOne(r, x) });
  }
  for (const x of back.filter((x) => x.tone === 'partly')) rows.push({ tone: 'partly', by: [x.i], says: x.name + ' agrees, with a difference', text: inRoom(cleanPoint(clashesOf(x.a, r)[0]?.stance), 24), keeps: true, fold: () => foldOne(r, x) });
  for (const x of all) {
    const find = findAt(x.a, r);
    if (!find.n) continue;
    rows.push({ tone: find.looks ? 'said' : 'found', by: [x.i], says: 'Only ' + x.name + ' saw this' + (find.n > 1 ? ', and ' + (find.n - 1) + ' more' : ''), text: inRoom(cleanPoint(find.best?.point), 26) + (find.looks ? ' It is being looked up.' : ''), keeps: true, fold: () => foldFind(r, x, find.best) });
  }
  const no = r.decisionBrief?.caseAgainst, by = no?.point && at.findIndex((a) => a?.name === no.reviewer);
  if (no?.point && !away.some((x) => x.a.name === no.reviewer)) rows.push({ tone: 'doubt', by: by >= 0 ? [by] : [], says: 'What could be wrong', text: (no.reviewer ? memberName({ seat: no.reviewer }) + ': ' : '') + inRoom(cleanPoint(no.point), 24), keeps: true, fold: by >= 0 ? () => foldOne(r, all.find((x) => x.i === by) || { a: at[by], i: by, name: memberName({ seat: no.reviewer }) }, no.point) : null, go: by >= 0 ? null : () => openStage('answers') });
  else if (!no?.point && !away.length && all.length > 1) rows.push({ tone: 'doubt', by: [], says: 'What could be wrong', text: 'No member said.' }); // agreement is not proof
  const came = broughtIn(r);
  if (came) rows.push({ tone: 'new', by: [], says: came.name + (joining.run === r.runId ? ' is answering' : ' has not seen this question'), text: joining.run === r.runId ? 'It gets the same question, without what the others said.' : 'Ask it too. It does not see what the others said. ' + came.pays, go: joining.run === r.runId ? null : () => askAlso(r, came) });
  return rows;
}
/* ---- A band unfolds right where it stands, with the thread of whoever said it running into it. Nothing else on the page moves away ---- */
const foldText = (words, look = '', label = '') => { const p = el('p', look); if (label) p.append(el('b', '', label + ': ')); p.append(words); return p; };
const foldGo = (...list) => { const row = el('div', 'said-go'); row.append(...list.filter(Array.isArray).map(([label, go, , why = '']) => { const b = el('button', 'btn ghost', label); b.type = 'button'; b.title = why; b.onclick = () => go(b); return b; })); return row; };
/** What one member said, short: what it would do, why, and what it did not look at. What stands in the band already is left out. */
function foldOne(r, x, said = '') {
  const p = x.a.parsed || {}, way = cleanPoint(p.recommended_action).trim(), why = inRoom(cleanPoint(madeCase(x.a) || p.verdict)), other = inRoom(cleanPoint(p.case_against)), open = restsOn(x.a).filter((o) => !o.seen);
  return [x.tone === 'against' && way && foldText(inRoom(way, 45), '', 'Would do'), why && why !== said && foldText(why, '', 'Why'), other && other !== inRoom(cleanPoint(said)) && foldText(other, 'muted', 'What speaks against that'),
    open.length && foldText(open.slice(0, 2).map((o) => o.what).join(' '), 'muted', 'Not checked'),
    foldGo(x.tone === 'against' && way && ['Chase this', () => chaseWay(way), '', CHASE_SAYS], ['Ask only ' + x.name, () => { state.tablePlayback = false; askOnly(x.a.name, p.recommended_action || p.verdict); }], ['All it said', () => readSeat(x.a.name)])].filter(Boolean);
}
/** Everyone behind the step, each with its own reason and its own thread. */
function foldAll(r, back) {
  const plain = (t) => cleanPoint(t).trim().toLowerCase().replace(/[\s.]+$/, ''), step = plain(r.agreedStep || r.doFirst);
  return [...back.map((x) => {
    const row = el('div', 'band-by'), words = el('div'), way = cleanPoint(x.a.parsed?.recommended_action).trim();
    row.dataset.by = x.i;
    row.innerHTML = memberFace(seatsOf(r)[x.i].provider, '', '', 1);
    words.append(foldText(reasonOf(x.a, 45) || 'It gave no reason.', '', x.name), ...(way && plain(way) !== step ? [foldText(inRoom(way, 26), 'muted', 'In its words')] : []));
    row.append(words);
    return row;
  }), foldGo(['All answers', () => openStage('answers')])];
}
function foldFind(r, x, o) {
  const seen = findSeen(o, r)[2];
  return [seen && foldText(seen, 'muted'), foldGo(...findButtons(r, o).filter((b) => b[0] !== 'More'), ['All it said', () => readSeat(x.a.name)])].filter(Boolean);
}
const unfolded = { id: '', pinned: false, wait: 0, next: '', max: '', at: null };
const bandRow = (id) => [...flowEl('flowBands').children].find((n) => n.dataset.id === id);
/** It opens downwards from where it stands, so what someone points at never moves away. Only without room under it does the page make some, and the buttons stay in sight. */
function unfold(id, { pin = false, still = false } = {}) {
  if (!still) { clearTimeout(unfolded.wait); unfolded.next = ''; } // drawing the page again never takes back what someone points at
  const box = flowEl('flowBands'), say = flowEl('flowSay'), doing = flowEl('flowDo'), row = id ? bandRow(id) : null, was = unfolded.id;
  if (id && !row?.unfolds) return;
  unfolded.pinned = Boolean(id && (pin || (unfolded.pinned && id === was)));
  if (id === was && !still) return;
  const top = (n) => n.getBoundingClientRect().top, moves = [...say.children, ...box.children].filter((n) => n !== box && n.offsetHeight), from = moves.map(top);
  if (!was) unfolded.max = box.style.maxHeight;
  const kept = id && was && !still ? box.offsetHeight : 0; // from one band to the next, the buttons do not jump back in between
  box.style.minHeight = '';
  unfolded.id = id;
  for (const n of box.children) {
    const open = n === row, fold = n.lastChild;
    if (!n.unfolds) continue;
    n.classList.toggle('open', open);
    n.firstChild.setAttribute('aria-expanded', String(open));
    fold.hidden = !open;
    fold.style.maxHeight = '';
    if (open && !fold.childElementCount) fold.append(...n.unfolds());
  }
  box.classList.remove('opens');
  say.style.translate = '';
  box.style.maxHeight = unfolded.max;
  if (row) {
    for (const n of box.children) if (n !== row && n.unfolds) n.lastChild.hidden = true;
    row.lastChild.hidden = true;
    row.classList.remove('open');
    const rests = top(row), zoom = say.currentCSSZoom || 1; // where it stands with everything folded
    row.lastChild.hidden = false;
    row.classList.add('open');
    box.classList.add('opens');
    box.style.maxHeight = 'none';
    const tall = flowEl('flow').classList.contains('tall'), roof = document.querySelector('header.topbar').getBoundingClientRect().bottom + 10, floor = innerHeight - (tall ? 8 : 14), fold = row.lastChild;
    if (kept > box.offsetHeight) box.style.minHeight = kept + 'px';
    const stay = () => rests - top(row), slides = (parseFloat(getComputedStyle(doing).translate?.split(' ')[1]) || 0) * zoom, past = (up) => doing.getBoundingClientRect().bottom - slides + up - floor, least = tall ? 64 : 132;
    for (let turn = 0; turn < 3 && past(stay()) > 0 && fold.offsetHeight > least; turn++) { // too long for the window: it scrolls in its own place
      box.style.minHeight = '';
      fold.style.maxHeight = Math.max(least, fold.offsetHeight - past(stay()) / zoom) + 'px';
    }
    let up = stay();
    if (!tall && past(up) > 0) up = Math.max(up - past(up), Math.min(up, roof - Math.min(...moves.map((n) => (n.offsetHeight ? top(n) : Infinity)))));
    say.style.translate = '0 ' + up / zoom + 'px';
  }
  flow.said = row || null;
  lightThread();
  if (still || restsNow()) return;
  moves.forEach((n, i) => { const by = from[i] - top(n); if (n.offsetHeight && Math.abs(by) > .5) n.animate([{ translate: '0 ' + by + 'px' }, { translate: '0 0' }], { duration: 230, easing: 'cubic-bezier(.23,1,.32,1)' }); });
  row?.lastChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
}
const unfoldSoon = (id, after = 140) => {
  if (id === unfolded.next && id) return;
  clearTimeout(unfolded.wait);
  unfolded.next = '';
  if (id === unfolded.id || unfolded.pinned) return;
  unfolded.next = id;
  unfolded.wait = setTimeout(() => { unfold(id); unfolded.at = null; }, after);
};
/** A page that moved under a mouse that lies still means nothing. Only a mouse that really moves points at something. */
function reallyMoved(e) {
  const at = [e.screenX, e.screenY], was = unfolded.at;
  if (!was) { unfolded.at = at; return !unfolded.id && Boolean(e.movementX || e.movementY); } // one quick move that ends here counts too
  if (Math.abs(at[0] - was[0]) + Math.abs(at[1] - was[1]) < (unfolded.id ? 10 : 1)) return false;
  unfolded.at = at;
  return true;
}
/** The band that says the most about one member: what only it has to say comes before what it shares. */
function bandOf(i) {
  const rows = [...flowEl('flowBands').children].filter((n) => n.unfolds && (n.dataset.by || '').split(',').includes(String(i)));
  return (rows.find((n) => n.dataset.by === String(i)) || rows[0])?.dataset.id || '';
}
/** Sizes are taken with every band folded, so an open one never makes the headline smaller. */
function withFolded(work) {
  const id = unfolded.id, pin = unfolded.pinned;
  if (id) unfold('', { still: true });
  work();
  if (id && flow.mode === 'answer' && bandRow(id)) unfold(id, { pin, still: true });
}
function drawBands(mode) {
  const box = flowEl('flowBands'), rows = mode === 'answer' ? bandsOf(state.review) : [], key = JSON.stringify([state.review?.runId, rows.map((b) => [b.tone, b.by, b.says, b.text, Boolean(b.go)])]);
  if (box.dataset.shown === key) return;
  if (!rows.length || box.dataset.run !== state.review?.runId) unfold('', { still: true });
  box.dataset.shown = key;
  box.dataset.run = state.review?.runId || '';
  box.replaceChildren(...rows.map((b) => {
    const row = el('div', 'flow-band' + (b.keeps ? ' keeps' : '')), press = el('button', 'band-top'), words = el('span');
    press.type = 'button';
    row.dataset.tone = b.tone;
    row.dataset.id = b.tone + b.by.join();
    if (b.by.length) row.dataset.by = b.by.join(); // its threads light up
    words.append(el('b', '', b.says + (b.tone === 'doubt' ? ': ' : '')), ...(b.text ? [el('span', '', b.text)] : []));
    press.append(el('i', '', COUNTS[b.tone] || ''), words);
    row.append(press);
    press.disabled = !b.go && !b.fold;
    press.onclick = b.go || null;
    if (b.fold) {
      const fold = el('div', 'band-fold');
      fold.hidden = true;
      row.append(fold);
      row.unfolds = b.fold;
      press.setAttribute('aria-expanded', 'false');
      press.onclick = () => (unfolded.id === row.dataset.id && unfolded.pinned ? unfold('') : unfold(row.dataset.id, { pin: true }));
    }
    return row;
  }));
}
function setUpBands() {
  const box = flowEl('flowBands'), seats = flowEl('flowSeats'), mouse = (e) => e.pointerType === 'mouse' && !e.buttons;
  box.addEventListener('pointermove', (e) => { if (!mouse(e) || !reallyMoved(e)) return; const row = e.target.closest('.flow-band'); if (row?.unfolds) unfoldSoon(row.dataset.id); });
  box.addEventListener('focusin', (e) => { if (e.target.matches('.band-top:focus-visible')) unfold(e.target.parentElement.dataset.id); });
  seats.addEventListener('pointerover', (e) => { const i = [...seats.children].indexOf(e.target.closest?.('.flow-seat:not(.free)')); if (mouse(e) && flow.mode === 'answer' && i >= 0) { const id = bandOf(i); if (id) unfoldSoon(id, 200); } });
  // On the way to the buttons nothing folds away, or they would move just when somebody wants to press one
  for (const part of [flowEl('flowSay'), seats]) part.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') unfoldSoon('', 180); });
  growsOutOf(folderList, () => listFrom?.spot);
  document.addEventListener('click', (e) => { if (unfolded.id && unfolded.pinned && !box.contains(e.target) && document.contains(e.target)) unfold(''); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && unfolded.id && !document.querySelector('dialog[open]')) unfold(''); });
}
/* ---- Another member, or another model, for a question that was answered already ---- */
const joining = { run: '', seat: null };
const seatKeyOf = (s) => [s.provider, s.model || '', s.roleLens || ''].join('|');
function broughtIn(r) {
  if (joining.seat?.run !== r.runId || !standaloneCfg) return null;
  const seat = (state.seats || []).find((s) => seatKeyOf(s) === joining.seat.key);
  if (!seat) return null;
  const { providerLabel, modelLabel } = formatChairLabels(seat), pays = paidBy(seat);
  return { seat, name: providerLabel === 'Claude' && modelLabel ? 'Claude ' + modelLabel : providerLabel, pays: pays === 'plan' ? 'Covered by your plan.' : 'This may cost money.' };
}
/** The member window, right from an answer. Whoever is new at the table can then get the same question. */
function bringIn(i = state.seats.length) {
  const r = state.review, had = new Set(state.seats.map(seatKeyOf));
  chooseChair(Math.min(i, state.seats.length));
  [...document.querySelectorAll('dialog.member-picker')].at(-1)?.addEventListener('close', () => {
    const came = state.seats.find((s) => !had.has(seatKeyOf(s)));
    if (!came || state.review?.runId !== r.runId) return;
    joining.seat = { run: r.runId, key: seatKeyOf(came) };
    openStage('next');
  });
}
const canBringIn = (r) => Boolean(standaloneCfg && r && !r.work && !r.fromLead && r.influencedRound !== 2);
async function askAlso(r, came) {
  if (joining.run) return;
  joining.run = r.runId;
  renderAll();
  const { provider, model, roleLens, reasoningEffort } = came.seat;
  const res = await callMcpTool('council_ask_again', { run_id: r.runId, join: { provider, model, roleLens, reasoningEffort }, session_id: sessionForFolder(currentFolder()) }), out = res.result?.structuredContent || {};
  joining.run = '';
  const here = state.review?.runId === r.runId;
  if (!res.ok) setToast(res.error || came.name + ' could not be asked. Your answer has not changed.');
  else if (out.notKept || out.changed) setToast(out.changed ? 'The project has changed since this answer, so everyone needs to see it again.' : 'Council no longer has all that was sent for this one, so ' + came.name + ' cannot be asked alone.');
  else if (out.miss) setToast(came.name + ' could not answer. Your answer has not changed.');
  else if (out.notCompared) setToast(came.name + ' answered, but the answers could not be compared. Your answer has not changed.');
  else {
    joining.seat = null;
    if (here) {
      const seen = [state.view, state.tablePlayback];
      applyStructuredPayload(out);
      Object.assign(state, { view: 'start', tablePlayback: true, saidBy: null, objective: seen[1] ? state.objective : '' });
      Object.assign(flow, { behind: '', stage: null });
    }
    setToast(came.name + ' has answered' + (here ? ', and all answers were compared again.' : '. The new answer is in your work.'));
    if (typeof refreshLeft === 'function') refreshLeft();
  }
  renderAll();
}
/* ---- Everything that is not the next step, behind one button ---- */
function moreRows(r) {
  if (flow.mode === 'behind' && r.work && flow.journey && stageOpen(r) !== 'answers' && !readsOf(r)) return stageMore(r);
  const words = () => String(extractReviewDeliverable(r) || r.doFirst || '').trim(), byHand = inEditor && !hostCapabilities?.message;
  return [
    canTweak(r) && ['Tweak it', () => { flow.tweak = { run: r.runId, text: r.doFirst }; openStage('next'); }],
    ['Ask a follow-up', flowDid('playbackFollowUpBtn')],
    canBringIn(r) && state.seats.length < 7 && ['Bring in another member', () => bringIn()],
    r.agreedStep && canTweak(r) && ['Put theirs back', () => keepTweak(r, '')],
    byHand || ['Copy the step', () => copyReviewText(words()).then(() => setToast('Copied.'))],
    standaloneCfg && ['Save as\u2026', (b) => saveSession(b, r.runId)],
    [state.details ? 'Hide the details' : 'Details', () => { if (!state.details && flow.mode !== 'answer') openStage('next'); showDetails(!state.details); }],
  ].filter(Array.isArray);
}
function openMore(b, peek = false) {
  openList(b, () => {
    folderList.setAttribute('aria-label', 'More');
    folderList.replaceChildren(...moreRows(state.review).map(([label, go]) => {
      const row = el('button', 'more-row', label);
      row.type = 'button';
      row.onclick = () => { folderList.hidePopover(); go(b); };
      return row;
    }));
  }, peek);
  // Without room under it, it opens beside the button, so what they found stays in sight
  const at = b.getBoundingClientRect(), zoom = b.currentCSSZoom || 1, w = folderList.offsetWidth * zoom, h = folderList.offsetHeight * zoom;
  if (folderList.matches(':popover-open') && at.bottom + 6 + h > innerHeight - 8 && at.right + 8 + w < innerWidth) Object.assign(folderList.style, { left: (at.right + 8) / zoom + 'px', top: Math.max(8, innerHeight - h - 8) / zoom + 'px' });
}
`;
