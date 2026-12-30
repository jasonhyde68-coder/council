/**
 * Where someone is, and every card they opened on the way. Back leads one step up, Home to the empty box, and each card leaves its
 * edge at the side: pointing at it fans the cards of this ask out, and a press or a pull opens one again exactly as it was.
 * A new ask starts without any. String.raw: no backticks or dollar-braces.
 */
export const CARDS_CSS = String.raw`
#flowWay{display:none}
.one-screen.has-way main.workspace>#flowWay{display:flex;order:9;align-self:center;box-sizing:border-box;margin:4px auto 8px;border:1px solid var(--line);border-radius:999px;background:var(--card);overflow:hidden}
.one-screen .flow-nav{display:grid;place-items:center;width:46px;height:34px;min-height:0;margin:0;padding:0;border:0;border-radius:0;background:none;color:var(--ink)}
.flow-nav .ico{width:17px;height:17px}
.flow-nav:enabled:hover{color:var(--accent)!important}
.one-screen .flow-nav:focus-visible{outline-offset:-3px}
.one-screen .flow-nav:disabled{opacity:.32;cursor:default}
@media (pointer:coarse){.one-screen .flow-nav{width:54px;height:44px}}
/* The pages beside the main screen have the same way back, so the menu from before stays away */
.one-screen.has-way #navTabs :is([data-view="start"],#tabReview),.one-screen.has-way #navTabs:not(:has(.nav-tab:not(.hidden,[data-view="start"],#tabReview))),.one-screen.has-way:not(.flow-on) #planRow{display:none!important}
.one-screen.has-way:not(.flow-on) header.topbar>.top-right{margin-left:auto}
.one-screen #viewReview.calm :is(#inspectReasoningBtn,#challengeDecisionBtn,#reviewTools,#toggleDetailsBtn,#backToStartBtn,#adviceHead,#reviewRunMeta,#watchBlackboardBtn,.action-send-row){display:none!important}
.one-screen #viewReview.calm #reviewPages{display:flex;align-items:center;justify-content:space-between;border:0;background:none}
.one-screen #reviewPages .btn.more::after{content:'';flex:none;width:6px;height:6px;margin-left:9px;border-right:1.6px solid;border-bottom:1.6px solid;transform:translateY(-2px) rotate(45deg)}
.one-screen:not(.calm-mode) #cardBack.first{animation:flowBackLit 2.4s ease-out 1}
@keyframes flowBackLit{0%,55%{color:var(--accent)}}
.one-screen.has-card :is(#backToStartBtn,#directBackBtn,#shipBackBtn,#promptsBackBtn,#shiplistBackBtn,#neededBackBtn,.page-back){display:none}
.one-screen.has-card #navTabs{display:none} /* Back and Home lead everywhere those did */
.flow-edge{position:fixed;z-index:30;top:50%;right:0;display:flex;align-items:center;transform:translateY(-50%)}
.flow-edge[hidden]{display:none}
.flow-grip{position:relative;box-sizing:border-box;width:30px;height:132px;padding:0;border:0;background:none;color:var(--muted);cursor:grab;touch-action:pan-y}
.flow-grip i{position:absolute;inset:0 0 0 auto;width:14px;border:1px solid var(--line);border-right:0;border-radius:9px 0 0 9px;background:var(--card);transition:transform .2s ease-out,border-color .2s}
.flow-grip i::after{content:'';position:absolute;top:50%;left:5px;width:2px;height:26px;border-radius:2px;background:currentColor;transform:translateY(-50%)}
.flow-edge:is(:hover,.open) .flow-grip i,.flow-grip:focus-visible i{border-color:var(--accent)}
.flow-grip:hover i{transform:translateX(-3px)}
.flow-fan{position:absolute;right:26px;top:50%;display:none;flex-direction:column;gap:10px;box-sizing:border-box;width:min(268px,calc(100vw - 40px));max-height:min(620px,calc(100dvh - 130px));padding:14px 14px 18px 18px;overflow:hidden auto;overscroll-behavior:contain;transform:translateY(-50%)}
.flow-edge.open .flow-fan{display:flex}
.flow-thumb{flex:none;display:block;box-sizing:border-box;width:100%;padding:7px 7px 8px;border:1px solid var(--line);border-radius:13px;background:var(--card);box-shadow:0 3px 9px rgb(0 0 0/.14);color:var(--ink);font:inherit;text-align:left;cursor:pointer;animation:flow-fans .26s cubic-bezier(.23,1,.32,1) backwards;animation-delay:calc(var(--n)*32ms);transition:transform .16s ease-out,border-color .16s}
.flow-thumb:is(:hover,:focus-visible){position:relative;border-color:var(--accent);transform:translateX(-6px)}
.flow-thumb.waits,.flow-thumb.waits:is(:hover,:focus-visible){border-color:var(--amber);box-shadow:0 0 0 1px var(--amber),0 3px 9px rgb(0 0 0/.14)}
.flow-edge .waits-word{display:block;padding:1px 5px 0;color:var(--amber);font-size:12.5px;font-style:normal;font-weight:600;line-height:17px}
.flow-edge.waits .flow-grip i{border-color:var(--amber);color:var(--amber)}
.flow-edge.pulls{opacity:0}
.flow-thumb small{display:block;padding:0 5px;color:var(--ink);font-size:12.5px;font-weight:600;line-height:17px}
.flow-thumb small+span{display:-webkit-box;margin:3px 5px 0;overflow:hidden;font:400 16px/1.25 var(--serif);-webkit-box-orient:vertical;-webkit-line-clamp:2}
.flow-shot{position:relative;display:block;overflow:hidden;border-radius:8px;background:var(--paper);pointer-events:none}
.flow-thumb .flow-shot{margin-bottom:6px}
.flow-big{position:absolute;right:298px;top:50%;display:none;padding:7px;border:1px solid var(--accent);border-radius:16px;background:var(--card);box-shadow:-12px 14px 44px rgb(0 0 0/.34);transform:translateY(-50%);cursor:pointer}
.flow-edge.open .flow-big:not(:empty){display:block}
@keyframes flow-fans{from{transform:translateX(46px);opacity:0}}
.flow-sheet{position:fixed;z-index:29;top:var(--top,58px);right:0;bottom:0;left:0;box-sizing:border-box;padding:12vh clamp(20px,12vw,190px);border-left:1px solid var(--accent);border-radius:18px 0 0 18px;background:var(--paper);box-shadow:-18px 0 50px rgb(0 0 0/.3);pointer-events:none;overflow:hidden}
.flow-sheet:has(>.flow-shot){padding:0}
.flow-sheet small{display:block;color:var(--muted);font-size:13px}
.flow-sheet>span:not(.flow-shot){display:-webkit-box;margin-top:10px;overflow:hidden;color:var(--ink);font:400 clamp(26px,3.1vw,42px)/1.14 var(--serif);-webkit-box-orient:vertical;-webkit-line-clamp:5}
@media (max-width:640px){
.flow-grip{width:24px;height:104px}.flow-grip i{width:9px}.flow-grip i::after{left:3px}.flow-fan{right:20px;width:min(232px,calc(100vw - 40px))}}
@media (max-height:460px){.flow-fan{max-height:calc(100dvh - 8px);padding-block:6px}.flow-grip{height:96px}}
@media (prefers-reduced-motion:reduce){.flow-thumb{animation:none;transition:none}.flow-grip i{transition:none}}
.one-screen.calm-mode .flow-thumb{animation:none}
`;

