/**
 * What each member made of the answer, on its own seat, and how the next step was put together.
 *
 * - A seat settles into one color once the answers are compared: green when it backs the step, green with an amber part when it does
 *   but differs on a point, red when it would do something else. The word stands beside it, so nobody has to know the colors.
 * - A small number on a badge says how many things only that member saw.
 * - Beside the answer stands where the step came from: which member each part is from, what was left out, and the small touches,
 *   which nobody votes on (see put-together.mjs). Press a seat and its own answer stands there instead.
 *
 * It all comes from the saved answer. Nothing here asks an AI anything. String.raw: no backticks or dollar-braces.
 */
export const SEAT_VERDICTS_CSS = String.raw`
/* ---- What each member made of the answer ---- */
.chair-stance.against{color:var(--rose);background:color-mix(in srgb,var(--rose) 14%,transparent);border:1px solid color-mix(in srgb,var(--rose) 45%,transparent)}
.chair-stance.partly{color:var(--amber);background:color-mix(in srgb,var(--amber) 14%,transparent);border:1px solid color-mix(in srgb,var(--amber) 42%,transparent)}
.chair-stance:is(.silent,.said){color:var(--muted);background:none;border:1px solid var(--line)}
.one-screen .chair-stance{font-size:11px;padding:1px 8px;white-space:normal}
.one-screen [data-verdict]{--verdict:color-mix(in srgb,var(--green) 60%,#2fb574)}
.one-screen [data-verdict="against"]{--verdict:color-mix(in srgb,var(--rose) 60%,#e5484d)}
.one-screen .verdict-ring{position:absolute;inset:0;width:100%;height:100%;margin:0;overflow:visible;pointer-events:none;transform:rotate(-90deg)}
.one-screen .verdict-ring circle{fill:none;stroke:var(--verdict);stroke-width:3;stroke-linecap:round;stroke-dasharray:100;animation:verdictSettle .7s cubic-bezier(.22,1,.36,1) both;animation-delay:var(--settle,0ms)}
.one-screen .verdict-ring circle+circle{stroke:color-mix(in srgb,var(--amber) 60%,#e3a72f);stroke-dasharray:24 76;stroke-linecap:butt;transform:rotate(-43deg);transform-origin:36px 36px}
.one-screen [data-verdict]:not([data-verdict="partly"]) .verdict-ring circle+circle{display:none}
.one-screen [data-verdict]:is([data-verdict="silent"],[data-verdict="said"]) .verdict-ring{display:none}
.one-screen [data-verdict] .orb>g{display:none}
.one-screen .table-chair[aria-pressed="true"] .verdict-ring circle{stroke-width:5}
/* On a phone the badge stands beside the name, and small */
.one-screen [data-verdict]>.chair-face{position:relative}
.one-screen .table-slot:not(.on-rim) .verdict-ring circle{stroke-width:7}
.one-screen .table-slot:not(.on-rim) .alone-mark{top:-7px;right:-9px;min-width:15px;height:15px;padding:0 3px;font-size:9px}
.one-screen .table-slot:not(.on-rim) .table-chair[aria-pressed="true"]{border-color:var(--verdict)}
.one-screen .alone-mark{position:absolute;top:2%;right:2%;display:grid;place-items:center;box-sizing:border-box;min-width:19px;height:19px;padding:0 5px;border:1px solid var(--card);border-radius:999px;background:var(--ink);color:var(--card);font-size:11px;font-weight:700;line-height:1}
.one-screen #viewStart .on-rim[data-side="lead"] [data-verdict] .orb-words{margin-bottom:9px}
@keyframes verdictSettle{from{stroke-dashoffset:100;opacity:0}30%{opacity:1}to{stroke-dashoffset:0;opacity:1}}
.one-screen.calm-mode .verdict-ring circle{animation:none}
@media (prefers-reduced-motion:reduce){.one-screen .verdict-ring circle{animation:none}}

/* The answer on the left, what stands behind it on the right */
.one-screen .playback-body{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 20px;min-height:0;height:min(268px,34dvh)}
.one-screen .playback-body .playback-action{max-height:none;height:100%;box-sizing:border-box}
.one-screen #saidPane{box-sizing:border-box;min-width:0;height:100%;padding:0 2px 6px 18px;border-left:1px solid var(--line);font-size:13px;line-height:1.45}
.one-screen #saidPane h3{margin:0;font-size:13px;font-weight:650;color:var(--ink)}
.one-screen #saidPane h4{margin:13px 0 3px;font-size:12px;font-weight:600;color:var(--muted)}
.one-screen #saidPane p{margin:0;color:var(--ink)}
.one-screen .said-head{display:flex;align-items:center;gap:9px;min-height:30px}
.one-screen .said-head>svg{flex:none;width:36px;height:36px;margin:-3px}
.one-screen .said-head>span:not(.chair-stance){flex:1;min-width:0}
.one-screen .said-head small{display:block;color:var(--muted);font-size:12px}
.one-screen .said-head .btn{flex:none;padding:3px 10px;font-size:12px}
.one-screen .said-line{padding:6px 0}
.one-screen .said-line+.said-line{border-top:1px solid color-mix(in srgb,var(--line) 60%,transparent)}
.one-screen .said-by{display:flex;flex-wrap:wrap;align-items:center;gap:1px 12px;margin-top:2px}
.one-screen .said-by .btn{margin-left:auto;padding:2px 9px;font-size:12px}
.one-screen .said-line small{display:inline-flex;align-items:center;gap:4px;color:var(--muted);font-size:12px}
.one-screen .said-line small svg{flex:none;width:23px;height:23px;margin:-2px 0 -2px -4px}
.one-screen .said-line small.odd{color:var(--amber)}
.one-screen .said-case .said-by{margin:0 0 3px}
.one-screen :is(.said-case,.said-head)[data-tone]{--of:var(--muted);margin:0 0 7px;padding:10px 14px;border:0!important;border-radius:11px;background:color-mix(in srgb,var(--of) 13%,transparent)}
.one-screen :is(.said-case,.said-head):is([data-tone="agrees"],[data-tone="partly"]){--of:var(--green)}
.one-screen :is(.said-case,.said-head)[data-tone="against"]{--of:var(--rose)}
.one-screen .said-why{margin-top:4px!important;color:var(--muted)}
.one-screen .said-go{display:flex;gap:4px 18px;margin-top:6px}
.one-screen .said-go .btn{min-height:24px;padding:1px 0;border:0;background:none;color:var(--ink);font-size:13px;font-weight:600}
.one-screen .said-go .btn:hover{color:var(--accent)}
.one-screen .said-case .said-by small{color:var(--ink);font-weight:600}
.one-screen .said-other{margin:7px 0 2px!important;padding-left:12px;border-left:2px solid var(--line);color:var(--muted)!important}
.one-screen .said-other b{color:var(--ink);font-weight:600}
.one-screen .said-foot{margin-top:12px!important;padding-top:8px;border-top:1px solid var(--line);color:var(--muted)!important;font-size:12px}
.one-screen :is(#playbackNextBtn,#playbackAskSeatBtn,#playbackVoiceNote){display:none}
.one-screen #saidBtn{display:none}
/* No room for two beside each other: one at a time, and a button between them */
@media(max-width:760px){
.one-screen .playback-body{grid-template-columns:minmax(0,1fr);height:min(206px,28dvh)}
.one-screen .playback-body:not(.aside) #saidPane,.one-screen .playback-body.aside .playback-action{display:none}
.one-screen #saidPane{padding-left:0;border-left:0}
.one-screen #saidBtn{display:inline-flex}
}
.one-screen #tablePlaybackCard.is-wide .playback-body{flex:0 1 560px;height:auto;gap:0 34px}
.one-screen #tablePlaybackCard.is-wide #saidPane{padding-left:32px;font-size:15px}
`;

