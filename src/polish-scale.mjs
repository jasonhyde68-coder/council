/**
 * Council's single visual scale for the desktop/web app (.one-screen).
 * - 6 text sizes, none under 12px
 * - Spacing in 4px steps
 * - 3 corner roundings + pill
 * - 2 shadows
 * - 2 durations + 1 easing
 * - Equal-width digits (tabular-nums)
 * - Still at rest (faces move only while that member is working; rare blink only)
 *
 * Every rule is scoped to `.one-screen` so the card inside chat apps keeps its own look.
 * Uses String.raw: no backticks or dollar-braces.
 */
export const POLISH_SCALE_CSS = String.raw`
.one-screen{
  --t-xs:12px;--t-sm:13px;--t-base:14px;--t-md:16px;--t-lg:20px;--t-xl:24px;
  --s-1:4px;--s-2:8px;--s-3:12px;--s-4:16px;--s-5:20px;--s-6:24px;
  --r-sm:8px;--r-md:12px;--r-lg:16px;--r-pill:999px;
  --sh-1:0 1px 3px rgba(0,16,20,.16);--sh-2:0 8px 24px rgba(0,16,20,.26);
  --dur-fast:140ms;--dur-mid:280ms;--ease:cubic-bezier(.2,.8,.2,1);
  font-size:var(--t-base);font-variant-numeric:tabular-nums;
}
/* Focus ring and pressed/disabled feedback across every control */
.one-screen :is(button,a,input,textarea,select,summary):focus-visible{outline:2px solid var(--blaze);outline-offset:2px}
.one-screen .btn{border-radius:var(--r-sm);font-size:var(--t-sm);transition:background var(--dur-fast) var(--ease),border-color var(--dur-fast) var(--ease),color var(--dur-fast) var(--ease),opacity var(--dur-fast) var(--ease)}
.one-screen .btn:active:not(:disabled){transform:translateY(1px)}
.one-screen .btn:disabled{opacity:.46;cursor:not-allowed;box-shadow:none}
.one-screen .ico{stroke-width:1.75}
/* Normalize every sub-12px label up to the 12px floor and clamp radii/shadows to the scale */
.one-screen :is(.sub,.rail-section,.chair-crown,.chair-name,.chair-model,.chair-pay,.chair-status,.chair-fuel,.chair-fuel-lbl,.fuel-row,.fuel-top,.fuel-word,.chair-bubble,.seg-btn,.rail-run-meta,#depthSelect,.team-pill,.team-save-btn,.ws-avatar,.rail-chronicle-bar,.work-item small,.needed-row small,.needed-group h3 small,.talk-by,.talk-next small,.talk-council small,.telemetry-strip,.telemetry-pill,.exec-rec-badge,.exec-rec-reason,.exec-rec-supervision,.rail-chronicle-count,#railToggleBtn b,.kbd,kbd,.footer){font-size:var(--t-xs)}
.one-screen :is(.chair-name,.work-item span,.rail-btn,#railToggleBtn,.btn){font-size:var(--t-sm)}
.one-screen :is(#northStar,#leadTalk,.talk-turn,.needed-row>span){font-size:var(--t-base)}
.one-screen :is(.rail-brand,.lead-note h2){font-size:var(--t-md)}
.one-screen :is(.needed-top h2,#viewPick h1){font-size:var(--t-lg)}
.one-screen :is(.table-chair.occupied,.composer,.verdict-card,.work-start,.lead-talk-box,.guide-dialog,.member-picker,.pick-card){border-radius:var(--r-lg);box-shadow:var(--sh-1)}
.one-screen :is(.composer,.guide-dialog,.member-picker){box-shadow:var(--sh-2)}
.one-screen :is(.work-item,.needed-row,.dev-insp-card,.bb-section,.exec-rec-strip,.guided-plan-box,.telemetry-strip,.prefs-menu){border-radius:var(--r-md)}
.one-screen :is(.btn,.seg-btn,.rail-btn,input,select,.dev-insp-file,.dev-insp-pre,.talk-next,.talk-council){border-radius:var(--r-sm)}
.one-screen :is(.chair-crown,.chair-pay,.telemetry-pill,.exec-rec-badge,.bb-stance,.mode-seg,.ask-modes,.ask-modes .btn,.pill-seat,.rail-chronicle-count,#appPill,#railToggleBtn b){border-radius:var(--r-pill)}
/* Stillness at rest: nothing moves while someone reads or types. Faces animate only while working; rare eye blink only. */
.one-screen .table-chair.arriving,
.one-screen .table-chair.seated-idle,
.one-screen .table-chair.seated-idle .chair-mascot,
.one-screen .table-chair.seated-idle .m-arm-l,
.one-screen .table-chair.seated-idle .m-arm-r,
.one-screen .table-chair.seated-idle .m-leg-l,
.one-screen .table-chair.seated-idle .m-leg-r,
.one-screen .dot-live,
.one-screen .pulse-dot,
.one-screen .companion-live-dot,
.one-screen .chamber-live-dot,
.one-screen .chair-billing.signin,
.one-screen #copyPrompt.ready-primary,
.one-screen .table-center-surface::before,
.one-screen .table-center-surface::after,
.one-screen #composerCard,
.one-screen:not(.is-thinking) .rail-brand svg{animation:none!important}
.one-screen .table-chair.seated-idle .m-eye{animation:mascotBlink 11s ease-in-out infinite;animation-delay:var(--blink-delay,2s)}
.one-screen .table-chair.speaking .chair-mascot{animation:mascotBreathe 2.2s var(--ease) infinite}
.one-screen .table-chair.speaking .m-arm-l{animation:mascotTypeL 1.6s var(--ease) infinite}
.one-screen .table-chair.speaking .m-arm-r{animation:mascotTypeR 1.6s var(--ease) infinite .2s}
/* Remove decorative ambient glows at rest */
.one-screen .table-chair.orchestrator-chair{box-shadow:var(--sh-1)}
.one-screen .table-center-surface::before{box-shadow:none;border-color:transparent}

/* ---- FRONT PAGE POLISH (Step 3) ---- */
/* 1. Distinct green/teal Download app pill — obvious until installed, never competing with --blaze */
.one-screen #appPill{background:var(--green);color:#ffffff;border:1px solid transparent;font-size:var(--t-xs);font-weight:650;padding:5px var(--s-3);text-decoration:none}
.one-screen.dark #appPill{color:var(--paper)}
.one-screen #appPill:hover{filter:brightness(1.06)}

/* 2. Neutral Review | Ideas segmented control and refined ★ Lead badge (never filled --blaze) */
.one-screen .ask-modes{background:var(--side);border:1px solid var(--line);padding:2px;gap:2px}
.one-screen .ask-modes .btn{padding:4px var(--s-4);font-size:var(--t-xs);font-weight:600;color:var(--muted);background:transparent;border-color:transparent}
.one-screen .ask-modes .btn[aria-pressed="true"]{background:var(--card);color:var(--ink);border-color:var(--line);box-shadow:var(--sh-1)}
.one-screen .chair-crown{background:rgb(var(--glow) / .12);color:var(--accent);border:1px solid rgb(var(--glow) / .42);padding:1px var(--s-2);font-weight:650}

/* 3. Dynamic single strong --blaze button:
      - Empty box: Lead suggestion (#workStart .btn.primary) is --blaze; disabled Ask buttons are neutral.
      - Once someone types: enabled Ask button is --blaze; #workStart .btn.primary demotes to secondary. */
.one-screen .ask-pair .btn.primary:disabled{background:var(--side);color:var(--muted);border-color:var(--line);opacity:.72}
.one-screen #viewStart:has(.ask-pair .btn.primary:not(:disabled)) #workStart .btn.primary{background:var(--side);color:var(--ink);border-color:var(--line)}
.one-screen #viewStart:has(.ask-pair .btn.primary:not(:disabled)) #workStart .btn.primary:hover{border-color:var(--accent)}
.one-screen #mobIdeaBtn{background:var(--card);color:var(--ink);border:1px solid var(--line)}
.one-screen #railToggleBtn b{background:rgb(var(--glow) / .14);color:var(--accent);border:1px solid rgb(var(--glow) / .4)}

/* 4. Remove duplicate "Pay per question" pill on cards that already show Plan/API/Credits; keep Sign in ↗ */
.one-screen .chair-billing:not(.signin){display:none}
.one-screen .chair-billing.signin{font-size:var(--t-xs);padding:2px var(--s-2)}

/* 5. Keep every vacancy reachable. Only the first needs the full label. */
.one-screen #vacantChairs:not([hidden]){display:flex;justify-content:center;margin:var(--s-2) auto 0}
.one-screen #vacantChairs .table-slot{flex:0 0 auto}
.one-screen #vacantChairs .table-slot:not(:first-child) .vacant{padding:0;min-width:36px;min-height:36px;justify-content:center;color:var(--ink)}
.one-screen #vacantChairs .table-slot:not(:first-child) .vacant span:not(.add),
.one-screen #vacantChairs .vacant b,
.one-screen #vacantChairs .vacant br{display:none}
.one-screen #vacantChairs .vacant{width:auto;min-height:36px;padding:0 var(--s-4);gap:var(--s-2);align-items:center;border-radius:var(--r-pill);border:1px dashed var(--line);background:transparent;color:var(--muted);font-size:var(--t-xs);font-weight:600}
.one-screen #vacantChairs .vacant:is(:hover,:focus-visible){background:var(--card);border-color:var(--accent);color:var(--ink)}
.one-screen #vacantChairs .add{width:20px;height:20px;line-height:18px;font-size:var(--t-sm);border-color:var(--line)}

/* 6. Resting form of Convergence: crisp connector lines from seated members to the question box */
@container(min-width:681px){
.one-screen #councilTableStage:not([data-count="1"]) .table-center-surface::after{
  content:'';position:absolute;inset:-14px;pointer-events:none;
  background:
    linear-gradient(rgb(var(--glow) / .55),rgb(var(--glow) / .55)) top center / 1.5px 12px,
    linear-gradient(rgb(var(--glow) / .45),rgb(var(--glow) / .45)) left center / 12px 1.5px,
    linear-gradient(rgb(var(--glow) / .45),rgb(var(--glow) / .45)) right center / 12px 1.5px;
  background-repeat:no-repeat;
}
.one-screen #councilTableStage:is([data-count="4"],[data-count="5"],[data-count="6"],[data-count="7"]) .table-center-surface::after{
  background:
    linear-gradient(rgb(var(--glow) / .55),rgb(var(--glow) / .55)) top center / 1.5px 12px,
    linear-gradient(rgb(var(--glow) / .45),rgb(var(--glow) / .45)) bottom center / 1.5px 12px,
    linear-gradient(rgb(var(--glow) / .45),rgb(var(--glow) / .45)) left center / 12px 1.5px,
    linear-gradient(rgb(var(--glow) / .45),rgb(var(--glow) / .45)) right center / 12px 1.5px;
  background-repeat:no-repeat;
}
}

/* 7. Centered brand + ethos lockup in header bar between workspace selector and Download app */
.one-screen header.topbar > .header-brand{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:0 var(--s-2)}
.one-screen header.topbar > .header-brand .rail-brand{margin:0;padding:0;gap:6px;font-size:var(--t-md);line-height:1.15}
.one-screen header.topbar > .header-brand .rail-brand svg{width:20px;height:18px}
.one-screen header.topbar > .header-brand .motto{margin:0;text-align:center;font-size:var(--t-xs);font-weight:500;color:var(--muted);line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.one-screen .mode-row{justify-content:center}
@media (max-width:1120px){
.one-screen header.topbar{flex-wrap:wrap}
.one-screen header.topbar > .header-brand{flex:1 1 100%;order:3;padding:2px 0 0}
.one-screen header.topbar > .header-brand .rail-brand span{display:inline}
}

/* 8. Clean one-screen fit at 1396x663, 1280x608 and compact single-row mobile header at 375x740 */
.one-screen #viewStart:not(.chatting) #councilTableStage{gap:var(--s-3)}
.one-screen #viewStart:not(.chatting) .table-chair.occupied{min-height:112px;padding:var(--s-2) var(--s-3);gap:3px}
.one-screen #viewStart:not(.chatting) .chair-fuel{margin-top:2px;gap:2px}
.one-screen .check-who{list-style:none;margin:0;padding:0;display:grid;gap:var(--s-1)}
.one-screen .check-who li{display:flex;flex-wrap:wrap;gap:2px var(--s-3);justify-content:space-between;align-items:baseline;padding:var(--s-2) var(--s-3);border:1px solid var(--line);border-radius:var(--r-sm);font-size:var(--t-sm)}
.one-screen .check-who span{color:var(--muted)}
.one-screen :is(#phoneMenuBtn,#headerProject){display:none}
/* The switch beside it already says so */
.one-screen #generalPill{display:none!important}
@media (max-width:640px){
.one-screen header.topbar{flex-wrap:nowrap;padding:6px var(--s-2);gap:var(--s-1)}
.one-screen header.topbar .top-left{flex:none;gap:0}
.one-screen header.topbar > .header-brand{flex:1 1 0;order:0;padding:0}
.one-screen header.topbar > .header-brand .rail-brand{max-width:100%}
.one-screen #headerProject{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--t-xs);font-weight:500;color:var(--muted)}
.one-screen #headerProject:not(:empty)::before{content:'· '}
.one-screen:not(.picking) #phoneMenuBtn{display:inline-flex;flex:none;width:36px;height:32px;border-color:var(--line);background:var(--card);color:var(--ink)}
.one-screen header.topbar:has(:is(#healthTogglePill:is(.alert,.warn),#activityBadge:not(.hidden))) #phoneMenuBtn::before{content:'';position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:50%;background:var(--blaze)}
.one-screen header.topbar .top-right{display:none;position:absolute;top:calc(100% + 6px);left:var(--s-2);right:var(--s-2);z-index:40;flex-wrap:wrap;gap:var(--s-2);padding:var(--s-3);background:var(--card);border:1px solid var(--line);border-radius:var(--r-md);box-shadow:var(--sh-2)}
.one-screen:not(.picking) header.topbar:is(.menu-open,:has(#prefsMenu:not(.hidden))) .top-right{display:flex}
.one-screen .top-right>:is(.segmented,#repoSelectorWrap,#appPill){flex:1 1 100%;margin:0;justify-content:center;text-align:center}
.one-screen .top-right .segmented .seg-btn{flex:1}
.one-screen .top-right :is(#repoSelect,#customRepoInput){flex:1;max-width:none!important;height:36px}
.one-screen .top-right>:is(.icon-btn,.prefs-wrap){flex:1 1 calc(50% - var(--s-2))}
.one-screen .top-right .icon-btn:not(.hidden){display:flex;width:100%;height:38px;padding:0 var(--s-3);gap:var(--s-2);justify-content:flex-start;border-color:var(--line);color:var(--ink);font-size:var(--t-sm)}
.one-screen .top-right .icon-btn[data-tip]::after{position:static;visibility:visible;opacity:1;width:auto;padding:0;background:none;color:inherit;font-size:inherit;font-weight:500;box-shadow:none;transform:none;white-space:nowrap}
.one-screen .top-right .icon-btn[data-word]::after{content:attr(data-word)}
.one-screen .top-right:has(#prefsMenu:not(.hidden)){padding:0;border:0;background:none;box-shadow:none}
.one-screen .top-right:has(#prefsMenu:not(.hidden))>:not(.prefs-wrap),.one-screen .prefs-wrap:has(#prefsMenu:not(.hidden))>#prefsBtn{display:none!important}
.one-screen .top-right .prefs-menu{position:static;width:100%}
.one-screen .table-chair.occupied{min-width:136px;width:auto;padding:var(--s-2)}
.one-screen .chair-name{max-width:none;gap:4px}
.one-screen .chair-pay{padding:0 5px;flex-shrink:0}
}
@media (prefers-reduced-motion:reduce){
.one-screen *{animation:none!important;transition-duration:.01ms!important}
}

/* ---- ANSWER SCREEN POLISH (Step 4: Findings 1 & 3) ---- */
/* Flatten nested card-inside-card so headline, reason, and Yes button fit on Page 1 at all 3 sizes including 375x740 */
.one-screen #viewReview .verdict-card{padding:var(--s-3) var(--s-4)}
.one-screen #viewReview .certainty-hero{padding:0;background:transparent;border:0;margin-bottom:var(--s-2)}
.one-screen #viewReview #reviewQuestion{margin-bottom:var(--s-2)}
.one-screen #viewReview .verdict-title{font-size:var(--t-lg);line-height:1.25;margin:var(--s-1) 0 var(--s-2)}
.one-screen #viewReview .certainty-reason{margin:0 0 var(--s-2);font-size:var(--t-base);line-height:1.45}
.one-screen #viewReview .guided-auth-row{margin:var(--s-2) 0 var(--s-3);gap:var(--s-2)}
.one-screen #viewReview .guided-plan-box{margin:var(--s-2) 0;padding:var(--s-2) var(--s-3);gap:var(--s-1)}
.one-screen #viewReview .guided-plan-steps{margin:2px 0;padding-left:18px;font-size:var(--t-sm);line-height:1.4}
.one-screen #viewReview .vibe-row{gap:var(--s-2);margin-top:var(--s-2)}
.one-screen #viewReview .vibe-btn{border-radius:var(--r-sm);font-size:var(--t-xs);padding:4px var(--s-3)}
@media (max-width:640px){
.one-screen #viewReview .verdict-card{padding:var(--s-2) var(--s-3)}
.one-screen #viewReview .verdict-title{font-size:var(--t-md)}
.one-screen #viewReview .certainty-reason{font-size:var(--t-sm)}
}

/* ---- MEMBERS & SEATS, WAITING, ERROR, TOUR, AND OTHER SCREENS (Step 4: Findings 11 & 14) ---- */
/* Finding 11: occupied seats 1..N in clean order before vacant slots, with wide unclipped model selects */
.one-screen #seatList{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))!important;gap:var(--s-3)!important;align-items:stretch}
.one-screen .paged #seatList{display:block!important}
.one-screen .paged #seatList :is(.seat-map-center,.seat-card){width:100%!important;margin-bottom:var(--s-2)}
.one-screen #seatList .seat-map-center{grid-column:1 / -1!important;grid-area:auto!important;padding:var(--s-2) var(--s-3);border-radius:var(--r-md)}
.one-screen #seatList .seat-card{grid-area:auto!important;width:auto!important;min-width:0}
.one-screen #seatList .seat-card select{width:100%;font-size:var(--t-xs)}
.one-screen #seatList .seat-card-sub{grid-template-columns:1fr;gap:var(--s-1)}

/* Finding 14: Waiting chamber, late-review/error notice, and tour 12px floor & single strong CTA */
.one-screen :is(.chamber-row,.chamber-status,.chamber-elapsed,.chamber-live-note,.tour-example>span,.prefs-row,.prefs-row .btn){font-size:var(--t-xs)!important}
.one-screen #viewStart:has(#chamberCard:not(.hidden)) #workStart .btn.primary,
.one-screen:has(#lateReviewNotice:not(.hidden)) #workStart .btn.primary{background:var(--side);color:var(--ink);border-color:var(--line)}
.one-screen dialog.tour .tour-card{border-radius:var(--r-lg);box-shadow:var(--sh-2)}

/* ---- TRIANGLE FRONT PAGE (Lead apex -> Lead box -> Council box flanked by members) ---- */
.one-screen #viewStart:not(.chatting) .mode-row{margin-bottom:var(--s-3)}
.one-screen #viewStart:not(.chatting) #leadRow{flex-direction:column;align-items:center;gap:10px}
.one-screen #viewStart:not(.chatting) #leadRow .table-slot{display:flex;justify-content:center}
.one-screen #viewStart:not(.chatting) #leadRow .table-chair.occupied{position:relative;display:grid;grid-template-columns:auto auto auto;grid-template-rows:auto auto;align-items:center;column-gap:var(--s-3);row-gap:1px;width:auto;min-width:260px;max-width:460px;min-height:0;height:auto;padding:7px var(--s-4);text-align:left;margin-top:22px}
.one-screen #viewStart:not(.chatting) #leadRow .table-chair.occupied .chair-crown{position:absolute;top:-24px;left:50%;transform:translateX(-50%);margin:0}
.one-screen #viewStart:not(.chatting) #leadRow .table-chair.occupied .chair-mascot{grid-column:1;grid-row:1 / span 2;width:30px;height:30px}
.one-screen #viewStart:not(.chatting) #leadRow .table-chair.occupied .chair-name{grid-column:2;grid-row:1;justify-content:flex-start;max-width:none}
.one-screen #viewStart:not(.chatting) #leadRow .table-chair.occupied .chair-model{grid-column:2;grid-row:2;text-align:left}
.one-screen #viewStart:not(.chatting) #leadRow .table-chair.occupied .chair-status{grid-column:3;grid-row:1;margin:0;text-align:right}
.one-screen #viewStart:not(.chatting) #leadRow .table-chair.occupied :is(.chair-fuel,.chair-billing){grid-column:3;grid-row:2;margin:0;text-align:right}
.one-screen #viewStart:not(.chatting) #leadRow .work-start{width:100%;flex:none;padding:var(--s-2) var(--s-4)}
.one-screen #viewStart:not(.chatting) #leadRow .work-start::before{left:50%;top:-6px;border-width:1px 0 0 1px;transform:translateX(-50%) rotate(45deg)}
.one-screen #viewStart:not(.chatting) #councilTableStage{gap:10px}
@media (max-width:640px){
.one-screen #viewStart:not(.chatting) #leadRow .table-chair.occupied{min-width:0;max-width:100%;padding:6px var(--s-3);column-gap:var(--s-2)}
}

/* ---- IDEA PATH ONE-SCREEN PAGE (Step 3) ---- */
.one-screen :is(#viewIdea,#viewChanges,#viewSession){max-width:860px;width:100%;margin:0 auto;padding:var(--s-3) var(--s-4);gap:var(--s-3)}
.one-screen .idea-page-top{display:flex;align-items:center;justify-content:space-between;gap:var(--s-2)}
.one-screen .idea-stage-strip{display:flex;flex-wrap:wrap;align-items:center;gap:var(--s-2)}
.one-screen .idea-stage-node{padding:3px var(--s-3);border-radius:var(--r-pill);border:1px solid var(--line);font-size:var(--t-xs);color:var(--muted)}
.one-screen .idea-stage-node.done{border-color:var(--green);color:var(--ink)}
.one-screen .idea-stage-node.active{border-color:var(--blaze);background:rgb(var(--glow) / .14);color:var(--ink);font-weight:650}
.one-screen :is(#viewIdea,#viewChanges,#viewSession)>.idea-page-body{display:block;flex:1 1 0;min-height:0}
.one-screen .fix-ticked{margin-left:var(--s-2);text-transform:none;letter-spacing:0}
.one-screen .finding-act-btn.fix-now:not(:disabled){border-color:rgb(var(--glow) / .6);font-weight:650}
.one-screen .change-title{margin:0;font-size:var(--t-md);font-weight:650;line-height:1.4}
.one-screen .change-file{margin-bottom:var(--s-4)}
.one-screen .change-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px var(--s-3);margin-bottom:var(--s-2);break-after:avoid}
.one-screen .change-head small{color:var(--muted)}
.one-screen .change-line{padding:2px var(--s-2);border-left:3px solid transparent;font:12.5px/1.5 ui-monospace,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--muted)}
.one-screen .change-line.added{border-color:var(--green);color:var(--ink);background:color-mix(in srgb,var(--green) 11%,transparent)}
.one-screen .change-line.removed{border-color:var(--rose);color:var(--ink);background:color-mix(in srgb,var(--rose) 11%,transparent)}
.one-screen :is(.mini-head,.sides-topic){break-after:avoid}
/* The label above already says what this follows up on */
.one-screen #viewStart.chatting #priorContext{display:none}
@media (max-width:640px){.one-screen #viewStart.fit-5 #priorContext{display:none}}
.one-screen .side-ask{margin-top:6px;padding:3px 8px;font-size:12px}
.one-screen #reviewDoFirst.long{font-size:15px;line-height:1.4}
.one-screen .talk-who{margin-top:3px;font-weight:500!important;color:var(--muted)!important}
@media (max-width:500px){.one-screen #reviewDoFirst.long{font-size:14px;line-height:1.35}}
.one-screen .idea-foot{display:flex;flex-direction:column;gap:var(--s-2);padding-top:var(--s-3);border-top:1px solid var(--line)}
.one-screen .idea-section{-webkit-box-decoration-break:clone;box-decoration-break:clone;margin-bottom:var(--s-3);padding:var(--s-3) var(--s-4);border:1px solid var(--line);border-radius:var(--r-md);background:var(--card);display:flex;flex-direction:column;gap:var(--s-1)}
.one-screen .idea-kicker{font-size:var(--t-xs);font-weight:650;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.one-screen .idea-first-words{margin:0;font-size:var(--t-md);font-weight:600;line-height:1.4}
.one-screen .idea-hist-list{margin:0;padding-left:18px;font-size:var(--t-sm);line-height:1.45;display:flex;flex-direction:column;gap:3px}
.one-screen .idea-links,.one-screen .idea-actions{display:flex;flex-wrap:wrap;align-items:center;gap:var(--s-2)}
`;
