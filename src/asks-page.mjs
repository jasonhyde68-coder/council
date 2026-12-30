/**
 * "Your work" on the page: one entry per ask, in the words it was asked in, and under it everything that came of it (see asks.mjs).
 * The sign in front says who it went to: the Council sign when everyone answered, the Lead's own icon for a talk with the Lead.
 * String.raw: no backticks and no dollar-braces in the page's part.
 */
import { strandsSvg } from './flow-page.mjs';

export const ASKS_CSS = String.raw`
/* ---- One entry per ask ---- */
.one-screen .ask{position:relative;margin-bottom:2px;border-radius:9px}
.one-screen .ask:hover,.one-screen .ask.here{background:var(--side)}
.one-screen .ask.here{box-shadow:inset 2px 0 0 var(--accent)}
.one-screen .ask-top{display:flex;align-items:stretch}
.one-screen .ask-open{flex:1;display:flex;gap:9px;min-width:0;padding:8px 2px 8px 9px;border:0;background:none;color:var(--ink);font:inherit;text-align:left}
.one-screen .ask-sign{flex:none;display:grid;place-items:center;width:20px;height:20px;margin-top:-1px}
.one-screen .ask-sign svg{width:20px;height:20px}
.one-screen .ask-sign.flag{border-radius:50%;background:#ffd166;color:#1d1400;font-size:13px;font-weight:750;line-height:1}
.one-screen .flag-does{display:flex;flex-wrap:wrap;gap:8px;padding:2px 8px 10px 36px}
.one-screen .flag-does p{flex:1 1 100%;margin:0;font-size:13.5px;line-height:19px}
.one-screen .ask-sign svg.orb{width:26px;height:26px;margin:-3px}
.one-screen .ask-dot{width:8px;height:8px;border:1.5px solid var(--muted);border-radius:50%}
.one-screen .ask-words{flex:1;min-width:0}
.one-screen .ask-title{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;font-weight:600;line-height:18px;overflow-wrap:anywhere}
.one-screen .ask.whole .ask-title{-webkit-line-clamp:none}
.one-screen .ask-title.yours{font-size:15px;font-weight:400;line-height:19px}
.one-screen .ask-part .yours{font-size:14.5px;line-height:18px}
.one-screen #askGlance .yours{font-size:15px}
.one-screen .ask-says{display:block;margin-top:1px;color:var(--muted);font-size:12px;line-height:17px}
.one-screen .ask[data-waits] .ask-says b{color:var(--accent);font-weight:600}
.one-screen .ask[data-waits="stuck"] .ask-says b,.one-screen .ask[data-waits="unanswered"] .ask-says b{color:var(--amber)}
.one-screen .ask-more{flex:none;width:30px;padding:0;border:0;background:none;color:var(--muted)}
.one-screen .ask-more:hover{color:var(--ink)}
.one-screen .ask-more svg{width:14px;height:14px;transition:transform .18s}
.one-screen .ask-more[aria-expanded="true"] svg{transform:rotate(180deg)}
.one-screen .ask-parts{margin-left:18px;padding:0 4px 8px 0;border-left:1px solid var(--line)}
.one-screen .ask-part{position:relative;display:flex;align-items:flex-start;gap:8px;width:100%;padding:5px 4px 5px 12px;border:0;border-radius:7px;background:none;color:var(--ink);font:inherit;font-size:12.5px;line-height:17px;text-align:left}
.one-screen button.ask-part:hover,.one-screen .ask-part.here{color:var(--accent)}
.one-screen .ask-part .ask-sign,.one-screen .ask-part .ask-sign svg{width:16px;height:16px;margin-top:0}
.one-screen .ask-part .ask-sign svg.orb{width:22px;height:22px;margin:-3px}
.one-screen .ask-part>span:last-child{flex:1;min-width:0}
.one-screen .ask-part small{display:block;color:var(--muted);font-size:12px}
.one-screen .ask-part .hash{margin-right:5px}
.one-screen .ask-line{border-radius:7px}
.one-screen .ask-chase{margin:-2px 0 4px 36px;padding:2px 0;border:0;background:none;color:var(--muted);font:inherit;font-size:12px}
.one-screen .ask-chase:hover{color:var(--accent)}
.one-screen .ask-do{display:flex;flex-wrap:wrap;gap:2px 14px;padding:4px 4px 0 12px}
.one-screen .ask-do button{padding:3px 0;border:0;background:none;color:var(--muted);font:inherit;font-size:12px}
.one-screen .ask-do button:hover{color:var(--accent)}
.one-screen .ask.opening .ask-sign{animation:askOpens .7s ease-in-out infinite alternate}
@keyframes askOpens{to{opacity:.25}}
/* Pointing at an ask shows what came of it, larger, and moving on takes it away. The mouse goes right through it */
.one-screen #askGlance{position:fixed;inset:auto;box-sizing:border-box;margin:0;padding:13px 15px 14px;overflow:hidden;border:1px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink);box-shadow:var(--sh-2);pointer-events:none}
.one-screen #askGlance p{margin:0;font-size:14px;line-height:20px;text-wrap:pretty}
.one-screen #askGlance p+p{margin-top:7px}
.one-screen #askGlance .glance-step{font-family:var(--serif,Georgia,serif);font-size:19px;line-height:25px}
.one-screen #askGlance .glance-who{display:flex;align-items:center;gap:3px;color:var(--muted);font-size:13px}
.one-screen #askGlance .glance-who svg{width:24px;height:24px}
.one-screen #askGlance .glance-who span{margin-left:5px}
.one-screen .ask-name{box-sizing:border-box;width:calc(100% - 12px);margin:4px 0 0 12px;padding:6px 8px;border:1px solid var(--accent);border-radius:8px;background:var(--card);color:var(--ink);font:inherit;font-size:13px}
.one-screen .ask-head{padding:10px 9px 4px;color:var(--muted);font-size:12px;font-weight:600}
.one-screen #workFoot{order:8;padding-top:4px}
.one-screen #workFoot .done-row{color:var(--muted)}
.one-screen #workFoot .done-row:hover{color:var(--accent)}
.one-screen #workFoot .done-row b{color:inherit;font-weight:600}
@media (prefers-reduced-motion:reduce){.one-screen .ask-more svg{transition:none}.one-screen .ask.opening .ask-sign{animation:none}}
`;

