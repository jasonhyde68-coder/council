/**
 * The chat with the Lead: the same table, grown long. Nobody leaves the room. The members sit along its sides, the Lead at its head, and what is said lies on the table.
 *
 * - It takes that size by itself when a chat starts and goes back to a round table when everyone is asked or something new begins.
 * - Without room beside the table (the class 'long' says there is), everyone sits in one row along the top.
 * - How it moves: holdTable remembers where everything is before the page changes, stretchTable plays the way from there.
 *
 * '@C' stands for the page with a chat, '@L' for one with room at the sides. String.raw: no backticks or dollar-braces.
 */

export const LONG_TABLE_CSS = String.raw`
@property --long-round{syntax:'<length>';inherits:true;initial-value:44px}
@property --long-rim{syntax:'<length>';inherits:true;initial-value:14px}

/* The table itself: a rim, and one surface in it for everything that is said and written */
.one-screen #longTable{display:none}
.one-screen #viewStart:is(.chatting,.table-moves) #longTable{position:absolute;z-index:-1;inset:0;display:block;box-sizing:border-box;border:1px solid color-mix(in srgb,var(--line) 86%,transparent);border-radius:var(--long-round);pointer-events:none}
.one-screen #viewStart #longTable::after{content:'';position:absolute;inset:var(--long-rim);display:block;border:1px solid var(--box-edge,var(--rim-key,var(--line)));border-radius:calc(var(--long-round) - var(--long-rim)*.7);background:var(--box,linear-gradient(150deg,var(--pane,transparent),transparent 48%),var(--card))}
@C #councilTableStage:has(#composerCard:focus-within) #longTable::after{border-color:var(--accent)}

@C{max-width:1640px;gap:0;padding-bottom:0}
@C .meta-row{margin-top:0}
@C #councilTableWrap{flex:1 1 0!important;display:flex;min-height:0;margin:0;padding:0 8px;background:none}
@C #councilTableStage[data-count]{display:flex;flex:1;flex-flow:column nowrap;align-items:stretch;gap:6px;width:100%;min-width:0;max-width:960px;margin:0 auto;padding:0 20px 18px;box-sizing:border-box}
@C :is(#workStart,#startLine,#vacantChairs,#chamberCard,#councilTableSub){display:none!important}
.one-screen #viewStart.chatting>:is(.intro,#firstRunBanner,#expectBox),.one-screen #viewStart:not(.ideas-mode)>.intro,.one-screen #viewStart:not(.ideas-mode)>#expectBox{display:none}
.one-screen:has(#viewStart.chatting:not(.hidden)) .subbar{display:none}
@C #leadRow{position:static;order:0;display:flex;flex:1 1 0;flex-direction:column;gap:12px;width:100%;min-height:0}
@C:not(.long) #leadRow{gap:20px}
@C .lead-talk-box{display:flex;flex:1 1 0;flex-direction:column;min-width:0;min-height:0;padding:0 14px;border:0;background:none;box-shadow:none}
@C .table-center-surface{position:static;order:0;flex:none;width:100%;margin:0;padding:0}
@C #councilTableStage[data-count] .table-center-surface::before,@C #councilTableStage[data-count] .table-center-surface::after{content:none}
@C #councilTableStage #composerCard:not(.hidden){margin:0;padding:10px 14px 2px;border:0;border-top:1px solid color-mix(in srgb,var(--ink) 14%,transparent);border-radius:0;background:none;box-shadow:none;backdrop-filter:none}
@C #composerCard::before{content:none}
@C #composerCard #northStar{height:auto;min-height:44px;max-height:22vh;padding:4px 2px;border-color:transparent;outline:none;background-color:transparent;box-shadow:none;field-sizing:content;resize:none}
@C #newChatBtn{display:inline-flex;font-size:12.5px;white-space:nowrap}

/* One row along the top: the Lead with its words, everyone else beside it, each with what is left */
@C .lead-side{display:flex;flex:none;align-items:center;gap:12px;height:46px;padding:0 2px}
@C:not(.long) #longTable{top:50px}
@C:not(.long) #newChatBtn{margin-left:auto}
@C:not(.long) .lead-side .table-slot{display:block;align-self:center;width:auto;height:auto;margin:0;transform:none}
@C:not(.long) .lead-side .table-chair{display:grid;grid-template:auto auto/auto auto 1fr;align-items:center;gap:0 8px;width:auto;min-width:0;height:auto;min-height:0;margin:0;padding:0;border:0;border-radius:10px;background:none;box-shadow:none;line-height:1.25;text-align:left}
@C:not(.long) .lead-side .chair-face{grid-area:1/1/3/2;width:32px;height:32px;margin:0}
@C:not(.long) .lead-side .orchestrator-chair .chair-face{width:44px;height:44px}
@C:not(.long) .lead-side .chair-mascot{width:100%;height:100%;margin:0}
@C:not(.long) .lead-side :is(.orb-words,.orb-who,.orb-left){display:contents}
@C:not(.long) .lead-side :is(.chair-name,.chair-model){justify-content:flex-start;width:auto;max-width:150px;margin:0;overflow:hidden;font-size:12.5px;text-overflow:ellipsis;white-space:nowrap}
@C:not(.long) .lead-side .chair-name{grid-area:1/2;color:var(--ink);font-weight:650}
@C:not(.long) .lead-side .chair-model{grid-area:2/2/3/4;color:var(--accent);font-weight:600}
@C .chair-left{grid-area:1/3;color:var(--muted);font-size:12.5px;font-weight:650;font-variant-numeric:tabular-nums;white-space:nowrap}
@C .chair-left.warn{color:var(--amber)}
@C .chair-left.low{color:var(--spent,var(--rose))}
@C .chair-left.do{color:var(--accent)}
@C:not(.long) .lead-side :is(.chair-crown,.chair-status,.chair-billing,.chair-bubble,.chair-pay,.orchestrator-note){display:none}
/* No room for all the names: the Lead keeps its own, the others are an orb with their number under it */
@C:not(.long) :is([data-count="6"],[data-count="7"]) .lead-side .table-chair:not(.orchestrator-chair){grid-template:auto auto/auto;gap:1px}
@C:not(.long) :is([data-count="6"],[data-count="7"]) .lead-side .table-chair:not(.orchestrator-chair) .chair-face{grid-area:1/1;justify-self:center}
@C:not(.long) :is([data-count="6"],[data-count="7"]) .lead-side .table-chair:not(.orchestrator-chair) .chair-left{grid-area:2/1;justify-self:center;font-size:11px;line-height:1.1}
@C:not(.long) :is([data-count="6"],[data-count="7"]) .lead-side .table-chair:not(.orchestrator-chair) .orb-words,@C:not(.long) :is([data-count="6"],[data-count="7"]) .lead-side .table-chair:not(.orchestrator-chair) .chair-left.worded{display:none}
@container(max-width:960px){
@C:not(.long) [data-count="5"] .lead-side .table-chair:not(.orchestrator-chair){grid-template:auto auto/auto;gap:1px}
@C:not(.long) [data-count="5"] .lead-side .table-chair:not(.orchestrator-chair) .chair-face{grid-area:1/1;justify-self:center}
@C:not(.long) [data-count="5"] .lead-side .table-chair:not(.orchestrator-chair) .chair-left{grid-area:2/1;justify-self:center;font-size:11px;line-height:1.1}
@C:not(.long) [data-count="5"] .lead-side .table-chair:not(.orchestrator-chair) .orb-words,@C:not(.long) [data-count="5"] .lead-side .table-chair:not(.orchestrator-chair) .chair-left.worded{display:none}
}
@container(max-width:760px){
@C:not(.long) .lead-side .table-chair:not(.orchestrator-chair){grid-template:auto auto/auto;gap:1px}
@C:not(.long) .lead-side .table-chair:not(.orchestrator-chair) .chair-face{grid-area:1/1;justify-self:center}
@C:not(.long) .lead-side .table-chair:not(.orchestrator-chair) .chair-left{grid-area:2/1;justify-self:center;font-size:11px;line-height:1.1}
@C:not(.long) .lead-side .table-chair:not(.orchestrator-chair) .orb-words,@C:not(.long) .lead-side .table-chair:not(.orchestrator-chair) .chair-left.worded{display:none}
}
@media (max-width:760px){
@C #councilTableStage[data-count]{padding:0 11px 12px}
@C{--long-round:28px;--long-rim:7px}
@C :is(.lead-talk-box,#councilTableStage #composerCard:not(.hidden)){padding-left:6px;padding-right:6px}
@C .lead-side{--row-orb:28px;gap:11px}
@C [data-count="6"] .lead-side,@C [data-count="7"] .lead-side{--row-orb:24px;gap:6px}
@C:not(.long) .lead-side .chair-face{width:var(--row-orb);height:var(--row-orb)}
@C:not(.long) .lead-side .orchestrator-chair .chair-face{width:35px;height:35px}
@C:not(.long) .lead-side .orchestrator-chair{gap:0 6px}
@C #newChatBtn{padding:6px 4px;font-size:12px}
@C :is([data-count="6"],[data-count="7"]) #newChatBtn{gap:0;font-size:0}
@C :is([data-count="6"],[data-count="7"]) #newChatBtn::before{content:'＋';font-size:17px;line-height:1}
@C .composer-bar :is(#craftPromptBtn,#trackSessionBtn){display:none}
}
/* A side pane: a send arrow in the field, and under it the same row as on the round table. The room is for what is said */
@media (max-width:640px){
@C #councilTableWrap{padding:0 4px}
@C #councilTableStage[data-count]{padding:0 4px 8px}
@C #councilTableStage #composerCard:not(.hidden){display:grid;grid-template-columns:minmax(0,1fr);gap:4px;padding:8px 14px 6px}
@C #councilTableStage #leadRow .lead-talk-box{padding:0 12px 0 14px}
@C #councilTableStage #composerCard #northStar{grid-area:1/1;min-height:40px;padding-right:42px}
@C #councilTableStage #composerCard #clearDraftBtn{display:none}
@C #councilTableStage #composerCard .composer-bar{display:flex;grid-area:2/1;flex-wrap:nowrap;align-items:center;justify-content:space-between;gap:6px;margin:0;padding:0;border:0}
@C #councilTableStage #composerCard .ask-pair{display:contents}
@C #councilTableStage #composerCard :is(#attachDiffBtn,.depth-trigger,#askLeadBtn){box-sizing:border-box;display:grid;flex:none;place-items:center;width:36px;min-width:36px;height:36px;margin:0;padding:0;border:1px solid var(--line);border-radius:50%;background:transparent;color:var(--ink)}
@C #councilTableStage #composerCard :is(#attachDiffBtn,.depth-trigger):hover{border-color:var(--accent);background:var(--soft)}
@C #composerCard #attachDiffLabel{display:none}
@C #composerCard .depth-trigger{position:relative;order:3}
@C #composerCard .depth-trigger::before{content:'';width:8px;height:8px;border-right:1.7px solid;border-bottom:1.7px solid;transform:translateY(-2px) rotate(45deg);pointer-events:none}
@C #composerCard .depth-trigger #depthSelect{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;opacity:0;cursor:pointer}
@C #composerCard .depth-trigger:focus-within{outline:2px solid var(--accent);outline-offset:3px}
@C #councilTableStage #composerCard #copyPrompt{z-index:1;grid-area:2/1;justify-self:center;width:auto;min-width:0;height:36px;padding:0 14px;border-radius:999px;font-size:12.5px;white-space:nowrap}
@C #councilTableStage #composerCard #askLeadBtn.hidden{display:none}
@C #councilTableStage #composerCard #askLeadBtn{position:absolute;right:12px;bottom:48px;width:34px;min-width:34px;height:34px}
@C #councilTableStage #composerCard #askLeadBtn:enabled{border-color:transparent;background:var(--accent);color:var(--paper,var(--card))}
@C #composerCard #askLeadBtn::before{content:'';width:15px;height:16px;background:currentColor;clip-path:polygon(50% 0,100% 46%,87% 60%,60% 34%,60% 100%,40% 100%,40% 34%,13% 60%,0 46%)}
@C #composerCard #askLeadText{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
}
@media (max-width:339px){
@C #councilTableStage .lead-side{--row-orb:24px;gap:6px;margin-inline:-5px}
@C #newChatBtn{gap:0;font-size:0}
@C #newChatBtn::before{content:'＋';font-size:17px;line-height:1}
}
/* Too narrow for five or more in one row: the Lead and New chat on the first line, everyone else evenly on the second */
@media (max-width:374px){
@C:has([data-count="5"]){--others:4}
@C:has([data-count="6"]){--others:5}
@C:has([data-count="7"]){--others:6}
@C:has(:is([data-count="5"],[data-count="6"],[data-count="7"])) #councilTableStage .lead-side{display:grid;grid-template:42px 42px/repeat(var(--others),minmax(0,1fr));gap:4px 0;height:88px;margin-inline:0}
@C:has(:is([data-count="5"],[data-count="6"],[data-count="7"])) .lead-side .table-slot{grid-area:2/auto/auto/auto;justify-self:center}
@C:has(:is([data-count="5"],[data-count="6"],[data-count="7"])) .lead-side .table-slot:has(.orchestrator-chair){grid-area:1/1/2/-1;justify-self:start}
@C:has(:is([data-count="5"],[data-count="6"],[data-count="7"])) .lead-side #newChatBtn{z-index:1;grid-area:1/1/2/-1;justify-self:end;font-size:12px}
@C:has(:is([data-count="5"],[data-count="6"],[data-count="7"])) .lead-side #newChatBtn::before{content:none}
@C:has(:is([data-count="5"],[data-count="6"],[data-count="7"])):not(.long) #longTable{top:92px}
}

/* Room at the sides: everyone has their own place at the long table */
@L{--orb:56px;--label-gap:12px;--label-limit:142px}
@L #councilTableStage[data-count]{max-width:min(960px,calc(100% - 380px));margin-top:52px;padding:32px 26px 20px;gap:8px}
@L #composerCard:has(#clearDraftBtn:not(.hidden)) #northStar{padding-right:62px}
@L #composerCard #clearDraftBtn{top:12px;right:160px}
@L .lead-side{display:contents}
@L #councilTableStage .table-slot.on-rim{top:20%;left:0;transition:none}
@L #councilTableStage .on-rim[data-at^="under"]{top:50%}
@L #councilTableStage .on-rim[data-at^="low"]{top:80%}
@L #councilTableStage .on-rim[data-side="right"]{left:100%}
@L #councilTableStage .on-rim[data-side="lead"]{top:0;left:50%}
@L #councilTableStage[data-count] .on-rim[data-side="lead"] .orb-words{position:static;display:contents}
@L #councilTableStage[data-count] .on-rim[data-side="lead"] .orb-words::after{content:none}
@L #councilTableStage[data-count] .on-rim[data-side="lead"] :is(.orb-who,.orb-left){position:absolute;bottom:calc(50% + 6px);width:max-content;max-width:none}
@L #councilTableStage[data-count] .on-rim[data-side="lead"] .orb-who{right:calc(100% + 12px);flex-direction:row;align-items:center;gap:8px}
@L #councilTableStage[data-count] .on-rim[data-side="lead"] .orb-left{left:calc(100% + 12px);flex-direction:row;align-items:baseline;gap:10px}
@L .on-rim[data-side="lead"] .table-chair:not(.cooldown,.needs-signin) .chair-status{display:none}
@L #newChatBtn{position:absolute;right:6px;bottom:calc(100% + 8px)}

/* In the whole window: the room goes, the table and everyone at it stay */
.one-screen .wide-layer #longTable{visibility:hidden}
.one-screen #viewStart .is-wide.wide-chat#councilTableStage{padding:14px 12px 40px!important}
@L .is-wide.wide-chat#councilTableStage{width:min(960px,calc(100vw - 380px))!important;max-width:none!important;padding:92px 26px 46px!important}
@L #councilTableStage.is-wide .on-rim[data-side="lead"]{top:52px}
@L .is-wide #newChatBtn{bottom:auto;top:26px}

/* On its way from one shape to the other the table is drawn once, so its own edges wait */
.one-screen #viewStart.table-moves #councilTableStage[data-count] .table-center-surface,.one-screen #viewStart.table-moves #councilTableStage #composerCard:not(.hidden){border-color:transparent;background:none;box-shadow:none;backdrop-filter:none}
.one-screen #viewStart.table-moves #councilTableStage[data-count] .table-center-surface::before,.one-screen #viewStart.table-moves #councilTableStage[data-count] .table-center-surface::after,.one-screen #viewStart.table-moves .track-haze{display:none}
.one-screen #viewStart.table-moves .composer-bar{border-color:transparent}
`.replaceAll('@C', '.one-screen #viewStart.chatting').replaceAll('@L', '.one-screen #viewStart.long');

