/**
 * The table with its rim: every member is an orb seated on the edge of one sculpted table, with the question box in the middle.
 *
 * - An orb says who it is by color and mark, and what it watches for by its ring (red team, bug hunt, security and so on).
 * - Beside every orb: name, who pays, model, and what is left of the plan for now and this week.
 * - While members answer, their orbs glow. Light runs along the rim to the Lead when the answers are put together.
 *
 * It needs room around it, so it only shows when the page is wide and high enough (the class 'orbs', see orbsFit).
 * Between two open sides it gets narrower (the class 'snug'). Phones, low windows and the chat with the Lead use the cards.
 * Moving between these changes no question.
 *
 * '@@' stands for the page while the table shows, so no rule here can reach the cards. String.raw: no backticks or dollar-braces.
 */

export const ORBS_TABLE_CSS = String.raw`
/* ---- The table with its rim ---- */
.one-screen .chair-face:has(.orb){line-height:0}
.one-screen .orb{background:center/100% no-repeat}
.one-screen .orb.bright{--orb-shine:brightness(1.3) saturate(1.1);filter:var(--orb-shine)}
@@{--orb:clamp(66px,9.4vh,84px);--rim:clamp(700px,58vw,1040px);max-width:1640px}
.one-screen:not(.no-table,.picking) #viewStart.orbs{justify-content:flex-start;padding-top:8px}
@@ :is(#vacantChairs,.chair-bubble){display:none}
.one-screen:has(#viewStart.orbs:not(.hidden)) #councilTableSub,.one-screen:has(#viewStart.orbs:not(.hidden)) .subbar:has(>.nav-tabs.hidden){display:none}
@@ #councilTableStage{display:flex;flex-direction:column;align-items:center;gap:0;width:100%;max-width:none;margin:0 auto;padding:0}
@@ #councilTableStage #leadRow{width:min(var(--rim),100%);margin:0}
@@ #leadRow .work-start::before{top:auto;bottom:-6px;border-width:0 1px 1px 0}

/* The rim, and the question box set into it */
@@ .table-center-surface{position:relative;order:3;width:min(var(--rim),calc(100% - 356px));margin:0;padding:calc(var(--orb)*.55) calc(var(--orb)*.62);border:1px solid color-mix(in srgb,var(--line) 86%,transparent);border-radius:clamp(118px,18vh,170px);
 background:linear-gradient(180deg,color-mix(in srgb,var(--card) 82%,var(--line)),color-mix(in srgb,var(--side) 72%,var(--card)) 62%,var(--side));
 box-shadow:0 26px 54px -12px rgb(0 16 20 / .34),0 6px 14px rgb(0 16 20 / .14),inset 0 1.5px 0 color-mix(in srgb,var(--ink) 26%,transparent),inset 0 -2px 3px rgb(0 16 20 / .2),inset 0 0 0 9px color-mix(in srgb,var(--card) 34%,transparent),inset 0 0 0 10px color-mix(in srgb,var(--line) 46%,transparent);
 transition:border-color var(--dur-mid) var(--ease),box-shadow var(--dur-mid) var(--ease)}
.one-screen:not(.dark) #viewStart.orbs .table-center-surface{background:linear-gradient(180deg,var(--card),var(--side) 70%,color-mix(in srgb,var(--side) 78%,var(--line)));
 box-shadow:0 26px 54px -14px rgb(0 41 52 / .26),0 5px 12px rgb(0 41 52 / .08),inset 0 2px 0 var(--card),inset 0 -2px 3px rgb(0 41 52 / .08),inset 0 0 0 9px color-mix(in srgb,var(--card) 60%,transparent),inset 0 0 0 10px color-mix(in srgb,var(--line) 52%,transparent)}
@@ #councilTableStage[data-count] .table-center-surface::before,@@ #councilTableStage[data-count] .table-center-surface::after{content:none}
@@ #councilTableStage.live .table-center-surface{border-color:rgb(var(--glow) / .6)}
@@ #councilTableStage .table-center-surface{margin-top:calc(var(--orb)*.60 + var(--lead-stack,100px) + 8px);margin-bottom:calc(var(--orb)*.37 + 22px)}
@@ #councilTableStage[data-low="seat"] .table-center-surface{margin-bottom:calc(var(--orb)/2 + 86px)}
@@ #composerCard:not(.hidden){z-index:1;display:grid;grid-template-columns:minmax(0,1fr);width:100%;padding:46px 32px 11px;border:1px solid color-mix(in srgb,var(--line) 80%,transparent);border-radius:clamp(86px,14vh,138px);background:var(--card);
 box-shadow:inset 0 3px 10px rgb(0 16 20 / .2),0 1px 0 color-mix(in srgb,var(--ink) 14%,transparent)}
.one-screen:not(.dark) #viewStart.orbs #composerCard:not(.hidden){box-shadow:inset 0 3px 9px rgb(0 41 52 / .1),0 1px 0 var(--card)}
@@ #composerCard:focus-within{border-color:rgb(var(--glow) / .65)}
@@ #composerCard::before{border-radius:inherit;opacity:.2}
@@ #composerCard:has(#askLeadBtn.hidden){padding-top:22px}
@@ #composerCard #northStar{grid-column:1;height:calc(72px + var(--more,0px));min-height:0;padding:4px 2px 2px 6px;outline:none;resize:none}
/* The empty field suggests typing without taking keyboard focus. */
.one-screen #composerCard #northStar{caret-color:var(--accent)}
.one-screen:not(.calm-mode,.orbs-rest):not(:has(dialog[open])) #composerCard #northStar:placeholder-shown:enabled:not(:focus):not([readonly]){
  background-image:linear-gradient(var(--accent),var(--accent));
  background-repeat:no-repeat;background-origin:content-box;background-clip:padding-box;
  background-position:-4px .25em;background-size:1.5px 1em;
}
@media (prefers-reduced-motion:no-preference){
.one-screen:not(.calm-mode,.orbs-rest):not(:has(dialog[open])) #composerCard #northStar:placeholder-shown:enabled:not(:focus):not([readonly]){
  animation:promptCaret 1.2s step-end infinite
}
}
@keyframes promptCaret{0%,100%{background-size:1.5px 1em}55%{background-size:0 1em}}
@@ #composerCard:has(#contextMenu:not(.hidden)){z-index:4}
@@.ideas-mode #composerCard:not(.hidden){padding-bottom:58px}
@@ #composerCard #clearDraftBtn{top:18px;right:58px}

/* "Ask your Lead" sits right under the Lead. "Ask Council" is in the middle of the lower edge, with the smaller choices on both sides */
@@ .ask-pair{position:static;display:contents}
@@ .ask-pair #askLeadBtn{position:absolute;top:13px;left:50%;order:0;min-width:0;padding:5px 15px;border-radius:var(--r-pill);font-size:12.5px;white-space:nowrap;transform:translateX(-50%)}
@@ .ask-pair #askLeadBtn::before{content:'';width:15px;height:12px;margin-right:6px;background:currentColor;clip-path:polygon(8% 100%,0 26%,27% 58%,50% 0,73% 58%,100% 26%,92% 100%)}
@@ .ask-pair #askLeadBtn:not(.primary){border-color:color-mix(in srgb,var(--ink) 34%,transparent);background:var(--side);color:var(--ink)}
@@ .ask-pair #askLeadBtn:not(.primary):hover:not(:disabled){border-color:var(--accent)}
@@ .ask-pair #copyPrompt{position:absolute;bottom:11px;left:50%;min-width:126px;border-radius:var(--r-pill);transform:translateX(-50%)}
@@ .composer-bar{display:flex;flex-wrap:nowrap;grid-column:1;align-items:center;gap:4px;min-height:36px;margin:0;padding:0;border:0}
@@ .composer-bar .spacer{display:block;order:3;flex:1}
@@ .composer-bar #craftPromptBtn{order:2}
@@ .composer-bar #depthSelect{order:4;max-width:160px}
@@ .composer-bar #trackSessionBtn{display:none}
@@ .composer-bar #attachDiffBtn{justify-content:center;width:34px;height:34px;padding:0;border:1px solid var(--line);border-radius:50%}
@@ .composer-bar #attachDiffLabel{display:none}
/* Mirror the two controls around the fixed central Ask button. */
@@ #composerCard .composer-bar{padding-inline:clamp(0px,calc(15% - 32px),86px)}
@@ #composerCard .composer-bar #attachDiffBtn,@@ #composerCard .depth-trigger{
  box-sizing:border-box;width:36px;height:36px;min-width:36px;display:grid;place-items:center;
  border:1px solid var(--line);border-radius:50%;background:transparent;color:var(--ink);padding:0;margin:0
}
@@ #composerCard .depth-trigger{position:relative;order:4}
@@ #composerCard .depth-trigger::before{content:'';width:8px;height:8px;border-right:1.7px solid;border-bottom:1.7px solid;transform:translateY(-2px) rotate(45deg);pointer-events:none}
@@ #composerCard .depth-trigger #depthSelect{position:absolute;inset:0;width:100%;height:100%;opacity:0;padding:0;margin:0;cursor:pointer}
@@ #depthSelect::picker(select){min-width:max-content;opacity:1}
@@ #composerCard .depth-trigger:focus-within{outline:2px solid var(--accent);outline-offset:3px}
@@ #composerCard .composer-bar #attachDiffBtn:hover,@@ #composerCard .depth-trigger:hover{background:var(--soft);border-color:var(--accent)}
@@ #composerCard .composer-bar #attachDiffBtn.attached{color:var(--accent);border-color:var(--accent)}
@@ #composerCard #contextMenu{width:min(290px,70vw);min-width:0;max-height:min(360px,49dvh);overflow:auto;overscroll-behavior:contain;gap:2px;padding:7px;border-radius:15px}
@@ #contextMenu #startLine{height:auto;display:block;margin:0;padding:0 0 4px;border-bottom:1px solid var(--line)}
@@ #contextMenu #startLine:is(.quiet,.hidden){display:none}
@@ #contextMenu .start-line>span:not(:empty){display:block;padding:6px 10px;white-space:normal}
@@ #contextMenu .start-do{display:grid;gap:2px}
@@ #composerCard #contextMenu :is(.start-do button,#craftPromptBtn,#clearDraftBtn,.ctx-item){
  position:static;order:initial;justify-content:flex-start;align-items:flex-start;width:100%;text-align:left;height:auto;
  padding:8px 10px;white-space:normal;border:none;border-radius:8px;color:var(--ink);font-size:13px
}
@@ #contextMenu button:is(:hover,:focus-visible){background:var(--soft)}
@@ #composerCard:has(#contextMenu #clearDraftBtn) #northStar{padding-right:2px}
@@ #composerCard:has(#contextMenu #startLine) #northStar{height:calc(110px + var(--more,0px))}
@@:is(.orb-2,.orb-3) #composerCard:has(#contextMenu #startLine) #northStar{height:calc(76px + var(--more,0px))}

.one-screen #viewStart:not(.orbs) #ctxGoalBtn{display:none}
@@ .mode-row{position:absolute;z-index:2;top:-46px;left:-80px;width:auto;margin:0}

/* Seats: the orb is the button, its words stand outside the rim */
@@ .table-slot.on-rim{position:absolute;z-index:3;top:var(--y);left:var(--x);display:block;width:auto;height:auto;margin:0;transform:translate(-50%,-50%);transition:top var(--dur-mid) var(--ease),left var(--dur-mid) var(--ease),opacity .2s,visibility 0s}
@@ .table-slot.on-rim.resting{transition:opacity .2s,visibility 0s .2s}
@@ .on-rim .table-chair:is(.occupied,.vacant){position:relative;display:block;width:var(--orb);min-width:0;height:var(--orb);min-height:0;margin:0;padding:0;border:0;border-radius:50%;background:none;box-shadow:none;transition:transform var(--dur-fast) var(--ease)}
@@ .on-rim .table-chair.orchestrator-chair{width:calc(var(--orb)*1.4);height:calc(var(--orb)*1.4)}
@@ .on-rim .table-chair:is(:hover,:focus-visible,.drag-over):not(:disabled){transform:scale(1.06)}
@@ .on-rim .table-chair:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
@@ .on-rim .table-chair .chair-face{display:block;width:100%;height:100%;margin:0}
@@ #councilTableStage .on-rim .chair-mascot{width:100%;height:100%;margin:0;overflow:visible;filter:var(--orb-shine,brightness(1)) drop-shadow(0 7px 9px rgb(0 16 20 / .34))}
@@ .on-rim .table-chair.occupied>.chair-face{position:relative}
@@ .on-rim .orchestrator-note{display:none}
@@ .orb-words{position:absolute;display:flex;flex-direction:column;gap:2px;width:max-content;max-width:158px;line-height:1.25}
@@ .orb-who{display:flex;flex-direction:column;gap:2px;align-items:inherit}
@@ .orb-words .chair-crown{position:static;margin:0;transform:none}
@@ [data-side="right"] .orb-words{left:calc(100% + 4px);top:50%;align-items:flex-start;text-align:left;transform:translateY(-50%)}
@@ [data-side="left"] .orb-words{right:calc(100% + 4px);top:50%;align-items:flex-end;text-align:right;transform:translateY(-50%)}
@@ [data-side="below"] .orb-words{top:calc(100% + 3px);left:50%;align-items:center;text-align:center;transform:translateX(-50%)}
/* A single stack above the crown, shared by every skin and panel width. */
@@ #councilTableStage [data-side="lead"] .orb-words{
  position:absolute;bottom:calc(50% + var(--orb)*.60);left:50%;transform:translateX(-50%);
  display:flex;flex-direction:column;align-items:center;gap:3px;width:max-content;
  max-width:min(290px,calc(100vw - 54px));text-align:center;overflow-wrap:anywhere
}
@@ #councilTableStage [data-side="lead"] :is(.orb-who,.orb-left){
  position:static;display:flex;flex-direction:column;align-items:center;gap:2px;max-width:100%;text-align:center
}
@@ [data-side="lead"] .orb-who .chair-crown{padding:1px 6px;font-size:10.5px;letter-spacing:.03em}
@@ #councilTableStage [data-side="lead"] .chair-fuel-lbl{text-align:center}
@@ #councilTableStage .on-rim[data-side="lead"] .chair-name{font-size:17px;line-height:1.2}
@@ .on-rim[data-side="lead"] .chair-model{font-size:14px}
@@ .on-rim[data-side="lead"] .chair-fuel{grid-template-columns:auto auto 84px;gap:2px 9px;font-size:14px}
@@ .on-rim[data-side="lead"] .chair-fuel-bar{height:5px}
@@ .on-rim :is(.chair-name,.chair-model,.chair-status,.chair-billing){width:auto;max-width:100%;margin:0;font-size:12px;line-height:1.25;white-space:normal}
@@ #councilTableStage .on-rim .chair-name{display:flex;align-items:center;gap:5px;color:var(--ink);font-size:13px;font-weight:650}
@@ .on-rim .chair-model{color:var(--accent);font-weight:600}
@@ .on-rim .chair-status{color:var(--muted)}
@@ .on-rim .chair-status.as-usual{display:none}
@@ .on-rim .chair-stance{position:static;margin:0;transform:none}
@@ .on-rim .chair-fuel{display:grid;grid-template-columns:auto auto 52px;align-items:center;gap:1px 6px;width:auto;margin:2px 0 0;padding:0;font-size:12px;line-height:1.3;text-align:left}
@@ .on-rim .chair-fuel:not(:has(.fuel-row)){display:block;text-align:inherit}
@@ .on-rim :is(.fuel-row,.fuel-top){display:contents;font-size:inherit}
@@ .on-rim .fuel-top b{text-align:right}
@@ .on-rim .chair-fuel-bar{height:4px}
@@ .on-rim .fuel-word{display:none}
@@ .on-rim .chair-fuel-lbl{grid-column:1/-1;white-space:normal}

/* There are seven seats. A free one is a plus; the next one to fill says so in words, the others when someone points at them */
@@ .on-rim .table-chair.vacant{width:calc(var(--orb)*.74);height:calc(var(--orb)*.74);border:1.5px dashed color-mix(in srgb,var(--muted) 80%,transparent);background:var(--side);color:var(--ink);box-shadow:inset 0 3px 7px rgb(0 16 20 / .24)}
@@ .on-rim .table-chair.vacant:is(:hover,:focus-visible){border-color:var(--accent);color:var(--accent)}
@@ #councilTableStage.live .on-rim .vacant{opacity:.4}
@@ .on-rim:not(.next,[data-side="below"]) .vacant:not(:hover,:focus-visible) .orb-words{opacity:0}
@@ .on-rim .vacant .orb-words{pointer-events:none;transition:opacity var(--dur-fast) var(--ease)}
@@ .on-rim .vacant .add{display:grid;place-items:center;width:100%;height:100%;border:0;font-size:19px;line-height:1}
@@ .on-rim .vacant .orb-words{color:var(--muted);font-size:12.5px;font-weight:550;white-space:nowrap}
@@ .on-rim .vacant:is(:hover,:focus-visible) .orb-words{color:var(--ink)}

/* A big window: bigger words to go with the bigger table */
@media (min-width:1600px) and (min-height:800px){
@@{--orb:clamp(84px,10vh,104px)}
@@ .on-rim :is(.chair-model,.chair-status,.chair-billing,.chair-fuel){font-size:14px}
@@ #councilTableStage .on-rim .chair-name{font-size:15.5px}
@@ .on-rim .chair-fuel{grid-template-columns:auto auto 62px}
@@ .orb-words{max-width:200px}
@@ #councilTableStage .on-rim[data-side="lead"] .chair-name{font-size:20px}
@@ .on-rim[data-side="lead"] :is(.chair-model,.chair-fuel){font-size:16px}
@@ .on-rim[data-side="lead"] .chair-fuel{grid-template-columns:auto auto 110px}
@@ [data-side="lead"] .orb-who .chair-crown{font-size:12px}
@@ .on-rim .vacant .orb-words{font-size:14px}
@@ #composerCard #northStar{font-size:18px}
@@ :is(.composer-bar .btn,.composer-bar select,.bench-ai){font-size:14px}
@@ .composer-bar #depthSelect{max-width:200px}
@@ .ask-pair :is(#askLeadBtn,#copyPrompt){font-size:14.5px}
@@ #councilTableStage #leadRow .work-words strong{font-size:17px}
@@ #councilTableStage #leadRow .work-words span{font-size:14px}
@@ #councilTableStage[data-low="seat"] .table-center-surface{margin-bottom:calc(var(--orb)/2 + 100px)}
}

/* A first visit: the table with free places, and in the middle the one thing to do. After that, how someone wants to work */
@@ .on-rim .free-place .chair-face{width:calc(var(--orb)*.74);height:calc(var(--orb)*.74);margin:calc(var(--orb)*.13);box-shadow:inset 0 3px 7px rgb(0 16 20 / .24);background:var(--side)}
@@ .on-rim .orchestrator-chair.free-place .chair-face{margin:calc(var(--orb)*.33)}
@@ .on-rim .free-place:not(.orchestrator-chair) .orb-words{display:none}
.one-screen:is(.no-table,.picking) #viewStart.orbs .on-rim .vacant{pointer-events:none}
.one-screen:is(.no-table,.picking) #viewStart.orbs .on-rim .vacant>*{visibility:hidden}
.one-screen.no-table #viewStart.orbs #councilTableStage{display:grid;grid-template:none;justify-items:center}
.one-screen.no-table #viewStart.orbs #councilTableStage>.table-center-surface{grid-area:1/1;min-height:270px}
.one-screen.no-table #viewStart.orbs #leadRow .work-start{z-index:2;grid-area:1/1;align-self:center;width:min(500px,calc(100% - 480px));margin:0;padding:0;border:0;background:none;box-shadow:none;transform:translateY(calc((var(--orb) - 36px) / 2))}
.one-screen.picking #viewStart.orbs .table-center-surface{padding:36px 40px;border-radius:60px}

/* What this computer has, one press from the table */
.one-screen #orbsBench{display:none}
@@ #orbsBench:not(:empty){display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:2px 6px;margin:0 auto 8px;color:var(--muted);font-size:12px}
.one-screen .bench-ai{display:flex;align-items:center;gap:7px;padding:4px 9px 4px 5px;border:1px solid transparent;border-radius:var(--r-pill);background:none;color:var(--ink);font-size:12.5px;font-weight:600}
.one-screen .bench-ai:is(:hover,:focus-visible){border-color:var(--line);background:var(--card)}
.one-screen .bench-ai svg{width:22px;height:22px;margin:0}
.one-screen .bench-ai small{color:var(--muted);font-size:12px;font-weight:500}
.one-screen .bench-ai.low small,.one-screen .bench-ai small .low{color:var(--spent)}
.one-screen .bench-ai small .warn{color:var(--amber)}
.one-screen .bench-ai.more{padding:4px 11px;color:var(--muted);font-weight:550}

/* Less height: first the row above goes, then everything draws in a little. After that the cards take over (see fitStart) */
@@:is(.orb-1,.orb-2,.orb-3) #orbsBench:not(:empty){display:none}
@@:is(.orb-2,.orb-3){--orb:54px}
@@:is(.orb-2,.orb-3) #composerCard #northStar{height:52px}
@@:is(.orb-2,.orb-3) #councilTableStage #leadRow .work-start{padding-top:6px;padding-bottom:6px}
@@:is(.orb-2,.orb-3) #councilTableStage #leadRow .work-words span{-webkit-line-clamp:1}
@@:is(.orb-2,.orb-3) #councilTableStage[data-low="seat"] .table-center-surface{margin-bottom:106px}
@@.orb-3 .table-center-surface{padding-top:22px;padding-bottom:22px}
/* The Lead stays above its crown, on fewer lines, so that the answer still fits on the table */
@@:is(.orb-1,.orb-2,.orb-3) #councilTableStage [data-side="lead"] .orb-who{flex-flow:row wrap;justify-content:center;gap:0 7px}
@@.orb-2 .playback-action{max-height:7em}
@@.orb-3 .playback-action{max-height:5.6em}
@@:is(.orb-1,.orb-2,.orb-3) #councilTableStage .on-rim .occupied .chair-fuel .fuel-row{grid-template-columns:auto 38px;align-items:center;gap:7px;padding:1px 7px}
@@.orb-3 [data-side="lead"] .orb-who{row-gap:0}
@@.orb-3 [data-side="lead"] .orb-who .chair-crown{padding:0 6px}
@@.orb-3 #councilTableStage .on-rim[data-side="lead"] .chair-name{font-size:16px}
@@.orb-3 .on-rim[data-side="lead"] :is(.chair-model,.chair-fuel){font-size:13px}
@@.orb-3 #composerCard #northStar{height:40px}
@@.orb-3 #composerCard:not(.hidden){padding-top:42px;padding-bottom:7px}
@@.orb-3 .ask-pair #copyPrompt{bottom:7px}
@@.orb-3 .ask-pair #askLeadBtn{top:11px;padding:4px 14px}

/* Five members or more on a phone: three cards in a row, and one line from the Lead */
@container(max-width:680px){
.one-screen #viewStart.fit-6 #councilTableStage{gap:5px;margin:4px auto}
.one-screen #viewStart.fit-6 #councilTableStage>.table-slot .table-chair.occupied{width:calc((100cqw - 34px)/3);min-width:0;padding:4px 6px}
.one-screen #viewStart.fit-6 #leadRow .work-words span{display:none}
.one-screen #viewStart.fit-6 #northStar{height:40px;min-height:40px}
.one-screen:not(:has(.nav-tabs.hidden)) #viewStart.fit-6 .mode-row{justify-content:flex-end}
.one-screen #viewStart.fit-6 #vacantChairs:not([hidden]){margin:2px auto 0}
}

/* Between the two sides: the sides give a little, and so does the table */
@media (min-width:1180px){
.one-screen{--right-side:clamp(320px,24vw,390px)}
.one-screen aside.dev-inspector{width:var(--right-side)}
.one-screen.dev-inspector-open main.workspace{margin-right:var(--right-side)}
.one-screen.dev-inspector-open aside.rail{width:clamp(216px,16.5vw,264px)}
.one-screen.dev-inspector-open .rail-extras .rail-btn{padding-left:6px;padding-right:6px;font-size:12px}
.one-screen.dev-inspector-open .rail-extras svg{display:none}
}
@@.snug .table-center-surface{width:calc(100% - 330px)}
@@.snug #councilTableStage .mode-row{position:relative;top:22px;left:6px;order:2;align-self:flex-start;align-items:flex-start;width:max-content;height:0;margin:0}
@@.snug .on-rim[data-side="lead"] .chair-fuel{grid-template-columns:auto auto 64px}
@@.snug #orbsBench:not(:empty){display:none}
@@.snug .orb-words{max-width:134px}
@@.snug .on-rim:not([data-side="lead"]) .chair-fuel{grid-template-columns:auto auto 44px}
@@.snug:not(.ideas-mode) #composerCard:not(.hidden){padding:46px 16px 56px}
@@.snug #composerCard #northStar{padding-left:14px;padding-right:14px}
@@.snug .composer-bar #craftPromptBtn{padding-left:7px;padding-right:7px}
@@.snug .composer-bar #depthSelect{flex:none;max-width:none}
@@.snug #councilTableStage.live :is(.mode-row,.composer-bar){display:none}
@@.snug.orb-3 #composerCard #northStar{height:54px}
@@.snug.orb-3 #councilTableStage #leadRow .work-words span{display:none}
@@.snug.orb-3 #councilTableStage.live #composerCard:not(.hidden){padding-bottom:12px}
@@.snug.orb-3 #councilTableStage.live .on-rim :is(.chair-name,.chair-model,.chair-status,.chair-fuel){line-height:1.12}
@@.snug.orb-3 #councilTableStage.live #copyPrompt{display:none}
@@.snug .composer-bar{justify-content:center}
@@.snug .composer-bar .spacer{display:none}

/* A portrait glass table in a narrow host pane. Keep the real seats and menu. */
@@.snug.sidebar-table{--orb:44px;padding-inline:6px}
@@.snug.sidebar-table #councilTableStage[data-count]{flex-wrap:nowrap;gap:0}
@@.snug.sidebar-table #councilTableStage[data-count] .table-slot.on-rim{transform:translate(-50%,-50%)}
@@.snug.sidebar-table #councilTableStage .on-rim .table-chair.occupied{width:var(--orb);height:var(--orb);min-height:0}
@@.snug.sidebar-table #councilTableStage .on-rim .table-chair.orchestrator-chair{width:calc(var(--orb)*1.4);height:calc(var(--orb)*1.4)}
@@.snug.sidebar-table #councilTableStage .mode-row{position:static;align-self:center;height:auto;margin:0 0 6px}
@@.snug.sidebar-table #councilTableStage[data-count] .table-center-surface{
  order:3;width:min(490px,calc(100% - 36px));padding:24px 19px;border-radius:66px;
  margin:calc(var(--orb)*.60 + var(--lead-stack,100px) + 8px) 0 48px;box-sizing:border-box
}
@@.snug.sidebar-table #councilTableStage[data-count] [data-side="lead"] :is(.chair-model,.chair-fuel){font-size:12px}
@@.snug.sidebar-table #councilTableStage[data-count] [data-side="lead"] .chair-name{font-size:14px}
@@.snug.sidebar-table #councilTableStage .on-rim:not([data-side="lead"]) .occupied .orb-words,
@@.snug.sidebar-table #councilTableStage .on-rim:is([data-side="left"],[data-side="right"]) .vacant .orb-words{
  inset:auto auto 100% 50%;transform:translateX(-50%);opacity:0;pointer-events:none;
  background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px;
  max-width:126px;align-items:center;text-align:center;overflow-wrap:anywhere
}
@@.snug.sidebar-table #councilTableStage .on-rim[data-side="left"] .table-chair .orb-words{left:4px;transform:none}
@@.snug.sidebar-table #councilTableStage .on-rim[data-side="right"] .table-chair .orb-words{left:auto;right:4px;transform:none}
@@.snug.sidebar-table #councilTableStage .on-rim:is(:hover,:focus-within){z-index:5}
@@.snug.sidebar-table #councilTableStage .on-rim:not([data-side="lead"]) .table-chair:is(:hover,:focus-visible) .orb-words{opacity:1}
@@.snug.sidebar-table #councilTableStage .on-rim[data-side="below"] .vacant .orb-words{font-size:11px;max-width:102px}
@@.snug.sidebar-table #councilTableStage #composerCard:not(.hidden){border-radius:44px;padding:54px 10px 14px;box-sizing:border-box}
@@.snug.sidebar-table #councilTableStage #composerCard #northStar{height:calc(106px + var(--more,0px));padding:8px 6px;font-size:15px}
@@.snug.sidebar-table.orb-2 #councilTableStage #composerCard #northStar{height:76px}
@@.snug.sidebar-table #councilTableStage #composerCard .composer-bar{padding:0;justify-content:space-between;min-height:38px}
@@.snug.sidebar-table #councilTableStage #composerCard .ask-pair{display:contents}
@@.snug.sidebar-table #councilTableStage #composerCard .ask-pair :is(#copyPrompt,#askLeadBtn){
  flex:none;width:max-content;min-width:0;max-width:65%;font-size:12px;padding:6px 10px;height:36px
}
@@.snug.sidebar-table #councilTableStage #composerCard .ask-pair #copyPrompt{bottom:15px}
@@.snug.sidebar-table #councilTableStage #composerCard #contextMenu{left:0;right:auto;max-width:none}

/* Anchor the hairlines to the labels so they follow each seat during reflow. */
@@{--table-wire:color-mix(in srgb,var(--muted) 48%,transparent);--label-gap:18px}
@@.snug{--label-gap:9px}
@@ .on-rim .occupied:not(.free-place) .orb-words::after{
  content:'';position:absolute;background:var(--table-wire);pointer-events:none
}
@@:not(.sidebar-table) [data-side="left"] .occupied .orb-words{right:calc(100% + var(--label-gap))}
@@:not(.sidebar-table) [data-side="right"] .occupied .orb-words{left:calc(100% + var(--label-gap))}
@@:not(.sidebar-table) :is([data-side="left"],[data-side="right"]) .occupied .orb-words{
  max-width:var(--label-limit,158px);overflow-wrap:anywhere
}
@@.snug{--label-limit:124px}
@media(min-width:1600px){@@:not(.snug){--label-limit:190px}}
@@:not(.sidebar-table) :is([data-side="left"],[data-side="right"]) .occupied .orb-words::after{
  top:50%;height:1px;width:calc(var(--label-gap) + var(--orb)*.1667 - 5px)
}
@@ [data-side="left"] .occupied .orb-words::after{left:calc(100% + 5px)}
@@ [data-side="right"] .occupied .orb-words::after{right:calc(100% + 5px)}
@@:not(.sidebar-table) [data-side="below"] .occupied .orb-words::after{
  left:50%;bottom:calc(100% + 3px);width:1px;height:calc(var(--orb)*.1667)
}
@@ [data-side="lead"] .occupied .orb-words::after{
  left:50%;top:calc(100% + 2px);width:1px;height:calc(var(--orb)*.1333 - 2px)
}
@@.sidebar-table #councilTableStage [data-side="lead"] .occupied .orb-words::after{
  left:50%;top:calc(100% + 1px);width:1px;height:4px
}
@@.sidebar-table :where([data-side]:not([data-side="lead"])) .occupied .orb-words::after{
  top:100%;width:1px;height:calc(var(--orb)*.1667);left:50%
}
@@.sidebar-table [data-side="left"] .occupied .orb-words::after{left:calc(var(--orb)/2 - 5px)}
@@.sidebar-table [data-side="right"] .occupied .orb-words::after{left:auto;right:calc(var(--orb)/2 - 5px)}

/* Plan instruments. The numeric label stays readable independently of color. */
@@ #councilTableStage .on-rim .occupied .chair-fuel:has(.fuel-row){
  display:flex;flex-flow:column nowrap;gap:4px;align-items:stretch;max-width:100%;margin-top:3px;
  font-variant-numeric:tabular-nums;font-size:11.5px
}
@@ #councilTableStage .on-rim .occupied .chair-fuel .fuel-row{
  display:grid;grid-template-columns:minmax(0,1fr);gap:4px;min-width:0;box-sizing:border-box;
  padding:4px 8px 5px;border-radius:10px;--charge:var(--green);
  border:1px solid color-mix(in srgb,var(--charge) 26%,var(--line));
  background:linear-gradient(110deg,color-mix(in srgb,var(--charge) 8%,transparent),transparent),color-mix(in srgb,var(--card) 76%,transparent);
  box-shadow:inset 0 1px rgb(255 255 255 / .09)
}
@@ #councilTableStage .on-rim .occupied .chair-fuel .fuel-row.warn{--charge:#dc9419}
@@ #councilTableStage .on-rim .occupied .chair-fuel .fuel-row.low{--charge:var(--spent)}
@@ #councilTableStage .on-rim .occupied .fuel-row .fuel-top{display:flex;align-items:baseline;justify-content:space-between;gap:7px;line-height:1.15}
@@ #councilTableStage .on-rim .occupied .fuel-row .fuel-top b{color:var(--ink);font-size:12px}
@@ #councilTableStage .on-rim .occupied .fuel-row .fuel-word{display:inline;font-size:10.5px;font-weight:500;color:var(--muted)}
@@ #councilTableStage .on-rim .occupied .fuel-row .chair-fuel-bar{
  height:5px;border-radius:1px;background:color-mix(in srgb,var(--muted) 22%,transparent);
  mask:linear-gradient(90deg,#000 calc(100% - 1.5px),transparent 0) 0 0/10% 100% repeat-x
}
@@ #councilTableStage .on-rim .occupied .fuel-row .chair-fuel-fill{
  background:linear-gradient(180deg,color-mix(in srgb,var(--charge) 82%,white),var(--charge));border-radius:0
}
@@ #councilTableStage .on-rim:is([data-side="lead"],[data-side="below"]) .occupied .chair-fuel:has(.fuel-row){
  flex-flow:row wrap;justify-content:center;gap:3px 6px
}
@@ #councilTableStage .on-rim:is([data-side="lead"],[data-side="below"]) .occupied .chair-fuel .fuel-row{width:auto;min-width:108px}
@@ #councilTableStage .on-rim .chair-fuel:has(.fuel-row) .chair-fuel-lbl{flex-basis:100%;font-size:10.5px;text-align:center}
@@ #orbsBench .bench-ai:has(small .plan-readout){
  background:color-mix(in srgb,var(--card) 66%,transparent);border-color:var(--line);padding-right:12px
}
@@ #orbsBench .plan-readout{font-variant-numeric:tabular-nums;font-size:12px;font-weight:600}
@@ #orbsBench .plan-readout + .plan-readout{margin-left:7px;padding-left:7px;border-left:1px solid var(--line)}
/* A narrow window has no room for words beside every orb: what is left per plan stands above the table instead */
@@.snug.sidebar-table:not(.orb-3) #orbsBench:not(:empty){display:flex;margin:0 auto 8px}
@@.snug.sidebar-table #orbsBench .bench-ai{gap:5px;padding:2px 8px 2px 4px;font-size:11.5px}
@@.snug.sidebar-table #orbsBench .bench-ai svg{width:16px;height:16px}
@@.snug.sidebar-table #orbsBench .plan-readout{font-size:11px}
@@.snug.sidebar-table #orbsBench .plan-readout + .plan-readout{margin-left:5px;padding-left:5px}
@@.snug.sidebar-table #orbsBench .bench-ai.more,@@.snug.sidebar-table #councilTableStage.live #copyPrompt{display:none}
.one-screen.no-table #viewStart.orbs.sidebar-table #councilTableStage>.table-center-surface{min-height:360px}
.one-screen.no-table #viewStart.orbs.sidebar-table #leadRow .work-start{width:min(330px,calc(100% - 130px))}
/* Matching switches at the two shoulders of the full table. */
@@:not(.snug) #councilTableStage .table-center-surface > :is(.mode-row,.segmented){
  --switch-rise:64px;position:absolute;top:calc(-18px - var(--switch-rise));z-index:2;width:174px;height:36px;margin:0;
  display:flex;align-items:stretch;box-sizing:border-box;justify-content:center;border-radius:999px
}
@@:not(.snug) .table-center-surface > .mode-row{left:-64px}
@@:not(.snug) .table-center-surface > .segmented{right:-64px;padding:2px}
@@:not(.snug) .table-center-surface > .mode-row .ask-modes{width:100%;box-sizing:border-box}
@@:not(.snug) #councilTableStage :is(.mode-row .ask-modes .btn,.table-center-surface > .segmented .seg-btn){
  flex:1 1 0;min-width:0;padding:0 4px;font-size:13px;font-weight:600;border-radius:999px
}
@@:not(.snug) .table-center-surface > :is(.mode-row:has(.ask-modes:not(.hidden)),.segmented)::after{
  content:'';position:absolute;pointer-events:none;top:50%;width:72px;height:var(--switch-rise);
  border-top:1px solid var(--table-wire);
  border-right:1px solid var(--table-wire);border-top-right-radius:28px
}
@@:not(.snug) .table-center-surface > .mode-row::after{left:100%}
@@:not(.snug) .table-center-surface > .segmented::after{right:100%;transform:scaleX(-1)}
/* The button for the right side, the mirror of the one on the left */
.one-screen #devInspectorToggleBtn.side-btn{width:auto;min-width:34px;height:32px;margin-left:6px;padding:0 9px 0 11px;gap:7px;border:1px solid var(--line);border-radius:9px;background:var(--card);color:var(--ink);font-size:13px;font-weight:600}
.one-screen #devInspectorToggleBtn.side-btn:hover{border-color:var(--accent)}
.one-screen #devInspectorToggleBtn.side-btn .shut,.one-screen #devInspectorToggleBtn.side-btn[aria-expanded="true"] .ico{display:none}
.one-screen #devInspectorToggleBtn.side-btn[aria-expanded="true"] .shut{display:block}
@media (min-width:641px){.one-screen #closeDevInspectorBtn{display:none}}
@media (max-width:640px){.one-screen #devInspectorToggleBtn.side-btn{flex-direction:row-reverse;justify-content:flex-end;margin-left:0}}
@media (min-width:641px) and (max-width:1340px){.one-screen #devInspectorToggleBtn.side-btn span{display:none}.one-screen #devInspectorToggleBtn.side-btn{padding:0 8px}}

/* The right side */
.one-screen .dev-insp-tab{flex:1 1 auto;padding:6px 3px;text-align:center}
.one-screen .seat-row{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:1px 9px;align-items:center;width:100%;margin-bottom:7px;padding:8px 10px;border:1px solid var(--line);border-radius:var(--r-md);background:var(--panel);color:var(--ink);text-align:left;cursor:pointer}
.one-screen .seat-row:is(:hover,:focus-visible){border-color:var(--accent)}
.one-screen .seat-row svg{grid-row:1/span 3;width:34px;height:34px;margin:0}
.one-screen .seat-row strong{font-size:13px}
.one-screen .seat-row em{color:var(--muted);font-size:12px;font-style:normal}
.one-screen .seat-row :is(code,small){grid-column:2/-1;overflow-wrap:anywhere;color:var(--muted);font-size:12px;line-height:1.4}
.one-screen .seat-row code{color:var(--accent);font-family:ui-monospace,Consolas,monospace}
.one-screen .side-next{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px}
.one-screen .side-next span{overflow:hidden;color:var(--muted);font-size:12px;text-overflow:ellipsis;white-space:nowrap}
.one-screen .side-next .btn{flex:none}

/* Playing an answer at the table: the box in the middle holds the words, so the rim gives it square corners */
@@ .table-center-surface:has(#tablePlaybackCard:not(.hidden)){border-radius:44px;padding:30px}
@@ #tablePlaybackCard{position:relative;z-index:1}

/* What moves in an orb: the sphere itself (core) with two layers of energy, its sparks (air) and a rare glint */
.one-screen .chair-face:has(.orb-life){position:relative}
.one-screen .chair-face:has(.orb-life) .orb{background-image:none}
.one-screen .orb-life{position:absolute;inset:0;width:100%;aspect-ratio:1;margin:auto;transition:transform .45s var(--ease);pointer-events:none}
.one-screen .orb-life :is(.orb-air,.orb-core,i,u,b){position:absolute;display:block;background-position:center;background-size:100%;background-repeat:no-repeat}
.one-screen .orb-air{inset:0;-webkit-mask:radial-gradient(closest-side,transparent 64%,#000 67%);mask:radial-gradient(closest-side,transparent 64%,#000 67%);animation:orbTurn 48s linear infinite;animation-delay:var(--at)}
.one-screen .orb-core{inset:16.7%;overflow:hidden;border-radius:50%;background-size:150%!important;isolation:isolate;box-shadow:0 7px 10px rgb(0 16 20 / .34)}
.one-screen .orb-core :is(i,u){inset:-25%;mix-blend-mode:lighten;will-change:transform,opacity}
.one-screen .orb-core i{animation:orbTurn 19s linear infinite,orbFlare 5.3s ease-in-out infinite;animation-delay:calc(var(--at) - var(--seat)*3.1s)}
.one-screen .orb-core i+i{animation:orbBack 13s linear infinite,orbFlare 3.7s ease-in-out infinite;animation-delay:calc(var(--at) - var(--seat)*4.7s)}
.one-screen .orb-core b{inset:-20%;background:linear-gradient(115deg,transparent 40%,rgb(255 255 255 / .08) 44%,rgb(255 255 255 / .42) 50%,rgb(255 255 255 / .08) 56%,transparent 60%);mix-blend-mode:screen;transform:translateX(-105%)}
.one-screen .glint .orb-core b{animation:orbGlint 1.8s ease-in-out}
/* The Lead: the energy keeps clear of the crown, and the crown lights up by itself */
.one-screen .of-lead .orb-core i{-webkit-mask:radial-gradient(closest-side,rgb(0 0 0 / .18) 36%,#000 62%);mask:radial-gradient(closest-side,rgb(0 0 0 / .18) 36%,#000 62%)}
.one-screen .of-lead .orb-core u{mix-blend-mode:color-dodge;animation:orbCrown 4.6s ease-in-out infinite;animation-delay:var(--at)}
/* Thinking: everything runs faster. At its limit: the light is out */
.one-screen .speaking .orb-air{animation-duration:11s}
.one-screen .speaking .orb-core i{animation-duration:4.2s,1.3s}
.one-screen .speaking .orb-core i+i{animation-duration:3.1s,.9s}
.one-screen .cooldown .orb-life{filter:grayscale(.75) brightness(.55)}
.one-screen .cooldown .orb-life *{animation:none!important}
.one-screen .cooldown .orb-core :is(i,u,b){visibility:hidden}
/* Nobody has touched the page for a while: the orbs hold still until someone does, except while members answer */
.one-screen.orbs-rest #councilTableStage:not(.live) .orb-life *{animation-play-state:paused!important}
@keyframes orbBack{from{transform:scaleX(-1) rotate(0)}to{transform:scaleX(-1) rotate(360deg)}}
@keyframes orbFlare{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes orbCrown{0%,100%{opacity:0}50%{opacity:.6}}
@keyframes orbGlint{to{transform:translateX(105%)}}

/* Light on the rim */
.one-screen .rim-light{position:absolute;inset:0;z-index:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.one-screen .rim-light :is(circle,path){fill:none;stroke-linecap:round}
.one-screen .rim-light circle{stroke-width:3;opacity:.75;transform-box:fill-box;transform-origin:center}
.one-screen .rim-light circle.busy{animation:orbHalo 1.8s var(--ease) infinite}
.one-screen .rim-light path{stroke-width:5;stroke-dasharray:10 9;opacity:.9;animation:rimRun 1.1s linear infinite}
@@ .table-chair.speaking .chair-mascot{animation:none}
@@ .table-chair.speaking:not(.arriving) .chair-face{animation:orbFloat 2.1s var(--ease) infinite}
@@ #councilTableStage.user-typing .table-chair.occupied .chair-mascot{transform:none}
/* The Lead leans in while someone writes */
@@ #councilTableStage.user-typing .orb-life.of-lead{transform:scale(1.1)}
@@ .table-chair.speaking .orb-turn{animation:orbTurn 7s linear infinite}
@@ .table-chair.arriving .chair-face{animation:orbSit 420ms cubic-bezier(.22,1,.36,1) both}
@keyframes orbHalo{0%,100%{opacity:.35}50%{opacity:.95}}
@keyframes rimRun{to{stroke-dashoffset:-19}}
@keyframes orbFloat{50%{transform:translateY(-3px) scale(1.04)}}
@keyframes orbTurn{to{transform:rotate(360deg)}}
@keyframes orbSit{0%{opacity:0;transform:translateY(16px) scale(.7)}70%{opacity:1;transform:translateY(-2px) scale(1.05)}}
.one-screen.calm-mode :is(.chair-face,.chair-mascot,.orb-turn,.orb-life *,.rim-light *){animation:none!important}
@media (prefers-reduced-motion:reduce){.one-screen :is(.chair-face,.chair-mascot,.orb-turn,.orb-life *,.rim-light *){animation:none!important}}
`.replaceAll('@@', '.one-screen #viewStart.orbs');

