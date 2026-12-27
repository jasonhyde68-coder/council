/**
 * The page's side of the Lead: the chat, the "Your work" list on the left, the two Ask buttons, and the first screen
 * where someone picks how they want to work. Only the app shows these; the card inside chat apps stays as it was.
 * Plain text for the page, so what is written here arrives there unchanged. No backticks and no dollar-braces in it.
 */
export const LEAD_HTML = {
  buttons: `<span class="ask-pair" id="askPair">
                <button id="askLeadBtn" type="button" class="btn hidden"><span id="askLeadText">Ask your Lead</span></button>`,
  work: `<div id="yourWork" class="your-work">
      <div class="rail-section" id="workHead">Now</div>
      <div id="workNow"></div>
      <div class="rail-section" id="queueHead">In the queue</div>
      <div id="workWaiting"></div>
      <div class="rail-section" id="doneHead">Done this session</div>
      <div id="workDone"></div>
      <div class="rail-section" id="earlierHead">Earlier</div>
    </div>`,
  railNeeded: `<button id="railNeededBtn" class="rail-btn hidden">
      <svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
      <span>Open points</span>
      <kbd id="railNeededCount">0</kbd>
    </button>`,
  needed: `<div id="viewNeeded" class="stage hidden">
      <div class="needed-top">
        <div><h2 id="neededTitle"></h2><div class="sub" id="neededSub"></div></div>
        <button id="neededFixBtn" class="btn primary hidden" type="button"></button>
        <button id="neededLeadBtn" class="btn primary" type="button"></button>
        <button id="neededBackBtn" class="btn ghost" type="button">Back</button>
      </div>
      <div id="neededPages"></div>
    </div>`,
};

export const LEAD_CSS = String.raw`
/* The header runs across the whole window. Below it: what waits on the left, the page, and the inspector on the right. */
.one-screen .app{display:grid;grid-template:auto minmax(0,1fr)/auto minmax(0,1fr);position:relative}
.one-screen header.topbar{grid-area:1/1/2/-1;position:relative;padding-left:12px}
.one-screen aside.rail{grid-area:2/1;position:relative;inset:auto;width:264px;min-height:0;padding-top:12px}
.one-screen main.workspace{grid-area:2/2;margin-left:0}
.one-screen aside.dev-inspector{grid-area:2/1/3/-1;position:absolute;inset:0 0 0 auto;height:auto}
.one-screen .rail-backdrop{grid-area:2/1/3/-1;position:absolute}
.one-screen:not([data-surface="companion"]) .top-left{padding-left:0!important;gap:8px}
.one-screen .rail-brand{margin:0 6px 0 2px;padding:0;gap:7px;font-size:16px}
.one-screen .rail-brand svg{width:23px;height:21px}
.one-screen #railToggleBtn{position:static;width:auto;min-width:34px;height:32px;padding:0 11px 0 9px;gap:7px;border:1px solid var(--line);border-radius:9px;background:var(--card);color:var(--ink);font-size:13px;font-weight:600}
.one-screen #railToggleBtn:hover{border-color:var(--accent)}
.one-screen #railToggleBtn .shut,.one-screen #railToggleBtn[aria-expanded="true"] .ico{display:none}
.one-screen #railToggleBtn[aria-expanded="true"] .shut{display:block}
.one-screen #railToggleBtn.lit{border-color:var(--accent)}
.one-screen #railToggleBtn.news{border-color:var(--accent);animation:railNews 1.2s var(--ease) 3}
@keyframes railNews{50%{box-shadow:0 0 0 5px rgb(var(--glow) / .32)}}
@media (prefers-reduced-motion:reduce){.one-screen #railToggleBtn.news{animation:none}}
.one-screen #railToggleBtn b{min-width:18px;padding:0 5px;border-radius:999px;background:var(--blaze);color:var(--on-blaze);font-size:11.5px;line-height:18px;text-align:center}
.one-screen #activityDrawer{top:40px}
@media (max-width:899px){
.one-screen aside.rail{grid-area:2/1/3/-1;position:absolute;inset:0 auto 0 0;z-index:31;width:min(300px,86vw)}
.one-screen main.workspace{grid-column:1/-1}
}
@media (max-width:640px){.one-screen #railWord{display:none}.one-screen #railToggleBtn{padding:0 8px}}

/* Your work: what waits for its owner first, everything else under it. Projects, colors and members are in the header. */
.one-screen .your-work{display:contents}
.one-screen aside.rail :is(.rail-section:not(#workHead,#queueHead,#doneHead,#earlierHead),#tableTeamsBar,#railWorkspaces,#sessionBriefBar,.rail-footer){display:none}
.one-screen aside.rail :is(#workHead,#queueHead,#doneHead,#earlierHead):not(.hidden){display:block;padding:12px 9px 5px}
.one-screen .rail-extras{display:flex;order:9;gap:4px;margin-top:6px;padding-top:6px;border-top:1px solid var(--line)}
.one-screen .rail-extras .rail-btn{flex:1 1 auto;width:auto;margin:0;padding:6px 5px;gap:5px;font-size:12px;white-space:nowrap}
.one-screen .rail-extras kbd{display:none}
/* With little height, what waits takes one line each, so the list under it keeps its room */
.one-screen aside.rail:is(.snug-1,.snug-2) .work-item span{-webkit-line-clamp:1}
.one-screen aside.rail:is(.snug-1,.snug-2) .work-item .work-open{padding-top:5px;padding-bottom:6px}
.one-screen .work-item{display:flex;align-items:stretch;gap:2px;margin-bottom:4px;border:1px solid var(--line);border-radius:10px;background:var(--card);overflow:hidden}
.one-screen .work-item:hover{border-color:var(--accent)}
.one-screen .work-item .work-open{flex:1;min-width:0;padding:7px 4px 8px 10px;border:0;background:none;color:var(--ink);text-align:left}
.one-screen .work-item small{display:block;color:var(--accent);font-size:11px;font-weight:650}
.one-screen .work-item span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12.5px;font-weight:500;line-height:1.35;overflow-wrap:anywhere}
.one-screen .work-item .work-done{flex:none;width:30px;padding:0;border:0;background:none;color:var(--muted)}
.one-screen .work-item .work-done:hover{background:var(--side);color:var(--green)}
.one-screen .work-none{padding:2px 9px 4px;color:var(--muted);font-size:12.5px;line-height:1.4}
.one-screen .work-more{border-style:dashed;background:none}
.one-screen .work-more .work-open{padding:5px 10px}
.one-screen .work-more .work-open span{-webkit-line-clamp:1}
.one-screen #workNow .work-item{border-color:rgb(var(--glow) / .5)}
.one-screen #railNeededBtn{display:none}
.one-screen .done-row{display:flex;align-items:baseline;gap:7px;width:100%;padding:3px 9px;border:0;border-radius:7px;background:none;color:var(--ink);font-size:12.5px;line-height:1.35;text-align:left}
.one-screen .done-row:hover{background:var(--side);color:var(--accent)}
.one-screen .done-row span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.one-screen .hash{flex:none;padding:0;border:0;background:none;color:var(--accent);font:600 11.5px/1.3 ui-monospace,Consolas,monospace}
.one-screen button.hash:hover{text-decoration:underline}
.one-screen .done-row b{flex:none;color:var(--green);font-weight:700}
.one-screen .needed-row>input{flex:none;width:16px;height:16px;margin:0 -2px 0 -3px;accent-color:var(--accent)}
.one-screen .needed-row>span>button{display:block;width:100%;padding:0;border:0;background:none;color:var(--ink);font:inherit;text-align:left}
.one-screen .needed-row>span>button:hover{color:var(--accent)}
.one-screen .needed-row em{display:block;color:var(--muted);font-size:12px;font-style:normal}
.one-screen .needed-row.here{border-color:var(--blaze)}
.one-screen .needed-row .later{color:var(--muted)}
.one-screen #viewSession>.idea-page-top h2{flex:1;margin:0;font-size:20px}
.one-screen .kept-thing{margin-top:12px;padding-top:10px;border-top:1px solid var(--line);font-size:13.5px}
.one-screen .kept-thing p{margin:0 0 8px}
.one-screen .kept-thing div{display:flex;flex-wrap:wrap;gap:8px}
@media (max-width:640px){.one-screen .needed-row{flex-wrap:wrap}.one-screen .needed-row>span{flex:1 1 240px}.one-screen #viewSession>.idea-page-top{flex-wrap:wrap}.one-screen #viewSession>.idea-page-top .sub{order:3;flex-basis:100%}}
.one-screen .needed-top{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:12px}
.one-screen .needed-top>div{flex:1 1 260px}
.one-screen .needed-top h2{margin:0 0 2px;font-size:20px}
.one-screen #neededPages.paged{display:block}
.one-screen .needed-group{margin-bottom:16px}
.one-screen .needed-group h3{break-after:avoid}
.one-screen :is(.needed-row,.done-row){break-inside:avoid}
.one-screen .needed-group h3{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 9px;margin:0 0 6px;font-size:13.5px;font-weight:650}
.one-screen .needed-group h3 button{padding:0;border:0;background:none;color:var(--ink);font:inherit;text-align:left}
.one-screen .needed-group h3 button:hover{color:var(--accent);text-decoration:underline}
.one-screen .needed-group h3 small{color:var(--muted);font-size:12px;font-weight:500}
.one-screen .needed-row{display:flex;align-items:center;gap:10px;margin-bottom:5px;padding:7px 7px 8px 13px;border:1px solid var(--line);border-radius:10px;background:var(--card)}
.one-screen .needed-row>span{flex:1;min-width:0;font-size:13.5px;line-height:1.4;overflow-wrap:anywhere}
.one-screen .needed-row small{display:block;color:var(--accent);font-size:11.5px;font-weight:650}
.one-screen .needed-row .btn{flex:none;padding:6px 11px;font-size:12.5px}
.one-screen .needed-row .work-done{flex:none;width:30px;height:30px;padding:0;border:0;border-radius:8px;background:none;color:var(--muted)}
.one-screen .needed-row .work-done:hover{background:var(--side);color:var(--green)}
.one-screen .needed-wants .needed-row{border-color:var(--blaze)}
.one-screen #teamsInMembers{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.one-screen #teamsInMembers:empty{display:none}
.one-screen #teamsInMembers .teams-bar{padding:0!important;margin:0}

/* The front page: the motto, the Lead and the question box share one column, so their edges line up. */
.one-screen .mode-row{grid-area:mode;justify-self:stretch;flex-direction:row;justify-content:space-between;width:100%;margin:0}
.one-screen .mode-row .ask-modes{flex:none;margin:0}
.one-screen .mode-row .motto{min-width:0}
@container(max-width:800px){.one-screen #councilTableStage[data-count] .mode-row{flex-wrap:wrap;justify-content:center;gap:4px 14px}}
.one-screen #leadRow{grid-area:c1;justify-self:stretch;display:flex;align-items:stretch;justify-content:center;gap:14px;min-width:0}
.one-screen #councilTableStage #leadRow .table-slot{flex:none;width:auto}
.one-screen #leadRow .table-chair.occupied{height:100%}
.one-screen #leadRow .chair-bubble{display:none}
.one-screen #leadRow .work-start{position:relative;flex:1 1 0;width:auto;min-width:0;min-height:0;margin:0;padding:10px 14px 10px 18px;border-color:rgb(var(--glow) / .45);border-radius:15px}
.one-screen #leadRow .work-start::before{content:'';position:absolute;left:-6px;top:50%;width:10px;height:10px;border:inherit;border-width:0 0 1px 1px;background:inherit;transform:translateY(-50%) rotate(45deg)}
.one-screen.guided #leadRow .work-words strong{font-size:15.5px;line-height:1.3}
.one-screen.guided #leadRow .work-words span{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:12.5px}
.one-screen #leadRow .work-do{flex-shrink:1;flex-wrap:wrap;max-width:100%}
@container(min-width:681px){
.one-screen #councilTableStage[data-count]{grid-template-rows:none;grid-auto-rows:auto}
.one-screen #councilTableStage[data-count="1"],.one-screen #councilTableStage[data-count="2"]{grid-template-areas:"mode mode mode mode" "c1 c1 c1 c1" "tbl tbl tbl tbl" "c2 c2 c2 c2"}
.one-screen #councilTableStage[data-count="3"]{grid-template-areas:". mode mode ." ". c1 c1 ." "c3 tbl tbl c2"}
.one-screen #councilTableStage[data-count="4"]{grid-template-areas:". mode mode ." ". c1 c1 ." "c3 tbl tbl c2" ". c4 c4 ."}
.one-screen #councilTableStage[data-count="5"]{grid-template-areas:". mode mode ." ". c1 c1 ." "c3 tbl tbl c2" ". c5 c4 ."}
.one-screen #councilTableStage[data-count="6"]{grid-template-areas:". mode mode ." "c6 c1 c1 c5" "c3 tbl tbl c2" ". c4 c4 ."}
.one-screen #councilTableStage[data-count="7"]{grid-template-areas:". mode mode ." "c7 c1 c1 c6" "c3 tbl tbl c2" ". c5 c4 ."}
.one-screen #councilTableStage[data-count] .table-slot{transform:none}
}
@container(max-width:680px){
.one-screen #councilTableStage[data-count] .mode-row{order:-3;flex-wrap:wrap;justify-content:center;gap:6px 14px}
.one-screen #leadRow{order:-2;width:100%;gap:8px}
.one-screen #councilTableStage .table-center-surface{width:100%}
.one-screen #leadRow .work-start{padding:8px 10px;gap:5px 8px}
.one-screen.guided #leadRow .work-words strong{font-size:14px}
}

/* Two ways to ask, one above the other at the end of the box, where they cost no height. */
.one-screen #composerCard{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:12px}
.one-screen #composerCard.hidden{display:none}
.one-screen #composerCard>*{grid-column:1/-1;min-width:0}
.one-screen #composerCard>:is(#northStar,.composer-bar){grid-column:1}
.one-screen .ask-pair{grid-column:2!important;grid-row:1/span 2;display:flex;flex-direction:column;justify-content:flex-end;gap:7px}
.one-screen .ask-pair .btn{min-width:132px;padding:8px 14px;font-size:13.5px;font-weight:650}
.one-screen .ask-pair .btn:not(.primary){border-color:var(--blaze);background:transparent;color:var(--ink)}
.one-screen .ask-pair .btn:not(.primary):hover:not(:disabled){background:rgb(var(--glow) / .14)}
.one-screen:not(.guided) .ask-pair #askLeadBtn{border-color:var(--line);color:var(--muted);font-weight:550}
.one-screen:not(.guided) .ask-pair #askLeadBtn{order:2}
.one-screen .ask-pair .called{box-shadow:0 0 0 3px rgb(var(--glow) / .3)}
.one-screen #composerCard:has(#clearDraftBtn:not(.hidden)) #northStar{padding-right:8px}
@container(max-width:600px){
.one-screen #composerCard:not(.hidden){display:flex;flex-direction:column}
.one-screen .ask-pair{order:3;flex-direction:row;margin-top:8px}
.one-screen .ask-pair .btn{flex:1;min-width:0}
.one-screen #composerCard:has(#clearDraftBtn:not(.hidden)) #northStar{padding-right:58px}
}

/* The chat: the Lead's bubble grows to hold it. Longer chats become pages, like everything else. */
.one-screen .lead-talk-box{display:none}
.one-screen .chatting .lead-talk-box{display:flex;flex:1 1 0;flex-direction:column;min-width:0;min-height:0;padding:14px 18px 8px;border:1px solid rgb(var(--glow) / .45);border-radius:15px;background:var(--card)}
.one-screen .chatting :is(#workStart,#startLine),.one-screen .chatting #vacantChairs,.one-screen .chatting #councilTableStage>.table-slot{display:none!important}
.one-screen #viewStart.chatting>:is(.intro,#firstRunBanner,#expectBox),.one-screen #viewStart:not(.ideas-mode)>.intro,.one-screen.guided #viewStart:not(.ideas-mode)>#expectBox{display:none}
.one-screen .chatting #councilTableWrap{flex:1 1 0!important;display:flex;min-height:0}
.one-screen .chatting #councilTableStage[data-count]{display:flex;flex-direction:column;flex-wrap:nowrap;flex:1;width:100%;min-width:0;max-width:900px;gap:12px;margin:4px auto}
.one-screen .chatting #leadRow{flex:1 1 0;order:0;width:100%;min-height:0;justify-content:stretch}
.one-screen .chatting .mode-row{order:0;flex:none}
.one-screen .chatting .table-center-surface{order:0!important;flex:none;margin:0!important}
.one-screen .lead-side{display:contents}
.one-screen .chatting .lead-side{display:flex;flex:none;flex-direction:column;align-items:center;gap:8px;padding-top:8px}
.one-screen .chatting #leadRow .table-chair.occupied{height:auto}
.one-screen #newChatBtn{display:none}
.one-screen .chatting #newChatBtn{display:inline-flex;font-size:12.5px}
.one-screen #leadTalk{flex:1 1 0;font-size:14px;line-height:1.5}
.one-screen .talk-turn{break-inside:avoid;padding-bottom:14px}
.one-screen .talk-turn p{margin:0 0 8px}
.one-screen .talk-turn ul{margin:0 0 8px;padding-left:20px}
.one-screen .talk-turn pre{margin:0 0 8px;padding:9px 11px;border:1px solid var(--line);border-radius:8px;background:var(--side);font-size:12px;white-space:pre-wrap}
.one-screen .talk-turn code{padding:1px 4px;border-radius:4px;background:var(--side);font-size:.92em}
.one-screen .talk-turn pre code{padding:0;background:none}
.one-screen .talk-me{width:fit-content;max-width:82%;margin:0 0 10px auto!important;padding:8px 13px;border-radius:14px 14px 4px 14px;background:var(--side);white-space:pre-wrap;overflow-wrap:anywhere}
.one-screen .talk-next,.one-screen .talk-council{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:0 0 10px;padding:9px 12px;border-radius:11px;break-inside:avoid}
.one-screen .talk-next{border:1px solid var(--line);background:var(--side)}
.one-screen .talk-council{border:1px solid var(--blaze);background:rgb(var(--glow) / .1)}
.one-screen :is(.talk-next,.talk-council)>span{flex:1 1 220px;min-width:0}
.one-screen :is(.talk-next,.talk-council) small{display:block;color:var(--accent);font-size:11.5px;font-weight:650}
.one-screen .talk-by{display:block;margin-top:9px;color:var(--muted);font-size:12px}
.one-screen .chatting :is(#chamberCard,#councilTableSub){display:none!important}
.one-screen .talk-wait{color:var(--muted);font-style:italic}
@container(max-width:680px){
.one-screen .chatting #leadRow{flex-direction:column}
.one-screen .chatting .lead-side{flex-direction:row;justify-content:space-between;width:100%;padding:0}
.one-screen .chatting .lead-talk-box{padding:10px 12px 6px}
.one-screen .chatting #councilTableStage[data-count]{gap:8px;margin:0 auto}
.one-screen .chatting .mode-row .ask-modes,.one-screen .chatting .composer-bar :is(#craftPromptBtn,#trackSessionBtn){display:none}
.one-screen .chatting #leadRow .table-chair.occupied{display:grid;grid-template-columns:auto auto 1fr;gap:0 10px;align-items:center;flex:0 1 auto;width:auto;min-width:0;min-height:0;padding:6px 12px}
.one-screen .chatting #councilTableStage #leadRow .table-slot{flex:0 1 auto;min-width:0}
.one-screen .chatting #newChatBtn{flex:none;padding-left:8px;padding-right:8px}
.one-screen .chatting #leadRow :is(.chair-crown,.chair-status){display:none}
.one-screen .chatting #leadRow .chair-face{grid-area:1/1/3/2;margin:0}
.one-screen .chatting #northStar{height:46px;min-height:46px}
.one-screen :is(.talk-next,.talk-council){gap:4px 8px;padding:7px 10px}
.one-screen :is(.talk-next,.talk-council)>span{flex-basis:150px}
.one-screen :is(.talk-next,.talk-council) .btn{padding:5px 9px;font-size:12px}
.one-screen .chatting #leadRow .chair-fuel{grid-area:1/3/3/4;width:auto;margin:0}
.one-screen .chatting #leadRow :is(.chair-name,.chair-model){grid-column:2;justify-content:flex-start;text-align:left}
}

/* The first screen: a table with free places, and one thing to do. Then one choice, in the middle of that table. */
.one-screen:is(.no-table,.picking) :is(aside.rail,#railToggleBtn,.view-tabs,#councilTableStage .mode-row,#composerCard,#vacantChairs,#estMeta,#expectBox,#availNote,#phoneMenuBtn,#mobileActionDock,.top-left .segmented,#repoSelectorWrap,.top-right>:not(.segmented)){display:none!important}
.one-screen:not(.picking) #viewPick{display:none}
.one-screen.no-table #councilTableStage .table-center-surface::after{display:none}
@media (min-width:641px){.one-screen:is(.no-table,.picking) header.topbar>.top-right{position:absolute;right:20px}}
.one-screen .free-place{border:1px dashed var(--line)!important;background:none!important;box-shadow:none!important;cursor:default}
.one-screen .free-place .chair-face{width:34px;height:34px;border:1px dashed var(--line);border-radius:50%}
@media (max-width:640px){.one-screen .free-place .chair-face{width:24px;height:24px}}
.one-screen .free-place .chair-name{color:var(--muted);font-weight:500}
.one-screen.no-table #councilTableStage #leadRow{display:contents}
.one-screen.no-table #leadRow .lead-side{grid-area:c1;justify-self:center}
.one-screen.no-table #leadRow .lead-talk-box{display:none}
.one-screen.no-table #leadRow .work-start{grid-area:tbl;width:100%;flex-direction:column;justify-content:center;gap:14px;padding:28px 22px;text-align:center}
.one-screen.no-table #leadRow .work-start::before{display:none}
.one-screen.no-table #leadRow .work-words{flex:none;width:min(560px,100%)}
.one-screen.no-table #leadRow .work-words strong{font-size:24px;letter-spacing:-.3px}
.one-screen.no-table #leadRow .work-words span{display:block;margin-top:6px;overflow:visible;white-space:normal;font-size:14.5px;line-height:1.5}
.one-screen.no-table #leadRow .work-do{justify-content:center;gap:8px}
.one-screen.no-table #leadRow .work-do .btn{padding:10px 18px;font-size:15px}
.one-screen #viewPick{grid-area:tbl;display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center}
.one-screen #viewPick h1{margin:0;font-size:22px;letter-spacing:-.3px}
.one-screen .pick-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;width:100%}
.one-screen .pick-card{display:flex;flex-direction:column;gap:7px;padding:16px 18px;border:1px solid var(--line);border-radius:16px;background:var(--card);color:var(--ink);font:inherit;text-align:left}
.one-screen .pick-card:is(:hover,:focus-visible){border-color:var(--blaze);box-shadow:0 0 0 3px rgb(var(--glow) / .2)}
.one-screen .pick-card h2{margin:0;font-size:18px}
.one-screen .pick-card span{font-size:13.5px;line-height:1.45}
.one-screen .pick-card b{margin-top:auto;padding-top:6px;color:var(--accent);font-size:14px}
@media (max-width:640px){.one-screen .pick-cards{grid-template-columns:1fr;gap:8px}.one-screen .pick-card{gap:4px;padding:10px 12px}.one-screen #viewPick{gap:8px}}
`;

