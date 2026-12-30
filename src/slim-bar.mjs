/**
 * The main screen in a narrow window: one slim bar at the bottom, the way every chat on a phone has it, and under it who it goes to.
 * The middle is free for the Weave, the folder and what was said. It is the same question box as in a wide window, with the same
 * buttons, menus and handlers; here they only stand somewhere else. String.raw: no backticks or dollar-braces.
 */
export const SLIM_BAR_CSS = String.raw`
.flow-tabs{display:none}
#flow.slim #flowStage{justify-content:flex-start!important;padding-bottom:6px}
#flow.slim #flowSay{flex:1 1 0;gap:9px}
#flow.slim:not([data-mode="chat"]) #flowBox{margin-top:auto}
/* The box itself is the same in every window: one line, and it grows with what is written */
#flow:is(.slim,:not(.tall)) #composerCard:not(.hidden){grid-template-columns:auto minmax(0,1fr) auto;gap:0 4px;align-items:end;padding:4px 5px;border-radius:24px}
#flow:is(.slim,:not(.tall)) #composerCard>#northStar{grid-column:2;grid-row:9;align-self:center;min-height:0;max-height:min(154px,30dvh);padding:8px 2px;font-size:16px;line-height:22px}
#flow:is(.slim,:not(.tall)) #composerCard>.composer-bar{grid-column:1!important;grid-row:9;margin:0}
#flow:is(.slim,:not(.tall)) #composerCard>.ask-pair{grid-column:3!important;grid-row:9;display:flex;align-self:end;margin:0}
#flow:not(.tall) #composerCard:not(.hidden){padding:5px 6px;border-radius:26px}
#flow:not(.tall) .composer-bar{gap:0}
#flow.close .ask-pair{gap:4px}
#flow.close .ask-pair .btn{padding:8px 11px;font-size:13px}
#flow.close .ask-pair .btn svg{display:none}
#flow.slim #composerCard.wraps>#northStar{grid-column:1/-1;grid-row:8;padding:9px 12px 3px} /* the whole width here as well */
#flow:not(.tall) #composerCard.wraps>#northStar{grid-column:1/-1;grid-row:8;max-height:min(232px,30dvh);padding:10px 14px 4px;line-height:24px} /* two buttons leave room for one short line, so more gets the whole width */
#flow:is(.slim,:not(.tall)) #composerCard>:is(#imageCompatNotice,#diffManifestChip,#contextChipsBar,#startLine){margin:6px 8px 4px}
#flow.slim #attachDiffBtn{width:38px;height:38px}
#flow.slim #attachDiffBtn.attached{display:grid;width:38px;padding:0;border-radius:50%}
#flow.slim #attachDiffBtn.attached #attachDiffLabel{display:none}
#flow.slim .composer-bar:has(.depth-trigger.set) #attachDiffBtn,#flow.slim #attachDiffBtn.attached{color:var(--accent)}
/* One button sends, and it shows who gets it: an arrow for the Lead, words for everyone */
#flow.slim[data-to="lead"] #copyPrompt,#flow.slim[data-to="council"] #askLeadBtn{display:none!important}
#flow.slim .ask-pair .btn{grid-column:auto!important;min-height:38px;padding:0 13px;font-size:14px}
#flow.slim .ask-pair .btn:not(:disabled){border-color:transparent;background:var(--accent);color:var(--paper)}
#flow.slim #askLeadBtn{position:relative;width:38px;padding:0}
#flow.slim #askLeadText{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#flow.slim #askLeadBtn::before{content:'';width:16px;height:17px;background:currentColor;clip-path:polygon(50% 0,100% 46%,87% 60%,60% 34%,60% 100%,40% 100%,40% 34%,13% 60%,0 46%)}
/* Next to the words of the button there is little room to write, so what is written gets the whole width */
@container flowbox (max-width:350px){
#flow.slim[data-to="council"] #composerCard:has(#northStar:not(:placeholder-shown))>#northStar{grid-column:1/-1;grid-row:8;padding-inline:12px}
}
/* What is behind the plus. The folder stands above it, with its own list */
#flow.slim #ctxFolderBtn{display:none}
#flow #contextMenu #startLine:is(.quiet,.hidden){display:none}
#flow.slim #contextMenu #craftPromptBtn{justify-content:flex-start;padding-inline:10px;text-align:left}
#flow.slim #contextMenu .ctx-item{padding-block:7px}
#flow.slim #contextMenu{bottom:calc(100% + 12px);left:-4px;box-sizing:border-box;width:min(310px,calc(100vw - 32px));max-height:min(560px,calc(100dvh - 230px));overflow:auto;overscroll-behavior:contain}
#flow.slim #contextMenu .depth-trigger{flex:none;justify-content:space-between;gap:10px;box-sizing:border-box;width:100%;height:42px;padding:0 10px;border:0;border-radius:8px;color:var(--ink);font-size:14px}
#flow.slim #contextMenu .depth-trigger::before{content:'Thinking'}
#flow.slim #contextMenu .depth-trigger::after{content:none}
#flow.slim #contextMenu #depthSelect{position:static;flex:0 1 auto;width:auto;min-width:0;height:34px;padding:0 24px 0 8px;line-height:34px;opacity:1;text-align:right;pointer-events:auto}
#flow:not(.slim) #ctxDevBtn{display:none}
#flow #ctxDevBtn[aria-checked="true"]>span{color:var(--accent)}
#flow #ctxDevBtn[aria-checked="true"]>span::after{content:' ✓'}
/* Who it goes to, and the way to everything from before */
#flow.slim #flowFoot{align-items:center;text-align:center}
#flow.slim #flowFoot #devSwitch{display:none}
#flow.slim .flow-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));flex:none;margin:0 -6px}
.flow-tab{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:48px;padding:0;border:0;border-radius:14px;background:none;color:var(--muted);font:inherit;font-size:12.5px;font-weight:600;line-height:16px;cursor:pointer;transition:color .18s,background-color .18s}
.flow-tab .ico{width:22px;height:22px}
.flow-tab[aria-pressed="true"]{color:var(--accent)}
.flow-tab[aria-pressed="true"] .ico{fill:color-mix(in srgb,currentColor 22%,transparent)}
.flow-tab b{position:absolute;top:3px;left:calc(50% + 8px);box-sizing:border-box;min-width:17px;padding:0 4px;border-radius:9px;background:var(--blaze);color:var(--on-blaze);font-size:12px;line-height:17px;text-align:center}
@media (hover:hover){.flow-tab:hover{color:var(--ink)}.flow-tab[aria-pressed="true"]:hover{color:var(--accent)}}
.flow-tab:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
body.one-screen.flow-on:has(#flow.slim) #railToggleBtn{display:none} /* it is in the row at the bottom, and the name stands at the left */
@media (max-height:560px){#flow.slim .flow-tab{flex-direction:row;gap:6px;min-height:36px}#flow.slim .flow-tab b{position:static}}
`;