export const LONG_TABLE_JS = String.raw`
/* ---- The table stretches into the chat, and back ---- */
/** Whether the members have room for their words beside the chat. */
const longFits = () => document.body.classList.contains('one-screen') && inChat() && pageSize()[0] >= 1180;
/** The orbs along the sides throw their light on the rim, as they do at the round table. */
function lightLong() {
  const table = document.getElementById('longTable');
  const wide = table.offsetWidth, high = table.offsetHeight;
  if (!wide) return;
  const shine = [...document.querySelectorAll('.lead-side .on-rim')].map((slot) => {
    const at = slot.dataset.at, side = slot.dataset.side;
    const y = at === 'top' ? 4 : high * (at.startsWith('high') ? .2 : at.startsWith('under') ? .5 : .8);
    return orbShine(socketColor(slot), Math.round(side === 'right' ? wide - 5 : side === 'left' ? 5 : wide / 2), Math.round(y));
  });
  table.style.setProperty('--orb-shine-on', shine.filter(Boolean).join(',') || 'none');
}

const stretch = { from: null, run: null };
const shown = (el) => { const how = getComputedStyle(el).display; return how === 'contents' ? [...el.children].flatMap(shown) : how === 'none' ? [] : [el]; };
const STRETCH_PARTS = ['northStar', 'askLeadBtn', 'copyPrompt', 'attachDiffBtn'];
/** Where the table, everyone at it and what you write in are this moment, also halfway a movement. */
function tableShape() {
  const byId = (id) => document.getElementById(id);
  const long = stretch.run || byId('viewStart').classList.contains('chatting');
  const table = long ? byId('longTable') : document.querySelector('#councilTableStage .table-center-surface');
  const look = getComputedStyle(table);
  return {
    box: boxOf(table), round: parseFloat(look.borderTopLeftRadius) || 0, rim: parseFloat(long ? look.getPropertyValue('--long-rim') : look.paddingTop) || 0,
    seats: Array.from({ length: 7 }, (_, i) => { const face = byId('tableChairSlot' + i).querySelector('.table-chair .chair-face,.table-chair .add'); return face?.getClientRects().length ? boxOf(face) : null; }),
    parts: STRETCH_PARTS.map((id) => (byId(id).getClientRects().length ? boxOf(byId(id)) : null)),
  };
}
/** Before the page changes: remembers where everything is, when a chat is about to open or close. */
function holdTable() {
  if (!standaloneCfg || stretch.from || noMotion()) return;
  const view = document.getElementById('viewStart');
  if (inChat() === view.classList.contains('chatting') || wideBox.layer || !view.getClientRects().length || document.getElementById('opening')) return;
  stretch.from = tableShape();
}
/** After it: the way from there to here. Everyone keeps the same orb, so you see them move to their place. */
function stretchTable() {
  const from = stretch.from;
  if (!from) return;
  stretch.from = null;
  const view = document.getElementById('viewStart'), stage = document.getElementById('councilTableStage');
  stretch.run?.stop();
  stretch.run = null;
  view.classList.remove('table-moves');
  const to = view.getClientRects().length && tableShape();
  if (!to || !to.box.w || !from.box.w) return;
  view.classList.add('table-moves');
  const zoom = stage.currentCSSZoom || 1, home = boxOf(stage);
  const px = (n) => (n / zoom).toFixed(2) + 'px';
  const mix = (a, b, p) => a + (b - a) * p;
  const late = (p) => ({ opacity: Math.min(1, Math.max(0, p * 2.5 - 1.5)) });
  const parts = [{ el: document.getElementById('longTable'), draw: (p) => ({
    inset: 'auto', left: px(mix(from.box.x, to.box.x, p) - home.x), top: px(mix(from.box.y, to.box.y, p) - home.y), width: px(Math.max(0, mix(from.box.w, to.box.w, p))), height: px(Math.max(0, mix(from.box.h, to.box.h, p))),
    '--long-round': Math.max(0, mix(from.round, to.round, p)).toFixed(2) + 'px', '--long-rim': Math.max(0, mix(from.rim, to.rim, p)).toFixed(2) + 'px',
  }) }];
  to.seats.forEach((b, i) => {
    if (!b) return;
    const slot = document.getElementById('tableChairSlot' + i), a = from.seats[i], own = boxOf(slot);
    if (!a) return parts.push({ el: slot, draw: late });
    const transformOrigin = px(b.x + b.w / 2 - own.x) + ' ' + px(b.y + b.h / 2 - own.y);
    parts.push({ el: slot, draw: (p) => ({ transformOrigin, translate: px((a.x + a.w / 2 - b.x - b.w / 2) * (1 - p)) + ' ' + px((a.y + a.h / 2 - b.y - b.h / 2) * (1 - p)), scale: String(mix(a.w / b.w, 1, p)) }) });
    for (const el of [...slot.querySelectorAll('.orb-words,.chair-left')].flatMap(shown)) parts.push({ el, draw: (p) => ({ opacity: Math.min(1, Math.max(0, p * 2 - 1)) }) });
  });
  STRETCH_PARTS.forEach((id, i) => {
    const a = from.parts[i], b = to.parts[i];
    if (b) parts.push({ el: document.getElementById(id), draw: a ? (p) => ({ translate: px((a.x - b.x) * (1 - p)) + ' ' + px((a.y + a.h / 2 - b.y - b.h / 2) * (1 - p)), opacity: Math.min(1, .3 + p) }) : late });
  });
  for (const el of stage.querySelectorAll('#leadTalk,#newChatBtn,#wideTab,.composer-bar>:not(#attachDiffBtn)')) if (el.getClientRects().length) parts.push({ el, draw: late });
  stretch.run = springPlay(SPRINGS[inChat() ? 'open' : 'close'], 0, parts, () => { stretch.run = null; view.classList.remove('table-moves'); });
}
`;
