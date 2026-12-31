/**
 * What the members found, in color: one band for everyone behind the step, and one for each member who would do something else, saw
 * something alone or has a doubt. Each fact stands here once, with who said it and why, and a band leads to that member.
 * String.raw: no backticks or dollar-braces.
 */
export const BANDS_CSS = String.raw`
#flowBands{display:flex;flex-direction:column;gap:6px;max-width:640px;max-height:min(330px,42vh)}
#flowBands.short{max-height:96px}
#flow:not([data-mode="answer"]) #flowBands,#flow.tweaking #flowBands{display:none}
#flowBands:is(.opens:not(.rolls),.moves){overflow:visible;-webkit-mask:none;mask:none}
#flowBands.opens.rolls{overflow:hidden auto;overscroll-behavior:contain}
#flowBands .flow-band{--of:var(--muted);position:relative;flex:none;box-sizing:border-box;width:100%;border-radius:11px;background:color-mix(in srgb,var(--of) 15%,transparent);color:var(--ink);font-size:14.5px;line-height:20px;transition:background-color .16s}
#flowBands .flow-band:is(.open,:hover,:focus-within){background:color-mix(in srgb,var(--of) 24%,transparent)}
#flowBands .band-top{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:0 10px;align-items:baseline;box-sizing:border-box;width:100%;padding:9px 14px;border:0;border-radius:11px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
#flowBands .band-top>i{color:var(--of);font-style:normal;font-weight:700}
#flowBands b{font-weight:600}
#flowBands .band-top span span{display:block;opacity:.86;text-wrap:pretty}
#flowBands .flow-band.open:not(.keeps) .band-top span span{display:none}
#flowBands .band-top::after{content:'\2192';color:var(--of);opacity:.8}
#flowBands .band-top[aria-expanded]::after{content:'';align-self:start;width:6px;height:6px;margin:5px 3px 0 0;border-right:1.6px solid;border-bottom:1.6px solid;transform:translateY(-2px) rotate(45deg);transition:transform .2s cubic-bezier(.23,1,.32,1)}
#flowBands .band-top[aria-expanded="true"]::after{transform:translateY(2px) rotate(225deg)}
#flowBands .band-top:disabled{cursor:default}
#flowBands .band-top:disabled::after{content:''}
#flowBands .band-fold{box-sizing:border-box;padding:0 14px 11px;overflow:hidden auto;overscroll-behavior:contain}
/* No room for all of it: what comes after the open one is only its first line, and then they scroll. The buttons stay in sight */
#flowBands.opens.tight:not(.rolls) .flow-band.open~.flow-band .band-top span span{display:none}
#flowBands.opens.tight:not(.rolls) .flow-band.open~.flow-band .band-top{padding-block:5px}
#flowBands .band-fold[hidden]{display:none}
#flowBands .band-fold.leaves{display:block;position:absolute;top:100%;left:0;width:100%;border-radius:0 0 11px 11px;background:color-mix(in srgb,var(--of) 15%,transparent);pointer-events:none} /* what it said goes with it while it folds, so there is never a hole */
#flowBands .band-fold[data-more="below"]{-webkit-mask-image:linear-gradient(#000 calc(100% - 26px),rgb(0 0 0 / .2));mask-image:linear-gradient(#000 calc(100% - 26px),rgb(0 0 0 / .2))}
#flow.gives #flowSub{display:none} /* narrow and low: while a card is open, the line above it makes room, and the buttons stay */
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
@container flowbox (max-width:345px){#flow.tall[data-mode="answer"] #flowDo:has(.btn:nth-child(3)){gap:6px}#flow.tall[data-mode="answer"] #flowDo:has(.btn:nth-child(3)) .btn{padding-inline:8px}} /* three side by side */
#flow.tall #flowBands.short:not(.opens){max-height:72px}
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
    // What it stands for, as the comparison has it. Its own next step can be no more than the first small thing on that way
    const step = inRoom(cleanPoint(clashesOf(x.a, r)[0]?.stance || x.a.parsed?.recommended_action), 24), because = reasonOf(x.a);
    rows.push({ tone: 'against', by: [x.i], says: x.name + ' would do something else', text: [step && step.replace(/[.\s]*$/, '.'), because].filter(Boolean).join(' '), fold: () => foldOne(r, x) });
  }
  const finds = [];
  for (const x of all) {
    const find = findAt(x.a, r);
    if (!find.n) continue;
    finds.push({ tone: find.looks ? 'said' : 'found', by: [x.i], says: 'Only ' + x.name + ' saw this' + (find.n > 1 ? ', and ' + (find.n - 1) + ' more' : ''), text: inRoom(cleanPoint(find.best?.point), 26) + (find.looks ? ' It is being looked up.' : ''), keeps: true, fold: () => foldFind(r, x, find.best) });
  }
  const no = r.decisionBrief?.caseAgainst, by = no?.point && at.findIndex((a) => a?.name === no.reviewer);
  if (no?.point && !away.some((x) => x.a.name === no.reviewer)) rows.push({ tone: 'doubt', by: by >= 0 ? [by] : [], says: 'What could be wrong', text: (no.reviewer ? memberName({ seat: no.reviewer }) + ': ' : '') + inRoom(cleanPoint(no.point), 24), keeps: true, fold: by >= 0 ? () => foldOne(r, all.find((x) => x.i === by) || { a: at[by], i: by, name: memberName({ seat: no.reviewer }) }, no.point) : null, go: by >= 0 ? null : () => openStage('answers') });
  else if (!no?.point && !away.length && all.length > 1) rows.push({ tone: 'doubt', by: [], says: 'What could be wrong', text: 'No member said.' }); // agreement is not proof
  const [gap, ...gaps] = (r.decisionBrief?.missing || []).map((m) => cleanPoint(m).trim()).filter(Boolean);
  if (gap) rows.push({ tone: 'doubt', id: 'gap', by: [], says: all.length > 1 ? 'They did not know' : 'It did not know', text: inRoom(gap, 24), keeps: true, fold: () => [gaps.length && foldText(gaps.map((g) => g.replace(/[.\s]*$/, '.')).join(' '), 'muted'), foldGo(['Tell them', () => beginFollowUp(), '', 'You add it, and they answer again'])].filter(Boolean) });
  // One band for each thing they see differently, however many sit at the table
  splitsOf(r, all).forEach((c, n) => rows.push({ tone: 'partly', id: 'split' + n, by: c.by, says: 'They differ: ' + c.topic, text: c.settle ? 'To settle it: ' + c.settle : c.ways.map((w) => w.stance).join(' \u00b7 '), keeps: true, fold: () => foldSplit(r, c) }));
  rows.push(...finds);
  const came = broughtIn(r);
  if (came) rows.push({ tone: 'new', by: [], says: came.name + (joining.run === r.runId ? ' is answering' : ' has not seen this question'), text: joining.run === r.runId ? 'It gets the same question, without what the others said.' : 'Ask it too. It does not see what the others said. ' + came.pays, go: joining.run === r.runId ? null : () => askAlso(r, came) });
  return rows;
}
/** What they see differently, with everyone who took a side. The same words from several members stand there once. */
function splitsOf(r, all) {
  return (r.conflicts || []).map((c) => {
    const ways = [];
    for (const p of c.positions || []) {
      const x = all.find((o) => o.a.name === p.reviewer), stance = cleanPoint(p.stance).trim(), same = ways.find((w) => w.stance.toLowerCase() === stance.toLowerCase());
      if (!x || !stance) continue;
      if (same) same.from.push(x); else ways.push({ stance, from: [x] });
    }
    return { topic: cleanPoint(c.topic).trim(), settle: cleanPoint(c.settle_check).trim(), ways, by: ways.flatMap((w) => w.from.map((x) => x.i)) };
  }).filter((c) => c.topic && c.ways.length > 1);
}
/* ---- A band unfolds right where it stands, with the thread of whoever said it running into it. Nothing else on the page moves away ---- */
const foldText = (words, look = '', label = '') => { const p = el('p', look); if (label) p.append(el('b', '', label + ': ')); p.append(words); return p; };
const foldGo = (...list) => { const row = el('div', 'said-go'); row.append(...list.filter(Array.isArray).map(([label, go, , why = '']) => { const b = el('button', 'btn ghost', label); b.type = 'button'; b.title = why; b.onclick = () => go(b); return b; })); return row; };
/** What one member said, short: what it would do, why, and what it did not look at. What stands in the band already is left out. */
function foldOne(r, x, said = '') {
  const p = x.a.parsed || {}, way = cleanPoint(p.recommended_action).trim(), why = inRoom(cleanPoint(madeCase(x.a) || p.verdict)), other = inRoom(cleanPoint(p.case_against)), open = restsOn(x.a).filter((o) => !o.seen);
  return [x.tone === 'against' && way && foldText(inRoom(way, 45), '', clashesOf(x.a, r).length ? 'Would start with' : 'Would do'), why && why !== said && foldText(why, '', 'Why'), other && other !== inRoom(cleanPoint(said)) && foldText(other, 'muted', 'What speaks against that'),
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
function foldSplit(r, c) {
  return [...c.ways.map((w) => {
    const row = el('div', 'band-by'), words = el('div');
    row.dataset.by = w.from.map((x) => x.i).join();
    row.innerHTML = memberFace(seatsOf(r)[w.from[0].i].provider, '', '', 1);
    words.append(foldText(w.stance, '', w.from.map((x) => x.name).join(', ')));
    row.append(words);
    return row;
  }), foldGo(['All answers', () => openStage('answers')])];
}
function foldFind(r, x, o) {
  const seen = findSeen(o, r)[2];
  return [seen && foldText(seen, 'muted'), foldGo(...findButtons(r, o).filter((b) => b[0] !== 'More'), ['All it said', () => readSeat(x.a.name)])].filter(Boolean);
}
const unfolded = { xy: null, y: 0, home: 0, id: '', pinned: false, wait: 0, next: '', max: '', at: null, shut: null };
const bandRow = (id) => [...flowEl('flowBands').children].find((n) => n.dataset.id === id);
/** How far something still is from its place while it slides there. Where it stands is always without that. */
const slideOf = (n) => (parseFloat(getComputedStyle(n).translate?.split(' ')[1]) || 0) * (n.currentCSSZoom || 1);
/** It opens downwards from where it stands, so what someone points at never moves away. Only without room under it does the page make some, and the buttons stay in sight. */
function unfold(id, { pin = false, still = false, who = -1 } = {}) {
  if (!still) { clearTimeout(unfolded.wait); unfolded.next = ''; } // drawing the page again never takes back what someone points at
  const box = flowEl('flowBands'), say = flowEl('flowSay'), doing = [...say.children].filter((n) => n.offsetHeight).at(-1), row = id ? bandRow(id) : null, was = unfolded.id;
  if (id && !row?.unfolds) return;
  unfolded.pinned = Boolean(id && (pin || (unfolded.pinned && id === was)));
  if (id === was && !still) return;
  const top = (n) => n.getBoundingClientRect().top, moves = [...say.children, ...box.children].filter((n) => n !== box && n.offsetHeight), from = moves.map(top), high = moves.map((n) => n.offsetHeight), left = was && bandRow(was)?.lastChild, stood = left?.offsetHeight || 0, read = left?.scrollTop || 0;
  for (const n of box.querySelectorAll('.leaves')) n.classList.remove('leaves');
  if (!was) unfolded.max = box.style.maxHeight;
  if (!still) {
    if (!was) unfolded.home = box.scrollTop;
    const at = box.getBoundingClientRect(), [x, y] = unfolded.xy || [0, 0];
    unfolded.y = who < 0 && x > at.left && x < at.right && y > at.top && y < at.bottom ? y : 0; // where the mouse is, so that it stays on what it opened
  }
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
  box.classList.remove('opens', 'tight', 'rolls');
  flowEl('flow').classList.remove('gives');
  rolling.box = null;
  say.style.translate = '';
  box.style.maxHeight = unfolded.max;
  if (row) {
    for (const n of box.children) if (n !== row && n.unfolds) n.lastChild.hidden = true;
    row.lastChild.hidden = true;
    row.classList.remove('open');
    const rests = top(row), zoom = say.currentCSSZoom || 1, room = box.offsetHeight, full = box.scrollHeight > box.clientHeight + 2, start = Math.min(...[...say.children].filter((n) => n.offsetHeight).map((n) => top(n) - slideOf(n))); // where it stands with everything folded
    row.lastChild.hidden = false;
    row.classList.add('open');
    box.classList.add('opens');
    box.style.maxHeight = 'none';
    const tall = flowEl('flow').classList.contains('tall'), roof = tall ? Math.min(...[...say.children].filter((n) => n.offsetHeight).map((n) => top(n) - slideOf(n))) : document.querySelector('header.topbar').getBoundingClientRect().bottom + 10, // in a narrow window the members stand above it
       way = document.getElementById('flowWay')?.getBoundingClientRect(), floor = Math.min(innerHeight - (tall ? 8 : 14), way?.height ? way.top - 8 : Infinity), fold = row.lastChild;
    if (kept > box.offsetHeight) box.style.minHeight = kept + 'px';
    const stay = () => rests - top(row), slides = slideOf(doing), past = (up) => doing.getBoundingClientRect().bottom - slides + up - floor, least = tall ? 48 : 132;
    let up = 0;
    const fits = () => {
      fold.style.maxHeight = '';
      for (let turn = 0; turn < 3 && past(stay()) > 0 && fold.offsetHeight > least; turn++) { // too long for the window: it scrolls in its own place
        box.style.minHeight = '';
        fold.style.maxHeight = Math.max(least, fold.offsetHeight - past(stay()) / zoom) + 'px';
      }
      up = stay();
      if (!tall && past(up) > 0) up = Math.max(up - past(up), Math.min(up, roof - Math.min(...moves.map((n) => (n.offsetHeight ? top(n) : Infinity)))));
      return past(up) <= 1 && Math.abs(up - stay()) < 3 && Math.min(...moves.filter((n) => n.parentElement !== box && n.offsetHeight).map((n) => top(n) - slideOf(n))) + up > roof - 2; // it stands where it stood, with the step in sight
    };
    if (past(stay()) > 0) box.classList.add('tight');
    if (full || !fits()) up = rollIn(row, { stood: was ? from[moves.indexOf(row)] : rests, zoom, roof, floor, room, full, start }); // a list that scrolls anyway keeps its height, so the buttons do not move at all
    const mine = who < 0 ? null : [...fold.children].find((n) => (n.dataset.by || '').split(',').includes(String(who)));
    fold.scrollTop = mine ? mine.offsetTop - fold.firstChild.offsetTop : 0;
    showMore({ el: fold });
    say.style.translate = '0 ' + up / zoom + 'px';
  }
  else if (was && !still) {
    // Folded, the list stands where it stood before anything opened. Only as far as the one that was open stays in sight
    const last = bandRow(was), at = last ? last.offsetTop - box.firstElementChild.offsetTop : 0;
    const [least, most] = [at, at + (last?.offsetHeight || 0) - box.clientHeight].sort((a, b) => a - b);
    box.scrollTop = Math.max(least, Math.min(most, unfolded.home));
    box.dispatchEvent(new Event('scroll'));
  }
  flow.said = row || null;
  lightThread();
  if (still || restsNow()) return;
  // Everything moves together: a card grows by as much as the ones after it move, and what it said goes away with it
  const how = { duration: 230, easing: 'cubic-bezier(.23,1,.32,1)' }, zoom = say.currentCSSZoom || 1, folds = left && left.hidden ? left : null;
  moves.forEach((n, i) => {
    if (!n.offsetHeight || !high[i]) return;
    const by = (from[i] - top(n)) / zoom, more = n.unfolds ? n.offsetHeight - high[i] : 0, cut = (px) => 'inset(0 0 ' + px + 'px 0 round 11px)';
    if (Math.abs(by) > .5 || Math.abs(more) > .5) n.animate([{ translate: '0 ' + by + 'px', ...(more ? { clipPath: cut(more) } : {}) }, { translate: '0 0', ...(more ? { clipPath: cut(0) } : {}) }], how);
  });
  if (folds) {
    folds.style.maxHeight = stood + 'px';
    folds.classList.add('leaves');
    folds.scrollTop = read;
    folds.animate([{ opacity: 1 }, { opacity: 0 }], { ...how, easing: 'ease-in' }).finished.then(() => folds.classList.remove('leaves'), () => {});
  }
  row?.lastChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
}
/** Too many bands for the window even so: then the bands scroll in their own room. The open one stays under the mouse as far as it can, and is whole or scrolls inside. */
function rollIn(row, { stood, zoom, roof, floor, room, full, start }) {
  const box = flowEl('flowBands'), fold = row.lastChild, parts = () => [...flowEl('flowSay').children].filter((n) => n.offsetHeight), at = (n, side) => n.getBoundingClientRect()[side] - slideOf(n);
  let peek = row.nextElementSibling ? 32 : 0; // the next one looks out from under it, so nobody takes it for the last
  box.classList.add('rolls');
  const gives = flowEl('flow').matches('.tall') && room < 120, freed = gives ? flowEl('flowSub').offsetHeight + (parseFloat(getComputedStyle(flowEl('flowSay')).rowGap) || 0) : 0;
  flowEl('flow').classList.toggle('gives', gives);
  box.style.minHeight = fold.style.maxHeight = '';
  box.style.maxHeight = '200px';
  const ends = () => [Math.min(...parts().map((n) => at(n, 'top'))), Math.max(...parts().map((n) => at(n, 'bottom')))];
  let [first, last] = ends();
  // As high as the list was, so the buttons stay where they are. Higher only when there was no more in it, as far as the open one needs it and the window has it
  box.style.maxHeight = Math.min(Math.max(Math.min(room, 120), box.offsetHeight + (floor - roof - (last - first)) / zoom), gives ? room + freed : full ? Math.max(room, 130) : Math.max(room, row.offsetHeight + peek)) + 'px';
  const high = box.clientHeight;
  if (high - peek - row.firstChild.offsetHeight < 60) peek = 0; // with so little room the open one comes first, title and all
  if (row.offsetHeight + peek > high) fold.style.maxHeight = Math.max(60, high - peek - row.firstChild.offsetHeight) + 'px';
  [first, last] = ends();
  const up = Math.max(roof - first, Math.min(start - first, floor - last)), from = row.offsetTop - box.firstElementChild.offsetTop;
  box.scrollTop = Math.max(from + row.offsetHeight + peek - high, Math.min(from, from - (stood - at(box, 'top') - up) / zoom));
  // The mouse stays on the one it opened. On the next one, its next move would open that
  const off = unfolded.y ? unfolded.y + 6 * zoom - at(row, 'bottom') - up : 0;
  if (off > 0) box.scrollTop -= off / zoom;
  box.dispatchEvent(new Event('scroll')); // drawing the page again keeps this place
  return up;
}
/** What is longer than its place unrolls with the mouse: down through the box shows the rest of it, up brings back the start. */
const rolling = { box: null, to: 0, y: 0, run: 0 };
function unroll(e) {
  const fold = unfolded.id && bandRow(unfolded.id)?.lastChild, y = e.clientY, was = rolling.y;
  rolling.y = y;
  if (!fold || fold.hidden || !fold.parentElement.contains(e.target)) return void (rolling.box = null);
  const most = fold.scrollHeight - fold.clientHeight, at = fold.getBoundingClientRect(), now = rolling.box === fold ? rolling.to : fold.scrollTop;
  if (most < 2) return;
  if (rolling.box !== fold) { rolling.box = fold; rolling.to = now; return; }
  // The last stretch stands still, because that is where its buttons are
  const start = at.top + 6, end = at.bottom - Math.min(at.height * .4, (fold.lastChild.offsetHeight + 14) * (at.height / fold.offsetHeight || 1));
  const left = y > was ? end - was : was - start, part = left > 0 ? Math.min(1, Math.abs(y - was) / left) : 1;
  if (y > was && y > start) rolling.to = now + (most - now) * (was < start ? Math.min(1, (y - start) / (end - start)) : part);
  else if (y < was && y < end) rolling.to = now - now * (was > end ? Math.min(1, (end - y) / (end - start)) : part);
  if (restsNow()) fold.scrollTop = rolling.to;
  else if (!rolling.run) { rolling.time = 0; rolling.run = requestAnimationFrame(rollOn); }
}
function rollOn(time) {
  const gone = Math.min(40, time - (rolling.time || time - 16)); // as fast on every screen
  rolling.time = time;
  const fold = rolling.box, by = fold ? rolling.to - fold.scrollTop : 0;
  rolling.run = 0;
  if (Math.abs(by) < 1) return;
  const was = fold.scrollTop;
  fold.scrollTop = was + (Math.abs(by) < 4 ? by : by * (1 - Math.exp(-gone / 65)));
  if (fold.scrollTop !== was) rolling.run = requestAnimationFrame(rollOn);
}
/** Turning the wheel where the open box has nothing more to show is going away from it. One turn never does both: read to the end, and close. */
const turned = { at: 0, reads: false };
function wheeled(e) {
  if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaY) < Math.abs(e.deltaX) || e.target.closest?.('dialog,[popover]')) return;
  if (unfolded.next) { clearTimeout(unfolded.wait); unfolded.next = ''; } // who turns the wheel is not pointing at anything
  unfolded.shut = [e.screenX, e.screenY];
  if (!unfolded.id) return;
  const row = bandRow(unfolded.id), fold = row.lastChild, fresh = e.timeStamp - turned.at > 220;
  turned.at = e.timeStamp;
  const more = row.contains(e.target) && (e.deltaY > 0 ? fold.scrollHeight - fold.clientHeight - fold.scrollTop > 1 : fold.scrollTop > 1);
  if (fresh) turned.reads = more;
  rolling.box = null; // the wheel has it now
  if (more && !fold.contains(e.target)) fold.scrollTop += e.deltaY * (e.deltaMode ? 20 : 1); // over its title as well
  if (turned.reads) return;
  unfold('');
}
const unfoldSoon = (id, after = 240, who = -1) => {
  if (id === unfolded.next && id) return;
  clearTimeout(unfolded.wait);
  unfolded.next = '';
  if (id === unfolded.id || unfolded.pinned) return;
  unfolded.next = id;
  const go = (rolled) => {
    if (id && who < 0 && follow.frame && follow.list === flowEl('flowBands')) return void (unfolded.wait = setTimeout(go, 120, true)); // the list is still going by
    const under = rolled === true && unfolded.xy ? document.elementFromPoint(...unfolded.xy)?.closest('#flowBands>.flow-band') : null;
    unfold(rolled === true ? (under?.unfolds ? under.dataset.id : '') : id, { who });
    unfolded.next = '';
    unfolded.at = null;
  };
  unfolded.wait = id ? onceAtRest(go, after) : setTimeout(go, after);
};
/** A page that moved under a mouse that lies still means nothing. Only a mouse that really moves points at something. */
function reallyMoved(e) {
  const at = [e.screenX, e.screenY], was = unfolded.at, shut = unfolded.shut;
  if (shut && Math.abs(at[0] - shut[0]) + Math.abs(at[1] - shut[1]) < 12) return false; // just closed with the wheel
  unfolded.shut = null;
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
  const id = unfolded.id, pin = unfolded.pinned, at = (id && bandRow(id)?.lastChild.scrollTop) || 0, was = { ...rolling };
  if (id) unfold('', { still: true });
  work();
  if (!id || flow.mode !== 'answer' || !bandRow(id)) return;
  unfold(id, { pin, still: true });
  bandRow(id).lastChild.scrollTop = at; // whoever reads in it stays where they are
  if (was.box?.isConnected) Object.assign(rolling, was);
}
function drawBands(mode) {
  const box = flowEl('flowBands'), rows = mode === 'answer' ? bandsOf(state.review) : [], key = JSON.stringify([state.review?.runId, rows.map((b) => [b.tone, b.id, b.by, b.says, b.text, Boolean(b.go)])]);
  if (box.dataset.shown === key) return;
  if (!rows.length || box.dataset.run !== state.review?.runId) unfold('', { still: true });
  box.dataset.shown = key;
  box.dataset.run = state.review?.runId || '';
  box.replaceChildren(...rows.map((b) => {
    const row = el('div', 'flow-band' + (b.keeps ? ' keeps' : '')), press = el('button', 'band-top'), words = el('span');
    press.type = 'button';
    row.dataset.tone = b.tone;
    row.dataset.id = b.id || b.tone + b.by.join();
    if (b.by.length) row.dataset.by = b.by.join(); // its threads light up
    words.append(el('b', '', b.says), ...(b.text ? [el('span', '', (b.tone === 'doubt' ? ': ' : '') + b.text)] : []));
    press.append(el('i', '', COUNTS[b.tone] || ''), words);
    row.append(press);
    press.disabled = !b.go && !b.fold;
    press.onclick = b.go || null;
    if (b.fold) {
      const fold = el('div', 'band-fold');
      fold.hidden = true;
      fold.addEventListener('scroll', () => showMore({ el: fold }), { passive: true });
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
  box.addEventListener('pointermove', (e) => { if (mouse(e)) unroll(e); });
  box.addEventListener('pointerdown', () => { rolling.box = null; clearTimeout(unfolded.wait); unfolded.next = ''; });
  document.addEventListener('wheel', wheeled, { passive: true });
  document.addEventListener('touchmove', (e) => { if (unfolded.id && !bandRow(unfolded.id)?.contains(e.target) && !e.target.closest?.('dialog')) unfold(''); }, { passive: true });
  box.addEventListener('pointermove', (e) => { if (!mouse(e)) return; unfolded.xy = [e.clientX, e.clientY]; if (e.clientX >= box.getBoundingClientRect().right - 16 || !reallyMoved(e)) return; const row = e.target.closest('.flow-band'); if (row?.unfolds) unfoldSoon(row.dataset.id); });
  box.addEventListener('focusin', (e) => { if (e.target.matches('.band-top:focus-visible')) unfold(e.target.parentElement.dataset.id); });
  seats.addEventListener('pointerover', (e) => { const i = [...seats.children].indexOf(e.target.closest?.('.flow-seat:not(.free)')); if (mouse(e) && flow.mode === 'answer' && i >= 0) { const id = bandOf(i); if (id) unfoldSoon(id, 280, i); } });
  // On the way to the buttons nothing folds away, or they would move just when somebody wants to press one
  for (const part of [flowEl('flowSay'), seats]) part.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') unfoldSoon('', LEAVE_MS); });
  growsOutOf(folderList, () => listFrom?.spot, tuckLook);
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
    ['Follow up', flowDid('playbackFollowUpBtn')],
    canBringIn(r) && state.seats.length < 7 && ['Ask one more', () => bringIn()],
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