export const LEAD_JS = String.raw`
// ---- Your Lead: the chat, what waits for you, and the first choice ----
let talkShown = '';
function leadNow() {
  return standaloneCfg ? leadSeat({ seats: state.seats, providers: state.providers, catalog: state.catalog, pricing: state.pricing }) : null;
}
const isIdle = () => !state.activity || state.activity === 'idle';
/** The chat has the page while it is open. The whole table comes back when everyone is asked. */
function inChat() {
  return Boolean(standaloneCfg && state.askMode !== 'ideas' && !state.tablePlayback && !state.paused && (state.chatAsk || (state.chat && isIdle())));
}
const lastSaid = () => [...(state.chat?.turns || [])].reverse().find((t) => !t.runId);
/** What the Council gets asked when the box is empty: the question the Lead worded for it, or the last one asked. */
function chatQuestion() {
  const last = inChat() && lastSaid();
  return last ? last.council?.ask || last.ask : '';
}
/** What someone told their Lead goes along to the Council. What the Lead thinks does not: every member makes up its own mind. */
function chatNotes() {
  // From the page of an idea there is no chat open, but what was said about that idea still counts
  const from = state.chat || (state.ideaChat?.goal && state.ideaChat.goal === state.activeGoalId ? state.ideaChat.chat : null);
  const said = (from?.turns || []).filter((t) => !t.runId).slice(-8);
  if (!standaloneCfg || !said.length) return '';
  const step = said[said.length - 1].next;
  return 'What they said while thinking it over:\n' + said.map((t) => '- ' + t.ask.slice(0, 600)).join('\n')
    + (step ? '\n\nA step that is on the table. It may be wrong, so judge it on its merits: ' + step : '');
}
/** What someone said this project has to be goes along with every question, so new ideas get held up against it. */
function wantsNote() {
  const wants = (standaloneCfg && state.left?.wants) || [];
  return wants.length ? 'What they want this project to be, in their own words:\n' + wants.map((w) => '- ' + w.what).join('\n') : '';
}
const askContext = () => [previousRecommendation(), state.vibeSteering || '', chatNotes(), wantsNote()].filter(Boolean).join('\n\n');

async function askLead(text = state.objective.trim(), more = {}) {
  const field = document.getElementById('northStar');
  if (!text || folderLoading || checkingContext || state.paused || !isIdle()) return;
  const how = howToFor(text);
  if (how) return how === 'lead' ? askTheLead(text) : showHowTo(how, { asked: text });
  const lead = leadNow();
  if (!lead) return setToast('Nobody at your table can answer right now.', ['See members', openHealth]);
  let along = {};
  // An open project is what the chat is about. Its files are looked at once per chat, and after that the same ones stay with it.
  const code = !more.read_asked && (state.attachDiff || state.pickFiles || state.workAlong || (!state.chat?.context && (!more.whole || aboutMyCode(text))));
  if (state.scope === 'repo' && code) {
    checkingContext = true;
    try {
      along = await checkReviewContext(text, lead.name, lead.provider);
    } finally {
      checkingContext = false;
    }
    state.pickFiles = false;
    if (!along || state.paused) return renderAll();
  }
  const job = { kind: 'lead', question: text, chatId: state.chat?.id || '', members: [{ chair: lead.chair, model: lead.model, name: lead.name }] };
  const args = {
    question: text, chat_id: job.chatId || undefined, goal_id: state.activeGoalId || undefined, seats: state.seats, guided: isGuided(), ...ideaFolder(),
    parent_run_id: state.parentRunId || undefined, context_summary: previousRecommendation() || undefined,
    images: state.attachedImages?.length ? state.attachedImages : undefined, diff_mode: along.diff_mode, files: along.files, kept_back: along.kept_back, ...more,
  };
  if (state.objective.trim() === text) { state.objective = ''; field.value = ''; }
  state.view = 'start';
  await doJob(job, 'council_lead', args);
  field.focus();
}
function showLeadReply(res, job, here) {
  const out = res.ok && res.result?.structuredContent;
  const field = document.getElementById('northStar');
  const left = here && !state.chatAsk; // they went on with something else, so their screen stays as it is
  if (here) state.chatAsk = '';
  if (here && !left && !out?.chat && !state.objective) { state.objective = job.question; field.value = job.question; }
  // Files changed that nobody has seen the names of yet
  if (here && !left && out?.look) { state.pickFiles = true; return setTimeout(() => askLead(job.question), 0); }
  if (!out?.chat) return setToast(res.error || 'Your Lead could not answer just now.', ['See members', openHealth]);
  if (!here) return setToast('Your Lead has answered.', ['Read it', () => selectFolder(job.folder).then(() => openChat(out.chat.id))]);
  if (left) {
    state.left = out.left;
    return setToast('Your Lead has answered.', ['Read it', () => openChat(out.chat.id)]);
  }
  Object.assign(state, { chat: out.chat, left: out.left, attachedImages: [], attachDiff: false, workAlong: null });
  if (out.providers) state.providers = out.providers;
  renderContextAttachments();
  if (out.notLinked) setToast(out.notLinked);
  else if (state.view !== 'start' || document.hidden) setToast('Your Lead has answered.', ['Read it', () => { state.view = 'start'; renderAll(); }]);
}
/** The step someone last saved from a chat and that is not finished yet. What they ask next in that chat belongs to it. */
const openGoals = () => (state.left?.goals || []).filter((g) => ['observed', 'proposed', 'authorized'].includes(g.stage));
const goalOfChat = (id) => openGoals().filter((g) => id && g.chatIds?.includes(id)).at(-1)?.id || '';
const goalOfRun = (id) => openGoals().filter((g) => id && g.runIds?.includes(id)).at(-1)?.id || '';
const isSaved = (t) => Boolean(t.kept || (state.left?.goals || []).some((g) => state.chat?.id && g.chatIds?.includes(state.chat.id) && g.title === t.next));
async function openChat(id, quiet = false, goalId = '') {
  const res = await callMcpTool('council_lead', { op: 'open', chat_id: id, ...ideaFolder() });
  const chat = res.result?.structuredContent?.chat;
  if (!chat) return quiet || setToast('That chat could not be opened.');
  // Coming back after a refresh changes nothing. Opening another chat leaves the idea the last one was about.
  Object.assign(state, { chat, chatAsk: '', askMode: 'review', tablePlayback: false, ...(quiet ? {} : { parentRunId: '', parentRunTitle: '', activeGoalId: goalId || goalOfChat(id) }) });
  if (!quiet) {
    // An answer that was open puts its question in the box. That one was asked already.
    if (state.objective && state.objective.trim() === String(state.review?.question || '').trim()) state.objective = document.getElementById('northStar').value = '';
    state.view = 'start';
    toggleRail(false);
  }
  renderAll();
  if (!quiet) document.getElementById('northStar').focus();
}
function newChat() {
  Object.assign(state, { chat: null, chatAsk: '', parentRunId: '', parentRunTitle: '', activeGoalId: '' });
  renderAll();
  document.getElementById('northStar').focus();
}

const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
/** Paragraphs, lists, code and bold. Everything else is shown as it was written. */
function addProse(box, text) {
  const inline = (to, words) => { words.split(/(\*\*[^*\n]+\*\*|\x60[^\x60\n]+\x60)/).forEach((w) => to.append(/^\*\*.+\*\*$/.test(w) ? el('strong', '', w.slice(2, -2)) : /^\x60.+\x60$/.test(w) ? el('code', '', w.slice(1, -1)) : w)); return to; };
  text.split(/\x60{3}[^\n]*\n?/).forEach((part, i) => {
    if (i % 2) { const pre = el('pre'); pre.append(el('code', '', part.replace(/\n+$/, ''))); return box.append(pre); }
    let list = null;
    let lines = [];
    const flush = () => { if (lines.length) { box.append(inline(el('p'), lines.join(' '))); lines = []; } };
    part.split('\n').forEach((l) => {
      const item = l.match(/^\s*[-*]\s+(.+)/);
      if (item) { flush(); if (!list) box.append(list = el('ul')); return list.append(inline(el('li'), item[1])); }
      list = null;
      if (l.trim()) lines.push(l.trim()); else flush();
    });
    flush();
  });
}
function talkBox(look, head, words, label, go, first = look === 'talk-council') {
  const box = el('div', look);
  const text = el('span');
  text.append(el('small', '', head), words);
  box.append(text);
  if (label) { const b = el('button', 'btn' + (first ? ' primary' : ''), label); b.type = 'button'; b.onclick = () => go(b); box.append(b); }
  return box;
}
function drawTurn(t, i, all) {
  const last = i === all.length - 1 && !state.chatAsk;
  const turn = el('article', 'talk-turn');
  if (t.runId) {
    turn.append(talkBox('talk-council', 'The Council answered', t.step, 'See the full answer', () => openWork(t), last && !state.parentRunId));
    return turn;
  }
  turn.append(el('p', 'talk-me', t.ask));
  // The step comes before the reasons, so nobody has to read down to it
  if (t.next) turn.append(stepBox(t, last));
  addProse(turn, t.answer);
  if (last && t.read?.length) turn.append(talkBox('talk-council', 'Could change this answer', inWords(t.read), 'Show ' + (t.read.length === 1 ? 'it' : 'them') + ' to ' + t.by, () => askLead(say('Read ', 'Have a look at ') + inWords(t.read) + '.', { read_asked: true })));
  if (last && t.council) {
    const cBox = talkBox('talk-council', 'Worth more than one opinion' + (t.council.why ? ': ' + t.council.why : ''), t.council.ask, 'Ask Council', () => askCouncilFromChat());
    const moveBtn = el('button', 'btn', 'Move to Council ↓');
    moveBtn.type = 'button';
    moveBtn.title = 'Place this prompt in the Council box below so you can review it before running';
    moveBtn.onclick = () => moveToCouncilFromChat(t.council.ask);
    cBox.append(moveBtn);
    turn.append(cBox);
  }
  if (last) {
    const had = state.chat.context?.read || [];
    const by = el('small', 'talk-by', 'One opinion, from ' + t.by + (had.length ? ', who read ' + (had.length > 3 ? had.slice(0, 2).join(', ') + ' and ' + (had.length - 2) + ' more' : inWords(had)) : '') + '. Nobody else has checked it.' + (state.chat.context?.missed?.length ? ' It did not get ' + inWords(state.chat.context.missed.slice(0, 3)) + ', which did not fit with the rest.' : ''));
    if (had.length > 3) by.title = had.join('\n');
    const open = (state.chat.open || []).length;
    if (open) { const more = el('button', 'rail-add', open + ' still needed from this chat'); more.type = 'button'; more.onclick = openNeeded; by.append(' ', more); }
    turn.append(by);
  }
  return turn;
}
/** The step the Lead left. A change to the project can be done from right here, and then the box says how that is going. */
function stepBox(t, last) {
  if (t.workRunId) {
    const now = workOf(t.workRunId);
    return talkBox('talk-next', now ? workWords(now) : 'This was done', t.next, now?.state === 'working' ? 'See how it goes' : now ? 'Look at it' : 'See what was done', () => openWork({ runId: t.workRunId }), ['keep', 'fix', 'stuck'].includes(now?.state));
  }
  const save = last && !isSaved(t);
  if (!last || !t.worker) return talkBox('talk-next', 'Next step', t.next, save ? 'Save to your work' : '', (b) => saveStep(t, b));
  const box = talkBox('talk-next', 'Next step', t.next, say('Do it', 'Do it'), (b) => doStep(t, b), true);
  if (save) { const b = el('button', 'btn', 'Save to your work'); b.type = 'button'; b.onclick = () => saveStep(t, b); box.append(b); }
  box.firstChild.append(el('small', 'talk-who', say(t.worker.name + ' does it in a separate worktree. You keep or discard it.', t.worker.name + ' does it on a separate copy. You decide whether to keep it.')));
  return box;
}
const workOf = (runId) => (state.left?.waiting || []).find((w) => w.runId === runId);
async function doStep(t, button) {
  button.disabled = true;
  const res = await callMcpTool('council_lead', { op: 'do', chat_id: state.chat?.id, at: t.at, worker_id: t.worker.id, goal_id: state.activeGoalId || undefined, ...ideaFolder() });
  const out = res.result?.structuredContent || {};
  if (out.chat && out.chat.id === state.chat?.id) state.chat = out.chat;
  if (out.left) state.left = out.left;
  if (out.runId) watchWork(out.runId);
  button.disabled = false;
  renderAll();
  if (!out.runId) setToast(out.blocker || res.error || "The work couldn't be started.");
  else if (out.notLinked) setToast(out.notLinked);
}
function fillFromChat() {
  state.objective = document.getElementById('northStar').value = chatQuestion();
  renderAll();
}
function moveToCouncilFromChat(promptText) {
  const q = String(promptText || chatQuestion() || '').trim();
  if (!q) return;
  const field = document.getElementById('northStar');
  state.chat = null;
  state.chatAsk = '';
  state.objective = q;
  if (field) field.value = q;
  renderAll();
  if (field) field.focus();
  setToast('Prompt moved to the Council box below.');
}
function askCouncilFromChat() {
  fillFromChat();
  document.getElementById('copyPrompt').click();
}
async function saveStep(t, button) {
  button.disabled = true;
  const res = await callMcpTool('council_shiplist', { op: 'upsert', title: t.next, originalIntent: t.ask, sessionTitle: '', chat_id: state.chat?.id || undefined, ...ideaFolder() });
  if (!res.ok) { button.disabled = false; return setToast(res.error || 'Could not save that.'); }
  t.kept = true;
  const { item, left } = res.result?.structuredContent || {};
  if (left) state.left = left;
  // From here on this is what the chat is about, so what the Council says and what gets built end up with this step
  if (item) state.activeGoalId = item.id;
  button.remove();
  renderAll();
  setToast('Saved to your work. What you ask here now belongs to it.');
}
const IDEA_HINT = 'A name for my bakery, a birthday surprise, ways to find my first customers…';
function boxHint() {
  if (state.askMode === 'ideas') return IDEA_HINT;
  return inChat() ? say('Reply…', 'Reply to your Lead…') : say('Ask a question, compare approaches, or describe a decision…', 'What are you working on, or trying to decide?');
}
function renderLeadChat() {
  const talk = document.getElementById('leadTalk');
  if (!talk || !standaloneCfg) return;
  const on = inChat();
  document.getElementById('viewStart').classList.toggle('chatting', on);
  document.getElementById('northStar').placeholder = boxHint();
  if (!on) return;
  const turns = state.chat?.turns || [];
  const key = JSON.stringify([state.chat?.id, state.parentRunId, state.chat?.open?.length, turns.length, state.chatAsk, isGuided(), turns.at(-1) && isSaved(turns.at(-1)), turns.at(-1)?.worker?.id, turns.map((t) => t.workRunId && (workOf(t.workRunId)?.state || 'done'))]);
  if (key === talkShown) return;
  talkShown = key;
  talk.replaceChildren(...turns.map(drawTurn));
  if (state.chatAsk) {
    const turn = el('article', 'talk-turn');
    turn.append(el('p', 'talk-me', state.chatAsk), el('p', 'talk-wait', (state.asking?.[0]?.name || 'Your Lead') + ' is thinking…'));
    talk.append(turn);
  }
}
/** Which page of the chat to open on: the one with the latest step, or else where the latest message starts. */
function talkPage(area) { const turn = area.el.lastElementChild; return pageWith(area, turn?.querySelector('.talk-next') || turn); }
function pageWith(area, inside) {
  const at = inside?.getClientRects()[0];
  return at ? Math.max(0, Math.round((at.left - area.el.getBoundingClientRect().left + area.el.scrollLeft) / pageStep(area.el))) : 0;
}

/** They already chose everyone: an answer from another AI app to check, "Ask Council" on an idea, or a follow-up on a Council answer. */
function forTheCouncil() {
  return isBroughtIn(state.objective) || Boolean((state.parentRunId && state.tellLead !== state.parentRunId) || (state.forEveryone && state.forEveryone === state.activeGoalId && !state.chat));
}
/** In Guided the Lead comes first and the Council is there for what matters. In Developer it is the other way round. */
function renderAskPair() {
  const lead = document.getElementById('askLeadBtn');
  const council = document.getElementById('copyPrompt');
  if (!lead || !standaloneCfg) return;
  const ideas = state.askMode === 'ideas';
  lead.classList.toggle('hidden', ideas || !leadNow());
  const checking = forTheCouncil();
  lead.classList.toggle('primary', isGuided() && !checking);
  council.classList.toggle('primary', ideas || !isGuided() || checking);
  const last = inChat() && lastSaid();
  council.classList.toggle('called', Boolean(last?.council && isIdle() && last === state.chat.turns.at(-1)));
  if (!isIdle()) { lead.disabled = true; return; }
  lead.disabled = Boolean(state.paused) || !(inChat() ? state.objective.trim() : hasQuestion());
  if (chatQuestion()) council.disabled = Boolean(state.paused);
  document.getElementById('askLeadText').textContent = say('Ask Orchestrator', 'Ask your Lead');
  lead.title = say('One quick opinion from the Orchestrator only', 'Talk it through with one member. It answers in a chat (Enter)');
  council.title = say('Run a one-shot blind review (Ctrl+Enter)', 'Everyone at the table answers on their own, and you get one next step (Ctrl+Enter)');
}
/** What one message to the Lead costs with this much going along. */
function leadCostLabel(tokens) {
  const lead = leadNow();
  return !lead || onPlan(lead) ? say('in plan', 'nothing extra, your plan covers it') : sayCost(estimateAskCost({ seats: [lead], packetTokens: tokens, pricing: state.pricing, chat: true }));
}
/** The Lead and the whole Council can cost something different, so both are said. */
function costOfBoth(everyone) {
  const lead = state.askMode !== 'ideas' && leadNow();
  if (!lead) return everyone;
  const said = [state.objective, ...(state.chat?.turns || []).flatMap((t) => [t.ask, t.answer, t.next])].join(' ').length;
  // Before a chat has its files, what can go along at most, so the price is never higher than what it says here
  const files = state.chat?.context ? state.chat.context.tokens || 0 : state.scope === 'repo' ? Math.min(8000, (state.files || 0) * 800) : 0;
  const ask = onPlan(lead) ? null : estimateAskCost({ seats: [lead], packetTokens: Math.ceil(said / 4) + files + (typeof codeTokens === 'function' ? codeTokens() : 0), pricing: state.pricing, chat: true });
  const one = !ask ? say('in plan', 'covered by your plan') : ask.unknown?.length ? 'price not known' : sayCost(ask);
  return say('Orchestrator: ', 'Your Lead: ') + one + ' · Council: ' + everyone.replace(/^(?:Cost|API credits): /, '').replace(/^This may/, 'may');
}

// ---- Your work: what waits for its owner in this project ----
const WORK_WORDS = {
  keep: ['Work finished: keep or discard', 'Done, and waiting for your yes', 'Look at it'],
  working: ['In progress', 'Being worked on now', 'See how it goes'],
  stuck: ['Work failed', 'This did not finish', 'See why'],
  fix: ['Follow-up fix', 'One thing left to fix', 'See it'],
  yes: ['Next step, not started', 'Your next step', 'Open it'],
  yours: ['Needs a person', 'A step only you can do', 'Open it'],
  split: ['Members disagree', 'They did not agree', 'Settle it'],
  files: ['Needs files', 'They need to see some files', 'Show them'],
  blocked: ['Needs your decision', 'This one needs your decision', 'Open it'],
  goal: ['Goal', 'A goal you set', 'Open it'],
};
const workWords = (item) => say(WORK_WORDS[item.state][0], WORK_WORDS[item.state][1]);
function openWork(item) {
  if (item.chatId) return openChat(item.chatId);
  if (item.goalId) return openIdeaPath(item.goalId);
  reviewPage = 'decision'; // the step and its button, also when another part of this answer was open last
  if (!folderLoading && currentFolder() && isIdle()) return openHere(item);
  const opening = selectFolder(state.scope === 'general' ? '__general__' : state.repoPath, item.runId);
  if (item.ideaId) opening?.then?.(() => { state.activeGoalId = item.ideaId; renderAll(); });
  return opening;
}
/** An answer from this same project: only that answer is fetched, and the page they came from stays until it is there. */
async function openHere(item) {
  const folder = currentFolder(), revision = folderRevision;
  toggleRail(false);
  const res = await callMcpTool('council_open_run', { run_id: item.runId, folder: state.scope === 'general' ? '__general__' : state.repoPath });
  if (revision !== folderRevision || folder !== currentFolder()) return;
  const review = res.result?.structuredContent?.review;
  if (!review) return setToast(res.error || 'That answer could not be opened.');
  const typed = state.objective && state.objective !== state.review?.question ? state.objective : '';
  Object.assign(state, { review, view: 'review', objective: typed || review.question || '', activeGoalId: item.ideaId || goalOfRun(review.runId), tablePlayback: false, chamberReady: false,
    directive: null, verification: null, proseMode: false, proseMarkdown: '', parentRunId: '', parentRunTitle: '' });
  document.getElementById('northStar').value = state.objective;
  persistTabState();
  renderAll();
  refreshWork();
}
const IDEA_STAGE_WORDS = {
  observed: ['Observed', 'Spark'],
  proposed: ['Proposed', 'Challenged'],
  authorized: ['Authorized', 'Approved'],
  performed: ['Performed', 'Built & kept'],
  verified: ['Verified', 'Confirmed'],
  dropped: ['Dropped', 'Dropped'],
};
function openIdeaPath(goalId) {
  toggleRail(false);
  Object.assign(state, { proseMode: false, ideaOpen: goalId, view: 'idea' });
  renderAll();
  refreshLeft();
}
/**
 * One visit is a stretch of using Council in this window. A refresh is the same visit. Closing the window ends it, and so
 * do four hours without touching it.
 */
let visitHere = null;
function thisVisit(touched = false) {
  const now = Date.now();
  let v = visitHere;
  try { v = JSON.parse(sessionStorage.getItem('council_visit')) || v; } catch {}
  const fresh = !v?.id || (touched && now - v.seen > 4 * 60 * 60 * 1000);
  if (fresh) v = { id: now.toString(36) + Math.random().toString(36).slice(2, 8), seen: now };
  if (fresh || (touched && now - v.seen > 60000)) {
    v.seen = now;
    try { sessionStorage.setItem('council_visit', JSON.stringify(v)); } catch {}
  }
  visitHere = v;
  return v.id;
}
function watchVisit() {
  const touched = () => { const before = visitHere?.id; if (thisVisit(true) !== before && before) renderWorkStart(); };
  ['pointerdown', 'keydown'].forEach((kind) => document.addEventListener(kind, touched, true));
  window.addEventListener('focus', touched);
}
/** "Did this do what you wanted?", under "Your work". Null when it is not the time for it. */
const checkInsAsked = new Set();
const dueCheckIn = () => (isGuided() && (state.left?.checkIns || []).find((it) => checkInDue(it, thisVisit()))) || null;
const checkInWords = (ci) => 'Did "' + ci.title + '" do what you wanted?';
function checkInNow() {
  const ci = dueCheckIn();
  if (!ci) return null;
  if (!ci.askedIn && !checkInsAsked.has(ci.goalId + ci.keptAt)) {
    checkInsAsked.add(ci.goalId + ci.keptAt);
    callMcpTool('council_shiplist', { op: 'check_in', goal_id: ci.goalId, asked: true, visit: thisVisit(), ...ideaFolder() })
      .then((res) => { if (!res.ok) checkInsAsked.delete(ci.goalId + ci.keptAt); });
  }
  const day = new Date(ci.keptAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
  return [checkInWords(ci), 'You kept this work on ' + day + '. Council asks this once.', [
    ['Yes', () => answerCheckIn(ci.goalId, 'yes'), 'primary'],
    ['Not quite', () => answerCheckIn(ci.goalId, 'not_quite')],
    ['Drop it', () => answerCheckIn(ci.goalId, 'drop'), 'ghost'],
    ['Ignore', () => answerCheckIn(ci.goalId, '', '', true), 'ghost'],
  ]];
}
async function answerCheckIn(goalId, answer, note = '', dismissed = false) {
  const res = await callMcpTool('council_shiplist', { op: 'check_in', goal_id: goalId, answer, note, dismissed, ...ideaFolder() });
  if (!res.ok) return setToast(res.error || 'Could not save that.');
  state.left = res.result?.structuredContent?.left || state.left;
  if (answer === 'not_quite') {
    const g = res.result?.structuredContent?.item;
    Object.assign(state, { activeGoalId: goalId, chat: null, parentRunId: '', parentRunTitle: '', view: 'start' });
    const prompt = note
      ? 'We tried "' + (g?.title || 'this') + '" and it was not quite right: ' + note + '. How should we reshape it?'
      : 'We tried "' + (g?.title || 'this') + '" and it did not quite do what I hoped. Let us reshape it from my first words.';
    state.objective = prompt;
    const f = document.getElementById('northStar');
    if (f) { f.value = prompt; f.focus(); }
    renderAll();
    return;
  }
  renderAll();
  if (answer === 'yes') setToast('Confirmed and recorded in your own words.');
  else if (answer === 'drop') setToast('Idea dropped cleanly.');
}
/** Puts what an idea says now in the question box, and keeps the question with that idea. */
async function askAboutIdea(g, chat, everyone = false) {
  const text = g.revisions?.at(-1)?.text || g.originalIntent || g.title;
  let ideaChat = null;
  if (everyone && g.chatIds?.length) {
    const res = await callMcpTool('council_lead', { op: 'open', chat_id: g.chatIds.at(-1), ...ideaFolder() });
    const said = res.result?.structuredContent?.chat;
    if (said) ideaChat = { goal: g.id, chat: said };
  }
  Object.assign(state, { activeGoalId: g.id, chat, ideaChat, forEveryone: everyone ? g.id : '', parentRunId: '', parentRunTitle: '', askMode: 'review', objective: text, view: 'start' });
  const f = document.getElementById('northStar');
  if (f) f.value = text;
  renderAll();
  f?.focus();
}
/** The stages an idea really went through since it last came back, in order. */
function stagesOf(g) {
  const past = (g.stageHistory || []).map((h) => h.stage);
  if (past.at(-1) !== g.stage) past.push(g.stage);
  return new Set(past.slice(Math.max(0, past.lastIndexOf('observed'))));
}
const stageWord = (g, st) => {
  // Ticked off by hand is done, not built by Council
  if (st === 'performed' && !g.work) return say('Done', 'Done');
  const pair = IDEA_STAGE_WORDS[st] || [st, st];
  return say(pair[0], pair[1]);
};
/** Whether the page of an idea asks how the kept work turned out: 'now', 'later' (it was only just kept), or not at all. */
function howItWent(g, visit) {
  if (g.stage !== 'performed' || !g.work?.keptAt || g.checkIn?.answeredAt || g.checkIn?.dismissed) return '';
  return g.work.visit === visit ? 'later' : 'now';
}
function renderIdeaPage() {
  const host = document.getElementById('viewIdea');
  if (!host || state.view !== 'idea') return;
  const g = (state.left?.goals || []).find((it) => it.id === state.ideaOpen) || null;
  const asks = g && isGuided() ? howItWent(g, thisVisit()) : '';
  const showing = JSON.stringify([g, state.ideaOpen, isGuided(), asks]);
  if (host.dataset.shown === showing) return;
  host.dataset.shown = showing;
  host.innerHTML = '';
  const button = (text, look, go) => { const b = el('button', 'btn' + look, text); b.type = 'button'; b.onclick = go; return b; };
  const day = (at) => (at ? new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '');
  const top = el('div', 'idea-page-top');
  top.append(button('‹ Back to table', ' ghost', () => { state.view = 'start'; renderAll(); }));
  host.append(top);
  if (!g) return host.append(el('p', 'work-none', 'This idea could not be found in the current project.'));
  top.append(el('span', 'pill-seat', stageWord(g, g.stage) + say(' · ' + g.id, '')));

  const went = stagesOf(g);
  const strip = el('div', 'idea-stage-strip');
  ['observed', 'proposed', 'authorized', 'performed', 'verified'].forEach((st) => {
    strip.append(el('span', 'idea-stage-node' + (st === g.stage ? ' active' : went.has(st) ? ' done' : ''), stageWord(g, st)));
  });
  if ((g.stageHistory || []).some((h, i) => i && h.stage === 'observed')) strip.append(el('span', 'sub', say('Returned to refine', 'Came back to refine')));
  host.append(strip);
  if (g.title && g.title !== g.originalIntent) host.append(el('h2', 'change-title', g.title));

  const body = el('div', 'idea-page-body');
  const section = (title, ...inside) => { const s = el('div', 'idea-section'); s.append(el('small', 'idea-kicker', title), ...inside); body.append(s); };
  section(say('Original intent', 'Your first words') + (g.createdAt ? ' · ' + day(g.createdAt) : ''), el('p', 'idea-first-words', g.originalIntent || g.title));
  const hist = [...(g.revisions || []).map((r) => ({ at: r.at, text: 'Refined: ' + r.text })), ...(g.stageHistory || []).slice(1).map((h) => ({ at: h.at, text: stageWord(g, h.stage) + (h.note ? ': ' + h.note : '') }))]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  if (hist.length) {
    const list = el('ul', 'idea-hist-list');
    hist.forEach((h) => list.append(el('li', '', (h.at ? day(h.at) + ' · ' : '') + h.text)));
    section(say('History', 'How it changed'), list);
  }
  const links = el('div', 'idea-links');
  const openRun = (rid) => selectFolder(state.scope === 'general' ? '__general__' : state.repoPath, rid);
  (g.chatIds || []).forEach((cid, i) => links.append(button(say('Lead chat ' + cid, 'Lead chat ' + (i + 1)), ' ghost', () => openChat(cid, false, g.id))));
  (g.runIds || []).forEach((rid, i) => links.append(button(say('Run ' + rid, 'Council answer ' + (i + 1)), ' ghost', () => openRun(rid))));
  if (!isGuided() && g.work?.branch) links.append(el('span', 'sub', 'Branch: ' + g.work.branch + (g.work.commit ? ' (' + g.work.commit.slice(0, 7) + ')' : '')));
  if (!isGuided() && (g.evidence || []).length) links.append(el('span', 'sub', 'Evidence: ' + g.evidence.join(' · ')));
  if (!links.childNodes.length) links.append(el('span', 'sub', say('No linked runs or chats yet.', 'No chats or Council answers linked yet.')));
  section(say('Linked artifacts', 'Chats and answers'), links);
  host.append(body);
  pageArea(body, () => g.id);

  // The next step stays below, however much there is to read above it
  const foot = el('div', 'idea-foot');
  const row = el('div', 'idea-actions');
  if (asks === 'now') {
    foot.append(el('strong', '', 'Did this do what you wanted?'));
    row.append(button('Yes, it worked', ' primary', () => answerCheckIn(g.id, 'yes')), button('Not quite', '', () => answerCheckIn(g.id, 'not_quite')), button('Drop it', ' ghost', () => answerCheckIn(g.id, 'drop')));
  } else {
    const last = ['proposed', 'authorized'].includes(g.stage) && g.runIds?.at(-1);
    if (last) row.append(button(g.stage === 'proposed' ? say('Open latest run', 'See your next step') : say('Open the work', 'See the work'), ' primary', () => openRun(last)));
    row.append(button(say('Continue with Orchestrator', 'Continue with your Lead'), last || !isGuided() ? '' : ' primary', () => askAboutIdea(g, state.chat && g.chatIds?.includes(state.chat.id) ? state.chat : null)));
    row.append(button('Ask Council', last || isGuided() ? '' : ' primary', () => askAboutIdea(g, null, true)));
  }
  if (asks === 'later') foot.append(el('span', 'sub', 'You just kept this work. Council asks how it went the next time you are here.'));
  foot.append(row);
  host.append(foot);
}
// ---- What finished work changed, to read before keeping it ----
let changesOf = null;
async function openChanges(r) {
  const res = await callMcpTool('council_work_changes', { run_id: r.runId });
  const files = res.result?.structuredContent?.files;
  if (!files) return setToast(res.error || 'The changes could not be opened.');
  changesOf = { r, files };
  state.view = 'changes';
  renderAll();
}
function renderChangesPage() {
  const host = document.getElementById('viewChanges');
  if (!host || state.view !== 'changes') return;
  if (!changesOf || (!changesOf.commit && changesOf.r.runId !== state.review?.runId)) { state.view = changesOf?.commit ? 'start' : 'review'; return renderAll(); }
  const { r, files, commit } = changesOf;
  const name = (commit?.hash || r.runId) + isGuided();
  if (host.dataset.shown === name) return;
  host.dataset.shown = name;
  const button = (text, look, go) => { const b = el('button', 'btn' + look, text); b.type = 'button'; b.onclick = go; return b; };
  const back = () => { host.dataset.shown = ''; state.view = commit ? changesOf.back : 'review'; renderAll(); };
  const top = el('div', 'idea-page-top');
  top.append(button('‹ Back', ' ghost', back), el('span', 'sub', (commit ? commit.hash + ' · ' + dayOf(commit.at) + ', ' + hourOf(commit.at) + ' · ' : '') + plural(files.length + (commit?.more || 0), 'file')));
  const body = el('div', 'idea-page-body');
  if (commit?.body) body.append(el('p', 'sub', commit.body));
  const lines = (n, word) => (n ? n + (n === 1 ? ' line ' : ' lines ') + word : '');
  files.forEach((f) => {
    const part = el('div', 'change-file');
    const what = { new: 'New file', gone: 'File taken out' }[f.state] || [lines(f.added, 'added'), lines(f.removed, 'taken out')].filter(Boolean).join(', ') || 'Changed';
    const head = el('div', 'change-head');
    head.append(el('strong', '', f.file), el('small', '', what));
    part.append(head, ...f.lines.map((l) => el('div', 'change-line ' + l.kind, l.kind === 'gap' ? '…' : ({ added: '+ ', removed: '− ' }[l.kind] || '  ') + l.text)));
    if (f.cut) part.append(el('small', 'sub', 'And ' + f.cut + ' more lines.'));
    body.append(part);
  });
  const foot = el('div', 'idea-foot');
  const row = el('div', 'idea-actions');
  if (commit?.more) body.append(el('small', 'sub', 'And ' + commit.more + ' more files.'));
  if (!commit && r.work?.status === 'done' && !r.work.canRetry && !r.work.kept) row.append(button('Keep it', ' primary', () => { back(); finishWork(r, 'keep', document.createElement('div')); }));
  if (!commit) row.append(button('Go back', ' ghost', back));
  foot.append(row);
  foot.classList.toggle('hidden', !row.children.length);
  host.replaceChildren(el('h2', 'change-title', commit ? commit.subject : r.work?.step || ''), body, foot);
  host.prepend(top);
  pageArea(body, () => name);
}
/** The work is in. The Lead knows the chat it came from and what is still open, so it says what follows. */
async function whatIsNext(r) {
  const from = r.chatId || '';
  if (from) await openChat(from, false); else newChat();
  state.activeGoalId = '';
  askLead(from ? 'That is done and in my project now. What comes next?' : 'This is done and in my project now: "' + String(r.work?.step || r.doFirst).slice(0, 300) + '". What comes next?', { whole: true });
}
async function markWork(item, op = 'done') {
  const res = await callMcpTool('council_left', { op, run_id: item.key ? undefined : item.runId, goal_id: item.goalId, point: item.key, why: item.why, want: item.want, note: item.note, ...ideaFolder() });
  if (!res.ok) return setToast(res.error || 'Could not change that.');
  state.left = res.result.structuredContent.left;
  state.takenOff = op === 'done' && (item.runId || item.key) ? item : null;
  renderAll();
}
let looksAgain = 0;
async function refreshLeft() {
  if (!standaloneCfg || folderLoading) return;
  const folder = currentFolder();
  const res = await callMcpTool('council_left', ideaFolder());
  const left = res.result?.structuredContent?.left;
  clearTimeout(looksAgain);
  if (left?.checking?.busy) looksAgain = setTimeout(refreshLeft, 4000);
  if (!left || folder !== currentFolder() || JSON.stringify(left) === JSON.stringify(state.left)) return;
  state.left = left;
  renderRailAndRecent();
  renderYourWork();
  renderNeeded();
  renderSessionPage();
  renderWorkStart();
  renderLeadChat(); // a step from the chat says there how it is going
}
const NOW_STATES = ['working', 'keep', 'stuck', 'fix'];
const allOpen = () => (state.left?.needed || []).flatMap((s) => s.points.map((p) => ({ ...p, from: s })));
const byRank = (a, b) => a.rank - b.rank || Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0);
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
const dayOf = (at, more = {}) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...more });
const hourOf = (at) => new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
/** What a saved version says it did: as it was written for a developer, without the shorthand for everyone else. */
const didWhat = (c) => say(c.subject, c.what);
/** The left side is for a look: what is going on now, what is in the queue, what was done. A press opens it in the middle. */
function renderYourWork() {
  const box = document.getElementById('workWaiting');
  if (!box || !standaloneCfg) return;
  const waitingNow = state.left?.waiting || [];
  const now = waitingNow.filter((w) => NOW_STATES.includes(w.state));
  const next = waitingNow.filter((w) => !NOW_STATES.includes(w.state));
  const open = allOpen().filter((p) => !p.fixing).sort(byRank);
  const checking = state.left?.checking?.busy ? state.left.checking : null;
  const asks = dueCheckIn();
  const last = state.left?.sessions?.[0] || null;
  const shown = JSON.stringify([waitingNow, open.map((p) => p.key), isGuided(), asks, state.takenOff?.key || state.takenOff?.runId, checking, last, state.left?.away?.length, state.left?.wants?.length]);
  if (box.dataset.shown !== shown) {
    box.dataset.shown = shown;
    const place = (id, headId, words, rows) => {
      const head = document.getElementById(headId);
      head.textContent = words;
      head.classList.toggle('hidden', !rows.length);
      document.getElementById(id).replaceChildren(...rows);
    };
    const item = (small, text, go, title, take) => {
      const row = el('div', 'work-item');
      const button = el('button', 'work-open');
      button.type = 'button';
      button.title = title || text;
      if (small) button.append(el('small', '', small));
      button.append(el('span', '', text));
      button.onclick = go;
      row.append(button);
      if (take) {
        const done = el('button', 'work-done', '✓');
        done.type = 'button';
        done.title = 'Take it off this list';
        done.setAttribute('aria-label', 'Take it off this list: ' + text);
        done.onclick = take;
        row.append(done);
      }
      return row;
    };
    const more = (text, go) => { const row = item('', text, go); row.classList.add('work-more'); return row; };
    const ofWork = (w) => item(workWords(w), w.step || w.title, () => openWork(w), w.title || w.step, ['keep', 'working'].includes(w.state) ? null : () => markWork(w));

    const nowRows = now.slice(0, 3).map(ofWork);
    if (checking) nowRows.unshift(item(say('Checking', 'Being checked now'), checking.by + ' is looking which of ' + plural(checking.n, 'thing') + ' are already solved', openNeeded));
    if (asks) nowRows.push(item('You kept this', checkInWords(asks), openNeeded));
    if (now.length > 3) nowRows.push(more(now.length - 3 + ' more', openNeeded));
    place('workNow', 'workHead', say('In progress', 'Now'), nowRows);

    const queue = next.slice(0, open.length ? 2 : 4).map(ofWork);
    open.slice(0, 3 - Math.min(queue.length, 2)).forEach((p) => queue.push(item(POINT_WORDS[p.kind](p), p.what, () => openPoint(p.key))));
    const rest = next.length + open.length - queue.length;
    if (rest > 0) queue.push(more(say('All open points · ', 'Everything still open · ') + (next.length + open.length), openNeeded));
    else if (!queue.length && state.left?.wants?.length) queue.push(more('What you want this to be', openNeeded));
    if (!queue.length && !nowRows.length) queue.push(el('div', 'work-none', 'Nothing is waiting. Next steps, warnings nobody got to and ideas you moved on from land here, ready to act on.'));
    if (state.takenOff && !state.takenOff.key) queue.push(undoLine());
    place('workWaiting', 'queueHead', say('Queue', 'In the queue'), queue);

    const done = last ? doneIn(last) : [];
    const doneRows = done.slice(0, 3).map((d) => {
      const row = el('button', 'done-row');
      row.type = 'button';
      row.title = d.text;
      row.append(d.hash ? el('code', 'hash', d.hash) : el('b', '', '✓'), el('span', '', d.text));
      row.onclick = d.hash ? () => openCommit(d.hash) : () => openSession(last.id);
      return row;
    });
    if (done.length > 3) { const row = more('All ' + done.length + ', with what is still open', () => openSession(last.id)); doneRows.push(row); }
    place('workDone', 'doneHead', !last || last.now ? 'Done this session' : 'Done last time · ' + dayOf(last.from), doneRows);
    document.getElementById('earlierHead').textContent = say('Earlier sessions', 'Earlier');
  }
  document.getElementById('railNeededCount').textContent = open.length;
  wordRailButton();
}
/** What got done in one session, newest first: saved versions, and what was solved or ticked off without one. */
function doneIn(s) {
  const hashes = s.commits.map((c) => c.hash);
  const until = s.now ? Infinity : Date.parse(s.to) + 60000;
  const solved = (state.left?.away || []).filter((p) => ['fixed', 'checked', 'solved', 'done'].includes(p.why) && !hashes.includes(p.hash) && Date.parse(p.at) >= Date.parse(s.from) && Date.parse(p.at) <= until);
  return [...s.commits.map((c) => ({ at: c.at, hash: c.hash, text: didWhat(c), by: c.by, files: c.files })), ...solved.map((p) => ({ at: p.at, text: p.what, point: p }))].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
const openFrom = (s) => allOpen().filter((p) => s.asked.some((a) => (a.runId ? a.runId === p.from.runId : a.chatId === p.from.chatId)));
const sessionName = (s) => (s.now ? 'This session' : dayOf(s.from, { weekday: 'long' }) + ', ' + hourOf(s.from));
function sessionSays(s) {
  const open = openFrom(s).length;
  const asked = s.asked.filter((a) => !a.fix).length;
  return [asked && plural(asked, say('review', 'question')), s.commits.length && plural(s.commits.length, 'commit'), open && open + ' still open'].filter(Boolean).join(' · ');
}
/** Earlier sessions in the list on the left, each by the first thing that was asked in it, in their own words. */
function drawSessions(list) {
  const all = (state.left?.sessions || []).slice(1);
  if (!all.length) return list.append(el('div', 'work-none', 'Your sessions are kept here, with what you asked and what was done.'));
  all.forEach((s) => {
    const row = el('button', 'rail-btn' + (state.view === 'session' && state.sessionId === s.id ? ' active' : ''));
    row.type = 'button';
    const wrap = el('div', 'rail-run');
    const first = s.asked.find((a) => !a.fix)?.title || (s.commits[0] ? didWhat(s.commits[0]) : s.asked[0]?.title || '');
    const title = el('span', 'rail-run-title', first);
    title.title = first;
    wrap.append(title, el('span', 'rail-run-meta', [dayOf(s.from), sessionSays(s)].filter(Boolean).join(' · ')));
    row.append(wrap);
    row.onclick = () => openSession(s.id);
    list.append(row);
  });
}
function undoLine() {
  const line = el('div', 'work-none', 'Taken off this list. ');
  const undo = el('button', 'rail-add', 'Undo'); undo.type = 'button'; undo.onclick = () => markWork(state.takenOff, 'undo');
  line.append(undo);
  return line;
}

// ---- Still needed: what every session raised and nobody got to, so nobody has to read back through them ----
const countNeeded = () => (state.left?.needed || []).reduce((n, s) => n + s.points.length, 0);
const POINT_WORDS = {
  step: () => say('Next step, not started', 'Next step, not taken yet'),
  said: () => say('Your idea', 'Your own idea, passed over'),
  raised: () => say('Orchestrator raised it', 'Your Lead raised this'),
  idea: () => say('Saved idea', 'An idea you saved'),
  agreed: () => say('Serious, several members agree', 'Several members warned about this'),
  warned: (p) => say('Serious, from ' + p.by, (p.by || 'One member') + ' warned about this'),
};
function openNeeded() {
  toggleRail(false);
  Object.assign(state, { proseMode: false, view: 'needed', focusPoint: '' });
  renderAll();
  refreshLeft();
}
function openPoint(key) {
  toggleRail(false);
  Object.assign(state, { proseMode: false, view: 'needed', focusPoint: key });
  renderAll();
}
function openSession(id) {
  toggleRail(false);
  Object.assign(state, { proseMode: false, view: 'session', sessionId: id });
  renderAll();
}
/** One saved version, line by line, and back to where someone came from. */
async function openCommit(hash) {
  const back = ['session', 'needed'].includes(state.view) ? state.view : 'start';
  const res = await callMcpTool('council_commit', { hash, ...ideaFolder() });
  const c = res.result?.structuredContent;
  if (!c?.files) return setToast(res.error || 'That version could not be opened.');
  toggleRail(false);
  changesOf = { commit: c, files: c.files, back };
  Object.assign(state, { proseMode: false, view: 'changes' });
  renderAll();
}

// ---- "Fix it": one press on something that was found, and a member fixes that one thing on a separate copy ----
const nowFixes = {}; // who can do it now, when that is someone else than the list said
const fixerOf = (p) => nowFixes[p.key] || p.worker || null;
const canFix = (p) => !p.fixing && Boolean(fixerOf(p)) && (p.kind === 'agreed' || p.kind === 'warned');
const ticked = new Set();
async function fixPoints(keys, worker, button, brought = false) {
  const label = button?.textContent;
  if (button) Object.assign(button, { disabled: true, textContent: 'Starting…' });
  const res = await callMcpTool('council_left', { op: 'fix', points: keys, worker_id: worker?.id || '', brought, visit: thisVisit(), ...ideaFolder() });
  const out = res.result?.structuredContent || {};
  if (out.left) state.left = out.left;
  if (button) Object.assign(button, { disabled: false, textContent: label });
  if (out.runId) {
    keys.forEach((key) => ticked.delete(key));
    watchWork(out.runId);
  } else if (out.worker) keys.forEach((key) => { nowFixes[key] = out.worker; });
  redrawLists();
  renderAll();
  if (!out.runId) setToast(out.blocker || res.error || "The work couldn't be started.");
  else if (out.notLinked) setToast(out.notLinked);
}
/** A step from an answer is started the way "Approve" on that answer does it. */
async function startStep(p, button) {
  const label = button.textContent;
  Object.assign(button, { disabled: true, textContent: 'Starting…' });
  const res = await callMcpTool('council_authorize_next_action', { run_id: p.key, action_type: 'do_work', worker_id: fixerOf(p)?.id, ...ideaFolder() });
  const out = res.result?.structuredContent || {};
  Object.assign(button, { disabled: false, textContent: label });
  if (out.work) watchWork(p.key);
  else {
    if (out.nextAction?.worker) nowFixes[p.key] = out.nextAction.worker;
    setToast(out.blocker || res.error || "The work couldn't be started.");
    redrawLists();
  }
  await refreshLeft();
  renderAll();
}
function redrawLists() { ['neededPages', 'viewSession'].forEach((id) => { const box = document.getElementById(id); if (box) box.dataset.shown = ''; }); }
async function checkOpen(button) {
  button.disabled = true;
  const res = await callMcpTool('council_left', { op: 'check', ...ideaFolder() });
  if (!res.ok) { button.disabled = false; return setToast(res.error || 'The check could not be started.'); }
  state.left = res.result.structuredContent.left;
  renderAll();
  refreshLeft();
}
/** What became of something that was found, wherever it is shown. Null while it is simply open. */
function pointNow(key) {
  const p = allOpen().find((x) => x.key === key);
  if (p?.fixing) return { words: fixingWords(p), runId: p.fixing.runId };
  const a = (state.left?.away || []).find((x) => x.key === key);
  return a ? { words: AWAY_WORDS[a.why]?.(a) || 'Put away', hash: a.hash } : null;
}
const fixingWords = (p) => ({ working: p.fixing.by + ' is on it now', keep: 'Fixed on a copy, and waiting for your yes', stuck: 'The fix did not finish', fix: 'One thing left to fix' }[p.fixing.state] || 'Being fixed');
const AWAY_WORDS = {
  fixed: (p) => 'Fixed by ' + p.by,
  checked: (p) => p.by + ' looked: already solved',
  solved: (p) => 'Solved in ' + p.by,
  changed: () => say('The quoted line has changed', 'That part of the code has changed since'),
  commit: () => say('A commit says the same', 'A saved version says it did this'),
  done: () => 'You ticked it off',
  dropped: (p) => (!p.by || p.by === 'you' ? 'You said it is not needed' : 'Not needed, said in ' + p.by),
  dropped_idea: () => 'You dropped that idea',
  moved_on: () => 'You asked on from there',
  old: () => 'More than a month old',
};
const seenBy = (s) => el('em', '', s.by + (s.unclear ? ' could not tell' : ' looked, and it is still open') + (s.note ? ': ' + s.note : '.'));
/** One thing that is still open, with what can be done about it right there. */
function pointRow(p, tick) {
  const row = el('div', 'needed-row' + (state.focusPoint === p.key ? ' here' : ''));
  row.dataset.key = p.key;
  const small = (text, name, go) => { const b = el('button', 'work-done', text); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.onclick = go; return b; };
  const button = (text, go, title = '') => { const b = el('button', 'btn', text); b.type = 'button'; b.title = title; b.onclick = () => go(b); return b; };
  const who = fixerOf(p);
  const start = p.kind === 'step' && p.canStart && who;
  if (tick && canFix(p)) {
    const box = el('input'); box.type = 'checkbox'; box.checked = ticked.has(p.key);
    box.setAttribute('aria-label', 'Fix this together with others: ' + p.what);
    box.onchange = () => { if (box.checked) ticked.add(p.key); else ticked.delete(p.key); nameFixButton(); };
    row.append(box);
  }
  const words = el('span');
  words.append(el('small', '', [POINT_WORDS[p.kind](p), p.createdAt && dayOf(p.createdAt), !p.fixing && (canFix(p) || start) && who.name + (start ? ' can do this' : ' can fix this')].filter(Boolean).join(' · ')));
  const said = el('button', '', !isGuided() && p.where ? p.where + ' · ' + p.what : p.what);
  said.type = 'button';
  said.title = p.from?.runId ? 'Open the answer it comes from' : p.from?.chatId ? 'Open the chat it comes from' : '';
  said.onclick = () => (p.from?.runId || p.from?.chatId ? openWork({ runId: p.from.runId, chatId: p.from.chatId }) : takeUp(p, p.from || {}));
  words.append(said);
  if (p.fixing) words.append(el('em', '', fixingWords(p)));
  else if (p.seen) words.append(seenBy(p.seen));
  row.append(words);
  if (p.fixing) { row.append(button(p.fixing.state === 'working' ? 'See how it goes' : 'Look at it', () => openWork({ runId: p.fixing.runId }))); return row; }
  if (canFix(p)) row.append(button('Fix it', (b) => fixPoints([p.key], who, b), who.name + ' does it on a separate copy. You decide whether to keep it.'));
  else if (start) row.append(button('Do it', (b) => startStep(p, b), who.name + ' does it on a separate copy. You decide whether to keep it.'));
  else row.append(button(p.kind === 'step' ? 'Open it' : say('Follow up', 'Take it up'), () => (p.kind === 'step' && p.from?.runId ? openWork(p.from) : takeUp(p, p.from || {}))));
  row.append(small('✓', 'Already done', () => markWork({ key: p.key, why: 'done' })), small('×', 'Not needed any more', () => markWork({ key: p.key, why: 'dropped' })));
  return row;
}
function awayRow(p) {
  const row = el('div', 'needed-row');
  const words = el('span');
  const why = el('small', '', [(AWAY_WORDS[p.why] || (() => 'Put away'))(p), p.at && dayOf(p.at)].filter(Boolean).join(' · ') + (p.hash ? ' · ' : ''));
  if (p.hash) { const h = el('button', 'hash', p.hash); h.type = 'button'; h.title = 'See what changed'; h.onclick = () => openCommit(p.hash); h.style.cssText = 'display:inline;width:auto'; why.append(h); }
  words.append(why, p.what);
  if (p.note) words.append(el('em', '', p.note));
  const back = el('button', 'btn ghost later', 'Put back');
  back.type = 'button';
  back.onclick = () => markWork({ key: p.key }, 'undo');
  row.append(words, back);
  return row;
}
function nameFixButton() {
  const open = allOpen().filter(canFix);
  [...ticked].forEach((key) => { if (!open.some((p) => p.key === key)) ticked.delete(key); });
  const fix = document.getElementById('neededFixBtn');
  const picked = open.filter((p) => ticked.has(p.key));
  fix.classList.toggle('hidden', !picked.length);
  fix.textContent = picked.length > 8 ? 'At most 8 at once' : picked.length > 1 ? 'Fix these ' + picked.length : 'Fix it';
  fix.disabled = picked.length > 8;
  // The stronger one when any of them asks for it
  fix.onclick = () => fixPoints(picked.map((p) => p.key), picked.map(fixerOf).find((w) => w.id === 'opus') || fixerOf(picked[0]), fix);
  document.getElementById('neededLeadBtn').classList.toggle('primary', !picked.length);
}

// ---- One kept thing at a time, right after work was kept. The table itself never brings up earlier work ----
function keptWhen(at) {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86400000);
  return days < 1 ? 'earlier today' : days === 1 ? 'yesterday' : days < 7 ? new Date(at).toLocaleDateString(undefined, { weekday: 'long' }) : dayOf(at, { month: 'long' });
}
/** What to bring up now, as words and buttons, or null. Never something from the session they are in the middle of. */
function bringUp() {
  const p = state.left?.bring;
  if (!p || state.left.answeredIn === thisVisit()) return null;
  const s = state.left.sessions?.[0];
  if (s?.now && s.asked.some((a) => a.runId === p.runId)) return null;
  const who = fixerOf(p);
  const answer = (op, why) => async () => {
    const res = await callMcpTool('council_left', { op, why, point: p.key, brought: true, visit: thisVisit(), ...ideaFolder() });
    if (!res.ok) return setToast(res.error || 'Could not change that.');
    state.left = res.result.structuredContent.left;
    state.takenOff = null;
    renderAll();
  };
  return ['Kept from ' + keptWhen(p.createdAt) + ': ' + p.what,
    POINT_WORDS[p.kind](p) + (p.where ? ' · ' + p.where : '') + (who ? '. ' + who.name + ' can fix it on a separate copy.' : '.'), [
      who ? ['Fix it', (e) => fixPoints([p.key], who, e?.currentTarget, true), 'primary'] : [say('Follow up', 'Take it up'), () => takeUp(p, p), 'primary'],
      ['Later', answer('later'), 'ghost'],
      ['Not needed', answer('done', 'dropped'), 'ghost'],
    ]];
}
/** The same, quietly under work that was just kept. */
function keptThing() {
  const up = bringUp();
  if (!up) return null;
  const box = el('div', 'kept-thing');
  const row = el('div');
  up[2].forEach(([text, go, look]) => { const b = el('button', 'btn' + (look === 'ghost' ? ' ghost' : ''), text); b.type = 'button'; b.onclick = go; row.append(b); });
  box.append(el('p', '', up[0]), row);
  return box;
}
/** Puts one point in the question box, linked to where it came from. Nothing is sent yet. */
async function takeUp(p, s) {
  if (s.chatId) await openChat(s.chatId); else newChat();
  if (p.kind === 'step' && s.chatId) return;
  state.activeGoalId = ''; // a loose end from that chat is not the step that was saved there
  const words = (p.where ? '[' + p.where + '] ' : '') + p.what;
  state.objective = say('Open from an earlier review: "' + words + '" Does it still hold, and what closes it?', 'Still open from earlier: "' + words + '" Does it still matter, and what is the next step?');
  Object.assign(state, { view: 'start', askMode: 'review', tablePlayback: false, attachDiff: false, workAlong: null });
  document.getElementById('northStar').value = state.objective;
  renderAll();
  document.getElementById('northStar').focus();
}
function renderNeeded() {
  const box = document.getElementById('neededPages');
  if (!box || state.view !== 'needed') return;
  const lead = leadNow();
  const groups = state.left?.needed || [];
  const open = allOpen().sort(byRank);
  const away = state.left?.away || [];
  const checking = state.left?.checking;
  const wants = state.left?.wants || [];
  const you = state.left?.you || [];
  document.getElementById('neededTitle').textContent = say('Open points', 'Still open');
  document.getElementById('neededSub').textContent = say('Serious findings, untaken next steps and passed-over ideas from every session in this workspace, most serious first. What a commit or a changed line settled is put away.', 'What came up in this project and was never done, the most serious first. What you solve in your editor goes off by itself.');
  nameFixButton();
  const ask = document.getElementById('neededLeadBtn');
  ask.textContent = say('Ask Orchestrator to rank these', 'Ask your Lead what comes first');
  ask.classList.toggle('hidden', !lead || !groups.length);
  ask.disabled = !isIdle() || Boolean(state.paused);
  const waitingHere = (state.left?.waiting || []).filter((w) => !w.fix);
  const asks = checkInNow();
  const shown = JSON.stringify([asks, waitingHere, groups, away, checking, wants, you, isGuided(), state.takenOff?.key, state.showAway, state.focusPoint, nowFixes]);
  if (box.dataset.shown === shown) return;
  box.dataset.shown = shown;
  const parts = [];
  if (state.takenOff?.key) parts.push(undoLine());
  const row = (tag, text, ...buttons) => {
    const r = el('div', 'needed-row');
    const words = el('span');
    if (tag) words.append(el('small', '', tag));
    words.append(text);
    r.append(words, ...buttons);
    return r;
  };
  const small = (text, name, go) => { const b = el('button', 'work-done', text); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.onclick = go; return b; };
  if (asks) parts.push(row(asks[1], asks[0], ...asks[2].map(([text, go, look = '']) => { const b = el('button', 'btn' + (look === 'ghost' ? ' ghost' : ''), text); b.type = 'button'; b.onclick = go; return b; })));
  if (wants.length) {
    const g = el('section', 'needed-group needed-wants');
    const h = el('h3', '', say('What this has to be', 'What you want this to be'));
    h.append(el('small', '', say('Your words. New ideas and finished work are held against them.', 'In your own words. New ideas and finished work get held up against it.')));
    g.append(h, ...wants.map((w) => row('', w.what, small('×', 'Remove this line', () => markWork({ want: w.what }, 'forget')))));
    parts.push(g);
  }
  const group = (title, note, rows, button) => {
    const g = el('section', 'needed-group');
    const h = el('h3', '', title);
    if (note) h.append(el('small', '', note));
    if (button) h.append(button);
    g.append(h, ...rows);
    parts.push(g);
  };
  // One member can look what is already solved, for someone who works fast and in more places than here
  const checkable = [...open.filter((p) => !p.fixing && fixerOf(p)), ...waitingHere.filter((w) => w.state === 'yes' && w.worker)];
  if (checking?.busy) parts.push(el('p', 'work-none', checking.by + ' is looking which of these ' + checking.n + ' are already solved. You can keep using Council.'));
  else if (checkable.length > 2 || checking) {
    const line = el('div', 'needed-row');
    const words = el('span', '', checking?.problem ? checking.problem + ' Nothing was changed.'
      : checking ? checking.by + ' looked at ' + plural(checking.n, 'thing') + '. ' + (checking.solved ? checking.solved + ' already solved, and put away below.' : 'None of them is solved yet.')
      : say('Verify these against the code: one member, read-only.', 'Some of these may be solved by now. One member can look in your code.'));
    const who = fixerOf(checkable[0] || {});
    if (who) {
      words.append(el('em', '', 'Up to ' + Math.min(checkable.length, 30) + ' at once. Takes a few minutes and uses a little of your ' + (AIS[who.provider] || who.name) + ' plan.'));
      const b = el('button', 'btn', checking ? 'Look again' : say('Verify', 'Look what is solved')); b.type = 'button'; b.onclick = () => checkOpen(b);
      line.append(words, b);
    } else line.append(words);
    parts.push(line);
  }
  const rows = (is) => open.filter(is).map((p) => pointRow(p, true));
  const serious = (p) => p.kind === 'agreed' || p.kind === 'warned';
  const firstRows = rows((p) => serious(p) && p.rank < 2);
  if (firstRows.length) group(say('Serious', 'Look at these first'), String(firstRows.length), firstRows);
  if (waitingHere.length) group(say('Queue', 'Your next steps'), String(waitingHere.length), waitingHere.map((w) => {
    const b = el('button', 'btn', WORK_WORDS[w.state][2]); b.type = 'button'; b.onclick = () => openWork(w);
    const r = row(workWords(w) + (w.createdAt ? ' · ' + dayOf(w.createdAt) : ''), w.step || w.title, b, ...(['keep', 'working'].includes(w.state) ? [] : [small('✓', 'Take it off this list', () => markWork(w))]));
    if (w.seen) r.children[0].append(seenBy(w.seen));
    return r;
  }));
  [
    [say('Raised by one member', 'One member warned about these'), rows((p) => serious(p) && p.rank >= 2)],
    [say('Next steps not started', 'Next steps you did not take'), rows((p) => p.kind === 'step')],
    [say('Ideas', 'Ideas you moved on from'), rows((p) => !serious(p) && p.kind !== 'step')],
  ].forEach(([title, list]) => { if (list.length) group(title, String(list.length), list); });
  if (away.length) {
    const show = el('button', '', state.showAway ? 'Hide' : 'Show'); show.type = 'button'; show.onclick = () => { state.showAway = !state.showAway; renderNeeded(); layoutScreen(); };
    show.style.color = 'var(--accent)';
    group('Put away', plural(away.length, 'thing') + ' solved, not needed, or left behind by a newer idea', state.showAway ? away.slice(0, 60).map(awayRow) : [], show);
  }
  if (!groups.length && !waitingHere.length) parts.push(el('p', 'work-none', say('Nothing open. New findings, next steps and passed-over ideas are added here on their own.', 'Nothing is left over from earlier. Ideas you move on from, next steps and warnings are added here on their own.')));
  if (!wants.length) parts.push(el('p', 'work-none', say('Say in a chat what this project has to be or must never become. That line is kept here, word for word.', 'Tell your Lead what this project has to be, or must never become. That line is kept here, word for word, and new ideas are held up against it.')));
  if (you.length) {
    const g = el('section', 'needed-group');
    const h = el('h3', '', say('Working style', 'How you like to work'));
    h.append(el('small', '', say('Noted by the Orchestrator. Sent with its chats in every workspace.', 'Noted by your Lead, and the one thing it takes along to your other projects.')));
    g.append(h, ...you.map((n) => row('', n.what, small('×', 'Remove this note', () => markWork({ note: n.what }, 'forget')))));
    parts.push(g);
  }
  box.replaceChildren(...parts);
}
/** One session: what was asked, what was done with every saved version, and what it left open. */
function renderSessionPage() {
  const host = document.getElementById('viewSession');
  if (!host || state.view !== 'session') return;
  const s = (state.left?.sessions || []).find((x) => x.id === state.sessionId);
  if (!s) { if (state.left) { state.view = 'start'; renderAll(); } return; }
  const open = openFrom(s).sort(byRank);
  const done = doneIn(s);
  const shown = JSON.stringify([s, open, done, isGuided(), nowFixes]);
  if (host.dataset.shown === shown) return;
  host.dataset.shown = shown;
  const button = (text, look, go) => { const b = el('button', 'btn' + look, text); b.type = 'button'; b.onclick = go; return b; };
  const top = el('div', 'idea-page-top');
  top.append(el('h2', '', sessionName(s)), el('span', 'sub', sessionSays(s)), button('Back', ' ghost', () => { state.view = 'start'; renderAll(); }));
  const body = el('div', 'idea-page-body');
  const group = (title, note, rows) => {
    if (!rows.length) return;
    const g = el('section', 'needed-group');
    const h = el('h3', '', title);
    if (note) h.append(el('small', '', note));
    g.append(h, ...rows);
    body.append(g);
  };
  const line = (mark, text, note, go) => {
    const row = el('button', 'done-row');
    row.type = 'button';
    row.title = text;
    if (mark) row.append(mark);
    row.append(el('span', '', text), el('small', 'sub', note));
    row.onclick = go;
    return row;
  };
  group(say('Still open', 'Still open from this session'), open.length ? String(open.length) : '', open.map((p) => pointRow(p)));
  group(say('Commits', 'Saved in your project'), s.commits.length ? plural(s.commits.length, 'commit') : '',
    done.filter((d) => d.hash).map((d) => line(el('code', 'hash', d.hash), d.text, [d.by, plural(d.files, 'file'), hourOf(d.at)].filter(Boolean).join(' · '), () => openCommit(d.hash))));
  group('Also taken care of', '', done.filter((d) => !d.hash).map((d) => line(el('b', '', '✓'), d.text, (AWAY_WORDS[d.point.why] || (() => ''))(d.point), () => openWork({ runId: d.point.runId, chatId: d.point.chatId }))));
  const asked = s.asked.filter((a) => !a.fix);
  group(say('Reviews and chats', 'What you asked'), '', asked.map((a) => line(null, a.title, (a.chatId ? say('Orchestrator', 'With your Lead') : 'Council') + ' · ' + hourOf(a.at), () => openWork(a))));
  const foot = el('div', 'idea-foot');
  const row = el('div', 'idea-actions');
  const last = asked.at(-1);
  if (last) row.append(button(s.now ? 'Back to your last question →' : 'Go on from here →', ' primary', () => openWork(last)));
  if (done.length || asked.length > 1) row.append(button(say('Audit this session', 'Ask Council to look it over'), '', () => lookOver(s, open, done)));
  if (row.children.length) foot.append(row);
  host.replaceChildren(top, body, foot);
  pageArea(body, () => s.id);
}
/** Puts what happened in one session in the question box. Nothing is sent yet. */
function lookOver(s, open, done) {
  const list = (head, rows) => (rows.length ? '\n\n' + head + '\n' + rows.slice(0, 20).map((r) => '- ' + String(r).slice(0, 180)).join('\n') : '');
  newChat();
  state.activeGoalId = '';
  state.objective = say('Audit this session: what is really finished, what drifted, and what is the single best next move?', 'Look over what I did here. What is really finished, where did I drift, and what is the best next step?')
    + list('What I asked:', s.asked.filter((a) => !a.fix).map((a) => a.title)) + list('What was done:', done.map((d) => (d.hash ? d.hash + ' ' : '') + d.text)) + list('Still open:', open.map((p) => p.what));
  Object.assign(state, { view: 'start', askMode: 'review', tablePlayback: false, attachDiff: false, workAlong: null });
  document.getElementById('northStar').value = state.objective;
  renderAll();
  document.getElementById('northStar').focus();
}
let seenThere = null; // what was on the left side when someone last had it open
/** The button at the far left of the header. It opens this side and closes it again, always in the same place. While it is closed, it lights up for what waits there, and moves once for something new. */
function wordRailButton() {
  const button = document.getElementById('railToggleBtn');
  const word = document.getElementById('railWord');
  if (!standaloneCfg || !word) return;
  const open = button.getAttribute('aria-expanded') === 'true';
  const count = state.left?.waiting?.length || 0;
  word.textContent = open ? 'Close' : say('Sidebar', 'Your work');
  button.title = open ? say('Close sidebar', 'Close your work') : say('Open sidebar', 'Open your work');
  button.setAttribute('aria-label', button.title + (!open && count ? ' (' + count + ' waiting)' : ''));
  const badge = document.getElementById('railCount');
  badge.textContent = count;
  badge.classList.toggle('hidden', open || !count);
  if (!state.left) return;
  const last = state.left.sessions?.[0];
  const there = [...(state.left.waiting || []).map((w) => w.runId), ...allOpen().map((p) => p.key), ...(typeof dueCheckIn === 'function' && dueCheckIn() ? ['asks'] : []), ...(last ? doneIn(last).map((d) => d.hash || d.text) : [])];
  if (open || !seenThere) seenThere = new Set(there);
  button.classList.toggle('lit', !open && count > 0);
  button.classList.toggle('news', there.some((x) => !seenThere.has(x)));
}
/** What waits for a yes, for whoever asks what to do now. */
function waitingFirst(states) {
  const item = (state.left?.waiting || []).find((w) => states.includes(w.state));
  return item && [workWords(item), item.step, [[WORK_WORDS[item.state][2], () => openWork(item), 'primary']]];
}

// ---- The table: Council finds out which AIs someone has and seats them. On a first visit this is the one thing to do ----
let table = null; // 'looking', or what was found
let sitting = 0; // places still free while members walk in
let payingFor = false; // whether the list of plans to sign in to is open
const tableUnset = () => Boolean(standaloneCfg && !state.tableSet);
const freePlaces = () => (tableUnset() ? 3 : sitting);
const sofar = () => (state.recentRuns?.length || 0) + (state.left?.earlier?.length || 0);
const AIS = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini', openrouter: 'OpenRouter' };
const inWords = (list, last = ' and ') => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + last + list.at(-1));
async function setMyTable(useKeys) {
  if (table === 'looking') return;
  payingFor = false;
  table = 'looking';
  renderAll();
  const res = await callMcpTool('council_my_table', { use_keys: useKeys === true }).catch(() => null);
  const found = res?.ok && res.result?.structuredContent;
  table = found ? { ...found, at: sofar() } : null;
  if (!found) setToast(say('Provider check failed.', 'Council could not look just now.'), ['Try again', () => setMyTable(useKeys)]);
  else {
    state.providers = found.providers;
    Object.assign(state.pricing, found.pricing);
    if (found.state === 'set') await takeSeats(found.seats);
  }
  renderAll();
}
/** One after the other, so it shows who is there. */
async function takeSeats(seats) {
  const atOnce = state.calmMode || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  state.tableSet = true;
  state.seats = [];
  for (let i = atOnce ? seats.length : 1; i <= seats.length; i++) {
    state.seats = seats.slice(0, i);
    sitting = seats.length - i;
    renderAll();
    if (sitting) await new Promise((r) => setTimeout(r, 450));
  }
  sitting = 0;
}
/** Who can answer now, and what that costs. */
function whoSits({ by, how, seats }) {
  const names = inWords(by.map((id) => AIS[id]));
  if (how[by[0]] !== 'plan') return say(names + ' via API key · billed per call', names + ' can answer now. You pay per question, with your own key.');
  const plans = by.map((id) => state.providers[id]?.planName || AIS[id]).join(' · ');
  const kinds = new Set(seats.map((s) => s.model)).size;
  return say(plans + ' · all seats in plan',
    by.length > 2 ? names + ' can answer now, all on plans you already have.'
    : by.length === 2 ? names + ' can answer now, both on plans you already have.'
    : names + (kinds > 1 ? ' answers with ' + (kinds === 2 ? 'two' : 'three') + ' different models, all on the plan you already have.' : ' gives three separate answers, all on the plan you already have.'));
}
const signInFor = (id) => () => chooseChair(0, id, () => setMyTable(id === 'key'));
/** What the box above the table says while the table is the thing to do: words, more words, buttons. */
function tableSays() {
  if (!standaloneCfg) return null;
  if (table === 'looking') return [say('Checking providers…', 'Looking at what you can use…'), say('CLI sign-ins, plan models and keys. No model calls.', 'Plans first, then keys. This takes a few seconds.'), []];
  if (sitting) return [say('Seating the table…', 'They are taking their places…'), '', []];
  const now = tableUnset() ? table?.state || 'new' : table?.state;
  if (!tableUnset() && table && table.at !== sofar()) { table = null; payingFor = false; }
  if (!table && !tableUnset()) {
    // Came back before choosing how to work
    return choosingView() ? ['Your table is set', inWords([...new Set(state.seats.map((s) => AIS[s.provider] || s.provider))]) + ' can answer now.', []] : null;
  }
  if (payingFor || now === 'none') {
    const open = ['claude', 'codex', 'gemini'].filter((id) => table.how[id] !== 'plan');
    return [say('Connect a provider', 'Which of these do you already pay for?'),
      now === 'none' ? say('No signed-in CLI or key found on this machine.', 'Nothing is signed in on this computer yet. You sign in once, in its own window.') : say('Sign in to its CLI, or add a key.', 'You sign in once, in its own window.'),
      [...open.map((id) => [id === 'codex' ? 'ChatGPT' : AIS[id], signInFor(id)]), ['I have a key', signInFor('key')],
        ...(now === 'none' ? [] : [['Not now', () => { payingFor = false; renderAll(); }, 'ghost']])]];
  }
  const another = [say('Connect another', now === 'keys' ? 'I pay for a plan' : 'I pay for another one'), () => { payingFor = true; renderAll(); }, 'ghost'];
  if (now === 'new') return [say('Seat the table from your own providers', 'Several AIs, one table'),
    say('Detects signed-in CLIs, plan models and API keys. Plans first, no model calls.', 'Council finds the ones you already have, on a plan or with a key, and gives each a place. Looking is free.'),
    [['Establish my table', () => setMyTable(), 'primary']]];
  if (now === 'keys') {
    const ask = estimateAskCost({ seats: table.seats, packetTokens: 500, pricing: state.pricing, compareModels: state.compareModels });
    return ['You have a key for ' + inWords(table.by.map((id) => AIS[id])),
      say('No plan available. ', 'There is no plan to use here right now. ') + (ask.unknown.length ? 'With a key you pay per question.' : 'With your key, a question costs ' + sayCost(ask) + '.'),
      [['Use my key', () => setMyTable(true), 'primary'], another]];
  }
  if (now === 'resting') {
    const back = Object.keys(AIS).filter((id) => table.how[id] === 'resting').map((id) => AIS[id] + ' is back ' + atTime(state.providers[id].cooldownUntil || state.providers[id].planQuota?.backLabel || 'later'));
    return [say('All plans at their limit', 'Your plans are at their limit for now'), back.join(' · '), [['Look again', () => setMyTable(), 'primary'], another]];
  }
  if (state.objective.trim() || state.parentRunId || state.chat) return null;
  const next = choosingView() ? []
    : state.scope === 'repo' && (state.readable > 0 || state.files > 0) ? [[say('Analyze codebase', 'Check my project'), () => checkProject('quick'), 'primary']]
    : [...(standaloneCfg.browse ? [[say('Add a folder', 'Add your project'), browseFolder, 'primary']] : []), [say('Brainstorm', 'Think of something to build'), () => setAskMode('ideas')]];
  if (next.length && table.how[table.by[0]] === 'plan' && table.by.length < 3) next.push(another);
  return ['Your table is set', whoSits(table), next];
}
/** While the table is the thing to do, the page shows nothing else that asks for attention. */
function renderTableStep() {
  document.body.classList.toggle('no-table', tableUnset() || sitting > 0);
  document.body.classList.toggle('picking', !tableUnset() && !sitting && table !== 'looking' && choosingView());
}

// ---- How someone wants to work. Asked once, when the table is set, and the switch stays in the header ----
const viewPicked = () => { try { return Boolean(localStorage.getItem('council_view')); } catch { return true; } };
const choosingView = () => Boolean(standaloneCfg && isGuided() && !state.recentRuns?.length && !viewPicked());
function rememberView() { try { localStorage.setItem('council_view', 'picked'); } catch {} document.body.classList.remove('picking'); }
/** On a phone the header is one row. What does not fit there is in its menu, each thing under its own name. */
function setUpPhoneMenu() {
  const byId = (id) => document.getElementById(id);
  const header = document.querySelector('header.topbar');
  const inside = header.querySelector('.top-right');
  const project = el('span'); project.id = 'headerProject';
  document.querySelector('.rail-brand').append(project);
  const menu = el('button', 'icon-btn'); menu.id = 'phoneMenuBtn'; menu.type = 'button';
  menu.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  menu.setAttribute('aria-label', 'Menu');
  const show = (on) => { header.classList.toggle('menu-open', on); menu.setAttribute('aria-expanded', String(on)); };
  menu.onclick = () => { byId('prefsMenu').classList.add('hidden'); show(!header.classList.contains('menu-open')); };
  header.append(menu);
  byId('modeBadge').dataset.word = 'Members';
  byId('healthTogglePill').dataset.word = 'Member health';
  document.addEventListener('click', (e) => {
    const at = e.target.closest?.('.top-right, #phoneMenuBtn');
    // Settings open in the same place, so the menu stays for those
    if (!at || (at === inside && e.target.closest('.icon-btn:not(#prefsBtn), .seg-btn:not(.prefs-menu *)'))) show(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') show(false); });
  byId('repoSelect').addEventListener('change', () => show(false));
  const where = [byId('scopeRepoBtn').parentElement, byId('repoSelectorWrap')];
  const phone = window.matchMedia('(max-width:640px)');
  const place = () => { if (phone.matches) inside.prepend(...where); else byId('railToggleBtn').after(...where); show(false); };
  phone.addEventListener('change', place);
  place();
}
function setUpLead() {
  const byId = (id) => document.getElementById(id);
  watchVisit();
  const app = document.querySelector('.app');
  app.prepend(document.querySelector('header.topbar'));
  document.querySelector('.top-left').prepend(byId('railToggleBtn'));
  const right = byId('devInspectorToggleBtn');
  right.classList.add('side-btn');
  right.removeAttribute('data-tip');
  right.insertAdjacentHTML('afterbegin', '<span></span>');
  right.insertAdjacentHTML('beforeend', '<svg class="shut" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>');
  document.querySelector('.top-right').append(right);
  setUpPhoneMenu();
  restOrbs();
  glintOrbs();
  byId('railToggleBtn').insertAdjacentHTML('beforeend', '<svg class="shut" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg><span id="railWord"></span><b id="railCount" class="hidden"></b>');
  const extras = el('div', 'rail-extras');
  byId('railPromptsBtn').before(extras);
  extras.append(byId('railPromptsBtn'), byId('railShiplistBtn'));
  byId('railNeededBtn').classList.remove('hidden');
  byId('railNeededBtn').onclick = openNeeded;
  byId('neededBackBtn').onclick = () => { state.view = 'start'; renderAll(); };
  const ideaView = el('section', 'stage hidden'); ideaView.id = 'viewIdea';
  const changesView = el('section', 'stage hidden'); changesView.id = 'viewChanges';
  const sessionView = el('section', 'stage hidden'); sessionView.id = 'viewSession';
  byId('viewNeeded')?.after(ideaView, changesView, sessionView);
  // Work also goes on in an editor beside this window, where coming back to it is never noticed
  setInterval(() => { if (document.visibilityState === 'visible' && isIdle()) refreshLeft(); }, 20000);
  byId('neededLeadBtn').onclick = () => {
    newChat();
    askLead(say('Rank everything still open in this project. What comes first, what can be dropped, and why?', 'Out of everything still open in this project, what comes first, and what can I let go of?'), { whole: true });
  };
  pageArea(byId('neededPages'), () => [currentFolder(), state.view === 'needed', state.focusPoint].join());
  pagedAreas.at(-1).startAt = (area) => pageWith(area, area.el.querySelector('.needed-row.here'));
  // The Lead, and what it says or the chat with it
  const row = el('div'); row.id = 'leadRow';
  const side = el('div', 'lead-side');
  const again = el('button', 'btn ghost', 'New chat'); again.id = 'newChatBtn'; again.type = 'button'; again.onclick = newChat;
  side.append(again);
  const box = el('div', 'lead-talk-box');
  const talk = el('div'); talk.id = 'leadTalk'; talk.setAttribute('role', 'log'); talk.setAttribute('aria-label', 'Chat with your Lead');
  box.append(talk);
  row.append(side, byId('workStart'), box);
  byId('councilTableStage').prepend(document.querySelector('.mode-row'), row);
  byId('composerCard').append(document.querySelector('.ask-pair'));
  byId('askLeadBtn').onclick = () => askLead();
  pageArea(talk, () => talkShown);
  pagedAreas.at(-1).startAt = talkPage;
  byId('northStar').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || !isGuided() || !isWide() || state.askMode === 'ideas') return;
    e.preventDefault();
    if (forTheCouncil()) return byId('copyPrompt').click();
    if (!byId('askLeadBtn').disabled) askLead();
  });
  const teams = el('div'); teams.id = 'teamsInMembers';
  byId('modelsPages').before(teams);
  syncRailButton();
  if (tableUnset()) state.seats = []; // nobody sits down before Council knows who can answer
  if (!choosingView()) return;
  const pick = el('section'); pick.id = 'viewPick';
  const card = (name, words, go, level) => {
    const c = el('button', 'pick-card'); c.type = 'button';
    c.append(el('h2', '', name), el('span', '', words), el('b', '', go));
    c.onclick = async () => { rememberView(); await setDetailLevel(level); byId('northStar').focus(); };
    return c;
  };
  const cards = el('div', 'pick-cards');
  cards.append(
    card('Guided', 'Your Lead talks it through with you, points out weak spots, and leaves you with one clear next step. When more views matter, it brings in the whole Council.', 'Work with your Lead →', 'plain'),
    card('Developer', 'You drive. Questions go straight to the whole Council, with every answer in full: files and lines, evidence, who disagreed, and what it cost.', 'Go straight to the table →', 'technical'));
  pick.append(el('h1', '', 'How do you like to work?'), cards, el('small', 'sub', 'Same members and same prices either way. You can switch any time.'));
  byId('composerCard').before(pick);
}
/** The ready-made groups are about who sits at the table, so they are with the members. */
function placeTeams() {
  const bar = document.getElementById('tableTeamsBar');
  const members = document.getElementById('teamsInMembers');
  if (!bar || !members) return;
  if (bar.parentElement !== members) members.append(bar);
}
function renderLead() {
  if (!standaloneCfg) return;
  renderTableStep();
  document.getElementById('activityBtn').dataset.word = say('Activity log', 'Messages');
  document.getElementById('headerProject').textContent = state.scope === 'general' ? say('General', 'No project') : state.repoName || '';
  renderLeadChat();
  renderAskPair();
  renderYourWork();
  renderNeeded();
  renderSessionPage();
  renderIdeaPage();
  renderChangesPage();
  placeTeams();
}
`;