export const ASKS_JS = String.raw`
/* ---- Your work: one entry per ask, and under it what came of it ---- */
const COUNCIL_SIGN = '%SIGN%';
const allAsks = () => state.left?.asks || [];
/** The ask an answer, a talk or a goal belongs to. */
const askOf = ({ runId = '', chatId = '', goalId = '' }) => allAsks().find((a) => a.parts.some((p) => (runId && p.runId === runId) || (chatId && p.chatId === chatId)) || (goalId && a.key === 'g:' + goalId)) || null;
/** The one that is open now. While someone types something new, none is. */
function askHere() {
  if (state.view === 'idea') return askOf({ goalId: state.ideaOpen });
  if (state.parentRunId) return askOf({ runId: state.parentRunId });
  if (inChat()) return state.chat?.id ? askOf({ chatId: state.chat.id }) : null;
  return state.review?.runId && (state.tablePlayback || state.view === 'review') ? askOf({ runId: state.review.runId }) : null;
}
/** What it all began with, when that is not the question on the screen itself. */
function firstAsk(runId, question = '') {
  const a = runId && askOf({ runId }), words = a ? a.words || a.title : '';
  const same = (text) => String(text).replace(/\s+/g, ' ').trim().slice(0, 170);
  return a && same(words) !== same(question) ? a : null;
}
const CHASE_SAYS = 'Makes this thought an ask of its own, with the way back. Nothing is sent yet';
/** A chased thought without the words that explain it to the members. */
const thoughtOf = (question) => String(question || '').split(/\s+This came up when we asked: "/)[0];
/** The link holds as long as the thought still stands in the box. Whoever writes something else asks something else. */
function chasedFrom(text = state.objective) {
  const from = state.cameFrom;
  return from && !state.parentRunId && String(text).includes(from.thought.slice(0, 40)) ? from : null;
}
/** A thought someone wants more of: it goes into the empty box in words that say it all, because nothing else goes along. It is not sent. */
function chaseThis({ thought, asked = '', answer = '', key, title, lens = null }) {
  const typed = state.objective.trim(), unsent = typed && !chasedFrom() && typed !== String(state.review?.question || '').trim() ? state.objective : '';
  const end = (words) => words + (/[.?!\u2026]$/.test(words) ? '' : '.');
  Object.assign(state, { proseMode: false, askMode: 'review', view: 'start', tablePlayback: false, chamberReady: false, chat: null, chatAsk: '', parentRunId: '', parentRunTitle: '', activeGoalId: '', onlyFor: null, picked: null, tellLead: '', attachDiff: false, workAlong: null, diffManifest: null, cameFrom: { key, title, thought } });
  takeLens(lens);
  toggleRail(false);
  fillAsk(end(thought) + '\n\n' + (asked ? 'This came up when we asked: "' + asked + '" ' : '') + (answer ? 'The answer to it so far: "' + answer + '" What did that miss, and what is the next step?' : 'What does it take, what could go wrong, and what is the first step?'));
  if (unsent) setToast('What you had typed is cleared.', ['Put it back', () => { state.cameFrom = null; fillAsk(unsent); }]);
}
/** Opens an ask, or the part of it a thought came from. */
function openKey(key) {
  const a = allAsks().find((x) => x.parts.some((p) => p.key === key)), p = a?.parts.find((x) => x.key === key);
  return p ? openPart(p) : openWork(key.startsWith('c:') ? { chatId: key.slice(2) } : { runId: key.slice(2) });
}
function askSign(p) {
  const sign = el('span', 'ask-sign');
  sign.innerHTML = p.council ? COUNCIL_SIGN : p.by && p.kind === 'lead' ? memberFace(p.by, '', '', 1) : '';
  if (!sign.innerHTML) sign.innerHTML = '<i class="ask-dot"></i>';
  sign.title = p.council ? 'The Council answered' : p.kind === 'lead' ? 'With your Lead' : '';
  sign.setAttribute('aria-hidden', 'true');
  return sign;
}
const WAITS_FOR_YOU = ['unanswered', 'keep', 'stuck', 'fix', 'blocked', 'yours', 'files', 'split'], GOES_ON = ['asking', 'working'];
/** When something was, short: the hour today, the day before that. */
const askWhen = (at) => (!Date.parse(at) ? '' : new Date(at).toDateString() === new Date().toDateString() ? hourOf(at) : dayOf(at));
function askSays(a) {
  if (a.state === 'asking') return 'Being answered now';
  if (a.state === 'unanswered') return 'No answer came';
  if (a.row) return workWords(a.row);
  if (a.open) return a.open + ' still open';
  return a.state === 'done' ? 'Done' : a.state === 'decided' ? 'You approved this' : a.council ? 'Answered' : a.parts.some((p) => p.kind === 'lead') ? 'With your Lead' : 'Not asked yet';
}
/** Puts a question nobody answered back in the box, with what it was about. It is not sent. */
function askOnceMore(p) {
  toggleRail(false);
  if (p.chatId) return openChat(p.chatId).then(() => fillAsk(p.words || p.title));
  const from = p.cameFrom && allAsks().find((a) => a.parts.some((x) => x.key === p.cameFrom));
  state.cameFrom = from ? { key: p.cameFrom, title: from.title, thought: p.words || p.title } : null;
  Object.assign(state, { proseMode: false, view: 'start', tablePlayback: false, chat: null, activeGoalId: p.goalId || '', parentRunId: p.parentRunId || '', parentRunTitle: '' });
  fillAsk(p.words || p.title);
}
function fillAsk(text) {
  const field = document.getElementById('northStar');
  state.objective = text;
  renderAll();
  field.value = text;
  field.focus();
}
function openPart(p) {
  if (p.pending === 'unanswered') return askOnceMore(p);
  if (p.pending) { toggleRail(false); Object.assign(state, { proseMode: false, view: 'start' }); return renderAll(); }
  return openWork(p);
}
/** The press on an ask itself: what waits for them, and otherwise where they left it. */
function openAsk(a) {
  const late = a.parts.findLast((p) => p.pending);
  if (late) return openPart(late.pending === 'unanswered' && a.parts.length === 1 ? { ...late, words: a.words } : late);
  return openWork(a.row || a.parts.at(-1));
}
let askPeek = ''; // the one that stands open because the mouse is there
const asksOpen = new Map(); // what someone opened or folded by hand
let askNaming = '';
function askParts(a, here) {
  const box = el('div', 'ask-parts');
  const link = (small, x) => {
    const row = el('button', 'ask-part'), text = el('span', '', x.title);
    row.type = 'button';
    row.title = x.title;
    text.prepend(el('small', '', small));
    row.append(el('span', 'ask-sign'), text);
    row.onclick = () => openKey(x.key);
    box.append(row);
  };
  if (a.from) link('Came from', a.from);
  a.parts.forEach((p, i) => {
    if (p.pending && a.parts.length === 1) return;
    const row = el('button', 'ask-part' + (here && ((p.runId && !inChat() && p.runId === (state.parentRunId || state.review?.runId)) || (p.chatId && inChat() && p.chatId === state.chat?.id)) ? ' here' : ''));
    row.type = 'button';
    const same = !i || p.title === a.title, who = p.kind === 'lead' ? !same && 'With your Lead' : p.kind === 'work' ? 'Work' : p.kind === 'goal' ? 'A goal you set' : 'Council';
    const text = el('span', '', p.pending ? p.title : p.kind === 'second' ? 'Second round' : p.kind === 'lead' && same ? 'Talk with ' + (AIS[p.by] || 'your Lead') : same && p.kind === 'council' ? (i ? 'Asked again' : 'First answer') : '');
    if (!text.textContent) text.append(p.kind === 'council' || p.kind === 'lead' ? el('span', 'yours', p.title) : p.title);
    text.append(el('small', '', [p.pending === 'unanswered' ? 'No answer came' : p.pending ? 'Being answered now' : who, p.turns > 1 && plural(p.turns, 'message'), askWhen(p.at)].filter(Boolean).join(' \u00b7 ')));
    row.append(askSign({ ...p, council: ['council', 'second'].includes(p.kind) }), text);
    row.title = p.title;
    row.onclick = () => openPart(p);
    if (i && !p.pending && ['council', 'lead'].includes(p.kind)) {
      const line = el('div', 'ask-line'), more = el('button', 'ask-chase', 'Chase this');
      more.type = 'button';
      more.title = CHASE_SAYS;
      more.setAttribute('aria-label', 'Chase this: ' + p.title);
      more.onclick = () => chaseThis({ thought: p.title, asked: a.words && a.words.length < 400 ? a.words : a.title, answer: p.step || '', key: p.key, title: a.title });
      line.append(row, more);
      box.append(line);
    } else box.append(row);
    if (!p.kept) return;
    const kept = el(p.hash ? 'button' : 'div', 'ask-part'), did = el('span', '', p.did || 'Kept');
    if (p.hash) { kept.type = 'button'; kept.onclick = () => openCommit(p.hash); did.prepend(el('code', 'hash', p.hash.slice(0, 7))); }
    kept.append(el('span', 'ask-sign'), did);
    did.append(el('small', '', 'In your project' + (p.by ? ' \u00b7 ' + p.by : '')));
    box.append(kept);
  });
  (a.chased || []).forEach((x) => link('You are chasing this', x));
  if (a.open) {
    const row = el('button', 'ask-part');
    row.type = 'button';
    row.append(el('span', 'ask-sign'), el('span', '', a.open + ' still open'));
    row.onclick = () => openPoint(a.point);
    box.append(row);
  }
  if (askNaming === a.key) {
    const field = el('input', 'ask-name');
    field.value = a.title;
    field.maxLength = 160;
    field.setAttribute('aria-label', 'Name of this ask');
    const save = async (name) => {
      if (askNaming !== a.key) return;
      askNaming = '';
      if (name === a.title) return renderRailAndRecent();
      const res = await callMcpTool('council_left', { op: 'name', ask: a.key, name, ...ideaFolder() });
      if (!res.ok) setToast(res.error || 'Could not save that name.'); else state.left = res.result?.structuredContent?.left || state.left;
      renderAll();
    };
    field.onkeydown = (e) => { if (e.key === 'Enter') save(field.value.trim()); else if (e.key === 'Escape') { e.stopPropagation(); save(a.title); } };
    field.onblur = () => save(field.value.trim());
    box.append(field);
    return box;
  }
  const row = el('div', 'ask-do'), put = (text, go) => { const b = el('button', '', text); b.type = 'button'; b.onclick = go; row.append(b); };
  put('Rename', () => { askNaming = a.key; renderRailAndRecent(); document.querySelector('.ask-name')?.select(); });
  const lost = a.parts.findLast((p) => p.pending === 'unanswered');
  if (lost) put('Remove', () => forgetAsk(lost));
  else if (a.row && !['keep', 'working'].includes(a.row.state)) put('Not needed any more', () => markWork(a.row));
  box.append(row);
  return box;
}
async function forgetAsk(p) {
  const res = await callMcpTool('council_left', { op: 'forget', ask: p.noteId, ...ideaFolder() });
  if (!res.ok) return setToast(res.error || 'Could not remove that.');
  state.left = res.result?.structuredContent?.left || state.left;
  renderAll();
}
function askRow(a, here) {
  const waits = a.state === 'yes' || a.state === 'goal' || WAITS_FOR_YOU.includes(a.state) || GOES_ON.includes(a.state), open = askPeek === a.key || (asksOpen.get(a.key) ?? here);
  const box = el('div', 'ask' + (here ? ' here' : '')), top = el('div', 'ask-top'), press = el('button', 'ask-open'), words = el('span', 'ask-words'), says = el('span', 'ask-says'), title = el('span', 'ask-title yours', a.title);
  if (waits) box.dataset.waits = a.state;
  press.type = 'button';
  if (here) press.setAttribute('aria-current', 'true');
  says.append(el(waits ? 'b' : 'span', '', askSays(a)), ' \u00b7 ' + askWhen(a.last).replace(' ', '\u00a0'));
  const path = a.row?.path && ['working', 'keep', 'stuck', 'fix'].includes(a.row.state) ? miniPath(a.row) : null; // how far the work is
  words.append(title, says, ...(path ? [path] : []));
  const lead = a.parts.findLast((p) => p.kind === 'lead');
  press.append(askSign(a.council ? { council: true } : lead || {}), words);
  press.onclick = () => { hideGlance(); box.classList.add('opening'); Promise.resolve(openAsk(a)).finally(() => box.classList.remove('opening')); };
  if (!open && a.row?.runId) lookInto(press, { runId: a.row.runId }); // it waits for something, so the card has the button for it
  else if (!open) press.glance = () => glanceAt(a); // unfolded, it is all there already
  const more = el('button', 'ask-more');
  more.type = 'button';
  more.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  more.setAttribute('aria-expanded', String(open));
  more.setAttribute('aria-label', (open ? 'Fold up: ' : 'What came of it: ') + a.title);
  more.onclick = () => { asksOpen.set(a.key, askPeek === a.key || !open); askPeek = ''; renderRailAndRecent(); };
  if (!open) more.peeks = () => { askPeek = a.key; renderRailAndRecent(); };
  box.onpointerleave = (e) => { if (e.pointerType === 'mouse' && askPeek === a.key) { askPeek = ''; renderRailAndRecent(); } };
  top.append(press, more);
  box.append(top, ...(open ? [askParts(a, here)] : []));
  return box;
}
/** Something serious. Its buttons are behind the arrow, like everything that came of an ask. */
function flagRow(f) {
  const open = askPeek === f.key || Boolean(asksOpen.get(f.key)), box = el('div', 'ask' + (open ? ' whole' : '')), top = el('div', 'ask-top'), press = el('button', 'ask-open'), words = el('span', 'ask-words');
  const turn = () => { asksOpen.set(f.key, askPeek === f.key || !open); askPeek = ''; renderRailAndRecent(); };
  box.dataset.waits = 'serious';
  press.type = 'button';
  words.append(el('span', 'ask-title', f.title), el('span', 'ask-says', f.small));
  press.append(el('span', 'ask-sign flag', '!'), words);
  press.onclick = turn;
  top.append(press);
  box.append(top);
  const more = el('button', 'ask-more'), show = () => { if (askPeek !== f.key && !asksOpen.get(f.key)) { askPeek = f.key; renderRailAndRecent(); } };
  more.type = 'button';
  more.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  more.setAttribute('aria-expanded', String(open));
  more.setAttribute('aria-label', (open ? 'Fold up: ' : 'What you can do: ') + f.title);
  more.onclick = turn;
  if (!open) press.peeks = more.peeks = show;
  box.onpointerleave = (e) => { if (e.pointerType === 'mouse' && askPeek === f.key) { askPeek = ''; renderRailAndRecent(); } };
  top.append(more);
  if (open) {
    const does = el('div', 'flag-does');
    does.append(...(f.why ? [el('p', '', f.why)] : []), ...f.acts.map(([text, go, look]) => { const b = el('button', 'btn' + (look === 'primary' ? ' primary' : ' ghost'), text); b.type = 'button'; b.onclick = go; return b; }));
    box.append(does);
  }
  return box;
}
/* ---- A quick look at an ask, without opening it ---- */
let askGlance = null;
const glancing = { from: null, next: null, wait: 0 };
/** The decision in large words, who was behind it, and what else came of it. The row itself has said the rest. */
function glanceAt(a) {
  const p = a.parts.findLast((x) => x.step) || a.parts.at(-1), run = [a.row, ...(state.recentRuns || [])].find((r) => r?.runId && r.runId === p.runId), rows = [], words = String(a.words || '').trim();
  if (words && words !== a.title) rows.push(el('p', 'yours', inRoom(words, 45)));
  if (p.step) rows.push(el('p', 'glance-step', inRoom(cleanPoint(p.step), 45)));
  const n = Number(run?.respondedCount || 0), by = run ? run.allowedProviders || [] : a.parts.some((x) => x.kind === 'lead') ? [p.by].filter(Boolean) : [];
  if (by.length || n) {
    const who = el('p', 'glance-who');
    who.innerHTML = by.slice(0, 7).map((id) => memberFace(id, '', '', 1)).join('');
    who.append(el('span', '', run ? (n < 2 ? 'One answer' : run.agreed ? (n === 2 ? 'Both agree' : 'All ' + n + ' agree') : n + ' answers') : 'A talk with your Lead'));
    rows.push(who);
  }
  if (a.parts.length > 1) rows.push(el('p', '', plural(a.parts.length - 1, 'more thing') + ' came of it'));
  return rows.length ? rows : [el('p', 'glance-step', a.title)];
}
function hideGlance() {
  clearTimeout(glancing.wait);
  glancing.from = glancing.next = null;
  if (askGlance?.matches(':popover-open')) askGlance.hidePopover();
}
/** Beside the list where that has the room. In a narrow window right under the ask, or above it. */
function showGlance(press) {
  const first = !askGlance.matches(':popover-open'), rail = document.getElementById('rail').getBoundingClientRect(), at = press.getBoundingClientRect(), zoom = press.currentCSSZoom || 1, beside = innerWidth - rail.right > 330;
  Object.assign(glancing, { from: press, next: null });
  askGlance.replaceChildren(...press.glance());
  askGlance.style.width = (beside ? 340 : Math.min(innerWidth - 16, 360)) / zoom + 'px';
  if (first) askGlance.showPopover();
  const h = askGlance.offsetHeight * zoom, under = at.bottom + 4;
  askGlance.style.left = (beside ? rail.right + 10 : 8) / zoom + 'px';
  askGlance.style.top = Math.max(8, beside ? Math.min(at.top, innerHeight - h - 8) : under + h <= innerHeight - 8 ? under : at.top - h - 4) / zoom + 'px';
  if (first && !restsNow()) askGlance.animate([{ opacity: 0, translate: beside ? '-6px 0' : '0 -6px' }, { opacity: 1, translate: '0 0' }], { duration: 170, easing: 'cubic-bezier(.23,1,.32,1)' });
}
function setUpGlance(list) {
  askGlance = el('div');
  askGlance.id = 'askGlance';
  askGlance.setAttribute('popover', 'manual');
  askGlance.setAttribute('aria-hidden', 'true'); // it repeats what a press opens
  document.body.append(askGlance);
  const areas = [list, document.getElementById('workFoot')].filter(Boolean);
  for (const area of areas) area.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons || !(e.movementX || e.movementY)) return;
    const press = e.target.closest('.ask-open,.done-row');
    if (!press?.glance) return hideGlance();
    if (press === glancing.from || press === glancing.next) return;
    clearTimeout(glancing.wait);
    glancing.next = press;
    // The first one waits a moment, so nothing pops up on the way through. From one to the next it is shorter
    glancing.wait = onceAtRest(() => { if (press.isConnected) showGlance(press); else hideGlance(); }, glancing.from ? 60 : 240);
  });
  for (const area of areas) for (const type of ['pointerleave', 'pointerdown', 'scroll', 'wheel']) area.addEventListener(type, hideGlance, { passive: true });
}
/** In a narrow window the list lies over the page. It slides in, and slides off what was opened from it. */
function slideRail(rail, opens) {
  hideGlance();
  lying = true; // what is under the mouse now was not pointed at
  if (!rail.animate || restsNow()) return;
  const away = { transform: 'translateX(-102%)' }, there = { transform: 'none' };
  if (opens) return void rail.animate([away, there], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' });
  // What slides off is a picture of the list as it was. The list itself is already being drawn anew
  const picture = rail.cloneNode(true), scrolled = document.getElementById('railHistory').scrollTop;
  picture.classList.add('leaving');
  picture.inert = true;
  picture.setAttribute('aria-hidden', 'true');
  rail.after(picture);
  picture.querySelector('#railHistory').scrollTop = scrolled;
  picture.animate([there, away], { duration: 220, easing: 'cubic-bezier(.4,0,.7,.2)', fill: 'forwards' }).finished.catch(() => {}).then(() => picture.remove());
}
/** At the empty box: what they asked last, so whoever comes back knows where they were. One press goes there. */
function drawLast(mode) {
  const box = flowEl('flowLast'), empty = mode === 'ask' && !state.parentRunId && !state.objective.trim() && state.askMode !== 'ideas';
  const a = empty && allAsks().find((x) => x.parts.some((p) => p.kind !== 'goal')), run = empty && !a && !standaloneCfg ? (state.recentRuns || [])[0] : null;
  const p = a && a.parts.findLast((x) => !['goal', 'work'].includes(x.kind)), words = a ? (a.named && a.parts.length === 1 ? a.title : p?.back || (p || a).title) : run ? run.question || run.title : '';
  const says = !words ? '' : p?.pending === 'unanswered' ? 'No answer came: ' : p?.pending ? 'Being answered now: ' : 'Last asked: ';
  box.hidden = !words;
  const when = says === 'Last asked: ' ? askWhen(a ? a.last : run.createdAt) : '', back = '\u21a9 ' + (when ? when + '\u2002' : '');
  if (box.dataset.shown !== says + when + words) {
    box.dataset.shown = says + when + words;
    // It leads back to where they left off, and looks like it: nobody takes their own old words for something to press next
    box.replaceChildren(says === 'Last asked: ' ? back : says, el('b', 'yours', words));
    box.title = 'Back to where you left off: ' + words;
    box.setAttribute('aria-label', (says === 'Last asked: ' ? 'Back to where you left off, ' + when + ': ' : says) + words);
  }
  box.onclick = () => (a ? openAsk(a) : openHistoricalRun(run.runId));
}
/** What waits for them stands first. Under it every ask, the one they were last at on top. */
function drawAsks(list) {
  if (askNaming && list.contains(document.activeElement) && document.activeElement.matches('.ask-name')) return; // someone is typing a name
  const asks = allAsks(), here = askHere(), checking = state.left?.checking?.busy ? state.left.checking : null, asksHow = dueCheckIn();
  const now = [here?.key, state.chat?.id, state.review?.runId, state.parentRunId, inChat()];
  const flags = needsYou(), key = JSON.stringify([asks, now, flags, [...asksOpen], askPeek, askNaming, checking, asksHow, state.details, new Date().toDateString()]);
  if (list.dataset.asks === key && list.childElementCount) return;
  list.dataset.asks = key;
  const waits = asks.filter((a) => WAITS_FOR_YOU.includes(a.state)), goes = asks.filter((a) => GOES_ON.includes(a.state)), rest = asks.filter((a) => !waits.includes(a) && !goes.includes(a)), rows = [], going = [];
  const line = (text, small, go) => { const b = el('button', 'ask-open'); b.type = 'button'; const w = el('span', 'ask-words'); w.append(el('span', 'ask-title', text), el('span', 'ask-says', small)); b.append(el('span', 'ask-sign'), w); b.onclick = go; const box = el('div', 'ask'); box.append(b); return box; };
  if (checking) going.push(line(checking.by + ' is looking which of ' + plural(checking.n, 'thing') + ' are already solved', 'Being checked now', openNeeded));
  if (asksHow) rows.push(line(checkInWords(asksHow), 'You kept this', openNeeded));
  rows.push(...waits.map((a) => askRow(a, a === here)));
  rows.unshift(...flags.map(flagRow));
  if (rows.length) rows.unshift(el('div', 'ask-head', 'Waiting for you'));
  going.push(...goes.map((a) => askRow(a, a === here)));
  if (going.length) rows.push(el('div', 'ask-head', 'Going on now'), ...going); // nothing is needed from anyone for these
  if (rest.length) rows.push(...(rows.length ? [el('div', 'ask-head', 'Everything you asked')] : []), ...rest.map((a) => askRow(a, a === here)));
  if (!rows.length) rows.push(el('div', 'work-none', 'What you ask is kept here from the moment you send it, with everything that comes of it.'));
  const at = list.scrollTop, focus = list.contains(document.activeElement) ? [...list.querySelectorAll('button')].indexOf(document.activeElement) : -1;
  hideGlance();
  list.replaceChildren(...rows);
  list.scrollTop = at;
  if (focus >= 0) list.querySelectorAll('button')[focus]?.focus({ preventScroll: true });
}
/** Below the asks: what is still open in all of them, and what got done. */
function renderYourWork() {
  const foot = document.getElementById('workFoot');
  if (!foot || !standaloneCfg) return;
  const steps = (state.left?.waiting || []).filter((w) => !['working', 'keep', 'stuck', 'fix'].includes(w.state)), points = allOpen().filter((p) => !p.fixing), waiting = steps.length, open = points.length;
  const last = state.left?.sessions?.[0] || null, done = last ? doneIn(last).length : 0, rows = [];
  const line = (text, n, go, few) => { const b = el('button', 'done-row'); b.type = 'button'; b.append(el('span', '', text), el('b', '', n)); b.onclick = () => { hideGlance(); go(); }; if (few?.length) b.glance = () => [...few.slice(0, 6).map((t) => el('p', '', inRoom(String(t || ''), 22))), ...(few.length > 6 ? [el('p', '', 'and ' + (few.length - 6) + ' more')] : [])]; rows.push(b); };
  if (waiting + open) line('Everything still open', String(waiting + open), openNeeded, [...steps.map((w) => w.step || w.title), ...points.map((p) => p.what)]);
  else if (state.left?.wants?.length) line('What you want this to be', '', openNeeded);
  if (done) line(last.now ? 'Done this session' : 'Done last time, ' + dayOf(last.from), String(done), () => openSession(last.id), doneIn(last).map((d) => d.text));
  if (state.takenOff && !state.takenOff.key) rows.push(undoLine());
  foot.replaceChildren(...rows);
  document.getElementById('railNeededCount').textContent = open;
  wordRailButton();
}
`.replace('%SIGN%', strandsSvg(false).replaceAll("'", '&#39;'));