export const SEAT_VERDICTS_JS = String.raw`
// ---- What each member made of the answer ----
const VERDICT_LIGHT = { agrees: '#2fb574', partly: '#2fb574', against: '#e5484d' };
/** Everyone who was asked, also someone who has left the table since. */
function everyoneAsked(r) {
  return [
    ...(r?.rawSeats || []).map((a) => ({ name: a.provider || a.id, id: a.id, place: a.id, model: a.model, answeredBy: a.answeredBy, service: a.service, lens: a.roleLens, parsed: a.parsed || {} })),
    ...(r?.failures || []).map((f) => ({ name: f.seatLabel || f.label || f.provider || f.id, id: f.id || f.seatKey, place: f.seatKey, model: f.model, lens: f.roleLens, parsed: {}, failed: f })),
  ];
}
/**
 * Which answer came from which seat. Two members can be from the same AI, seats can be moved, and someone can sit there who was not asked.
 * So: the same AI with the same model and job first, then the same model. Several can have the very same model: then the seat it was
 * asked at decides, never who was first to answer.
 */
function answersAtSeats(r = state.review, seats = seatsOf(r)) {
  const first = (text) => String(text || '').toLowerCase().split(/[ #(:-]/)[0];
  const model = (text) => { const said = String(text || '').toLowerCase().split(/[:/]/).pop().replaceAll('.', '-'); return /-cli$|^$/.test(said) ? '' : said; };
  const left = everyoneAsked(r);
  const sameAi = (a, s) => [first(a.name), first(a.id)].includes(first(s.provider));
  const known = (a, s) => model(a.model) && model(s.model);
  const sameModel = (a, s) => known(a, s) && (model(a.model).startsWith(model(s.model)) || model(s.model).startsWith(model(a.model)));
  const sameJob = (a, s) => (a.lens || 'neutral') === (s.roleLens || 'neutral');
  const sameSeat = (a, s) => Boolean(a.place && s.id) && (a.place === s.id || String(a.place).startsWith(s.id + '-')), sameTurn = (a, s) => Number(String(a.place || '').match(/-(\d+)$/)?.[1]) === seats.indexOf(s) + 1;
  const out = seats.map(() => null);
  for (const [like, fits] of [sameModel, (a, s) => !known(a, s)].flatMap((like) => [sameJob, () => true].map((fits) => [like, fits])).flatMap(([like, fits]) => [sameSeat, sameTurn, () => true].map((at) => [(a, s) => like(a, s) && at(a, s), fits]))) {
    seats.forEach((s, i) => {
      const at = out[i] ? -1 : left.findIndex((a) => sameAi(a, s) && like(a, s) && fits(a, s));
      if (at >= 0) out[i] = left.splice(at, 1)[0];
    });
  }
  return out;
}
/**
 * The members beside an answer: the ones who sit there now when they gave it, and otherwise the ones who did. An answer from
 * before never stands next to someone who had no part in it. From the top they stand in the order of their names.
 */
function seatsOf(r) {
  const now = state.seats || [], all = everyoneAsked(r);
  const here = answersAtSeats(r, now);
  if (here.filter(Boolean).length === all.length) return r?.fromLead && r.work ? partOfLeadWork(r, now, here) : now;
  const known = (text) => { const ai = String(text || '').toLowerCase().split(/[ #(:/-]/)[0]; return ['claude', 'codex', 'gemini', 'grok', 'openrouter', 'cursor', 'custom'].includes(ai) ? ai : ''; };
  const own = all.sort((a, b) => String(a.name).localeCompare(String(b.name))).map((a) => ({ provider: known(a.id) || known(a.name) || String(a.name).toLowerCase(), model: a.model || '', roleLens: a.lens || 'neutral', ...(a.place ? { id: a.place } : {}), then: true }));
  // The first one has the middle row, and the others come in turn above and below it
  const rows = own.map((_, i) => i), fromTop = [...rows.filter((i) => i % 2).reverse(), ...rows.filter((i) => i % 2 === 0)], seats = [];
  fromTop.forEach((i, n) => { seats[i] = own[n]; });
  return seats;
}
/** "Codex #3" when more than one of them answered, as in the words beside it. */
const numbered = (a) => String(a?.name || '').match(/ #\d+/)?.[0] || '';
/** Where one member stands on the step. Someone who was only silent about it does not disagree, and without a comparison nobody agrees either. */
function verdictOf(a, r = state.review) {
  if (!a) return null;
  if (a.failed) return { tone: 'silent', words: say('⚠ Silent') };
  const brief = r.decisionBrief || {};
  if (['not_compared', 'single'].includes(brief.comparison) || (r.rawSeats || []).length < 2) return { tone: 'said', words: '● Answered' };
  const differs = clashesOf(a, r).length > 0;
  if (brief.againstStep ? brief.againstStep.includes(a.name) : differs) return { tone: 'against', words: say('⚡ Objects') };
  if (differs) return { tone: 'partly', words: '≈ Mostly agrees' };
  const backs = brief.againstStep || (r.agree || []).some((x) => (x.reviewers || []).includes(a.name));
  return backs ? { tone: 'agrees', words: '● Agrees' } : { tone: 'said', words: '● Answered' };
}
const clashesOf = (a, r) => (r.conflicts || []).flatMap((c) => (c.positions || []).filter((p) => p.reviewer === a.name && p.stance).slice(0, 1).map((p) => ({ topic: c.topic, stance: p.stance })));
const onlyBy = (a, r) => (r.onlyOne || []).filter((o) => o.reviewer === a.name && !o.putBack); // put back by Council: others may have said it too
const aloneWords = (n) => n + (n === 1 ? ' thing' : ' things') + ' the others did not';
const settling = { run: '', since: 0 };
/** Marks one seat. The seats are drawn again often, so the ring goes on from where the clock says it is. */
function markVerdict(btn, i, at, r = state.review) {
  const a = at[i], v = verdictOf(a, r);
  if (!v) return null;
  if (settling.run !== r.runId) Object.assign(settling, { run: r.runId, since: Date.now() });
  btn.dataset.verdict = v.tone;
  btn.style.setProperty('--settle', 150 + i * 120 - (Date.now() - settling.since) + 'ms');
  const face = standaloneCfg && btn.querySelector('.chair-face');
  if (face) face.insertAdjacentHTML('beforeend', '<svg class="verdict-ring" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="30.5" pathLength="100"/><circle cx="36" cy="36" r="30.5" pathLength="100"/></svg>');
  const alone = onlyBy(a, r).length;
  if (alone && face) face.append(Object.assign(document.createElement('span'), { className: 'alone-mark', textContent: '+' + alone, title: 'Saw ' + aloneWords(alone) }));
  const words = document.createElement('span');
  words.className = 'chair-stance ' + v.tone;
  words.textContent = v.words;
  (btn.querySelector('.orb-who') || btn).appendChild(words);
  if (standaloneCfg) {
    btn.setAttribute('aria-label', memberAt(a, i) + ': ' + v.words.replace(/^\S+ /, '') + (alone ? '. Saw ' + aloneWords(alone) : '') + '. Read its answer');
    btn.setAttribute('aria-pressed', String(readsOf(r) === a.name));
    btn.onclick = () => readSeat(readsOf(r) === a.name ? '' : a.name);
  }
  return v;
}
const memberAt = (a, i) => { const seat = i >= 0 ? seatsOf(state.review)[i] : null; if (!seat) return a.name; if (seat.then && numbered(a)) return formatChairLabels(seat, a).providerLabel + numbered(a); const { providerLabel, modelLabel } = formatChairLabels(seat); return modelLabel.startsWith(providerLabel) ? modelLabel : providerLabel + ' ' + modelLabel; };

// ---- Beside the answer: where the step came from, or what one member said ----
const readsOf = (r) => (state.saidBy?.run === r?.runId ? state.saidBy.name : '');
/** Opens what one member said, or only the one thing it saw alone. */
function readSeat(name, find) {
  state.saidBy = { run: state.review.runId, name, find };
  document.getElementById('saidPane')?.parentElement.classList.toggle('aside', Boolean(name));
  const from = document.activeElement?.closest?.('.table-chair')?.dataset.seat;
  renderAll();
  if (from) document.querySelector('.table-chair[data-seat="' + from + '"]')?.focus({ preventScroll: true }); // the seats are drawn anew
}
const cleanPoint = (text) => (!state.details ? String(text || '').replace(/^\s*\[[^\]]{1,160}\]\s*/, '') : String(text || ''));
function saidPart(pane, title, lines) {
  if (!lines.length) return;
  pane.append(el('h4', '', title), ...lines);
}
/** Everyone gets the same room. Whole sentences only, and what goes over is in its raw answer. */
function inRoom(text, most = 75) {
  const all = String(text || '').trim(), count = (s) => s.split(/\s+/).filter(Boolean).length;
  if (count(all) <= most) return all;
  let fits = '';
  for (const part of all.match(/[^.!?]+[.!?]+\s*|[^.!?]+$/g) || [all]) {
    if (fits && count(fits + part) > most) break;
    fits += part;
  }
  return fits.trim();
}
/** In a second round they have seen each other's points, so nobody may read that they had not. */
const casesTitle = (r, n) => (r.influencedRound ? 'Their case, after seeing the points of the others' : n > 1 ? 'Each made its case, without hearing the others' : 'The case it made');
const madeCase = (a) => String(a?.parsed?.my_case || '').trim();
/** What a member took for granted. Whether it really looked is its own word, so that is how it is said. */
const restsOn = (a) => (Array.isArray(a?.parsed?.assumes) ? a.parsed.assumes : []).filter((x) => x?.what).map((x) => ({ what: x.what, seen: String(x.checked || '').trim() }));
function saidOther(text) {
  const p = el('p', 'said-other');
  p.append(el('b', '', 'The other side: '), inRoom(cleanPoint(text)));
  return p;
}
/** One line, and under it whoever it came from. */
function saidLine(at, names, text, note = '', odd = false) {
  const line = el('div', 'said-line'), by = el('span', 'said-by'), seats = names.map((name) => at.findIndex((a) => a?.name === name)).filter((i) => i >= 0);
  if (seats.length) line.dataset.by = seats.join(); // its threads light up when someone points at it
  for (const name of names) {
    const i = at.findIndex((a) => a?.name === name), who = el('small');
    who.innerHTML = memberFace(i < 0 ? name : seatsOf(state.review)[i].provider, '', '', 1);
    who.append(i < 0 ? ownName(name.replace(/ \(\w+\)$/, '')) : memberAt(at[i], i));
    by.append(who);
  }
  if (note) by.append(el('small', odd ? 'odd' : '', note));
  line.append(el('p', '', cleanPoint(text)), by);
  return line;
}
/** One press saves a point that is not in the step, so what the comparison dropped is not lost. */
function keepable(line, text) {
  const key = state.review.runId + '#' + text, b = el('button', 'btn ghost', 'Keep');
  const done = () => { b.textContent = '✓ Kept'; b.disabled = true; };
  b.type = 'button';
  b.title = 'Save it to your work';
  if (keptPoints.has(key)) done();
  b.onclick = () => keepPoint(b, text);
  line.querySelector('.said-by').append(b);
  return line;
}
async function keepPoint(b, text) {
  b.disabled = true;
  const res = await callMcpTool('council_shiplist', { op: 'upsert', title: cleanPoint(text), originalIntent: state.review.question || cleanPoint(text), sessionTitle: '', ...ideaFolder() });
  if (!res.ok) { b.disabled = false; return setToast(res.error || 'Could not save that.'); }
  keptPoints.add(state.review.runId + '#' + text);
  b.textContent = '✓ Kept';
  if (res.result?.structuredContent?.left) state.left = res.result.structuredContent.left;
  renderAll();
  setToast('Saved to your work.');
}
const keptPoints = new Set();
/** What each member would do, the same words only once. Members who agree on the aim can still mean something different. */
function eachWay(r) {
  const ways = new Map();
  for (const a of everyoneAsked(r)) {
    const text = a.failed ? '' : cleanPoint(a.parsed?.recommended_action).trim(), key = text.toLowerCase().replace(/[\s.]+$/, '');
    if (text) ways.set(key, { text, by: [...(ways.get(key)?.by || []), a.name] });
  }
  return [...ways.values()];
}
/** Someone sees what they had in mind in one member's answer: it becomes an ask of its own, and the answer it came from stays. */
function chaseWay(text) {
  const r = state.review, ask = askOf({ runId: r.runId });
  chaseThis({ thought: inRoom(text, 60).replace(/[.\s]+$/, ''), asked: inRoom(r.question, 60), key: 'r:' + r.runId, title: ask ? ask.title : r.question, lens: r.lens });
}
function wayButton(text) {
  const b = el('button', 'btn ghost', 'Chase this');
  b.type = 'button';
  b.title = CHASE_SAYS;
  b.onclick = () => chaseWay(text);
  return b;
}
/** The same sign as in the bands. */
const signed = (v) => (COUNTS[v.tone] ? COUNTS[v.tone] + ' ' : '') + v.words.replace(/^\S+ (?=\S)/, '');
/** One member in one line: where it stands in color, what it would do when that is something else, and why. */
function saidByOne(a, r, at) {
  const v = verdictOf(a, r), way = cleanPoint(a.parsed?.recommended_action).trim(), plain = (t) => cleanPoint(t).trim().toLowerCase().replace(/[\s.]+$/, '');
  const other = way && plain(way) !== plain(r.agreedStep || r.doFirst), why = inRoom(cleanPoint(madeCase(a) || a.parsed?.verdict));
  const line = saidLine(at, [a.name], a.failed ? a.failed.note || 'It did not answer.' : other ? inRoom(way, 45) : why || 'It gave no reason.', signed(v)), by = line.querySelector('.said-by');
  line.classList.add('said-case');
  line.dataset.tone = v.tone;
  line.prepend(by); // who speaks comes first
  if (other && why) line.append(el('p', 'said-why', why));
  if (a.parsed?.case_against) line.append(saidOther(a.parsed.case_against));
  const go = el('div', 'said-go');
  if (!a.failed) { const all = el('button', 'btn ghost', 'All it said'); all.type = 'button'; all.onclick = () => readSeat(a.name); go.append(all); }
  if (other && v.tone === 'against') go.append(wayButton(way));
  if (go.children.length) line.append(go);
  return line;
}
function togetherPane(pane, r, at) {
  const brief = r.decisionBrief || {}, all = everyoneAsked(r), cases = all.filter((a) => !a.failed && madeCase(a)), against = brief.caseAgainst;
  if (!r.work) pane.append(el('p', 'find-by', howSure(brief.certainty || {}, r)), el('h3', 'find-head', r.doFirst || ''));
  saidPart(pane, cases.length ? casesTitle(r, cases.length) : 'What each one said', all.map((a) => saidByOne(a, r, at)));
  if (!cases.length && against?.point) saidPart(pane, 'What could be wrong', [saidLine(at, [against.reviewer], against.point)]);
  const { parts, whole } = brief.stepParts || {};
  saidPart(pane, 'Where the step came from', (parts || []).map((p) => saidLine(at, p.by, p.part,
    p.unsure.length ? 'Credited to ' + p.unsure.join(' and ') + ', but not found in its answer' : p.by.length ? '' : 'No member said this', !p.by.length)).concat(parts && !whole ? [el('small', 'said-foot', 'Part of the step could not be traced to a member.')] : []));
  if (brief.heldStep) saidPart(pane, 'What your Lead suggested before', [saidLine(at, brief.heldStep.by ? [brief.heldStep.by] : [], brief.heldStep.text, 'No member was told')]);
  saidPart(pane, 'What they still wanted to know', (brief.openQuestions || []).map((q) => saidLine(at, q.by, q.what)));
  const open = new Map();
  all.forEach((a) => restsOn(a).filter((x) => !x.seen).forEach((x) => { const key = x.what.toLowerCase().replace(/[\s.]+$/, ''); open.set(key, { what: x.what, by: [...(open.get(key)?.by || []), a.name] }); }));
  saidPart(pane, 'Taken for granted, not checked', [...open.values()].map((x) => saidLine(at, x.by, x.what)));
  saidPart(pane, 'Small touches, kept out of the vote', (brief.touches || []).map((t) => keepable(saidLine(at, [t.reviewer], t.point), t.point)));
  const single = (putBack) => (r.onlyOne || []).map((o, i) => ({ ...o, seen: r.finds?.points?.[i] })).filter((o) => Boolean(o.putBack) === putBack).map((o) => keepable(saidLine(at, [o.reviewer], o.point, findNote(o, r)), o.point));
  saidPart(pane, 'Serious, in one member\u2019s words', single(true));
  saidPart(pane, 'Only one member saw this', single(false));
  saidPart(pane, 'Left out', (brief.notUsed || []).map((n) => keepable(saidLine(at, [n.reviewer], n.point), n.point)));
  const by = String(brief.putTogetherBy || '').split(' (')[0];
  if (by) pane.append(el('p', 'said-foot', say(brief.putTogetherBy, by) + ' put this together without seeing who said what.' + (all.some((a) => !a.failed && a.name.toLowerCase().startsWith(by.toLowerCase())) ? ' It gave one of the answers too.' : '')));
}
function memberPane(pane, r, at, i) {
  const a = at[i], p = a.parsed, seat = seatsOf(r)[i], v = verdictOf(a, r), { providerLabel, modelLabel } = formatChairLabels(seat, a), other = whoAnswered(a)?.split(', asked for ')[1];
  const head = el('div', 'said-head'), who = el('span');
  head.innerHTML = memberFace(seat.provider, '', '', i);
  who.append(el('h3', '', providerLabel + numbered(a)), el('small', '', modelLabel + (other ? ', asked for ' + other : '')));
  head.append(who, el('span', 'chair-stance ' + v.tone, signed(v)));
  head.dataset.tone = v.tone;
  pane.append(head);
  if (a.failed) return pane.append(el('p', 'said-foot', a.failed.note || a.failed.error || 'It did not answer.'));
  const missed = (text) => ((r.decisionBrief?.notUsed || []).some((n) => n.reviewer === a.name && n.point === String(text).trim()) ? 'Left out of the step' : '');
  const list = (items) => items.filter(([text]) => text).map(([text, note]) => { const line = el('div', 'said-line'); line.append(el('p', '', cleanPoint(text)), ...(note ? [el('small', '', note)] : [])); return line; });
  saidPart(pane, 'What it would do', list([[p.recommended_action, missed(p.recommended_action)]]));
  saidPart(pane, 'Its case', list([[inRoom(madeCase(a))]]));
  if (madeCase(a)) saidPart(pane, 'The best case for the other side', list([[inRoom(p.case_against)]]));
  saidPart(pane, 'What it takes for granted', list(restsOn(a).map((x) => [x.what, x.seen ? 'It says it checked this: ' + x.seen : 'Not checked'])));
  saidPart(pane, 'What it still wanted to know', list((r.decisionBrief?.openQuestions || []).filter((q) => q.by.includes(a.name)).map((q) => [q.what])));
  saidPart(pane, 'Its answer', list([[p.verdict]]));
  saidPart(pane, 'Where it differs', list(clashesOf(a, r).map((c) => [c.stance, c.topic])));
  saidPart(pane, 'Only this member saw', list(findsBy(a, r).map((o) => [o.point, findNote(o, r)])));
  saidPart(pane, 'What it found', list((p.bugs_or_risks || []).filter((b) => !onlyBy(a, r).some((o) => cleanPoint(o.point) === cleanPoint(b?.issue))).map((b) => [b?.issue, [state.details ? [b?.location, b?.severity && b.severity + ' risk'].filter(Boolean).join(' · ') : '', missed(b?.issue)].filter(Boolean).join(' · ')])));
  saidPart(pane, 'Why', list((p.key_points || []).map((k) => [k, missed(k)])));
  if (!madeCase(a)) saidPart(pane, 'Its own doubt', list([[p.case_against]])); // from before members made their case
  saidPart(pane, 'A small touch', list([[p.fine_touch]]));
}
/** At one member it is about that member: ask it alone, follow its thought, or put another model in its place. */
function memberButtons(r) {
  const at = answersAtSeats(r), i = at.findIndex((a) => a && a.name === readsOf(r)), a = at[i], seat = seatsOf(r)[i];
  if (!a) return [];
  const name = formatChairLabels(seat, a).providerLabel + numbered(a), way = cleanPoint(a.parsed?.recommended_action).trim();
  return [
    !a.failed && ['Ask only ' + name, () => { state.tablePlayback = false; askOnly(a.name, a.parsed.recommended_action || a.parsed.verdict); }, 'primary'],
    way && eachWay(r).length > 1 && ['Chase this', () => chaseWay(way), '', CHASE_SAYS],
    canBringIn(r) && (seat.then ? state.seats.length < 7 && ['Bring in another model', () => bringIn()] : ['Change model', () => bringIn(i)]),
  ].filter(Array.isArray);
}
let saidShown = '';
function drawSaid() {
  const pane = document.getElementById('saidPane'), r = state.review;
  if (!pane || !standaloneCfg || !r) return;
  const at = answersAtSeats(r), i = at.findIndex((a) => a && a.name === readsOf(r));
  const button = document.getElementById('saidBtn'), body = pane.parentElement;
  if (body.dataset.run !== r.runId) { body.dataset.run = r.runId; body.classList.remove('aside'); }
  button.textContent = body.classList.contains('aside') ? 'The answer' : 'What is behind it';
  button.onclick = () => { body.classList.toggle('aside'); drawSaid(); };
  const key = JSON.stringify([r.runId, i, state.details, seatsOf(r).map((s) => [s.provider, s.model])]);
  if (key === saidShown) return;
  saidShown = key;
  pane.replaceChildren();
  (i < 0 ? togetherPane : memberPane)(pane, r, at, i);
}
`;
