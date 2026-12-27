/** Floating controls for the classic table. Scope to the desk, leaving host cards and sky skins alone. */
export const FLOATING_DESK_CSS = `
.one-screen[data-style="dark"]{
  --island:rgb(25 31 46 / .73);--lip:#f3faff26;--gleam:#fff2;
  --pool-a:#45538b80;--pool-b:#20636466;--pool-c:#583d7666;--pool-floor:#0c111b;
  --island-near:rgb(47 58 84 / .82);--desk-pane:rgb(23 30 46 / .76);--active-pane:rgb(198 218 255 / .16);
  --lift-shadow:0 2px 4px #03061336,0 10px 26px #03071340;
}
.one-screen[data-style="light"]{
  --island:rgb(255 255 255 / .58);--lip:#ffffffdf;--gleam:#ffffffb0;
  --pool-a:#a9bef0aa;--pool-b:#89d8d67a;--pool-c:#d9b5ee70;--pool-floor:#e9eff8;
  --island-near:rgb(255 255 255 / .9);--desk-pane:rgb(255 255 255 / .74);--active-pane:#ffffffcc;
  --lift-shadow:0 1px 3px #23375b17,0 9px 25px #3846721a;
}
@D,@D:has(#viewStart.orbs:not(.hidden)){
  background:
    radial-gradient(ellipse 59% 90% at 12% -16%,var(--pool-a),transparent 88%),
    radial-gradient(ellipse 48% 78% at 95% 30%,var(--pool-b),transparent 90%),
    radial-gradient(ellipse 56% 72% at 28% 104%,var(--pool-c),transparent 92%),
    var(--pool-floor)
}
@D header.topbar{
  background:transparent;border-color:transparent;box-shadow:none;backdrop-filter:none
}
@D #navTabs,
@D header.topbar :is(#railToggleBtn,.segmented,#repoSelect,#modeBadge,#healthTogglePill:not(.warn,.alert)),
@D #viewStart.orbs #councilTableStage :is(.mode-row .ask-modes,.table-center-surface > .segmented),
@D #viewStart.orbs #orbsBench .bench-ai:not(.more),
@D #viewStart.orbs #composerCard :is(#askLeadBtn:not(.primary),#copyPrompt:disabled,#attachDiffBtn,.depth-trigger),
@D #viewStart.orbs #contextMenu,
@D .preview-dock{
  background:linear-gradient(160deg,var(--pane),transparent 60%),var(--island);
  border:1px solid var(--lip);border-radius:999px;
  backdrop-filter:blur(18px) saturate(145%);
  box-shadow:inset 0 1px 0 var(--gleam),0 0 0 1px rgb(var(--shade) / .06),var(--lift-shadow)
}
@D #viewStart.orbs #composerCard #contextMenu{border-radius:20px;background-color:color-mix(in srgb,var(--card) 78%,transparent)}
@D header.topbar .seg-btn,
@D #viewStart.orbs #orbsBench .bench-ai{border-radius:999px}
@D #viewStart.orbs #orbsBench .bench-ai:not(.more){padding-inline:9px 13px;gap:7px}
@D #viewStart.orbs #orbsBench .bench-ai:hover{border-color:var(--accent)}
@D #viewStart.orbs #councilTableStage .ask-modes .btn[aria-pressed="true"],
@D .segmented .seg-btn.active,
@D #navTabs .nav-tab.active{
  background:var(--active-pane);color:var(--ink);border-color:transparent;
  box-shadow:0 2px 6px rgb(var(--shade) / .12),inset 0 1px var(--lip)
}
@D #viewStart.orbs #councilTableStage .table-center-surface{
  border-color:color-mix(in srgb,var(--rim-key) 60%,transparent);
  box-shadow:0 5px 9px -4px rgb(var(--shade) / .17),0 25px 55px -18px rgb(var(--shade) / var(--lift)),
    inset 0 2px 1px var(--edge-flash),inset 0 -4px 9px var(--rim-cut)
}
@D #viewStart.orbs #councilTableStage #composerCard:not(.hidden){
  background:linear-gradient(150deg,var(--pane),transparent 48%),var(--desk-pane);
  backdrop-filter:blur(22px) saturate(125%);border-color:var(--lip);
  box-shadow:inset 0 1px var(--gleam),0 2px 5px rgb(var(--shade) / .14),0 0 0 1px var(--rim-cut)
}
@D #viewStart.orbs #councilTableStage #composerCard:focus-within{border-color:var(--accent)}
@D #viewStart.orbs #councilTableStage .on-rim .occupied .chair-fuel .fuel-row{
  border-radius:12px;background:linear-gradient(130deg,color-mix(in srgb,var(--charge) 9%,transparent),transparent),var(--island);
  border-color:var(--lip);box-shadow:inset 0 1px var(--gleam),0 3px 9px rgb(var(--shade) / .08)
}
@D #memberPulseGrid .pulse-card:not(.cooldown,.warn),@D #viewStart #advancedPanel[open] .seat-card{
  background:var(--island);border:1px solid var(--lip);border-radius:18px;box-shadow:inset 0 1px var(--gleam),var(--lift-shadow)
}
/* Under the pointer the glass gets lighter and stays where it is */
@media (hover:hover){
  @D :is(#orbsBench .bench-ai,#modeBadge,#healthTogglePill,#railToggleBtn,.pulse-card,#askLeadBtn,#attachDiffBtn,.depth-trigger):not(:disabled):hover{--island:var(--island-near)}
}
@media (prefers-reduced-motion:no-preference) and (hover:hover) {
  @D:not(.calm-mode) :is(#orbsBench .bench-ai,#modeBadge,#healthTogglePill,#railToggleBtn,.seg-btn,.ask-modes .btn,.pulse-card,#composerCard .btn,#composerCard .depth-trigger){
    transition:scale var(--touch-ms) var(--touch-ease),background-color .1s,border-color .1s
  }
  @D:not(.calm-mode) :is(#orbsBench .bench-ai,#modeBadge,#healthTogglePill,#railToggleBtn,.seg-btn,.ask-modes .btn,.pulse-card,#composerCard .btn):not(:disabled):active{scale:.97}
}
@media (prefers-reduced-transparency:reduce){
  @D{--island:var(--card);--island-near:var(--soft);--desk-pane:var(--card)}
}
`.replaceAll('@D','.one-screen:is([data-style="light"],[data-style="dark"])');