export const SLIM_BAR_JS = String.raw`
/* ---- One slim bar in a narrow window ---- */
let askPick = { to: 'lead', about: '' }, slimMode = '', askWas = null;
/** What the question belongs to. A follow-up for everyone starts out with everyone, whoever was asked last. */
const slimAbout = () => JSON.stringify([state.parentRunId || '', state.activeGoalId || '', isBroughtIn(state.objective), ...(typeof namedChairs === 'function' ? namedChairs() : [])]);
const slimNow = () => Boolean(flowEl('flow')?.classList.contains('slim'));
function askTo() {
  if (state.askMode === 'ideas' || !leadNow()) return 'council';
  if (typeof talkOnly === 'function' && talkOnly()) return 'lead';
  return forTheCouncil() && askPick.about !== slimAbout() ? 'council' : askPick.to;
}
function pickAskTo(to) {
  if (state.picked?.members.length) { state.picked = { ...state.picked, members: [] }; renderContextAttachments(); } // the tab says who it is for now
  if (to === 'council' && typeof talkOnly === 'function' && talkOnly()) {
    refuse('\u201C' + state.lens.name + '\u201D is for a talk with your Lead, so it came off.');
    takeLens(null);
    renderAll(); // its button comes back
  }
  askPick = { to, about: slimAbout() };
  if (to === 'lead' && state.askMode === 'ideas') setAskMode('review');
  drawFlow();
  flowEl('northStar').focus();
}
/** Short enough for one line. Who gets it is said here as well, before anything is sent. */
function slimHint() {
  if (state.askMode === 'ideas') return 'Ideas for…';
  if (askTo() === 'lead') return (inChat() ? 'Reply to ' : 'Ask ') + leadNow().name + '…';
  const n = whoIsAsked().length, named = typeof namedWords === 'function' && namedWords();
  if (named) return 'Ask ' + named + '…';
  return n > 1 ? 'Ask all ' + n + '…' : 'Ask Council…';
}
/** What is written goes above the buttons once it no longer fits beside them, and stays there until the box is empty. */
function fitWords() {
  const card = flowEl('composerCard'), field = flowEl('northStar');
  if (!field.value) card.classList.remove('wraps');
  else if (field.clientHeight > 50) card.classList.add('wraps');
}
function drawSlimBar() {
  const page = flowEl('flow');
  if (!page || !standaloneCfg) return;
  if (slimMode !== flow.mode) {
    // Every new question starts with the Lead, whoever got the last one, so nothing reaches everyone by accident
    // Taken back before anyone had it, it is still the same question, for the same ones
    const words = state.objective.trim(), was = askWas;
    if (flow.mode === 'work') askWas = { mode: slimMode, words, pick: askPick };
    slimMode = flow.mode;
    askPick = was && was.mode === slimMode && words && was.words === words ? was.pick : { to: 'lead', about: slimMode === 'chat' ? slimAbout() : '' };
  }
  const slim = page.classList.contains('tall') && ['ask', 'chat', 'ideas'].includes(flow.mode), to = askTo();
  page.classList.toggle('slim', slim);
  page.dataset.to = slim ? to : '';
  // In the order they are seen: what to do first stands above the bar here, and below the box in a wide window
  const box = flowEl('flowBox'), first = flowEl('flowDo'), above = slim && flow.mode !== 'chat';
  if (above !== (first.nextElementSibling === box)) above ? box.before(first) : box.after(first);
  const depth = document.querySelector('#flow .depth-trigger'), menu = flowEl('contextMenu');
  if (depth && (depth.parentElement === menu) !== slim) slim ? menu.append(depth) : document.querySelector('#flow .ctx-wrap').after(depth);
  flowEl('ctxDevBtn').setAttribute('aria-checked', String(state.details));
  const hint = slim ? slimHint() : boxHint(), field = flowEl('northStar');
  if (field.placeholder !== hint) field.placeholder = hint;
  fitWords();
  if (!slim) return;
  flowEl('tabLead').classList.toggle('hidden', !leadNow());
  flowEl('tabLead').setAttribute('aria-pressed', String(to === 'lead'));
  flowEl('tabCouncil').setAttribute('aria-pressed', String(to === 'council'));
  const waits = waitCount(), count = flowEl('tabWork').querySelector('b');
  count.textContent = waits;
  count.classList.toggle('hidden', !waits);
  count.classList.toggle('needs', urgent() > 0);
  flowEl('tabWork').setAttribute('aria-label', 'Work' + (waits ? ' (' + waits + ' waiting' + needsWords(workNeeds()) + ')' : ''));
}
function setUpSlimBar() {
  const tabs = el('div', 'flow-tabs');
  tabs.id = 'flowTabs';
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Who to ask, and your work');
  const tab = (id, word, why, draw, go) => {
    const b = el('button', 'flow-tab');
    Object.assign(b, { id, type: 'button', title: why, onclick: go });
    b.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + draw + '</svg><span>' + word + '</span>';
    tabs.append(b);
    return b;
  };
  tab('tabLead', 'Lead', 'Talk it through with one member', '<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>', () => pickAskTo('lead'));
  tab('tabCouncil', 'Council', 'Every member answers on its own, and you get one next step', '<path fill="none" d="M2 5c9 0 6 7 15 7M2 12h15M2 19c9 0 6-7 15-7"/><circle cx="19" cy="12" r="2.4"/>', () => pickAskTo('council'));
  tab('tabWork', 'Work', 'Earlier questions, and what still waits', '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>', () => toggleRail(true)).append(el('b', 'hidden'));
  flowEl('flowSay').append(tabs);
  flowEl('northStar').addEventListener('input', fitWords);
  const dev = el('button', 'ctx-item');
  dev.id = 'ctxDevBtn';
  dev.type = 'button';
  dev.setAttribute('role', 'menuitemcheckbox');
  dev.append(el('span', '', 'Dev'), el('small', '', 'Branch and commits, files and lines, exact models, time and cost'));
  dev.onclick = () => showDetails(!state.details);
  flowEl('contextMenu').append(dev);
}
`;