export const ORBS_TABLE_JS = String.raw`
// ---- The table with its rim ----
const ORB_STEPS = ['orb-1', 'orb-2', 'orb-3'];
let orbsNoRoom = '';
/** The seven seats, by their number. The Lead has the head of the table. Nobody moves when someone joins or leaves. */
const RIM_SEATS = ['top', 'high right', 'high left', 'under right', 'under left', 'low right', 'low left'];

function pageSize() {
  const page = document.getElementById('viewStart')?.parentElement;
  return page ? [page.clientWidth, page.clientHeight] : [0, 0];
}
/** What was on the page when the table did not fit. With something else on it, it may fit after all. */
const onPage = () => [...pageSize(), state.activity, state.askMode, Boolean(state.tablePlayback)].join();
/** Whether the table with its rim shows, or the cards do. */
function orbsFit() {
  if (!document.body.classList.contains('one-screen') || inChat()) return false;
  const [wide, high] = pageSize();
  return wide >= 320 && high >= (wide < 740 ? 500 : 440) && orbsNoRoom !== onPage();
}
/** Between two open sides, or in a smaller window. */
const orbsSnug = () => pageSize()[0] < (isGuided() ? 1000 : 1040);
/** The table changes shape when a side opens or closes. */
function orbsChanged(view) {
  const fits = orbsFit();
  return fits !== view.classList.contains('orbs') || (fits && (orbsSnug() !== view.classList.contains('snug') || (pageSize()[0] < 740) !== view.classList.contains('sidebar-table')));
}

/** The light each AI gives off. Its face is a picture (see orb-pictures.mjs). */
const ORB_COLORS = { claude: '#fe6700', codex: '#19d39a', gemini: '#9b4dff', openrouter: '#2b8cff', cursor: '#22c7d6', other: '#b9c0c4', lead: '#eab308' };
const orbKind = (provider) => Object.keys(ORB_COLORS).find((k) => k !== 'lead' && String(provider || '').toLowerCase().includes(k)) || (/openai/i.test(provider) ? 'codex' : 'other');
/** What a member watches for, as the shape of the ring around it. */
function orbRing(role, color, stuck) {
  const ring = (r, width, strength) => '<circle cx="36" cy="36" r="' + r + '" stroke-width="' + width + '" stroke-opacity="' + strength + '"/>';
  if (stuck) return '<g stroke="#e5484d">' + ring(27.5, 2, .95) + '</g>';
  if (role === 'red_team') return '<g stroke="#e5484d">' + ring(27.5, 1.8, .9) + ring(31, 1, .5) + '</g>';
  if (role === 'root_cause') return ring(27.5, 1.3, .85) + '<path d="M36 3v7.5M36 61.5v7.5M3 36h7.5M61.5 36H69" stroke-width="1.5"/>';
  if (role === 'security') return '<path d="M36 4.5 63.3 20.25v31.5L36 67.5 8.7 51.75v-31.5z" stroke-width="1.6" stroke-opacity=".9"/>';
  if (role === 'architect') return '<g class="orb-turn" style="transform-origin:36px 36px"><ellipse cx="36" cy="36" rx="33" ry="13" transform="rotate(-30 36 36)"/><ellipse cx="36" cy="36" rx="33" ry="13" transform="rotate(30 36 36)"/></g>';
  if (role === 'polish') return ring(27.5, 1.2, .7) + '<path d="M57 7l1.5 3.7 3.7 1.5-3.7 1.5L57 17.4l-1.5-3.7-3.7-1.5 3.7-1.5z" fill="' + color + '" stroke="none"/>';
  return '';
}
/** A member's face. The Lead is the gold one with the crown, whichever AI it is; its name stands beside it. */
function buildOrbSvg(provider, effort, mood, roleLens, lead) {
  const kind = orbKind(provider);
  const deep = effort === 'high' && !lead;
  const stuck = mood === 'irritated';
  const look = lead ? 'lead' : deep && kind === 'claude' ? 'deep' : kind;
  return '<svg class="chair-mascot orb orb-' + look + (deep && look !== 'deep' ? ' bright' : '') + '" viewBox="0 0 72 72" aria-hidden="true">'
    + '<g fill="none" stroke="' + ORB_COLORS[lead ? 'lead' : kind] + '" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">' + orbRing(roleLens, ORB_COLORS[kind], stuck) + '</g></svg>';
}

/**
 * What moves in an orb at the table: energy that turns two ways inside it, sparks drifting around it, and now and then a glint.
 * The seats are drawn again often. Everything picks up where the clock says it is ('--at'), so nothing jumps back to its start.
 */
function orbLife(provider, effort, lead, number) {
  const kind = orbKind(provider);
  const deep = effort === 'high' && kind === 'claude';
  const face = lead ? 'lead' : deep ? 'deep' : kind;
  const inside = lead ? 'deep' : face;
  return '<span class="orb-life' + (lead ? ' of-lead' : '') + '" style="--at:-' + (performance.now() / 1000).toFixed(2) + 's;--seat:' + number + '" data-seat="' + number + '" aria-hidden="true">'
    + '<span class="orb-air face-' + face + '"></span><span class="orb-core face-' + face + '"><i class="face-' + inside + '"></i><i class="face-' + inside + '"></i>'
    + (lead ? '<u class="face-lead"></u>' : '') + '<b></b></span></span>';
}

/** Moving things keep a computer busy. After two minutes without a touch the orbs rest, and the first touch wakes them. */
function restOrbs(after = 120000) {
  const on = document.body.classList;
  let timer;
  const wake = () => {
    if (on.contains('orbs-rest')) on.remove('orbs-rest');
    clearTimeout(timer);
    timer = setTimeout(() => on.add('orbs-rest'), after);
  };
  for (const touch of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focus']) window.addEventListener(touch, wake, { passive: true });
  wake();
}

/** Now and then, never on a beat, a glint passes over one orb. Never two at once, and never the same one twice in a row. */
function glintOrbs(wait = () => 20000 + Math.random() * 50000) {
  let last;
  setTimeout(function glint() {
    const on = document.body.classList;
    const still = document.hidden || on.contains('orbs-rest') || on.contains('calm-mode');
    const orbs = still ? [] : [...document.querySelectorAll('.on-rim .table-chair:not(.cooldown) .orb-life')].filter((orb) => orb.dataset.seat !== last);
    const orb = orbs[Math.floor(Math.random() * orbs.length)];
    if (orb) {
      last = orb.dataset.seat;
      orb.classList.add('glint');
      setTimeout(() => orb.classList.remove('glint'), 2000);
    }
    setTimeout(glint, wait());
  }, wait());
}

/** The words beside an orb: who it is and which model, then what is left. */
function orbWords(who, left) {
  const words = document.createElement('span');
  words.className = 'orb-words';
  for (const [name, parts] of [['orb-who', who], ['orb-left', left]]) {
    if (!parts.length) continue;
    const box = document.createElement('span');
    box.className = name;
    box.append(...parts);
    words.appendChild(box);
  }
  return words;
}
/** Puts every orb exactly on the edge, whatever the size and shape of the table. */
// Project each socket onto the same rounded rectangle as the light. Colors
// interpolate through a clear patch between sockets, including across the seam.
function trackColors(w,h,r,lights,neutral) {
  const edge = w-2*r, side = h-2*r, bend = Math.PI*r/2;
  const half = edge+side+2*bend, length = half*2;
  const frames = [];
  const add = (distance,color) => frames.push({offset:((distance%length)+length)%length/length,color});
  for (const {x,y,color} of lights) {
    let d;
    if (x>=r && x<=w-r) d = y<h/2 ? x-r : half+w-r-x;
    else {
      const right = x>w/2;
      const v = right ? y : h-y;
      const u = right ? x-(w-r) : r-x;
      const arc = v<r ? r*Math.atan2(u,r-v) : v>h-r
        ? bend+side+r*Math.atan2(v-h+r,u) : bend+v-r;
      d = (right?0:half)+edge+arc;
    }
    const span = Math.min(155,length*.056);
    add(d-span,neutral);
    add(d,color);
    add(d+span,neutral);
  }
  frames.sort((a,b)=>a.offset-b.offset);
  if (!frames.length) return [{offset:0,color:neutral},{offset:1,color:neutral}];
  const first=frames[0], last=frames[frames.length-1];
  const share=(1-last.offset)/(1-last.offset+first.offset);
  const seam='color-mix(in srgb, '+first.color+' '+(share*100)+'%, '+last.color+')';
  return [{offset:0,color:seam},...frames,{offset:1,color:seam}];
}
// Constant distance per second, with continuous rotation through the lap seam.
// Only the small, pre-painted patches move. No per-frame gradient changes.
function trackPath(w,h,r,dx,dy) {
  const edge=w-2*r, side=h-2*r, bend=Math.PI*r/2;
  const length=2*(edge+side)+4*bend;
  const frames=[];
  let travel=0;
  function point(x,y,angle) {
    const transform='translate3d('+(x+dx)+'px,'+(y+dy)+'px,0) translate(-50%,-50%) rotate('+angle+'deg)';
    frames.push({offset:Math.min(1,travel/length),transform});
  }
  point(r,0,0);
  for (let corner=0;corner<4;corner++) {
    const cx=corner<2?w-r:r, cy=(corner===0||corner===3)?r:h-r;
    travel+=corner%2?side:edge;
    const start=travel;
    for(let i=0;i<=32;i++) {
      const angle=90*(corner+i/32);
      travel=start+bend*i/32;
      point(cx+r*Math.sin(angle*Math.PI/180),cy-r*Math.cos(angle*Math.PI/180),angle);
    }
  }
  frames.at(-1).offset=1;
  return frames;
}

function shadeTrack(rim,wide,high,round,lights) {
  const track=rim.querySelector('.track-haze'), pool=track?.firstElementChild;
  if (!pool?.animate) return;
  const css=getComputedStyle(rim);
  const dx=parseFloat(css.paddingLeft)/2, dy=parseFloat(css.paddingTop)/2;
  const w=wide-2*dx-2, h=high-2*dy-2;
  if (!(w>0 && h>0)) return;
  const r=Math.max(0,Math.min(w/2,h/2,round-1-(dx+dy)/2));
  const dark=document.body.classList.contains('dark');
  const geometry=JSON.stringify([w,h,r,dx,dy,lights,dark]);
  if (track.geometry===geometry) return;
  track.geometry=geometry;
  const timing={duration:40000,delay:-4000,iterations:Infinity,easing:'linear'};
  const path=trackPath(w,h,r,dx,dy);
  if (track.travel) track.travel.effect.setKeyframes(path);
  else track.travel=pool.animate(path,timing);

  const neutral=dark?'#c4eaff':'#86b6ec';
  const stops=trackColors(w,h,r,lights.map(p=>({...p,x:p.x-dx-1,y:p.y-dy-1})),neutral);
  // Reuse the same texture for repeated providers. Blend the end of one
  // lap into the next even when an occupied seat is near the start.
  const colors=new Set([neutral,...lights.map(p=>p.color)]);
  const layers=track.layers ||= new Map();
  for (const [color,layer] of layers) {
    if (colors.has(color)) continue;
    layer.fade.cancel();
    layer.remove();
    layers.delete(color);
  }
  for (const color of colors) {
    const frames=stops.map(s=>({offset:s.offset,opacity:Number(s.color===color)}));
    if (frames.length>2) {
      const a=frames.at(-2), b=frames[1], gap=1-a.offset+b.offset;
      const seam=gap ? a.opacity+(b.opacity-a.opacity)*(1-a.offset)/gap : b.opacity;
      frames[0].opacity=frames.at(-1).opacity=seam;
    }
    const layer=layers.get(color);
    if (layer) layer.fade.effect.setKeyframes(frames);
    else {
      const patch=document.createElement('span');
      patch.style.color=color;
      pool.appendChild(patch);
      patch.fade=patch.animate(frames,timing);
      if (track.travel.currentTime!=null) patch.fade.currentTime=track.travel.currentTime;
      layers.set(color,patch);
    }
  }
}
function placeOrbs() {
  const view = document.getElementById('viewStart');
  const rim = document.querySelector('#councilTableStage .table-center-surface');
  const wide = rim?.offsetWidth;
  const high = rim?.offsetHeight;
  if (!wide || !view.classList.contains('orbs')) return;
  const round = Math.min(high / 2, parseFloat(getComputedStyle(rim).borderTopLeftRadius) || 0);
  const inset = 7;
  const shine = [], lights = [];
  for (const slot of rim.querySelectorAll('.table-slot.on-rim')) {
    const at = slot.dataset.at;
    const side = at.includes('right') ? 1 : at.includes('left') ? -1 : 0;
    let x = wide / 2;
    let y = at === 'top' ? inset - 3 : high - inset;
    if (/^(top|low)/.test(at)) x += side * wide * .23;
    else {
      y = high * (at.startsWith('high') ? .23 : at.startsWith('under') ? .77 : .5);
      const intoCorner = Math.max(0, round - Math.min(y, high - y));
      const out = wide / 2 - round + Math.sqrt(Math.max(0, (round - inset) ** 2 - intoCorner ** 2));
      x += side * out;
    }
    slot.style.setProperty('--x', Math.round(x) + 'px');
    slot.style.setProperty('--y', Math.round(y) + 'px');
    const color = socketColor(slot);
    if (color) lights.push({x,y,color});
    shine.push(orbShine(color,Math.round(x),Math.round(y)));
  }
  shadeTrack(rim,wide,high,round,lights);
  rim.style.setProperty('--orb-shine-on', shine.filter(Boolean).join(',') || 'none');
  lightRim();
}
/** The color an orb throws on the rim beside it. Only a metal rim shows it (see space-look.mjs). */
function socketColor(slot) {
  const face = !slot.classList.contains('resting') && slot.querySelector('.table-chair.occupied:not(.cooldown) .orb-air')?.className.split('face-')[1];
  return face && (ORB_COLORS[face] || ORB_COLORS.claude);
}
function orbShine(color,x,y) {
  return color && 'radial-gradient(circle calc(var(--orb)*1.5) at ' + x + 'px ' + y + 'px,' + color + 'ac 0%,' + color + '86 23%,' + color + '48 44%,' + color + '18 67%,' + color + '05 84%,transparent)';
}
/** After the members are drawn: who sits where, and what goes along with this way of showing the table. */
function dressTable(orbs, numbers, places) {
  if (!document.body.classList.contains('one-screen')) return;
  const stage = document.getElementById('councilTableStage');
  const rim = stage.querySelector('.table-center-surface');
  const modes = document.querySelector('.mode-row');
  const snug = orbs && orbsSnug();
  document.getElementById('viewStart').classList.toggle('snug', snug);
  document.getElementById('viewStart').classList.toggle('sidebar-table', orbs && pageSize()[0] < 740);
  if (!orbs) {
    document.getElementById('viewStart').classList.remove(...ORB_STEPS);
    lightRim(); // no rim, so no light on it
  }
  if (modes && (orbs && !snug ? modes.parentElement !== rim : modes.parentElement === rim)) (orbs && !snug ? rim : stage).prepend(modes);
  let low = '';
  for (let i = 0; i < 7; i++) {
    const slot = document.getElementById('tableChairSlot' + i);
    const at = orbs ? RIM_SEATS[numbers[i] - 1] : '';
    slot.classList.toggle('on-rim', Boolean(orbs));
    slot.classList.toggle('next', orbs && i === places);
    if (at.startsWith('low') && i < places && !slot.classList.contains('resting')) low = 'seat';
    slot.dataset.at = at;
    slot.dataset.side = !at ? '' : at === 'top' ? 'lead' : at.startsWith('low') ? 'below' : at.includes('right') ? 'right' : 'left';
  }
  stage.dataset.low = low;
  drawBench(orbs && places < 7 && !tableUnset() && !sitting && !document.body.classList.contains('picking'));
  placeOrbs();
}
/** Which AIs this computer has, and what is left of each. One press goes to its models. */
function drawBench(show) {
  const stage = document.getElementById('councilTableStage');
  let bench = document.getElementById('orbsBench');
  if (!bench) {
    bench = document.createElement('div');
    bench.id = 'orbsBench';
    stage.prepend(bench);
  }
  bench.replaceChildren();
  if (!show || state.activity !== 'idle' || state.tablePlayback) return;
  const seat = state.seats.length;
  const add = (words, note, face, go, tip) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bench-ai' + (face ? '' : ' more');
    b.innerHTML = face + '<span></span>' + (note ? '<small></small>' : '');
    b.querySelector('span').textContent = words;
    if (note) b.lastChild.textContent = note;
    b.title = tip;
    b.onclick = go;
    bench.appendChild(b);
    return b;
  };
  for (const [id, name] of [['claude', 'Claude'], ['codex', 'Codex'], ['gemini', 'Gemini'], ['openrouter', 'OpenRouter'], ['cursor', 'Cursor'], ['custom', say('Custom', 'Your own')]]) {
    const has = state.providers?.[id] || {};
    if (!has.cliAvailable && !has.apiAvailable && !has.ready) continue;
    const plan = has.cliAvailable && has.cliSignedIn ? has.planQuota : null;
    const parts = plan ? [plan.fiveHourPct, plan.weeklyPct].map((n, i) => Number.isFinite(n) && n >= 0 && n <= 100 && [['5h ', 'Week '][i] + n + '%', fuelTone(n)]).filter(Boolean) : [];
    const left = parts.map(([words]) => words).join(' · ');
    const note = has.cooldownUntil || plan?.backAtIso ? say('At limit') : left || (has.cliAvailable && has.cliSignedIn === false ? 'Sign in' : has.cliAvailable ? 'Plan' : has.balance ? '$' + has.balance.left.toFixed(2) : 'API');
    const button = add(name, note, buildOrbSvg(id, '', '', '', false), () => chooseChair(seat, id), say('Add ' + name + ' to the table', 'Add ' + name + ' to the table') + (left ? '. ' + planLeftWords(plan, true) : ''));
    // Every number has its own color, the same as on the seats
    if (left && note === left) button.lastChild.innerHTML = parts.map(([words, tone]) => '<span class="plan-readout ' + tone + '">' + words + '</span>').join('') + ' left' + (plan.seenLabel ? ' · last seen' : '');
    else button.classList.toggle('low', Boolean(has.balance?.low || note === 'Sign in' || has.cooldownUntil || plan?.backAtIso));
  }
  add(say('+ Connect', '+ Connect another'), '', '', () => chooseChair(seat), say('Connect another provider', 'Every AI Council can work with'));
}

/** Halos while members answer. When their answers are put together, light runs along the edge to the Lead. */
function lightRim() {
  const rim = document.querySelector('#councilTableStage .table-center-surface');
  if (!rim) return;
  let svg = rim.querySelector('.rim-light');
  const joining = state.activity === 'synthesizing' || state.liveProgress?.phase === 'synthesizing';
  const busy = state.activity === 'reviewing' || joining;
  if (!document.getElementById('viewStart').classList.contains('orbs') || !(busy || state.tablePlayback)) return svg?.remove();
  const shape = (tag, more) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(more)) el.setAttribute(key, value);
    return el;
  };
  if (!svg) {
    svg = shape('svg', { class: 'rim-light', 'aria-hidden': 'true' });
    rim.prepend(svg);
  }
  svg.replaceChildren();
  const wide = rim.offsetWidth;
  const high = rim.offsetHeight;
  const inset = 7;
  const r = Math.max(0, Math.min(high / 2, parseFloat(getComputedStyle(rim).borderTopLeftRadius) || 0) - inset);
  const edge = shape('rect', { x: inset, y: inset, width: wide - 2 * inset, height: high - 2 * inset, rx: r, fill: 'none' });
  svg.appendChild(edge);
  const round = edge.getTotalLength();
  const steps = 180;
  const points = Array.from({ length: steps }, (_, i) => edge.getPointAtLength(round * i / steps));
  edge.remove();
  const seats = [...rim.querySelectorAll('.table-slot.on-rim:not(.resting) .table-chair.occupied')].map((el) => {
    const slot = el.parentElement;
    const x = parseFloat(slot.style.getPropertyValue('--x'));
    const y = parseFloat(slot.style.getPropertyValue('--y'));
    let near = 0;
    points.forEach((p, i) => { if (Math.hypot(p.x - x, p.y - y) < Math.hypot(points[near].x - x, points[near].y - y)) near = i; });
    return { el, x, y, near, lead: slot.dataset.at === 'top', color: ORB_COLORS[slot.dataset.at === 'top' ? 'lead' : orbKind(state.seats[Number(slot.id.slice(-1))]?.provider)] };
  });
  const lead = seats.find((s) => s.lead) || seats[0];
  const run = (from, to) => {
    const ahead = (to.near - from.near + steps) % steps;
    const way = ahead <= steps / 2 ? 1 : -1;
    const count = way > 0 ? ahead : steps - ahead;
    const d = Array.from({ length: count + 1 }, (_, i) => points[(from.near + way * i + steps) % steps]).map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join('');
    svg.appendChild(shape('path', { d, stroke: from.color }));
  };
  if (joining && lead) seats.filter((s) => s !== lead).forEach((s) => run(s, lead));
  else if (busy) seats.filter((s) => s.el.matches('.speaking,.finished')).forEach((s) => svg.appendChild(shape('circle', { cx: s.x, cy: s.y, r: s.el.offsetWidth * .42, stroke: s.color, class: s.el.matches('.speaking') ? 'busy' : '' })));
  const talking = state.tablePlayback && seats.find((s) => s.el.matches('.playback-active'));
  if (talking && lead && talking !== lead) run(talking, lead);
}

/** The right side before there is an answer: how every seat is set up, and what it is doing while they answer. */
function drawSeatSetup(box) {
  const numbers = chairNumbers(state.seats);
  const live = state.activity === 'idle' ? [] : state.liveProgress?.seats || [];
  state.seats.forEach((seat, i) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'seat-row';
    row.title = 'Change who sits here';
    row.disabled = state.activity !== 'idle';
    const { providerLabel } = formatChairLabels(seat);
    const usual = !seat.model || seat.model === seat.provider + '-cli' ? state.providers?.[String(seat.provider).toLowerCase()]?.usualModel : '';
    const quota = planLeft(seat);
    const doing = { complete: 'Answered', running: 'Answering…', failed: 'No answer' }[live[i]?.status];
    row.innerHTML = buildOrbSvg(seat.provider, seat.reasoningEffort, '', seat.roleLens || 'neutral', i === 0) + '<strong></strong><em></em><code></code><small></small>';
    row.querySelector('strong').textContent = providerLabel;
    row.querySelector('em').textContent = doing || (i ? 'Seat ' + numbers[i] : 'Orchestrator');
    row.querySelector('code').textContent = (seat.model || seat.provider + '-cli') + (usual ? ' → ' + usual : '');
    row.querySelector('small').textContent = [seat.roleLens && seat.roleLens !== 'neutral' && 'lens ' + seat.roleLens, 'effort ' + (seat.reasoningEffort || 'medium'),
      quota ? planLeftWords(quota, true) : onPlan(seat) ? 'plan' : 'API key'].filter(Boolean).join(' · ');
    row.onclick = () => chooseChair(i);
    box.appendChild(row);
  });
  const last = state.activity === 'idle' && getWorkspaceChronicleRuns()[0];
  if (last) box.appendChild(sideNext(last.doFirst || last.question || last.runId, 'Open last review', () => openHistoricalRun(last.runId)));
}
/** One line on the right side with the one thing to do about it. */
function sideNext(words, label, go) {
  const line = document.createElement('div');
  line.className = 'side-next';
  const text = document.createElement('span');
  text.textContent = text.title = words;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn';
  button.textContent = label;
  button.onclick = go;
  line.append(text, button);
  return line;
}
/** The button at the far right of the header. It opens the right side and closes it again, always in the same place. */
function wordInspectorButton(open) {
  const button = document.getElementById('devInspectorToggleBtn');
  if (!button?.classList.contains('side-btn')) return;
  button.setAttribute('aria-expanded', String(open));
  button.title = open ? 'Close inspector' : 'Open inspector';
  button.setAttribute('aria-label', button.title);
  button.querySelector('span').textContent = open ? 'Close' : 'Inspector';
}

/** Draws in step by step until it fits, or grows into the height that is left. Returns false when it does not fit at all, and the cards have to take over. */
function fitOrbs(view, room) {
  view.classList.remove(...ORB_STEPS);
  view.style.setProperty('--more', '0px');
  for (const step of ['', ...ORB_STEPS]) {
    if (step) view.classList.add(step);
    const labels = view.querySelector?.('[data-side="lead"] .orb-words');
    if (labels) view.style.setProperty('--lead-stack', labels.offsetHeight + 'px');
    const left = room();
    if (left < 0) continue;
    if (!step) view.style.setProperty('--more', Math.round(Math.min(left * .62, view.clientHeight * .22)) + 'px');
    return true;
  }
  view.classList.remove(...ORB_STEPS);
  orbsNoRoom = onPage();
  return false;
}
`;