export const CARDS_JS = String.raw`
/* ---- Back, home, and the edge of every card ---- */
const cards = { all: [], trail: [], ahead: [], ask: '', still: false, soon: false, asking: false, shown: '' };
const CARD_PAGES = { review: 'The full answer', needed: 'Still open', changes: 'What changed', session: 'An earlier visit', idea: 'A goal of yours', ideas: 'Ideas', prompts: 'Questions to start from', shiplist: 'Saved ideas', direct: 'The instructions', ship: 'The check' };
const cardName = (r, at) => (at === 'answers' ? 'All answers' : at === 'next' ? (consensus(r) ? 'Consensus decision' : r.fromLead ? 'From your Lead' : 'Next step') : { ask: 'What was asked', work: 'The work', check: 'The check', done: 'What is done' }[at] || STAGE_WORDS[at]);
/** The card that is open, as something to come back to. Null at home, and nothing at all while something is on its way. */
function cardNow() {
  if (state.paused || state.proseMode || folderLoading || !currentFolder()) return undefined;
  const r = state.review, view = state.view, card = { folder: currentFolder(), view, runId: '', chatId: '', head: '' };
  const make = (key, label, more) => ({ ...card, key, label, ...more });
  if (view !== 'start') {
    if (!CARD_PAGES[view]) return undefined;
    const commit = view === 'changes' ? changesOf?.commit?.hash || '' : '', about = ['review', 'direct', 'ship'].includes(view) || (view === 'changes' && !commit);
    const id = about ? r?.runId || '' : view === 'idea' ? state.ideaOpen : view === 'session' ? state.sessionId : commit;
    return make(['v', view, id].join('|'), CARD_PAGES[view], { runId: about ? id : '', ideaOpen: state.ideaOpen || '', sessionId: state.sessionId || '', commit, head: about ? r?.doFirst || '' : view === 'idea' ? (state.left?.goals || []).find((g) => g.id === id)?.title || '' : '' }); // the others say it with their name
  }
  if (!hasFlow()) return undefined;
  const mode = flowMode();
  if (mode === 'work' || mode === 'setup') return undefined;
  if (mode === 'chat') {
    if (!state.chat?.id) return undefined;
    const last = (state.chat.turns || []).at(-1);
    return make('c|' + state.chat.id, 'Talk with ' + (AIS[last?.by] || 'your Lead'), { chatId: state.chat.id, head: last?.ask || state.chat.title || '', words: state.objective });
  }
  if (mode === 'answer' || mode === 'behind') {
    const at = mode === 'answer' ? 'next' : stageOpen(r), who = at === 'answers' ? readsOf(r) : '', find = who ? openFind(r) : null;
    const label = who ? (find ? 'What only ' : '') + memberName({ seat: who }) + (find ? ' saw' : ' answered') : cardName(r, at);
    const said = who && answersAtSeats(r).find((a) => a?.name === who)?.parsed;
    return make(['r', r.runId, at, who, find ? find.i : ''].join('|'), label, { runId: r.runId, at, who, itself: !who && !flow.stage && !flow.behind, find: find ? find.i : null, details: Boolean(state.details),
      head: find ? find.what || '' : said ? said.recommended_action || said.verdict || '' : at === 'ask' ? thoughtOf(r.question) : at === 'answers' ? (consensus(r) && !r.agreedStep ? howSure({}, r).split(' \u00b7 ')[1].replace(/^./, (c) => c.toUpperCase()) : stageSays('answers', '', r)) : r.doFirst || thoughtOf(r.question) });
  }
  if (state.parentRunId) return make('f|' + state.parentRunId, 'Your follow-up', { parentRunId: state.parentRunId, parentRunTitle: state.parentRunTitle, goalId: state.activeGoalId, lens: state.lens || null, words: state.objective, head: state.objective.trim() || state.parentRunTitle });
  return null;
}
/** Which ask a card belongs to. A new one has no name until "Your work" knows it. */
function askOfCard(c) {
  const real = c.runId || c.chatId || c.parentRunId ? askOf(c.chatId ? { chatId: c.chatId } : { runId: c.runId || c.parentRunId })?.key : '';
  if (real && real !== c.ask) {
    const was = c.ask;
    if (String(was).startsWith('new')) for (const x of cards.all) if (x.ask === was) x.ask = real;
    if (cards.ask === was) cards.ask = real;
    c.ask = real;
  }
  return c.ask;
}
const knownAsk = (c) => (c.runId || c.chatId || c.parentRunId ? askOf(c.chatId ? { chatId: c.chatId } : { runId: c.runId || c.parentRunId })?.key : '') || '';
/** An answer that just came in is not on the list yet, and then the way stays. */
const sameAsk = (a, b) => { const x = knownAsk(a), y = knownAsk(b); return !x || !y || x === y; };
/** Called with every picture. Some only pass by on the way to another one, so it looks once they are all drawn. */
function noteCard() {
  if (cards.soon) return;
  cards.soon = true;
  queueMicrotask(() => { cards.soon = false; noteNow(); });
}
/** A card that opens is remembered, and at home the way there is put aside. */
function noteNow() {
  if (cards.still || (standaloneCfg && tabRestoring)) return;
  const asked = !state.parentRunId && !state.chat && !state.activeGoalId && !state.holding && (!isIdle() || state.chatAsk);
  if (asked && !cards.asking) Object.assign(cards, { ask: 'new' + Date.now(), trail: [], ahead: [] }); // a new ask has its own cards
  cards.asking = Boolean(asked);
  const now = cardNow();
  if (now) {
    const had = cards.all.find((c) => c.key === now.key && c.folder === now.folder), c = had ? Object.assign(had, now) : { ...now, ask: cards.ask, scroll: {} };
    if (cards.all.at(-1) !== c) cards.all = [...cards.all.filter((x) => x !== c), c].slice(-40); // the one they were at last is the first at the edge
    if (cards.trail.at(-1) !== c) {
      const up = cards.trail.indexOf(c);
      if (up >= 0) cards.ahead = cards.trail.splice(up + 1).reverse(); // on the way back, by whatever button
      else {
        if (cards.ahead.at(-1) === c) cards.ahead.pop(); else cards.ahead = []; // another way was taken, so there is nothing ahead of it any more
        const asks = cards.trail.at(-1);
        if (asks?.itself && now.itself && asks.runId === now.runId) { cards.trail.pop(); cards.all = cards.all.filter((x) => x !== asks); } // the work went on by itself, so it is still the same card
        if (asks?.parentRunId && !now.parentRunId) { // the follow-up was sent, or left
          cards.trail.pop();
          if (now.runId && now.runId !== asks.parentRunId) cards.all = cards.all.filter((x) => x !== asks);
        }
        const way = cards.trail.filter((x) => x.folder === c.folder && sameAsk(x, c)); // back never leads into another ask
        if (way.length || !c.way) c.way = way.map((x) => x.key).slice(-12);
        cards.trail = [...way, c].slice(-30);
      }
    }
    if (c.runId || c.chatId || c.parentRunId) { const ask = askOfCard(c); if (ask !== cards.ask) cards.ask = ask; }
  } else if (now === null) {
    if (cards.trail.length) cards.ahead = [cards.trail.at(-1)];
    cards.trail = [];
  }
  document.body.classList.toggle('has-card', Boolean(now));
  drawWay();
  drawEdge();
  if (now) shoot(cards.trail.at(-1));
  keepCards();
}
/** Back, Home and Forward stand at the bottom, always in the same place, on every page that has somewhere to go. What leads nowhere right now only goes quiet. */
const isAhead = () => { const c = cards.ahead.at(-1); return c && c.folder === currentFolder() && isIdle() && !state.chatAsk ? c : null; };
function drawWay() {
  const open = document.body.classList.contains('has-card'), next = isAhead();
  document.body.classList.toggle('has-way', Boolean(open || next));
  const back = flowEl('cardBack');
  if (open && back.disabled && !backShown) { backShown = true; back.classList.add('first'); } // the way back is lit once, the first time there is one
  back.disabled = flowEl('cardHome').disabled = !open;
  flowEl('cardForward').disabled = !next;
  flowEl('cardForward').title = next ? 'Forward to: ' + next.label : 'Forward';
}
let backShown = false;
async function cardForward() {
  const c = isAhead();
  if (c && !(await openCard(c))) { cards.ahead.pop(); drawWay(); }
}
/* ---- What a card looked like: a copy of the page as it stood, kept until the window closes. It is only a picture, nothing in it can be used ---- */
const shots = new Map();
let shotSoon = 0, shotLook = null;
function shoot(c) {
  clearTimeout(shotSoon);
  shotSoon = setTimeout(() => {
    const from = c && c === cards.trail.at(-1) && isIdle() && !document.querySelector('dialog[open]') ? (c.view === 'start' ? flowEl('flow') : document.querySelector('main.workspace')) : null;
    if (!from?.offsetWidth || !from.attachShadow) return;
    shots.delete(c.key);
    let copy = from.cloneNode(true);
    copy.querySelector('#flowWay')?.remove(); // the way out is no part of the picture
    copy.style.cssText += ';display:' + getComputedStyle(from).display + '!important;position:absolute;inset:0;margin:0;width:' + from.offsetWidth + 'px;height:' + from.offsetHeight + 'px';
    // What is around it comes along empty, because its look depends on where it stands
    for (let n = from.parentElement; n && n !== document.body; n = n.parentElement) { const around = n.cloneNode(false); around.style.cssText = 'display:contents!important'; around.append(copy); copy = around; }
    shots.set(c.key, { copy, w: from.offsetWidth, h: from.offsetHeight, as: [...document.body.attributes].map((a) => [a.name, a.value]) });
    if (shots.size > 12) shots.delete(shots.keys().next().value);
    if (cards.all.at(-1) === c) cards.shown = '';
  }, 450);
}
function shotOf(c, wide, most = 1) {
  const shot = shots.get(c.key);
  if (!shot) return null;
  if (!shotLook) {
    shotLook = new CSSStyleSheet();
    shotLook.replaceSync([...document.querySelectorAll('style')].map((s) => s.textContent).join('\n') + '\n*,*::before,*::after{animation:none!important;transition:none!important}');
  }
  const box = el('span', 'flow-shot'), root = box.attachShadow({ mode: 'open' }), page = document.createElement('body'), size = wide / shot.w, copy = shot.copy.cloneNode(true);
  for (const [name, value] of shot.as) page.setAttribute(name, value);
  root.adoptedStyleSheets = [shotLook];
  page.inert = true;
  page.style.cssText = 'position:absolute;inset:0 auto auto 0;display:block;margin:0;padding:0;overflow:hidden;width:' + shot.w + 'px;height:' + shot.h + 'px;min-height:0;transform-origin:0 0;transform:scale(' + size + ')';
  page.append(copy);
  root.append(page);
  box.setAttribute('aria-hidden', 'true');
  box.style.width = wide + 'px';
  box.style.height = Math.round(Math.min(shot.h * size, wide * most)) + 'px';
  return box;
}
function keepCards() {
  if (!standaloneCfg) return;
  try { sessionStorage.setItem('council-cards', JSON.stringify({ ask: cards.ask, all: cards.all, trail: cards.trail.map((c) => c.key), ahead: cards.ahead.map((c) => c.key) })); } catch {}
}
/** After a refresh the same card is open again, with the way back and the edges as they were. */
async function cardsAgain() {
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem('council-cards') || 'null'); } catch {}
  if (!Array.isArray(saved?.all)) return;
  const find = (keys) => (keys || []).map((key) => saved.all.find((c) => c.key === key)).filter(Boolean);
  Object.assign(cards, { ask: saved.ask || '', all: saved.all, trail: find(saved.trail), ahead: find(saved.ahead) });
  const last = cards.trail.at(-1);
  if (last && last.folder === currentFolder() && isIdle()) await openCard(last);
}
/** Opens a card as it was left: the same part, the same place in it, the same words in the box. */
async function openCard(c) {
  const revision = folderRevision;
  cards.still = true;
  try {
    if (c.runId && state.review?.runId !== c.runId) await (standaloneCfg ? openHere({ runId: c.runId }) : openHistoricalRun(c.runId));
    if (revision !== folderRevision || (c.runId && state.review?.runId !== c.runId)) return false;
    if (c.chatId && state.chat?.id !== c.chatId) { await openChat(c.chatId); if (state.chat?.id !== c.chatId) return false; }
    if (c.view === 'changes' && (c.commit ? changesOf?.commit?.hash !== c.commit : changesOf?.r?.runId !== c.runId)) await (c.commit ? openCommit(c.commit) : openChanges(state.review));
    if (c.view === 'direct' && !state.directive) return false;
    toggleRail(false);
    const answer = Boolean(c.at);
    Object.assign(state, { proseMode: false, view: c.view, askMode: c.view === 'start' ? 'review' : state.askMode, tablePlayback: answer, chat: c.chatId ? state.chat : null, chatAsk: '', chamberReady: false,
      parentRunId: c.parentRunId || '', parentRunTitle: c.parentRunTitle || '', saidBy: c.who ? { run: c.runId, name: c.who, find: c.find ?? undefined } : null });
    if (answer && c.details !== undefined) state.details = c.details;
    if (c.ideaOpen) state.ideaOpen = c.ideaOpen;
    if (c.sessionId) state.sessionId = c.sessionId;
    if (c.parentRunId) Object.assign(state, { lens: c.lens, activeGoalId: c.goalId || '' });
    if (c.words !== undefined) state.objective = flowEl('northStar').value = c.words;
    Object.assign(flow, { sure: '', behind: c.at === 'answers' ? c.runId : '', stage: answer && c.at !== 'answers' ? { run: c.runId, id: c.at } : null });
  } finally { cards.still = false; }
  if (!cards.trail.length) cards.trail = (c.way || []).map((key) => cards.all.find((x) => x.key === key)).filter(Boolean); // the way back is still the way they came
  renderAll();
  requestAnimationFrame(() => requestAnimationFrame(() => { for (const [id, top] of Object.entries(c.scroll || {})) { const n = document.getElementById(id); if (n) n.scrollTop = top; } }));
  return true;
}
/** One step up. From the first card that is home. */
async function cardBack() {
  const to = cards.trail.at(-2);
  if (!to) return goHome();
  cards.ahead.push(cards.trail.pop());
  if (!(await openCard(to))) goHome();
}
/** Home, with the card put to the side. What belongs to it, like the words of a follow-up, waits in it. Anything else that was typed stays in the box. */
function goHome() {
  const c = cards.trail.at(-1), own = c?.words !== undefined, typed = own || state.objective.trim() === String(state.review?.question || '').trim() ? '' : state.objective;
  slideAway();
  Object.assign(state, { proseMode: false, askMode: 'review', view: 'start', tablePlayback: false, chamberReady: false, chat: null, chatAsk: '', parentRunId: '', parentRunTitle: '', activeGoalId: '', saidBy: null, objective: typed, ...(own ? { attachDiff: false, workAlong: null, lens: null } : {}) });
  Object.assign(flow, { sure: '', behind: '', stage: null, tweak: null });
  flowEl('northStar').value = typed;
  toggleRail(false);
  renderAll();
}
const sheetOf = (c) => { const s = el('div', 'flow-sheet'); s.setAttribute('aria-hidden', 'true'); s.style.setProperty('--top', Math.round(document.querySelector('header.topbar').getBoundingClientRect().bottom) + 'px'); const shot = shotOf(c, innerWidth, 9); s.append(...(shot ? [shot] : [el('small', '', c.label), el('span', '', c.head)])); document.body.append(s); return s; };
/** The card goes to its edge, so it can be seen where it went. */
function slideAway() {
  const c = cards.trail.at(-1);
  if (!c || restsNow()) return;
  const s = sheetOf(c);
  pictureFrom(s, { x: innerWidth - 36, y: innerHeight / 2 - 40, w: 60, h: 80 }, true).then(() => s.remove());
}
/** New work comes in on the same screen: what was there steps back and fades, and waits at the edge. */
function stepBack() {
  const c = cards.trail.at(-1);
  if (!c || restsNow() || !shots.has(c.key)) return () => {};
  const s = sheetOf(c), page = flowEl('flow');
  s.style.transform = 'none';
  return () => {
    s.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.955)', opacity: 0 }], { duration: 340, easing: 'cubic-bezier(.3,0,.2,1)' }).finished.catch(() => {}).then(() => s.remove());
    page.animate([{ transform: 'translateX(54px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 60, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' });
  };
}
async function pullOpen(c, s = null, from = 1, small = null) {
  const spot = small?.getClientRects().length ? boxOf(small) : null; // the picture that was pressed becomes the page
  shutFan();
  if (!s && !restsNow()) s = sheetOf(c);
  if (s) {
    s.style.transform = 'none';
    if (spot && !restsNow()) await pictureFrom(s, spot);
    else if (!restsNow()) await s.animate([{ transform: 'translateX(' + from * 100 + '%)' }, { transform: 'none' }], { duration: 60 + 200 * from, easing: 'cubic-bezier(.23,1,.32,1)' }).finished.catch(() => {});
  }
  const ok = await openCard(c);
  if (!ok) { cards.all = cards.all.filter((x) => x !== c); setToast('That card cannot be opened again.'); renderAll(); }
  if (s) s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: restsNow() ? 1 : 160 }).finished.catch(() => {}).then(() => s.remove());
}
/** The cards of this ask that are not open now, the last one first. */
function edgeCards() {
  const open = cards.trail.at(-1), folder = currentFolder();
  return cards.all.filter((c) => c !== open && c.folder === folder && askOfCard(c) === cards.ask && !(c.key.startsWith('f|') && !c.words?.trim())).slice(-7).reverse();
}
/** What somebody has to decide at this card, in words. Nothing while it is being worked on, and nothing once it is decided. */
const waitsAt = (c) => { const w = c?.runId && (state.left?.waiting || []).find((x) => x.runId === c.runId); return w && ['keep', 'fix', 'stuck', 'yes', 'yours', 'split', 'files', 'blocked'].includes(w.state) ? workWords(w) : ''; };
let fanWait = 0;
function shutFan() { clearTimeout(fanWait); const box = flowEl('cardEdge'); box?.classList.remove('open'); box?.firstChild.setAttribute('aria-expanded', 'false'); }
function openFan() { clearTimeout(fanWait); const box = flowEl('cardEdge'); box.classList.add('open'); box.firstChild.setAttribute('aria-expanded', 'true'); }
function drawEdge() {
  const box = flowEl('cardEdge');
  if (!box) return;
  const list = isIdle() && !state.chatAsk ? edgeCards() : [], waits = list.map((c, i) => (list.findIndex((x) => x.runId === c.runId) === i ? waitsAt(c) : '')); // several cards of one answer: only the last one asks
  const key = JSON.stringify(list.map((c, i) => [c.key, c.label, c.head, waits[i]]));
  if (key === cards.shown || (cards.shown && box.classList.contains('open') && box.matches(':hover'))) return; // not under the pointer
  cards.shown = key;
  box.hidden = !list.length;
  box.classList.toggle('waits', waits.some(Boolean));
  if (!list.length) return shutFan();
  const [grip, fan, big] = box.children;
  big.replaceChildren();
  grip.setAttribute('aria-label', 'Open again: ' + list[0].label + (list.length > 1 ? '. ' + list.length + ' cards of this ask are here' : ''));
  fan.replaceChildren(...list.map((c, i) => {
    const b = el('button', 'flow-thumb');
    b.type = 'button';
    b.style.setProperty('--n', i);
    const head = String(c.head || '').replace(/\s+/g, ' ').slice(0, 160), shot = shotOf(c, innerWidth > 640 ? 218 : 182, .62);
    b.append(...(shot ? [shot] : []), el('small', '', c.label), ...(head && !shot ? [el('span', '', head)] : []), ...(waits[i] ? [el('em', 'waits-word', waits[i])] : []));
    if (waits[i]) b.classList.add('waits');
    if (head) b.setAttribute('aria-label', c.label + ': ' + head + (waits[i] ? '. ' + waits[i] : ''));
    b.onclick = () => pullOpen(c, null, 1, shot);
    // Pointing at one shows it large enough to read
    const large = (e) => { if (e.pointerType === 'touch' || innerWidth < 900 || !shot) return; big.replaceChildren(shotOf(c, Math.min(720, innerWidth - 420), .7)); big.onclick = () => pullOpen(c, null, 1, big.firstChild); big.card = c; };
    let near = 0;
    b.addEventListener('pointerenter', (e) => { near = onceAtRest(() => large(e), 120); });
    b.addEventListener('pointerleave', () => clearTimeout(near));
    b.addEventListener('focus', large);
    return b;
  }));
}
function setUpCards(page) {
  const nav = (id, word, path, go) => { const b = el('button', 'icon-btn flow-nav'); b.type = 'button'; b.id = id; b.title = word; b.setAttribute('aria-label', word); b.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + path + '</svg>'; b.onclick = go; return b; };
  const way = el('nav');
  way.id = 'flowWay';
  way.setAttribute('aria-label', 'Back, home and forward');
  way.append(nav('cardBack', 'Back', '<path d="m15 5-7 7 7 7"/>', cardBack), nav('cardHome', 'Home', '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>', goHome), nav('cardForward', 'Forward', '<path d="m9 5 7 7-7 7"/>', cardForward));
  page.append(way);
  const box = el('div', 'flow-edge'), grip = el('button', 'flow-grip'), fan = el('div', 'flow-fan'), big = el('div', 'flow-big');
  box.id = 'cardEdge';
  box.hidden = true;
  grip.type = 'button';
  grip.setAttribute('aria-expanded', 'false');
  fan.setAttribute('role', 'group');
  fan.setAttribute('aria-label', 'Cards of this ask');
  big.setAttribute('aria-hidden', 'true');
  whenMouseSettles(big, 22, () => { const c = big.card; if (c && big.firstChild) goCloser(c, big.firstChild, (pic) => pullOpen(c, null, 1, pic), 2); });
  grip.append(el('i'));
  box.append(grip, fan, big);
  document.body.append(box);
  box.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !e.buttons) { clearTimeout(fanWait); fanWait = onceAtRest(openFan, 160); } });
  fan.addEventListener('scroll', () => big.replaceChildren(), { passive: true });
  box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { clearTimeout(fanWait); fanWait = setTimeout(shutFan, LEAVE_MS); } });
  box.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) openFan(); });
  box.addEventListener('focusout', (e) => { if (!box.contains(e.relatedTarget)) shutFan(); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); shutFan(); } });
  document.addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) shutFan(); });
  // A pull at the edge brings the last card along. Let go early and it slips back
  let pull = null, pulled = false;
  grip.addEventListener('pointerdown', (e) => { if (e.button) return; const c = edgeCards()[0]; if (!c) return; pulled = false; pull = { c, x: e.clientX, at: e.clientX, when: e.timeStamp, sheet: null }; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener('pointermove', (e) => {
    if (!pull) return;
    pull.fast = (pull.at - e.clientX) / Math.max(1, e.timeStamp - pull.when);
    Object.assign(pull, { at: e.clientX, when: e.timeStamp });
    if (!pull.sheet && pull.x - e.clientX < 8) return;
    if (!pull.sheet) { shutFan(); pull.sheet = sheetOf(pull.c); pulled = true; box.classList.add('pulls'); }
    pull.sheet.style.transform = 'translateX(' + Math.max(0, Math.min(innerWidth, e.clientX)) + 'px)';
  });
  const letGoOf = (e, off = false) => {
    if (!pull) return;
    const { c, sheet, x, fast = 0 } = pull, left = Math.max(0, Math.min(1, e.clientX / innerWidth));
    pull = null;
    box.classList.remove('pulls');
    if (!sheet) return;
    if (!off && x - e.clientX > 24 && (1 - left > .28 || fast > .5)) return pullOpen(c, sheet, left);
    sheet.animate([{ transform: sheet.style.transform }, { transform: 'translateX(100%)' }], { duration: restsNow() ? 1 : 200, easing: 'ease-out' }).finished.catch(() => {}).then(() => sheet.remove());
  };
  grip.addEventListener('pointerup', letGoOf);
  grip.addEventListener('pointercancel', (e) => letGoOf(e, true));
  let touch = false;
  grip.addEventListener('pointerdown', (e) => { touch = e.pointerType !== 'mouse'; });
  grip.onclick = () => { if (pulled) { pulled = false; return; } const c = edgeCards()[0], box = flowEl('cardEdge'); if (touch && !box.classList.contains('open')) return openFan(); if (c) pullOpen(c); };
  // What someone types into a follow-up or a talk, and where they are in a card, is kept while they are in it
  document.addEventListener('input', (e) => { const c = cards.trail.at(-1); if (e.target.id !== 'northStar' || c?.words === undefined || cards.still) return; c.words = e.target.value; if (c.parentRunId) c.head = c.words.trim() || c.parentRunTitle; keepCards(); });
  document.addEventListener('scroll', (e) => { const c = cards.trail.at(-1); if (c && !cards.still && e.target.id && document.body.classList.contains('has-card')) c.scroll[e.target.id] = e.target.scrollTop; }, { capture: true, passive: true });
}
`;
