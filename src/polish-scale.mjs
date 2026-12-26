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
.one-screen :is(.sub,.rail-section,.chair-crown,.chair-name,.chair-model,.chair-pay,.chair-status,.chair-fuel,.chair-fuel-lbl,.fuel-row,.work-item small,.needed-row small,.needed-group h3 small,.talk-by,.talk-next small,.talk-council small,.telemetry-strip,.telemetry-pill,.exec-rec-badge,.exec-rec-reason,.exec-rec-supervision,.rail-chronicle-count,#railToggleBtn b,.kbd,kbd,.footer){font-size:var(--t-xs)}
.one-screen :is(.chair-name,.work-item span,.rail-btn,#railToggleBtn,.btn){font-size:var(--t-sm)}
.one-screen :is(#northStar,#leadTalk,.talk-turn,.needed-row>span){font-size:var(--t-base)}
.one-screen :is(.motto,.rail-brand,.lead-note h2){font-size:var(--t-md)}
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
.one-screen #composerCard{animation:none!important}
.one-screen .table-chair.seated-idle .m-eye{animation:mascotBlink 11s ease-in-out infinite;animation-delay:var(--blink-delay,2s)}
.one-screen .table-chair.speaking .chair-mascot{animation:mascotBreathe 2.2s var(--ease) infinite}
.one-screen .table-chair.speaking .m-arm-l{animation:mascotTypeL 1.6s var(--ease) infinite}
.one-screen .table-chair.speaking .m-arm-r{animation:mascotTypeR 1.6s var(--ease) infinite .2s}
/* Remove decorative ambient glows at rest */
.one-screen .table-chair.orchestrator-chair{box-shadow:var(--sh-1)}
.one-screen .table-center-surface::before{box-shadow:none;border-color:transparent}
@media (prefers-reduced-motion:reduce){
.one-screen *{animation:none!important;transition-duration:.01ms!important}
}
`;
