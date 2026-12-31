import { GLIDE_HTML, PEEK_HTML } from './glide-page.mjs';
import { JOURNEY_HTML } from './journey-page.mjs';
import { DEMO_HTML } from './folder-demo.mjs';
import { DOING_HTML } from './doing-page.mjs';
import { TREE_HTML } from './tree-page.mjs';

/**
 * The main screen of the app: every member on the left, a thread from each of them, and the one place where the threads meet.
 * That place is the next step. Council's line, "One invocation. Multiple minds. One direction.", is what the picture shows.
 *
 * What the threads say:
 * - at rest each has the color of its AI, and a dashed one runs to a free place;
 * - while members work, a light runs along the thread of whoever has not answered yet;
 * - with the answers in, every thread keeps the color of its member and runs to the stage that member is at (journey-page.mjs). A
 *   knot on it says that it differs on a point, and one that stops short of the step would do something else;
 * - in a chat with the Lead only the Lead has a thread, because nobody else is asked.
 *
 * It holds no logic of its own. The question box, the chat, the answer and what is behind it are the ones that were there; they
 * stand here now, and the buttons press the same things. String.raw: no backticks or dollar-braces.
 */
export const FLOW_HTML = `
    <section id="flow" aria-label="Council">
      <div id="flowStage">
        ${GLIDE_HTML}
        <svg id="flowLines" aria-hidden="true"></svg>
        <div id="flowSeats" role="group" aria-label="Members"></div>
        <div id="flowGap" aria-hidden="true"></div>
        ${JOURNEY_HTML}
        <button type="button" id="flowFork" hidden></button>
        ${DOING_HTML}
        <div id="flowSay">
          <div id="flowTop"></div>
          ${TREE_HTML}
          <h1 id="flowHead" tabindex="-1"></h1>
          <textarea id="flowTweak" aria-label="The decision, in your words" rows="3" maxlength="2000" hidden></textarea>
          <p id="flowSub" role="status"></p>
          <div id="flowBands" role="group" aria-label="What the members found"></div>
          <div id="flowPane" role="region" aria-label="What is behind it" tabindex="0"></div>
          ${DEMO_HTML}
          <div id="flowBox"></div>
          <div id="flowDo"></div>
          <div id="flowDetails" role="region" aria-label="Details" tabindex="0"></div>
          ${PEEK_HTML}
          <div id="flowFoot"><button id="flowLast" type="button" hidden></button></div>
        </div>
      </div>
    </section>
`;

/** Council's sign: three strands that become one. The light runs along them now and then, toward the point. */
export function strandsSvg(light = true) {
  const ways = ['M2 6C18 6 12 18 30 18', 'M2 18H30', 'M2 30C18 30 12 18 30 18'];
  const lines = ways.map((d, i) => `<path class="strand" style="stroke:var(--strand-${i + 1})" d="${d}"/>`).join('');
  const shine = light ? ways.map((d) => `<path class="strand-light" pathLength="100" d="${d}"/>`).join('') : '';
  return `<svg class="strands" viewBox="0 0 36 36" fill="none" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">${lines}${shine}<circle class="strand-end" cx="30" cy="18" r="4"/></svg>`;
}
/** The same sign as the icon of the app: on its own ground, because it stands on any desktop. */
export const appIcon = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="27" fill="#101317"/><g transform="translate(24 24) scale(2)" fill="none" stroke-width="3" stroke-linecap="round">${[['M2 6C18 6 12 18 30 18', '#e98a63'], ['M2 18H30', '#2fb58d'], ['M2 30C18 30 12 18 30 18', '#8f8cf5']].map(([d, color]) => `<path d="${d}" stroke="${color}"/>`).join('')}<circle cx="30" cy="18" r="4.6" fill="#f5f2ea"/></g></svg>`;
/** Also needed by the opening screen, which is drawn before the page and its styles are there. */
export const STRANDS_CSS = String.raw`
.strands{--strand-1:#e98a63;--strand-2:#2fb58d;--strand-3:#8f8cf5;overflow:visible}
.strand-end{fill:currentColor}
.strand-light{stroke:#fff;stroke-width:2.4;stroke-dasharray:9 191;stroke-dashoffset:9;opacity:0;animation:strandLight 7s cubic-bezier(.45,.05,.4,1) infinite}
@keyframes strandLight{0%{stroke-dashoffset:9;opacity:0}5%{opacity:.75}24%{opacity:.75}30%,100%{stroke-dashoffset:-91;opacity:0}}
@media (prefers-reduced-motion:reduce){.strand-light{display:none}}
`;

export const FLOW_CSS = String.raw`
${STRANDS_CSS}
/* The colors of the AIs, for threads and signatures */
.one-screen{--ai-claude:#d07a52;--ai-codex:#0f8f6e;--ai-gemini:#6a66d9;--ai-grok:#71801c;--ai-openrouter:#c2528a;--ai-cursor:#12899a;--ai-other:#6b7a90;--serif:Georgia,"Times New Roman",serif}
.one-screen.dark{--ai-claude:#f0a17e;--ai-codex:#5fcaa8;--ai-gemini:#aaa7ff;--ai-grok:#cbdc78;--ai-openrouter:#f29ac4;--ai-cursor:#6fd6e2;--ai-other:#adb8c8}
.one-screen #flow{display:none}
body.one-screen.flow-on main.workspace>#viewStart{display:none!important}
body.one-screen.flow-on #mobileActionDock{display:none}
body.one-screen.flow-on .footer{position:relative;box-sizing:border-box;height:10px;padding-block:0;border:0;background:none;backdrop-filter:none} /* a message comes and goes without moving the page */
body.one-screen.flow-on .footer>div{display:none!important} /* the keys are under the question mark in the menu */
body.one-screen .footer .toast{color:var(--muted);font-family:inherit;font-size:12.5px}
body.one-screen.flow-on .footer .toast{position:absolute;left:18px;bottom:8px;max-width:calc(50vw - 120px);line-height:18px}
body.one-screen.flow-on:has(#flowBands.opens) .footer .toast{visibility:hidden} /* an open band needs that room */
body.one-screen.flow-on.went-wrong:has(#flowBands.opens) .footer .toast{visibility:visible;padding:6px 12px;border-radius:10px;background:var(--card);color:var(--ink);pointer-events:none}
@media (max-width:480px){body.one-screen:has(#flow) header.topbar{padding-bottom:7px}}
@media (max-width:600px){body.one-screen.went-wrong .footer{display:flex;position:fixed;inset:auto 10px 10px;z-index:30;padding:10px 14px;border:1px solid var(--line);border-radius:12px;background:var(--card);pointer-events:none}body.one-screen.went-wrong .footer>:not(.toast){display:none!important}body.one-screen.went-wrong .footer .toast{margin:0;color:var(--ink);white-space:normal}}
/* Quiet words are still words to read: closer to the color of the text than on the pages around it */
body.one-screen{--quiet:var(--muted)}
.one-screen #flow{--muted:color-mix(in srgb,var(--ink) 50%,var(--quiet))}
body.one-screen.flow-on main.workspace>#flow{display:flex;flex:1 1 0;min-height:0;color:var(--ink)}
#flowStage{position:relative;isolation:isolate;display:grid;left:-17px;--words:min(654px,52%);--names:1.7fr;--rest:2.7fr;grid-template-columns:minmax(0,var(--names)) minmax(0,1fr) var(--words) minmax(0,var(--rest));grid-template-rows:minmax(0,1fr);align-items:center;box-sizing:border-box;width:min(1320px,97%);height:100%;margin:0 auto;padding:10px 0 14px} /* the question box stands in the middle of the window, on every page. 17 is half of the room for the point left of it */
#flowStage::before{content:'';position:absolute;inset:4% 46% 4% 4%;z-index:-1;background:radial-gradient(color-mix(in srgb,var(--ink) 46%,transparent) .7px,transparent 1px) 0 0/16px 16px;opacity:.2;mask-image:radial-gradient(ellipse 50% 50%,#000 20%,transparent)}
#flowLines{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.calm-mode #flow *{transition:none!important}

/* Members: name, exact model and signature, the thread starts at the signature */
#flowSeats{display:grid;grid-template-rows:repeat(var(--rows,1),var(--pitch,76px));align-content:center;min-width:0;height:100%}
#flow:not(.tall) .flow-seat{grid-row:var(--at);align-self:center}
#flow.tall .flow-seat{order:var(--at)}
/* In a row the empty place keeps the Lead in the middle too */
#flow.tall #flowSeats[data-gap="start"]::before,#flow.tall #flowSeats[data-gap="end"]::after{content:'';flex:1 1 0;order:99;max-width:112px}
#flow.tall #flowSeats::before{order:0!important}
.flow-seat{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:0 13px;box-sizing:border-box;width:100%;height:var(--pitch,76px);padding:0;border:0;border-radius:16px;background:none;color:var(--ink);text-align:right;transition:opacity .3s}
.flow-who{min-width:0}
.flow-out{display:none;vertical-align:middle;width:20px;height:20px;margin:-2px 5px -1px 0;border-radius:50%;color:var(--muted);font:400 16px/18px sans-serif;text-align:center}
@media (hover:hover){.flow-seat:is(:hover,:focus-visible) .flow-out{display:inline-block}.flow-out:hover{background:color-mix(in srgb,var(--rose) 22%,transparent);color:var(--rose)}}
#flow.tall .flow-out{position:absolute;z-index:2;right:calc(50% - 38px);top:20px;margin:0;background:var(--card)}
.flow-seat.free.undo{color:var(--accent);--tone:var(--accent)}
.flow-seat.free.undo .flow-who b{display:block;font-weight:600}
.flow-seat.free.undo:not(.soon) .flow-sign::after{content:'↶'}
.flow-who>*{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.flow-name{font-size:16px;font-weight:650;line-height:22px;letter-spacing:-.01em}
.flow-name i{margin-right:7px;color:var(--muted);font-size:12px;font-style:normal;font-weight:500;letter-spacing:0}
.flow-name em{margin-left:6px;padding:0 5px;border:1px solid var(--line);border-radius:6px;color:var(--muted);font-size:10.5px;font-style:normal;font-weight:600;letter-spacing:0}
#flow:not(.tall,.brief) .flow-name:has(i) .about .word{display:none} /* next to "Lead" there is no room for both */
.flow-left{margin-left:8px;color:var(--muted);font-size:13px;font-weight:600;letter-spacing:0;font-variant-numeric:tabular-nums}
#flow:not([data-mode="answer"],[data-mode="behind"]) .flow-left.warn{color:var(--amber)}
#flow:not([data-mode="answer"],[data-mode="behind"]) .flow-left.low{color:var(--spent,var(--rose))}
/* Each AI stands on the page once. Where the members can be seen, what is left stands at them, and the row in the header is not needed */
.one-screen.flow-on:has(#flow .flow-seat[data-seat]) #planRow{display:none}
.one-screen.flow-on:has(#flow .flow-seat[data-seat]) header.topbar>#planRow~:is(#panelSize,#phoneMenuBtn:not(#panelSize~*)){margin-left:auto}
.flow-model{color:var(--muted);font-size:14px;font-weight:450;line-height:19px}
/* Once an ask is under way, a model that is not confirmed is said when somebody points at the member. An exact one always stands there */
#flow:is([data-mode="answer"],[data-mode="behind"],[data-mode="work"]) .flow-model[data-unsure]{display:none}
.one-screen:has(#flow:is(.tall,[data-mode="answer"],[data-mode="behind"],[data-mode="work"])) header.topbar>.header-brand .motto{position:absolute;visibility:hidden} /* the front page has it */
#flow:not(.tall) .flow-model{line-height:17px;white-space:normal;text-wrap:balance} /* the exact model is never cut */
@media (max-width:1440px){#flow:not(.tall) .flow-model{font-size:13px;letter-spacing:-.01em}}
#flow.close #flowStage{--words:48%;--names:2.1fr;--rest:3.1fr;width:98%}
#flow.close .flow-name{white-space:normal}
#flow:is(.close,.led) .flow-name i,#flow:not(.tall,.brief) .flow-name:has(.flow-left) i{display:block;margin:0;line-height:13px} /* what is left of the plan is never cut off */
.flow-is{font-size:12.5px;font-weight:600;line-height:17px;color:var(--muted)}
.flow-is:empty{display:none}
.flow-is.warn{color:var(--amber)}
.flow-is.low{color:var(--rose)}
.flow-sign{position:relative;display:block;width:var(--sign,44px);height:var(--sign,44px);color:var(--tone);line-height:0;transition:transform .24s cubic-bezier(.23,1,.32,1)}
.flow-sign svg{display:block;width:100%;height:100%;overflow:visible}
.flow-sign .sign{box-sizing:border-box;padding:14%}
.flow-sign svg.ring{position:absolute;inset:0;overflow:visible}
.ring circle{stroke:var(--ink);stroke-opacity:.13;stroke-width:1.5}
.ring .fuel{stroke-opacity:.5;stroke-width:2;stroke-linecap:round;transition:stroke-dasharray .8s cubic-bezier(.23,1,.32,1),stroke .4s}
.ring[data-tone="warn"] .fuel{stroke:var(--amber);stroke-opacity:1}
.ring[data-tone="low"] circle{stroke:var(--rose);stroke-opacity:.35}
.ring[data-tone="low"] .fuel{stroke-opacity:1}
.ring .fuel[stroke-dasharray^="0 "]{opacity:0}
.ring{transition:opacity .3s}
/* With the answers in, green, amber and red say who agrees, and nothing else has those colors */
.ring.none,#flow:is([data-mode="answer"],[data-mode="behind"]) .ring{opacity:0}
.flow-sign .alone-mark{top:1px;right:-3px}
.flow-seat[data-state="off"]{opacity:.34}
.flow-seat[data-state="needs"] .flow-sign{color:var(--muted);opacity:.6}
/* Waiting for the person, not for the AI: the brightest place there is, with what to do in words. It breathes three times and then stands still */
.flow-seat[data-state="yours"] .flow-is:not(:empty){justify-self:end;display:block;width:fit-content;margin:3px 0 0 auto;padding:1px 10px;border:1px solid currentColor;border-radius:999px;color:var(--accent)}
.flow-seat[data-state="yours"] .flow-is.low{color:var(--rose)}
.ring[data-tone="do"] .fuel{stroke:var(--accent);stroke-opacity:1}
.flow-seat[data-state="yours"] .ring{animation:flowYours 1.6s ease-in-out 3;transform-origin:center}
@keyframes flowYours{50%{transform:scale(1.16);opacity:.55}}
@media (prefers-reduced-motion:reduce){.flow-seat[data-state="yours"] .ring{animation:none}}
.flow-seat[data-verdict="agrees"]{--verdict:var(--green)}
.flow-seat[data-verdict="partly"]{--verdict:var(--amber)}
.flow-seat[data-verdict="against"]{--verdict:var(--rose)}
.flow-seat[data-verdict] .flow-is{color:var(--verdict,var(--muted))}
/* A sign as well as a color: the green of "agrees" is close to the color of Codex. Never a checkmark: that one is for what was proven */
.flow-seat[data-verdict="agrees"] .flow-is:not(:empty)::before{content:'● ';font-size:.8em;vertical-align:.08em}
.flow-seat[data-verdict="partly"] .flow-is:not(:empty)::before{content:'≈ '}
.flow-seat[data-verdict="against"] .flow-is:not(:empty)::before{content:'✕ '}
.flow-seat[data-state="working"] .flow-sign .sign{animation:flowThink 9s linear infinite}
@keyframes flowThink{to{transform:rotate(360deg)}}
.flow-seat:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.flow-seat[aria-pressed="true"] .flow-name{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
.flow-seat.free{--tone:var(--muted);color:var(--muted);font-size:13.5px;height:min(var(--pitch,76px),62px)}
.flow-seat.free .flow-sign{display:grid;place-items:center}
#flow:not(.tall) .flow-seat.free .flow-sign{grid-column:2} /* in line with the members, also without words */
.flow-seat.free .flow-sign::before{content:'';box-sizing:border-box;width:74%;height:74%;border:1px dashed currentColor;border-radius:50%}
.flow-seat.free.soon{opacity:.75}
.flow-seat.free:not(.soon) .flow-sign::after{content:'+';position:absolute;font-size:19px;font-weight:300;line-height:1}
@media (hover:hover){
.flow-seat:not(:disabled):hover .flow-sign{transform:scale(1.08)}
.flow-seat.free:hover{color:var(--accent);--tone:var(--accent)}
}
.flow-seat.drag-over .flow-sign{border-radius:50%;box-shadow:0 0 0 3px rgb(var(--glow) / .5)}

/* The threads */
.flow-thread[hidden]{display:none}
.flow-thread{color:var(--tone);transition:opacity .24s,color .7s}
.flow-thread path{fill:none;stroke:currentColor;transition:stroke-dasharray .8s cubic-bezier(.23,1,.32,1)}
.flow-thread[data-state="off"]{opacity:0}
.flow-thread[data-state="free"]{color:var(--muted);opacity:.75}
.flow-thread[data-state="silent"]{color:var(--muted);opacity:.35}
.flow-light{opacity:0}
.flow-thread .run{stroke-width:2.6;stroke-linecap:round;stroke-dasharray:11 89;opacity:0;transition:opacity .4s}
.flow-thread[data-state="working"] .run{opacity:1;animation:flowRun 1.9s linear infinite;animation-delay:calc(var(--n)*-.31s)}
@keyframes flowRun{from{stroke-dashoffset:11}to{stroke-dashoffset:-89}}
#flowLines.picks .flow-thread:not(.lit){opacity:.14}
/* Whoever said the words that are open: the whole thread, in the color of that member, and a line that holds those words */
.flow-thread.says{color:var(--own)}
.flow-thread.says path:not(.run){stroke-dasharray:100 0}
#flowHold{fill:none;stroke:var(--says);stroke-width:1.6;stroke-linecap:round;opacity:0;transition:opacity .24s}
#flowLines.says #flowHold{opacity:1}
#flow #flowLines.says #flowEnd{fill:var(--says);stroke:var(--says)}
#flowEnd{fill:var(--paper);stroke:var(--ink);stroke-width:1.6;transition:fill .5s,r .3s}
#flow:is([data-mode="answer"],[data-mode="behind"]) #flowEnd{fill:var(--ink)}
#flow[data-mode="work"].joining #flowEnd{animation:flowJoin 1.5s ease-in-out infinite}
@keyframes flowJoin{50%{fill:var(--ink)}}
/* Looking for who can answer: the dashes walk toward the point */
#flow[data-mode="setup"].joining .flow-thread[data-state="free"] path{animation:flowLook 1.1s linear infinite}
#flow[data-mode="setup"].joining #flowEnd{animation:flowJoin 1.5s ease-in-out infinite}
@keyframes flowLook{to{stroke-dashoffset:-16}}

/* Where they meet: the question, then the step */
#flowSay{position:relative;display:flex;flex-direction:column;justify-content:center;gap:14px;box-sizing:border-box;min-width:0;max-width:680px;height:100%;min-height:0;padding-left:34px}
#flowSay>*{flex:none;min-width:0;margin:0}
#flowSay>:empty{display:none}
#flowTop{display:flex;align-items:center;gap:8px;min-width:0;color:var(--muted);font-size:13.5px;line-height:20px}
#flowTop:has(>.asked){align-items:flex-start}
#flowTop .certain{flex:none;display:inline-flex;align-items:center;gap:7px;color:var(--ink);font-weight:600}
#flowTop .certain::before{content:'';width:8px;height:8px;border-radius:50%;background:var(--sure,var(--muted))}
/* What somebody asked stands there whole. Only a very long one is cut off, and scrolls where it stands */
#flowTop .asked{flex:0 1 auto;min-width:0;max-height:min(127px,20dvh);overflow-wrap:anywhere;text-wrap:pretty}
#flowTop .asked.scrolls:not([data-more]){overflow:visible!important}
#flowTop .asked button{display:inline;padding:0;border:0;background:none;color:var(--ink);font:inherit;font-weight:500;text-align:left}
#flowTop .asked button:hover{color:var(--accent)}
#flowTop button{display:inline-flex;align-items:center;gap:7px;min-width:0;max-width:100%;padding:0;border:0;background:none;color:inherit;font:inherit}
#flowTop button:hover{color:var(--accent)}
#flowTop button span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* What the person wrote stands in one look everywhere, so nobody needs a label to know it: italic, in the serif, in the full color of the text */
.one-screen .yours{color:var(--ink);font-family:var(--serif);font-style:italic;font-weight:400;letter-spacing:0}
#flowTop .asked .yours{font-size:15.5px;line-height:21px}
#flowTop .asked button.yours{font-family:var(--serif);font-style:italic;font-weight:400}
#flowHead.yours{font-style:italic;letter-spacing:-.025em}
#flowHead{color:var(--ink);font:400 var(--head,clamp(30px,3.1vw,44px))/1.12 var(--serif);letter-spacing:-.032em;text-wrap:balance;overflow-wrap:anywhere;white-space:pre-line;outline:none}
#flowHead.scrolls[data-more]{text-wrap:wrap}
#flow .flow-leaves:not(g){position:fixed!important;z-index:1;margin:0!important;box-sizing:border-box;pointer-events:none}
#flow[data-mode] #composerCard.flow-leaves.flow-leaves{display:grid!important}
#flow.has-path #flowEnd.slides{opacity:1}
#flow .flow-ghost{color:var(--ink);font:italic 400 1px/1.12 var(--serif);letter-spacing:-.032em;text-wrap:balance;overflow-wrap:anywhere;white-space:pre-line}
#flow[data-mode="work"] #flowHead{position:relative;z-index:1} /* on its way out of the box it is in front */
#flowHead.scrolls:not([data-more]){overflow:visible!important} /* a part of a pixel is not worth a scroll bar */
#flowHead.long{font-family:inherit;font-size:16px;line-height:1.55;letter-spacing:0;text-wrap:wrap}
#flowSub{max-width:640px;color:var(--muted);font-size:16px;font-weight:450;line-height:24px;text-wrap:pretty}
#flowPane{flex:0 1 auto;min-height:0;font-size:14.5px;line-height:1.5}
#flowPane h3{margin:0;font-size:15px;font-weight:650}
#flowPane h4{margin:18px 0 4px;color:var(--muted);font-size:12.5px;font-weight:600}
#flowPane p{margin:0}
#flowPane .said-head{min-height:44px}
#flowPane .said-head h3{font:400 24px/1.2 var(--serif);letter-spacing:-.02em}
#flowPane .said-head>svg{width:44px;height:44px;margin:0}
#flowPane .said-head .btn{display:none}
#flowDo{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#flowDo .btn{min-height:42px;padding:9px 18px;border-radius:999px;font-size:14.5px;font-weight:600}
#flowDo .btn:not(.primary){border-color:var(--line);background:none;color:var(--ink)}
#flowDo .btn.plain{padding-inline:8px;border-color:transparent;color:var(--muted);font-weight:500}
#flowDo .btn.more::after{content:'';flex:none;width:6px;height:6px;margin-left:9px;border-right:1.6px solid;border-bottom:1.6px solid;transform:translateY(-2px) rotate(45deg);transition:transform .2s cubic-bezier(.23,1,.32,1)}
#flowDo .btn.more[aria-expanded="true"]::after{transform:translateY(2px) rotate(225deg)}
#flowDo .btn.runs-out{position:relative;overflow:hidden}
#flowDo .btn.runs-out::after{content:'';position:absolute;inset:auto 0 0;height:4px;background:currentColor;opacity:.55;transform-origin:left;animation:flowRunsOut 3s linear both} /* as long as HOLD_MS */
@keyframes flowRunsOut{to{transform:scaleX(0)}}
#flowDo .btn:not(.primary):hover{border-color:var(--accent);color:var(--accent)}
#flowSay>#flowDetails{flex:0 1 auto;min-height:min(168px,26dvh);padding:14px 0 2px;border-top:1px solid var(--line)}
#flowDetails .details-do{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:14px}
#flowDetails .details-do .btn{min-height:32px;padding:0;border:0;background:none;color:var(--accent);font-size:13px;font-weight:550}
#flowDetails .details-do .btn:hover{text-decoration:underline;text-underline-offset:4px}
#flowSay>#flowTweak:not([hidden]){display:block}
#flow.tall:not(.brief)[data-mode="answer"] #flowTop{flex-wrap:wrap;row-gap:2px}
#flow.tall:not(.brief)[data-mode="answer"] #flowTop .asked{flex:1 1 100%}
#flowTweak{flex:none;box-sizing:border-box;width:100%;max-height:38vh;padding:14px 16px;border:1px solid var(--accent);border-radius:14px;background:var(--card);color:var(--ink);font:400 22px/1.35 var(--serif,Georgia,serif);resize:none}
#flowTweak[hidden],#flow.tweaking :is(#flowHead,#flowSub){display:none}
#flow.tall #flowTweak{font-size:18px}
#flowLast{display:block;box-sizing:border-box;align-self:flex-start;max-width:calc(100% - 96px);border:0;background:none;color:var(--muted);font:inherit;font-size:14px;line-height:19px;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-wrap:nowrap!important}
#flowLast[hidden],#flow.lower #flowLast{display:none}
#flowLast b{font-size:15.5px}
#flowLast:hover b{color:var(--accent)}
#flow.tall #flowLast{align-self:center;max-width:100%}
/* The question page of a wide window is centered as well */
#flow:not(.tall):is([data-mode="ask"],[data-mode="ideas"]) :is(#flowTop,#flowDo){justify-content:center}
#flow:not(.tall):is([data-mode="ask"],[data-mode="ideas"]) :is(#flowHead,#flowSub){align-self:center;text-align:center}
#flow:not(.tall):is([data-mode="ask"],[data-mode="ideas"]) #flowLast{align-self:center;max-width:calc(100% - 192px)}
#flowFoot{display:flex;flex-direction:column;gap:4px;color:var(--muted);font-size:14px;line-height:19px}
#flowFoot>*{margin:0!important;padding:0!important;text-align:left}
#flowFoot :is(#estMeta,#availNote){font-size:14px}
#flowFoot #estMeta[data-fine]{display:none} /* nothing to pay: only what costs something is said */
#flowFoot{position:relative}
#flow:not(.tall) #flowFoot{min-height:25px} /* room for Dev, also when nothing else stands there */
#flowFoot #devSwitch{position:absolute;right:0;top:-7px;display:flex;align-items:center;gap:6px;box-sizing:border-box;min-height:32px;padding:0 12px 0 9px!important;border:1px solid var(--line);border-radius:16px;background:var(--card);color:var(--muted);font:inherit;font-weight:600;cursor:pointer;transition:color .16s,border-color .16s,background-color .16s}
#flowFoot #devSwitch .ico{width:16px;height:16px}
#flowFoot #devSwitch[aria-checked="true"]{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 16%,transparent);color:var(--accent)}
@media (hover:hover){#flowFoot #devSwitch:hover{border-color:var(--accent);color:var(--ink)}}
#flow.tall #flowFoot #devSwitch{position:static}
#flow.tall:is([data-mode="chat"],[data-mode="work"]) #flowFoot #devSwitch,#flow[data-mode="setup"] #flowFoot #devSwitch{display:none}
#flowFoot .idea-cast:not(.hidden){justify-content:flex-start;text-align:left}

/* The question box */
#flowBox{display:flex;flex-direction:column;gap:10px;min-height:0}
#flow #composerCard:not(.hidden){position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 10px;box-sizing:border-box;width:100%;margin:0;padding:14px 14px 12px 18px;border:1px solid color-mix(in srgb,var(--ink) 30%,transparent);border-radius:20px;background:var(--card);box-shadow:none;backdrop-filter:none;text-shadow:none;transition:border-color .18s}
#flow #composerCard::before{content:none}
#flow #composerCard:focus-within{border-color:var(--accent)}
#flow #composerCard>*,#flow #composerCard>#northStar{grid-column:1/-1;min-width:0}
#flow #northStar{field-sizing:content;box-sizing:border-box;width:100%;min-height:76px;max-height:min(232px,30dvh);margin:0;padding:0 2px;resize:none;color:var(--ink);font-size:16px;line-height:24px}
#flow #northStar:focus-visible{outline:none} /* the whole box shows it */
#flow #composerCard :is(#trackSessionBtn,.composer-bar .spacer){display:none} /* it is behind the plus as well */
/* How hard members think: only the arrow. Pointing at it says what is chosen, and anything but Normal gives it color */
#flow .depth-trigger{position:relative;display:flex;align-items:center;justify-content:center;width:36px;height:40px;border:1px solid transparent;border-radius:999px;color:var(--muted)}
#flow .depth-trigger:hover{border-color:var(--line);color:var(--ink)}
#flow .depth-trigger.set{color:var(--accent)}
#flow .depth-trigger:focus-within:has(:focus-visible){outline:2px solid var(--accent);outline-offset:1px}
#flow .depth-trigger{cursor:pointer}
#flow .depth-trigger #depthSelect{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;opacity:0;font-size:13px;pointer-events:none}
.one-screen #folderList .more-row.here{font-weight:650}
#flow .depth-trigger::after{content:'';flex:none;width:6px;height:6px;border-right:1.6px solid;border-bottom:1.6px solid;transform:translateY(-2px) rotate(45deg);pointer-events:none}
#flow #composerCard>.composer-bar{grid-column:1;display:flex;flex-wrap:nowrap;align-items:center;gap:6px;margin:8px 0 0;padding:0;border:0}
#flow #composerCard>.ask-pair{grid-column:2!important;grid-row:auto;align-self:end;display:flex;flex-direction:row;align-items:center;justify-content:flex-end;gap:6px;margin:8px 0 0}
#flow .ask-pair .btn{min-width:0;min-height:40px;padding:8px 16px;border-radius:999px;font-size:14px;font-weight:600;white-space:nowrap}
#flow .ask-pair .btn:not(.primary){border-color:var(--line);background:none;color:var(--ink)}
#flow .ask-pair .btn:disabled{opacity:.62}
#flow #attachDiffBtn{display:grid;place-items:center;width:40px;height:40px;padding:0;border:1px solid transparent;border-radius:50%;color:var(--muted)}
#flow #attachDiffBtn:hover{border-color:var(--line);color:var(--ink)}
#flow #attachDiffBtn:not(.attached) #attachDiffLabel{display:none}
#flow #attachDiffBtn.attached{display:inline-flex;width:auto;padding:0 12px;border-radius:999px}
#flow #contextMenu{z-index:8;overflow:auto;overscroll-behavior:contain}
#flow #contextMenu>*{flex:none}
#flow #contextMenu :is(#craftPromptBtn,#clearDraftBtn){position:static;justify-content:flex-start;width:100%;padding:8px 10px;font-size:14px;font-weight:400;text-align:left}
#flow #contextMenu>#startLine{margin:0;padding:6px 10px 8px;font-size:12px}
#flow :is(#imageCompatNotice,#diffManifestChip,#contextChipsBar,#startLine){margin-top:8px}
#flow[data-mode="work"] :is(#composerCard,#followUpPill,#priorContext),#flow:is([data-mode="answer"],[data-mode="behind"]) :is(#flowBox,#flowFoot){display:none!important}
#flow[data-mode="ideas"] :is(.ctx-wrap,#depthSelect,.depth-trigger,#craftPromptBtn,#trackSessionBtn,#diffManifestChip,#contextChipsBar,#imageCompatNotice,#followUpPill,#priorContext,#availNote){display:none!important}

/* A chat with the Lead has the height there is, and only the Lead has a thread */
#flow[data-mode="chat"] #flowSay{gap:10px}
#flow[data-mode="chat"] :is(#flowHead,#flowSub){display:none}
#flow[data-mode="chat"] #flowBox{flex:1 1 0}
#flow .lead-talk-box{display:none}
#flow[data-mode="chat"] .lead-talk-box{display:flex;flex:1 1 0;flex-direction:column;min-height:0;margin:0;padding:0;border:0;background:none;box-shadow:none}
#flow #leadTalk{flex:1 1 0;min-height:0;padding:4px 6px 0 0;font-size:15.5px;line-height:1.6}
#flow .talk-turn p{margin:0 0 11px}
#flow[data-mode="chat"] #northStar{min-height:48px;max-height:min(170px,24dvh)}
#flow:is([data-mode="behind"],[data-mode="work"]) #flowSay{gap:16px}
#flow[data-mode="behind"] :is(#flowHead,#flowSub){display:none}
#flow:not([data-mode="behind"],[data-mode="work"]) #flowPane,#flowPane:empty{display:none}
/* The Lead has answered: what it found, the step and its button. The Weave stays above and the box below, only the words change */
#flowPane :is(.talk-next,.talk-council){display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin:0;padding:0;border:0;background:none}
#flowPane .talk-council{margin-top:14px;padding-top:12px;border-top:1px solid var(--line);border-radius:0}
#flowPane :is(.talk-next,.talk-council)>span{flex:1 1 100%}
#flowPane .talk-next>span{font-size:17px;font-weight:600;line-height:24px}
#flowPane :is(.talk-next,.talk-council) small{font-size:12.5px;line-height:18px}
#flowPane small.talk-who{color:var(--muted);font-weight:400}
#flowPane :is(.talk-next,.talk-council) .btn{min-height:42px;padding:9px 18px;border-radius:999px;font-size:14.5px;font-weight:600}
#flowPane .talk-by{margin-top:14px;font-size:12.5px;line-height:18px}


/* A side pane or a small window: everyone in a row on top, the threads run down into the step */
#flow.tall #flowStage{left:0;display:flex;flex-direction:column;width:auto;flex:1 1 0;min-width:0;margin:0;padding:8px 14px 12px}
#flow.tall #flowStage::before{inset:0 0 auto;height:230px}
#flow.tall #flowSeats{display:flex;flex:none;justify-content:center;gap:2px;height:auto}
#flow.tall .flow-seat{flex:1 1 0;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto;align-content:start;justify-items:center;gap:4px;max-width:112px;height:auto;padding:2px 0 0;text-align:center}
#flow.tall .flow-who{width:100%}
/* The icon on top, who it is under it, and from there the thread runs down */
#flow.tall .flow-sign{order:-1}
#flow.tall .flow-name{display:flex;flex-wrap:wrap;justify-content:center;gap:0 4px}
#flow.tall .flow-ai{flex:0 0 100%}
#flow.tall .flow-left .word{display:none}
#flow.tall .flow-left{margin:0;font-size:12px;line-height:15px}
#flow.tall:is([data-mode="answer"],[data-mode="behind"]) .flow-left{display:none}
#flow.tall .flow-name{font-size:12.5px;line-height:16px}
#flow.tall.snug .flow-name{font-size:11.5px;letter-spacing:-.03em}
#flow.tall.snug .flow-name em{display:block;width:max-content;margin:1px auto 0}#flow.tall.snug .flow-name:has(.flow-left) em{display:none} /* what is left in money says it as well */
#flow.tall .flow-name i{position:absolute;top:-13px;left:0;right:0;margin:0;font-size:12px;line-height:15px;text-align:center} /* over its icon, so all names stand on one line */
#flow.tall .flow-name em{margin-left:3px;padding:0 3px;font-size:9px}
#flow.tall .flow-model{font-size:11px;line-height:14px;letter-spacing:-.02em;white-space:normal;text-wrap:balance}
#flow.tall .flow-is{font-size:11px;line-height:14px;white-space:normal}
#flow.tall .flow-sign{--sign:44px}
/* A free place is only its sign. Its words come when someone points at it */
#flow .flow-seat.free:not(.undo,.soon) .flow-who,#flow.tall.many .flow-seat.free .flow-who{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#flow.tall .flow-seat.free{height:auto;font-size:11px;line-height:14px}
#flow.tall.many .flow-model{display:none}
#flow.tall.many .flow-name{font-size:12px;letter-spacing:-.02em;text-overflow:clip}
#flow.tall.many .flow-name em{display:block;width:max-content;margin:1px auto 0}#flow.tall.many .flow-name:has(.flow-left) em{display:none} /* what is left in money says it as well */
#flow.tall.many .flow-sign{--sign:36px}
/* A name that does not fit: neighbors stand on two heights, so each has the room of two and stays whole */
#flow.tall.many.stair .flow-seat[data-low] .flow-who{margin-top:32px}
#flow.tall.many.stair .flow-name{overflow:visible;margin-inline:-18px}
/* No room for words: the same answer as a mark */
#flow.tall.many .flow-seat[data-verdict] .flow-is{font-size:0;line-height:15px}
#flow.tall.many .flow-seat[data-verdict] .flow-is:not(:empty)::before{content:'●';font-size:13px}
#flow.tall.many .flow-seat[data-verdict="partly"] .flow-is:not(:empty)::before{content:'≈'}
#flow.tall.many .flow-seat[data-verdict="against"] .flow-is:not(:empty)::before{content:'✕'}
#flow.tall.many .flow-seat:is([data-verdict="flag"],[data-verdict="found"]) .flow-is:not(:empty)::before{content:'!';color:var(--amber);font-weight:700} /* the sign it has at its check as well */
#flow.tall.many .flow-is{font-size:10px;line-height:12px}
#flow.tall #flowGap{flex:none;height:var(--gap,clamp(26px,9dvh,84px))}
#flow.tall #flowLines{z-index:1}
#flow.tall.docks #flowTop{flex-wrap:wrap}
/* Before a question everything hangs under the point where the threads meet */
#flow.tall:is([data-mode="ask"],[data-mode="ideas"]) #flowTop{justify-content:center}
#flow.tall:is([data-mode="ask"],[data-mode="ideas"]) #flowTop .copy-box{flex:0 1 auto}
#flow.tall:is([data-mode="ask"],[data-mode="ideas"]) :is(#flowHead,#flowSub){text-align:center;text-wrap:balance}
#flow.tall:is([data-mode="ask"],[data-mode="ideas"]) #flowDo{justify-content:center}
#flow.tall:is([data-mode="ask"],[data-mode="ideas"]) #flowFoot{align-items:center;text-align:center}
#flow.tall:is([data-mode="ask"],[data-mode="ideas"]) #flowFoot>*{text-align:center;text-wrap:balance}
/* The page's own color behind the names: with a picture as the sky they stay readable, without one nobody sees it */
#flow.tall #flowSeats{background:radial-gradient(closest-side,color-mix(in srgb,var(--paper) 86%,transparent) 55%,transparent)}
#flow.tall .flow-who{text-shadow:0 0 2px var(--paper),0 0 6px var(--paper)}
#flow.tall.docks #flowTop .folder-note{flex:1 0 100%;max-width:none;margin:0;text-align:center}
#flow.tall #flowSay{flex:0 1 auto;justify-content:flex-start;gap:11px;width:100%;max-width:640px;height:auto;margin:0 auto;padding:8px 0 0}
#flow.tall #flowStage{padding-top:19px}
#flow.tall:is([data-mode="ask"],[data-mode="ideas"]) #flowGap{flex:1 0 var(--gap,clamp(26px,9dvh,84px));height:auto;max-height:clamp(26px,15dvh,130px)} /* what is over makes the threads longer */
#flow.tall #flowHead{--head:clamp(24px,7.4vw,34px)}
#flow.tall #flowSub{font-size:14px;line-height:20px}
#flow.tall:is([data-mode="ask"],[data-mode="ideas"]) #flowSub{margin-inline:auto}
#flowSub:empty{display:none}
/* Nothing to introduce any more: the members, the folder and the box, with air around them */
#flow.slim.met:not(.brief) #flowHead{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%)}
#flow.tall #flowSay:has(>#flowBands.short){gap:9px}
#flow.tall:is([data-mode="chat"],[data-mode="behind"]) #flowGap{height:26px}
#flow.tall:is([data-mode="chat"],[data-mode="behind"]) #flowSay{flex:1 1 0}
#flow.tall[data-mode="chat"] :is(.flow-model,.flow-is){display:none}
#flow.tall #flowSeats{width:100%} /* or a name is cut although there is room */
#flow.tall #flowPane .talk-next>span{font-size:15.5px;line-height:21px}
#flow.tall #flowPane :is(.talk-next,.talk-council) .btn{min-height:38px;padding:7px 14px;font-size:13.5px}
#flow.tall #northStar{min-height:72px;font-size:15px;line-height:22px}
#flow.tall[data-mode="chat"] #northStar{min-height:24px}
#flow.tall :is(#flowTop,#flowHead,#flowPane){text-shadow:0 0 2px var(--paper),0 0 8px var(--paper)}
#flow.tall #flowPane .btn{text-shadow:none}
#flow.tall.low #flowSay{gap:8px}
#flow.tall.low #northStar{min-height:46px}
#flow.tall.lower #flowSub{display:none}
#flow.tall.lowest .flow-model{display:none}
#flow.tall #leadTalk{font-size:14px;line-height:1.5}
#flow.tall #flowDo .btn{min-height:38px;padding:7px 14px;font-size:13.5px}
#flow.tall #flowDo .btn.plain{padding-inline:7px}
/* Inside a chat that shows only the top: the members in one row, the box right under them, all of it in sight */
#flow.brief #flowStage{padding:15px 16px 4px}
.one-screen:has(#flow.brief) header.topbar{min-height:0;padding-block:5px}
#flow.brief #flowStage::before{height:120px}
#flow.brief .flow-seat{gap:1px}
#flow.brief .flow-sign{--sign:36px}
#flow.brief .flow-name{flex-wrap:nowrap;font-size:12.5px}
#flow.brief .flow-ai{flex:0 1 auto;overflow:hidden;text-overflow:ellipsis}
#flow.brief .flow-left{flex:none;font-size:12px}
#flow.brief .flow-model,#flow.brief .flow-seat:not([data-state="needs"],[data-state="yours"],[data-verdict]) .flow-is{display:none}
#flow.brief #flowGap{flex:none!important;height:28px!important}
#flow.brief .flow-name:has(.flow-left) em,#flow.brief.snug .flow-name :is(em,.flow-left){display:none!important} /* the ring and the line below the box say it as well */
#flow.brief #flowSay{gap:6px;max-width:680px;padding-top:0}
#flow.brief:is([data-mode="ask"],[data-mode="ideas"]) :is(#flowTop,#flowHead){display:none}
#flow.brief #flowSub{display:block!important;box-sizing:border-box;width:100%;max-width:100%;overflow:hidden;font-size:13px;line-height:18px;text-overflow:ellipsis;white-space:nowrap;text-wrap:nowrap!important}
.one-screen:has(#flow.brief) #trackingStatusStrip{display:none}
#flow.brief:not([data-mode="answer"],[data-mode="behind"]) #flowHead{--head:21px!important}
#flow.brief #composerCard:not(.hidden){grid-template-columns:auto minmax(0,1fr) auto;gap:0 4px;align-items:end;padding:5px 6px;border-radius:24px}
#flow.brief #composerCard>#northStar{grid-column:2;grid-row:9;align-self:center;min-height:0;max-height:60px;padding:8px 2px;font-size:15px;line-height:22px}
#flow.brief #composerCard>.composer-bar{grid-column:1!important;grid-row:9;margin:0}
#flow.brief #composerCard>.ask-pair{grid-column:3!important;grid-row:9;align-self:end;margin:0}
#flow.brief #flowFoot #devSwitch{display:none}
#flow.brief #flowFoot:has(>#flowLast:not([hidden])){flex-direction:row;justify-content:space-between;gap:16px;padding-inline:6px}
#flow.brief #flowFoot>#flowLast{flex:0 1 auto;min-width:0}
#flow.brief #flowFoot>:not(#flowLast){flex:none}
@container flowbox (max-width:400px){
#flow #composerCard:not(.hidden){padding:11px 11px 10px 13px;border-radius:17px}
#flow .ask-pair .btn{min-height:36px;padding:6px 11px;font-size:13px}
}
@container flowbox (max-width:330px){
#flow #composerCard>:is(.composer-bar,.ask-pair){grid-column:1/-1!important}
#flow #composerCard>.ask-pair{display:grid;grid-template-columns:1fr 1fr;align-self:auto;margin-top:6px}
#flow #composerCard>.ask-pair .btn:only-child,#flow #composerCard>.ask-pair .btn.hidden~.btn{grid-column:1/-1}
}
@container flowbox (max-width:400px){
#flow #copyPrompt .ico{display:none}
}
@container flowbox (max-width:400px){
#flow .depth-trigger{width:28px;height:36px}
#flowPane .said-head{flex-wrap:wrap}
#flowPane .said-head h3{font-size:21px;overflow-wrap:normal}
#flowPane .said-head>svg{width:34px;height:34px}
#flow #attachDiffBtn{width:32px;height:36px}
}
#flowSay{container:flowbox/inline-size}
/* All buttons of an answer on one line, where there is free room beside the words */
@media (min-width:1200px){@container flowbox (min-width:600px){#flow[data-mode="answer"] #flowDo{margin-right:-52px}}}
.calm-mode #flow *,.calm-mode #flowLines *{animation:none!important}
@media (prefers-reduced-motion:reduce){#flow *,#flowStage{animation:none!important;transition:none!important}.flow-thread .run{display:none}}
`;

/** The sign while Council is off: at rest, so without its light. */
export const OFF_CSS = '.one-screen .off-sign{opacity:.55}.one-screen .off-sign svg{width:56px;height:56px}';
/** The same screen in the panel of a code editor. The editor gives the panel its height, so the page fills that and never less than it needs. */
export const PANEL_CSS = String.raw`
/* Nothing to see until it is the page it is meant to be */
body[data-surface="companion"]:not(.one-screen){background:#101317}
body[data-surface="companion"]:not(.one-screen)>*{visibility:hidden}
body.one-screen[data-surface="companion"]{height:max(100dvh,440px)}
body.one-screen[data-surface="companion"] :is(#companionOverview,#mobileActionDock,.panel-recent:not(:has(button))){display:none}
/* The pictures of the space styles come with the app, and so does what moves in them */
[data-surface="companion"] :is(.style-pick:nth-child(-n+5),#orbitSettings){display:none!important}
[data-surface="companion"] header.topbar .top-right{max-height:calc(100dvh - 78px);overflow:hidden auto;scrollbar-width:thin}
[data-surface="companion"] .panel-recent{flex:1 1 100%;box-sizing:border-box;min-width:0;max-width:100%;margin:0;padding:8px 12px;border:1px solid var(--line);border-radius:12px}
[data-surface="companion"] .panel-recent summary{color:var(--ink);font-size:13px;font-weight:600}
[data-surface="companion"] .panel-recent button{min-width:0;padding:7px 0;border:0;border-radius:0;background:none;transform:none}
[data-surface="companion"] .panel-recent button>:first-child{min-width:0}
[data-surface="companion"] .companion-recent{gap:0;margin-top:4px}
.one-screen[data-surface="companion"] header.topbar>#panelSize{display:inline-flex;align-items:center;justify-content:center;flex:none;box-sizing:border-box;width:38px;height:36px;margin-left:auto;border:1px solid var(--line);border-radius:12px;background:none;color:var(--ink)}
.one-screen[data-surface="companion"] header.topbar>#panelSize.says{width:auto;gap:8px;padding:0 12px;font:inherit;font-size:13.5px;white-space:nowrap}
@media (max-width:479px){.one-screen[data-surface="companion"] header.topbar>#panelSize.says{width:38px;padding:0}#panelSize.says span{display:none}}
.one-screen[data-surface="companion"] #panelSize[aria-busy="true"]{opacity:.45}
.one-screen[data-surface="companion"] header.topbar>.plan-row:not(:empty)~#panelSize,.one-screen[data-surface="companion"] header.topbar>#panelSize~#phoneMenuBtn{margin-left:0}
`;

export const FLOW_JS = String.raw`
/* ---- In a code editor ---- */
/**
 * The height the panel asks for. It follows from what is on it and never from its own height, or the two would chase each other.
 * One height for asking and answering, so the chat around it stays still. Only what is there to be read gets more.
 */
function panelHeight() {
  // An editor that shows only the top in its chat gets a page that fits there, box and button included
  if (shortNow() && state.view === 'start'
    && !document.querySelector('dialog[open],header.topbar.menu-open,#contextMenu:not(.hidden),#prefsMenu:not(.hidden),#advancedPanel[open]')) return SHORT_PX;
  const reads = state.view !== 'start' || flow.mode === 'behind' || (flow.mode === 'work' && flow.journey) || (flow.mode === 'answer' && state.details) || flowEl('advancedPanel')?.open;
  return innerWidth > 760 ? (reads ? 660 : 520) : (reads ? 760 : 620);
}
/** An answer in the panel: its next step first, with a line from each member. The whole of it is one press further. */
function answerOnLines() {
  Object.assign(state, { tablePlayback: true, playbackStep: 0, view: 'start' });
  flow.behind = '';
  renderAll();
}
/** An earlier answer opens where it stands: at its step, or at the work that came of it. Words someone searched for are on the page with everything. */
const hasFlow = () => Boolean(appLook && flowEl('flow') && !flowEl('advancedPanel')?.open); // also from a page beside it, like the changes of a commit
const opensOn = (review) => (hasFlow() && review && !state.activeSearchMatch ? { view: 'start', tablePlayback: true, playbackStep: 0 } : null);
/** The chat beside the panel asked Council, and here is the answer. It waits for someone who is typing or reading something else. */
function answeredInChat() {
  if (state.view === 'start' && !state.objective.trim()) return answerOnLines();
  state.lateReview = { runId: state.review.runId, folder: currentFolder(), repoName: state.repoName || '', review: state.review };
  renderAll();
}
/** Whether there is no AI on this computer at all that could answer. One that rests, or that only needs a sign-in, says so at its seat. */
const nobodyYet = () => Object.keys(state.providers || {}).length > 0 && !Object.values(state.providers).some((p) => p && (p.ready || p.cliAvailable || p.apiAvailable || p.cooldownUntil));
let setsUp = ''; // 'opening', or 'open': Council's own window does it
/** Finding or signing in to an AI happens in one place: Council's own window. The panel only leads there, and follows by itself. */
function panelSetUp() {
  if (setsUp === 'opening') return ['Opening Council\u2019s window\u2026', 'It looks there who can answer.', []];
  if (setsUp) return ['Go on in the window that just opened', 'This follows by itself as soon as someone can answer.', [['Open it again', openSetUp]]];
  return ['Several AIs, one next step', 'Council finds the ones you already have, on a plan or with a key, and gives each a place. Looking is free.', [['Set up my Council', openSetUp, 'primary']]];
}
const SHORT_PX = 268; // the Claude app shows about 280 of what stands in a chat, and the rest behind "Show more"
const shortNow = () => Boolean(inEditor && hasFlow() && canFill() && !panelIsFull() && innerWidth >= 480 && ['ask', 'ideas'].includes(flow.mode));
const panelIsFull = () => hostContext.displayMode === 'fullscreen';
/** Only an editor that says so can give the panel the whole space. Anywhere else, Council's own window is the big one. */
const canFill = () => (hostContext.availableDisplayModes || []).includes('fullscreen');
function drawPanelSize() {
  const b = flowEl('panelSize'), full = panelIsFull();
  if (!b) return;
  // Claude Code opens its side pane only on a press, so there the button says so in words
  const side = !full && canFill() && /^claude-code/i.test(state.hostIde?.name || '');
  b.title = full ? 'Back into the chat' : side ? 'Open at the side' : canFill() ? 'More room' : 'Open in its own window';
  b.classList.toggle('says', side);
  b.setAttribute('aria-label', b.title);
  b.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (full ? 'M10 4v6H4M14 20v-6h6M10 10 4 4M14 14l6 6' : canFill() ? 'M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7' : 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5') + '"/></svg>' + (side ? '<span>Open at the side</span>' : '');
  tellEditor();
}
async function growPanel() {
  if (panelIsFull() || canFill()) {
    const res = await askHost('ui/request-display-mode', { mode: panelIsFull() ? 'inline' : 'fullscreen' });
    if (res.ok && res.result?.mode) { hostContext.displayMode = res.result.mode; return drawPanelSize(); }
  }
  // What stands here goes along: the answer that is open opens there too, and nobody has to set up again what is ready here
  const b = flowEl('panelSize');
  if (b.getAttribute('aria-busy') === 'true') return;
  b.setAttribute('aria-busy', 'true');
  const res = await callMcpTool('council_open_table', { window: true, setup: true, ...(state.review?.runId ? { run_id: state.review.runId } : {}) }).catch(() => null);
  b.removeAttribute('aria-busy');
  if (!res?.ok || res.result?.isError) setToast('Council could not open a window from here.');
}
/** An answer to a question asked here is news to the chat beside it. An editor that takes it lets its AI know, without a new message. */
let toldChat = state.review?.runId || '';
function tellChat() {
  const r = state.review;
  if (!inEditor || !r?.runId || !isIdle() || toldChat === r.runId || !hostCapabilities?.updateModelContext) return;
  toldChat = r.runId;
  const against = r.decisionBrief?.caseAgainst;
  askHost('ui/update-model-context', { content: [{ type: 'text', text: 'Council\'s sidebar now shows this answer.\nQuestion: ' + (r.question || '') + (consensus(r) ? '\nConsensus decision: ' : '\nNext step: ') + String(r.doFirst || '').slice(0, 1200)
    + (against?.point ? '\nWhat could be wrong, says ' + against.reviewer + ': ' + against.point : '') + '\nThe user may talk about it here. For the details, call council_inspect with run_id "' + r.runId + '".' }] });
}
/** A chat that was left and opened again draws its panel anew. Council keeps where it was, so it opens there and not at the start. */
const panelPlace = { id: '', kept: '', timer: 0 };
function keepPanelPlace(mode) {
  if (!panelPlace.id || mode === 'work' || state.holding) return;
  const reads = ['answer', 'behind'].includes(mode), follows = !reads && Boolean(state.parentRunId);
  const keep = { run_id: reads ? state.review?.runId || '' : state.parentRunId || '', typed: reads ? '' : state.objective || '', follow_up: follows, lens: reads ? null : state.lens || null };
  const now = JSON.stringify(keep);
  if (now === panelPlace.kept) return;
  panelPlace.kept = now;
  clearTimeout(panelPlace.timer);
  panelPlace.timer = setTimeout(() => callMcpTool('council_panel_place', { panel_id: panelPlace.id, keep }), reads ? 0 : 300);
}
async function openAgain(first) {
  const late = new Promise((done) => setTimeout(done, 3000));
  const res = await Promise.race([callMcpTool('council_panel_place', { panel_id: first.panelId, repo_path: first.scope === 'general' ? undefined : first.repoPath || undefined }), late]);
  const now = res?.ok && !res.result?.isError && res.result?.structuredContent?.place ? res.result.structuredContent : null, was = now?.place;
  if (was?.runId) toldChat = was.runId;
  applyStructuredPayload(now ? { ...first, ...now } : first, { autoSwitchView: true });
  panelPlace.id = first.panelId;
  if (!was || was.going) return;
  if (was.followUp && state.review) Object.assign(state, { parentRunId: state.review.runId, parentRunTitle: String(state.review.question || '').slice(0, 48) });
  if (was.lens) state.lens = was.lens;
  if (was.typed) flowEl('northStar').value = state.objective = was.typed;
  if (now.review && !was.followUp) answerOnLines();
  else renderAll();
  if (was.unanswered) setToast('Nobody answered this one. Your words are back in the box.');
}
async function openSetUp() {
  const before = setsUp;
  setsUp = 'opening';
  renderAll();
  const res = await callMcpTool('council_open_table', { window: true, setup: true }).catch(() => null);
  const there = res?.ok && !res.result?.isError;
  setsUp = there ? 'open' : before;
  renderAll();
  if (!there) chooseChair(0); // an editor somewhere else cannot open a window here
}
/** The panel has no left menu, so earlier questions are in the one menu it has. */
function setUpPanel() {
  flowEl('activityBtn').dataset.word = 'Messages';
  const recent = document.querySelector('.companion-recent-toggle');
  recent.classList.add('panel-recent');
  document.querySelector('header.topbar .top-right').prepend(recent);
  const size = el('button', 'icon-btn panel-size');
  size.type = 'button';
  size.id = 'panelSize';
  size.onclick = growPanel;
  document.getElementById('phoneMenuBtn').before(size);
  drawPanelSize();
  recent.addEventListener('click', (e) => { if (e.target.closest('button')) { recent.open = false; document.querySelector('header.topbar').classList.remove('menu-open'); } });
}
/* ---- The main screen: a thread from every member to the one next step ---- */
const flow = { on: false, mode: '', behind: '', stage: null, near: '', sure: '', path: '', journey: null, built: '', words: '', shown: '', details: '', pick: -1 };
const flowEl = (id) => document.getElementById(id);
/** It is the start page, from the very first visit on. Models and everything else keep their own page. */
function flowShows() {
  const start = document.getElementById('viewStart');
  return Boolean(hasFlow() && start && !start.classList.contains('hidden'));
}
function flowMode() {
  if (document.body.classList.contains('no-table')) return 'setup';
  if (state.tablePlayback && state.review) return stageOpen() === 'next' ? 'answer' : 'behind';
  if (inChat()) return 'chat';
  if (!isIdle()) return 'work';
  return state.askMode === 'ideas' ? 'ideas' : 'ask';
}
/**
 * A question for everyone waits a moment before anyone gets it. It uses every plan, and what is used stays used, so a wrong
 * press costs nothing: back to the box with the words still in it, or to the Lead alone. Resolves to whether the members get it.
 */
const HOLD_MS = 3000;
const forEveryMember = () => flow.on && whoIsAsked().length > 1;
let letGo = null; // ends the wait: true sends it, false does not
function holdOn() {
  if (!forEveryMember()) return Promise.resolve(true);
  const folder = currentFolder(), revision = folderRevision, words = state.objective;
  const same = () => folder === currentFolder() && revision === folderRevision && words === state.objective && !state.paused;
  return new Promise((done) => {
    const watch = setInterval(() => { if (!same()) { letGo?.(false); setToast('Your question was not sent.'); } }, 200);
    const send = setTimeout(() => letGo?.(same()), HOLD_MS);
    letGo = (go) => {
      clearInterval(watch);
      clearTimeout(send);
      letGo = null;
      state.holding = null;
      done(go);
      renderAll();
    };
    state.holding = { back: filled?.text === words ? filled.was : words };
    filled = null;
    state.view = 'start';
    renderAll();
  });
}
function takeBack() {
  if (!letGo) return;
  const field = flowEl('northStar'), { back } = state.holding;
  letGo(false);
  state.objective = field.value = back;
  renderAll();
  drawFlow(); // now, not with the next picture: the box has to be there to type in it
  field.focus();
}
function onlyMyLead() {
  if (!letGo) return;
  takeBack();
  askLead();
}
/** How one member stands right now. */
function flowSeat(seat, i, mode, only, at) {
  const left = leftNow(seat), words = left.needs ? left.parts[0][1] : '';
  if (at) {
    const w = state.review.work, does = w?.status === 'working' && i === seatOfWorker(state.review);
    if (does) return { state: w.trying ? 'done' : 'working', words: '' }; // the headline and the thread to the stage say it
    if (w?.check?.by && i === seatOfWorker(state.review, w.check.by, w.check.worker)) return { state: 'done', words: 'Found the problem', tone: 'found' };
    if (w && i === seatOfLooker(state.review)) return w.looking ? { state: 'working', words: '' } : { state: 'done', words: w.look.found?.length ? 'Found something' : '', tone: w.look.found?.length ? 'flag' : '' };
    const v = verdictOf(at[i]);
    return v ? { state: v.tone === 'silent' ? 'silent' : 'done', tone: v.tone, words: v.tone === 'silent' ? v.words.replace(/^\S+ /, '') : '' } : { state: 'off' }; // where it stands is in the bands, and its thread shows it
  }
  if (mode === 'chat') return i ? { state: 'off' } : { state: state.chatAsk ? 'working' : 'rest' };
  const cast = only ? only.findIndex((m) => m.chair === i) : i;
  if (cast < 0) return { state: 'off' };
  if (mode === 'work' && state.holding) return { state: 'rest' }; // the threads run once it is really on its way
  if (mode !== 'work') return left.signIn ? { state: 'yours', words, low: left.parts[0][2] === 'low' } : left.needs ? { state: 'needs', words, low: left.parts[0][2] === 'low' } : { state: 'rest', words: left.parts[0][1] === 'Near its limit' ? 'Near its limit' : '' };
  const live = (state.liveProgress?.seats || [])[cast]?.status;
  const row = lineOpen(); // then its own row says it
  if (live === 'complete') return { state: 'done', words: row ? '' : 'Answered', came: true };
  if (live === 'failed' || live === 'cooldown') return { state: 'silent', words: row ? '' : live === 'failed' ? 'Did not answer' : 'At its limit', low: true };
  return { state: state.liveProgress?.phase === 'synthesizing' || state.activity === 'synthesizing' ? 'done' : 'working' };
}
/** What is left with a member, in one number at its name. More of it is in its bubble. */
function leftHere(seat) {
  const { needs, parts } = leftNow(seat), part = !needs && parts.find((p) => !p[4] && /^[~$]?\d/.test(p[1] || ''));
  return part ? [part[1], part[2] || ''] : null;
}
function leftWord([number, tone]) {
  const n = el('span', 'flow-left ' + tone + (number[0] === '~' ? ' about' : ''), number);
  n.append(el('span', 'word', ' left'));
  return n;
}
/** The signature of an AI: one oval, turned round and round. The same one for the same AI, wherever it stands. */
const SIGNS = { claude: [16, 5.6, 17, -13.5, 23, -12], codex: [16, 14.4, 21.6, -8.6, 54, -12], gemini: [16, 8.6, 20, -10, 0, 0], grok: [8, 14, 8, -18, 30, -18], openrouter: [9, 4.2, 27, 0, 0, 0], cursor: [14, 11.5, 11.5, -17, 0, 0], other: [12, 7, 26, -3, 30, 0] };
function signature(kind, name = '') {
  const [n, rx, ry, out, tilt, about] = SIGNS[kind] || SIGNS.other;
  let ovals = '';
  for (let j = 0; j < n; j++) ovals += '<ellipse cx="36" cy="' + (36 + out) + '" rx="' + rx + '" ry="' + ry + '" transform="rotate(' + (j * 360 / n).toFixed(2) + ' 36 36) rotate(' + tilt + ' 36 ' + (36 + about) + ')"/>';
  return '<svg class="sign ' + name + '"' + (name ? ' style="color:var(--ai-' + (SIGNS[kind] ? kind : 'other') + ')"' : '') + ' viewBox="0 0 72 72" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' + ovals + '</svg>';
}
/**
 * What is left with a member, as a ring around its signature: of its session limit, or of the week once that is what counts.
 * Members on one plan have the same ring. Money has no "full" to measure against, so there the ring is whole and only its color
 * says that it runs low; the amount is in the bubble. Nothing known, no ring.
 */
function flowRing(seat) {
  const left = leftNow(seat), money = creditLeft(seat), limit = planLeft(seat) && workLimit(planLeft(seat));
  if (left.signIn) return [100, 'do'];
  if (left.needs) return [0, 'low'];
  if (limit) return [limit.left, fuelTone(limit.left)];
  return money ? [money.left > 0 ? 100 : 0, money.low > 1 ? 'low' : money.low ? 'warn' : ''] : null;
}
const RING = '<svg class="ring" viewBox="0 0 60 60" fill="none" aria-hidden="true"><circle cx="30" cy="30" r="28.6"/><circle class="fuel" cx="30" cy="30" r="28.6" pathLength="100" transform="rotate(-90 30 30)"/></svg>';
function drawRing(sign, seat) {
  const ring = flowRing(seat), svg = sign.querySelector('.ring'), key = ring ? ring.join() : 'none';
  if (svg.dataset.at === key) return;
  svg.dataset.at = key;
  svg.classList.toggle('none', !ring);
  svg.dataset.tone = ring?.[1] || '';
  svg.lastChild.setAttribute('stroke-dasharray', (ring?.[0] || 0) + ' 100');
}
/**
 * The row of each place, from the top. The Lead has the middle one, so its thread runs straight into the point. The others
 * come in turn above and below it, and the free place under them. With an even number one row stays empty.
 */
function seatRows(seats, free) {
  if (!seats) return { at: Array.from({ length: free }, (_, i) => i + 1), rows: free };
  const above = [], below = [];
  for (let i = 1; i < seats + free; i++) (i < seats ? i % 2 : above.length < below.length) ? above.unshift(i) : below.push(i);
  const middle = Math.max(above.length, below.length) + 1, at = [middle];
  above.forEach((i, n) => { at[i] = middle - above.length + n; });
  below.forEach((i, n) => { at[i] = middle + 1 + n; });
  return { at, rows: middle * 2 - 1 };
}
/** A free place on each side of the Lead where there is room for two, so the Weave is as wide left as right. */
const freeSides = (seats) => (seats >= 7 ? 0 : seats % 2 ? 2 : 1);
function drawFlowSeats(mode) {
  const box = flowEl('flowSeats'), seats = inEditor && mode === 'setup' ? [] : mode === 'answer' || mode === 'behind' ? seatsOf(state.review) : state.seats || [], only = onlyThese();
  const at = mode === 'answer' || mode === 'behind' ? answersAtSeats(state.review, seats) : null;
  // On a first visit the places are there before anyone sits in them
  const free = mode === 'setup' ? freePlaces() : (mode === 'ask' || mode === 'ideas') && isIdle() ? freeSides(seats.length) : at && canBringIn(state.review) && state.seats.length < 7 ? freeSides(seats.length) : 0;
  const numbers = chairNumbers(seats);
  const built = seats.map((s) => orbKind(s.provider)).join() + '+' + free + mode.startsWith('setup') + (undoOut() ? undoOut().name : '');
  if (built !== flow.built) {
    const had = document.activeElement?.closest?.('.flow-seat')?.dataset.seat;
    flow.built = built;
    box.replaceChildren(...seats.map((s, i) => {
      const b = el('button', 'flow-seat'), who = el('span', 'flow-who'), sign = el('span', 'flow-sign');
      b.type = 'button';
      b.style.setProperty('--tone', 'var(--ai-' + orbKind(s.provider) + ')');
      sign.innerHTML = signature(orbKind(s.provider)) + RING;
      who.append(el('span', 'flow-name'), el('span', 'flow-model'), el('span', 'flow-is'), el('span', 'flow-find'));
      b.append(who, sign);
      return b;
    }), ...Array.from({ length: free }, (_, i) => flowFree(mode === 'setup', i)));
    if (had) box.querySelector('[data-seat="' + had + '"]')?.focus({ preventScroll: true });
    const { at: row, rows } = seatRows(seats.length, free);
    box.style.setProperty('--rows', rows);
    box.dataset.gap = Math.min(...row) > 1 ? 'start' : Math.max(...row) < rows ? 'end' : '';
    [...box.children].forEach((b, i) => { b.style.setProperty('--at', row[i]); b.toggleAttribute('data-low', row[i] % 2 === 0); });
  }
  const now = [];
  seats.forEach((seat, i) => {
    const b = box.children[i], is = flowSeat(seat, i, mode, only, at), pays = paidBy(seat);
    const works = only?.find((m) => m.chair === i);
    const { providerLabel: ai, modelLabel } = formatChairLabels(works?.model ? { ...seat, model: works.model } : seat, at?.[i]), providerLabel = ai + (lineOpen() ? liveNumber(i) : ['ask', 'ideas', 'chat', 'work'].includes(mode) ? tableNumber(i) : numbered(at?.[i]) || (state.review?.fromLead ? tableNumber(state.seats.indexOf(seat)) : ''));
    const lead = i === 0 && !seat.then;
    const [name, model, says] = b.firstChild.children;
    const extra = pays === 'credits' ? 'Credits' : pays === 'plan' || seat.provider === 'cursor' ? '' : 'API';
    const out = canRemove(i) && (mode === 'ask' || mode === 'ideas');
    const left = leftHere(seat), key = [providerLabel, lead, extra, out, left].join();
    if (name.dataset.key !== key) {
      name.dataset.key = key;
      const x = out && el('span', 'flow-out', '×');
      if (x) { x.title = 'Remove ' + providerLabel; x.setAttribute('aria-hidden', 'true'); }
      const ai_ = el('span', 'flow-ai', providerLabel);
      if (extra) ai_.append(el('em', '', extra));
      name.replaceChildren(...(x ? [x] : []), ...(lead ? [el('i', '', say('Orchestrator', 'Lead'))] : []), ai_, ...(left ? [leftWord(left)] : []));
    }
    if (model.title !== modelLabel) { model.title = modelLabel; model.textContent = modelLabel.replace('unconfirmed', 'un\u00ADconfirmed'); model.toggleAttribute('data-unsure', /unconfirmed$/i.test(modelLabel)); } // may break there in a narrow window, and is never cut
    if (says.textContent !== (is.words || '')) says.textContent = is.words || '';
    b.title = b.matches('[data-verdict]') && model.hasAttribute('data-unsure') ? providerLabel + ' \u00b7 ' + modelLabel : ''; // where no bubble comes up, the model that is not confirmed is said here
    says.classList.toggle('low', Boolean(is.low));
    says.classList.toggle('warn', is.words === 'Near its limit');
    b.dataset.seat = String(i);
    b.dataset.chair = String(numbers[i]);
    b.dataset.state = is.state;
    if (is.tone) b.dataset.verdict = is.tone; else delete b.dataset.verdict;
    const told = mode === 'chat' && i === 0 && leadBrief(); // its icon has something to say
    if (told) b.dataset.told = told.at; else delete b.dataset.told;
    b.disabled = mode === 'work' || Boolean(state.chatAsk);
    drawRing(b.lastChild, seat);
    const find = drawFind(b, at?.[i]), alone = find.n, sign = b.lastChild;
    if (String(alone || '') !== (sign.dataset.alone || '')) {
      sign.dataset.alone = alone || '';
      sign.querySelector('.alone-mark')?.remove();
      if (alone) sign.append(Object.assign(el('span', 'alone-mark', '+' + alone), { title: 'Saw ' + aloneWords(alone) }));
    }
    const reads = at?.[i] && readsOf(state.review) === at[i].name;
    if (at?.[i]) {
      b.setAttribute('aria-pressed', String(Boolean(reads)));
      b.onclick = () => readSeat(readsOf(state.review) === at[i].name ? '' : at[i].name, find.best?.i);
    } else {
      b.removeAttribute('aria-pressed');
      b.onpointerenter = () => { b.pointedAt = Date.now(); };
      // The cross comes up under the mouse. A quick press meant the member, not the cross nobody had seen yet
      b.onclick = (e) => (e?.detail && Date.now() - outAt < 500 ? undefined : e?.target?.closest?.('.flow-out') && !(Date.now() - b.pointedAt < 400) ? removeMember(i) : leftNow(seat).signIn ? pressSignIn(seat.provider) : chooseChair(i));
    }
    b.onkeydown = out ? (e) => { if (e.key === 'Delete') { e.preventDefault(); removeMember(i); } } : null;
    if (out) b.setAttribute('aria-keyshortcuts', 'Delete'); else b.removeAttribute('aria-keyshortcuts');
    b.setAttribute('aria-label', (lead ? say('Orchestrator: ', 'Your Lead: ') : '') + providerLabel + ', ' + modelLabel + (left ? ', ' + left[0] + ' left' : '') + (is.words ? '. ' + is.words : '') + (find.words ? '. Only it saw: ' + find.words : '') + (at?.[i] ? '. Read its answer' : leftNow(seat).signIn ? '' : '. Choose who sits here'));
    now.push({ el: b, state: is.state, tone: is.tone, came: Boolean(is.came) });
  });
  for (let i = 0; i < free; i++) now.push({ el: box.children[seats.length + i], state: 'free' });
  return now;
}
// ---- Taking a member out, right at its name. For ten seconds the free place gives it back ----
let wentOut = null;
let outAt = 0; // a second click of a double click is not meant for whoever moved up
let lying = false; // the pointer has not moved since a member went, and whoever moved up under it was not pointed at
document.addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) lying = false; });
const canRemove = (i) => i > 0 && state.seats.length > 2 && isIdle();
const undoOut = () => (wentOut && wentOut.left === JSON.stringify(state.seats) ? wentOut : null);
function removeMember(i) {
  if (!canRemove(i)) return;
  const had = state.seats, numbers = chairNumbers(had), name = formatChairLabels(had[i]).providerLabel;
  lying = true;
  outAt = Date.now();
  if (wentOut) clearTimeout(wentOut.timer);
  state.seats = had.map((s, k) => ({ ...s, chair: numbers[k] })).filter((_, k) => k !== i);
  wentOut = { had, name, left: JSON.stringify(state.seats), timer: setTimeout(() => { wentOut = null; drawFlow(); }, 10000) };
  keepSeats();
  announceAccessible(name + ' removed. Undo is at the free place.');
  setTimeout(() => { if (document.activeElement === document.body) flowEl('flowSeats').querySelector('.undo')?.focus({ preventScroll: true }); }, 60);
}
function putBack() {
  const gone = undoOut();
  if (!gone || !isIdle()) return;
  clearTimeout(gone.timer);
  wentOut = null;
  state.seats = gone.had;
  keepSeats();
}
function keepSeats() {
  state.seatsDirty = false;
  shutBubble();
  renderAll();
  callMcpTool('council_set_prefs', { seats: state.seats, quorum: state.quorum }).then((res) => { if (!res.ok) setToast('This counts for now, but could not be saved.'); });
}
function flowFree(soon, i = 0) {
  const b = el(soon ? 'div' : 'button', 'flow-seat free' + (soon ? ' soon' : ''));
  if (soon) { b.append(el('span', 'flow-who'), el('span', 'flow-sign')); b.setAttribute('aria-hidden', 'true'); return b; }
  b.type = 'button';
  const gone = !i && undoOut();
  if (gone) {
    const who = el('span', 'flow-who', gone.name + ' removed');
    who.prepend(el('b', '', 'Undo'));
    b.classList.add('undo');
    b.append(who, el('span', 'flow-sign'));
    b.title = 'Undo: ' + gone.name + ' comes back';
    b.onclick = putBack;
    return b;
  }
  b.append(el('span', 'flow-who', say('Add member', 'Add a member')), el('span', 'flow-sign'));
  b.title = 'Add a member';
  b.onclick = () => (flow.mode === 'answer' || flow.mode === 'behind' ? bringIn() : chooseChair(state.seats.length));
  return b;
}
/** Beside a chat: what that is about right now, and what goes along. Only on a first visit, that nothing changes there and what this is for. */
/** What explains Council is there for the first question. Whoever asked something, or opened something and came back, has read it. */
let metNow = false;
try { metNow = Boolean(localStorage.getItem('council_met')); } catch { /* then it is only for this window */ }
const metBefore = () => metNow || Boolean(state.left?.asks?.length || state.recentRuns?.length);
function haveMet() {
  if (metNow || flow.mode !== 'ask') return;
  metNow = true;
  try { localStorage.setItem('council_met', '1'); } catch { /* nothing lost */ }
}
function besideChat() {
  const now = inEditor && state.chatNow;
  if (now?.what) return 'In your chat: ' + now.what.replace(/[.\s]+$/, '') + '.' + (now.decided ? ' Decided: ' + now.decided.replace(/[.\s]+$/, '') + '.' : '') + ' Members see what you write here, not the chat.';
  if (!inEditor) return '';
  if (!state.firstVisit) return 'Members see what you write here, not the chat.';
  const host = state.hostIde?.provider, name = { claude: 'Claude', codex: 'Codex', gemini: 'Antigravity' }[host];
  return (name && state.seats[0]?.provider === host ? 'Keep talking with ' + name + ' in your chat. It is your Lead here too. ' : 'Your chat goes on as before. ')
    + 'When something matters, ask everyone: each member answers on its own, and you get one next step.';
}
const SECOND_LOOK = 'What needs a second look?';
/** The hint in the box beside a chat. Where the headline has no room, the box asks it. */
function chatHint() {
  if (!inEditor || state.askMode === 'ideas' || inChat()) return;
  const field = flowEl('northStar'), hint = state.parentRunId ? 'Your follow-up…' : state.firstVisit ? 'Ask a question, or describe a decision…' : shortNow() ? SECOND_LOOK : 'Ask everyone…';
  if (field.placeholder !== hint) field.placeholder = hint;
}
/** What stands where the threads meet, for each moment. */
function flowWords(mode) {
  const r = state.review;
  if (mode === 'answer' || mode === 'behind') {
    const cert = r.decisionBrief?.certainty || {}, text = String(extractReviewDeliverable(r) || r.doFirst || '').trim();
    const quiet = (Array.isArray(cert.whyMissing) ? cert.whyMissing : []).filter((m) => m.seat !== 'Other seats').map((m) => memberName(m)); // with one member asked, nobody is missing
    return { sure: howSure(cert), since: sinceWhen(r.createdAt), asked: thoughtOf(r.question).trim(), ...beganWith(r), head: text, sub: [quiet.length ? inWords(quiet) + ' did not come through.' : '', r.finds?.approved && !r.work ? 'You approved this' + (/^(?:earlier today)?$/.test(keptWhen(r.finds.approved) || '') ? '' : ' ' + keptWhen(r.finds.approved)) + '.' : '', r.workProblem || (standaloneCfg && nextOf(r).type === 'do_work' && nextOf(r).executable && nextOf(r).worker && !r.work ? doesIt(nextOf(r).worker) : '')].filter(Boolean).join(' ') };
  }
  if (mode === 'work' && state.holding?.looking) return { head: state.objective.trim(), sub: 'Looking for files that fit. Nobody has your question yet.' };
  if (mode === 'work' && state.holding) {
    const names = [...new Set(whoIsAsked().map((s) => formatChairLabels(s).providerLabel))];
    return { head: state.objective.trim(), sub: 'Goes to ' + inWords(names) + ' in ' + HOLD_MS / 1000 + ' seconds. Nobody has it yet.',
      buttons: [['Take it back', takeBack, 'primary runs-out'], ...(standaloneCfg && leadNow() && state.holding.back.trim() ? [['Ask only my Lead', onlyMyLead]] : [])] };
  }
  if (mode === 'work') {
    const seats = state.liveProgress?.seats || [], total = state.asking?.length || seats.length || state.seats.length;
    const done = seats.filter((s) => s.status === 'complete').length;
    const joining = state.activity === 'synthesizing' || state.liveProgress?.phase === 'synthesizing';
    // Asked in the chat beside the panel, the question comes along with the news of who has answered
    return { joining, head: (roundHere()?.question || state.liveProgress?.question || state.objective).trim() || 'A question from your chat', sub: lineOpen() ? '' : joining ? say('Everyone has answered. Converging on one direction', 'Everyone has answered. Making one next step of it')
      : state.askMode === 'ideas' ? 'Thinking of many, keeping the best three' : state.asking?.length === 1 ? state.asking[0].name + ' is answering' : done + ' of ' + total + ' have answered' };
  }
  const table = inEditor && mode === 'setup' ? panelSetUp() : tableSays();
  if (mode === 'setup' && table) return { head: table[0], sub: table[1], buttons: table[2], joining: table[2].length === 0 };
  if (mode === 'ideas') return { head: 'What do you want ideas for?' };
  if (state.parentRunId) return { head: 'What do you want to ask about it?' };
  // Right after the table was set: who can answer, and what could come first
  const met = metBefore(), alone = !met && slimNow() && askTo() === 'lead' && leadNow().name + ' answers here. For what matters, ask Council.';
  if (table) return { head: 'What are you trying to decide?', sub: met ? '' : alone || table[1], buttons: table[2], met };
  // In the middle of their work: nothing to introduce, only what they want looked at
  return { head: inEditor && !state.firstVisit ? SECOND_LOOK : 'What are you trying to decide?', met,
    sub: met && !(inEditor && state.chatNow?.what) ? '' : (typeof talkOnly === 'function' && talkOnly() ? leadNow().name + ' asks you one question at a time.' : '') || (typeof namedWords === 'function' && namedWords() ? 'Only ' + namedWords() + (namedChairs().length > 1 ? ' answer.' : ' answers.') : '') || alone || besideChat() || say('Every member answers blind. You get one next step.', 'Each member answers on its own. You get one next step.') };
}
/** "Asked yesterday · ", so an earlier answer is never taken for the one to a question just asked. */
const sinceWhen = (at) => { const when = at ? keptWhen(at) : ''; return when && when !== 'earlier today' ? 'Asked ' + (/^\d/.test(when) ? 'on ' : /day$/.test(when) && when !== 'yesterday' ? 'on ' : '') + when + ' \u00b7 ' : ''; };
/** Where an answer's question comes from: the first ask of a follow-up, or the ask a thought was chased from. */
function beganWith(r) {
  if (typeof askOf !== 'function') return { began: '' };
  const first = firstAsk(r.runId, r.question), from = first ? null : askOf({ runId: r.runId })?.from;
  return first ? { began: first.title, beganAt: first.parts[0].key } : from ? { began: 'Came from: ' + inRoom(from.title, 9), beganAt: from.key } : { began: '' };
}
/** What was asked. In a follow-up what it all began with stands in front, so nobody loses it on the way. */
function askedLine(w) {
  const line = el('span', 'asked'), from = /^Came from: /.exec(w.began || '')?.[0] || '', again = w.asked.startsWith('Second round: ');
  if (again && w.began && !from) line.append('Second round'); // the question itself stands in front already
  else line.append(w.since || '', el('span', 'yours', w.asked.replace(/^Second round: /, '')), again ? ' \u203a Second round' : '');
  if (w.began) {
    const back = el('button', 'yours', w.began.slice(from.length));
    back.type = 'button';
    back.onclick = () => openKey(w.beganAt);
    line.prepend(from, back, ' \u203a ');
  }
  scrollArea(line);
  return line;
}
const SURE_TONE = { high: 'var(--green)', medium: 'var(--amber)', low: 'var(--rose)' };
function drawFlowWords(mode) {
  const page = flowEl('flow'), top = flowEl('flowTop'), head = flowEl('flowHead'), sub = flowEl('flowSub'), r = state.review;
  const w = flowWords(mode), project = state.scope === 'repo' ? state.repoName || 'Your project' : 'No project';
  page.classList.toggle('joining', Boolean(w.joining));
  page.classList.toggle('met', Boolean(w.met));
  if (mode === 'answer') tellChat();
  keepPanelPlace(mode);
  const secs = mode === 'work' && !state.holding && !lineOpen() ? document.getElementById('chamberElapsed').textContent.match(/^\d+/)?.[0] : '';
  const line = (w.sub || '') + (secs ? ' · ' + secs + 's · Nothing needed from you' : '');
  if (sub.textContent !== line) sub.textContent = line;
  drawBands(mode);
  drawTweak(mode);
  if (typeof drawLast === 'function') drawLast(mode);
  if (typeof drawDemo === 'function') drawDemo(mode);
  if (standaloneCfg && mode !== 'ask' && mode !== 'ideas' && folderNote?.kind === 'no') folderNote = null; // they went on without it
  const key = JSON.stringify([mode, flow.journey && mode === 'behind' && stageOpen(r), w.head, w.sure, w.since, w.asked, w.began, Boolean(leadBrief()), project, standaloneCfg && [folderWords(), folderNote, folderLoading, isIdle(), Boolean(copyHere())]]);
  if (key === flow.words) return standaloneCfg && copyHere() ? drawCopy() : undefined;
  flow.words = key;
  const later = mode === 'behind' && flow.journey && ['ask', 'work', 'check', 'done'].includes(stageOpen(r)); // past the answer: how sure it was is behind it
  if (w.sure && !r.work && !r.fromLead) top.replaceChildren(...(w.asked ? [askedLine(w)] : [])); // how sure it is stands in the bands
  else if (w.sure && !later) {
    const sure = el('span', 'certain', w.sure);
    const against = (r.decisionBrief?.againstStep || []).length;
    sure.style.setProperty('--sure', !(r.rawSeats || []).length || (r.rawSeats || []).length === 1 ? 'var(--muted)' : against ? 'var(--rose)' : (r.conflicts || []).length ? 'var(--amber)' : SURE_TONE[r.decisionBrief?.certainty?.band] || 'var(--green)');
    top.replaceChildren(sure, ...(w.asked ? [askedLine(w)] : []));
  } else if (standaloneCfg && (mode === 'ask' || mode === 'ideas' || (copyHere() && (['work', 'chat'].includes(mode) || (later && copyHere().runId === r.runId))))) {
    const had = document.activeElement?.id === 'folderSpot';
    top.replaceChildren(...[folderSpot(), copyHere() && copyBox, folderSays()].filter(Boolean));
    folderRuns();
    drawCopy();
    if (had) top.firstChild.focus({ preventScroll: true });
  } else if (mode === 'ask' || mode === 'ideas') {
    const b = el('button');
    b.type = 'button';
    b.id = 'panelFolder';
    b.title = 'Pick another project';
    b.setAttribute('aria-haspopup', 'true');
    b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
    b.append(el('span', '', project));
    b.onclick = () => openList(b, drawPanelFolders);
    b.peeks = () => openList(b, drawPanelFolders, true);
    top.replaceChildren(b);
  } else top.replaceChildren(...(w.asked ? [askedLine(w)] : []));
  const text = w.head || '';
  head.classList.toggle('yours', mode === 'work' && text !== 'A question from your chat'); // while they answer, the question is the headline
  head.classList.toggle('long', (mode === 'answer' && (text.length > 460 || (text.match(/\n/g) || []).length > 3)));
  head.textContent = text;
}
/** A step that needs nothing more than a yes, in the words of its button. Anything else first shows what will be sent. */
/** Their own words for the decision, written right where it stands. What the members came to stays saved. */
const tweaking = (r) => Boolean(r && flow.tweak?.run === r.runId && !r.work);
function drawTweak(mode) {
  const field = flowEl('flowTweak'), on = mode === 'answer' && tweaking(state.review);
  flowEl('flow').classList.toggle('tweaking', on);
  if (field.hidden === !on) return;
  field.hidden = !on;
  if (!on) return;
  field.value = flow.tweak.text;
  field.oninput = () => { flow.tweak.text = field.value; field.style.height = 'auto'; field.style.height = Math.min(field.scrollHeight + 2, Math.round(innerHeight * .38)) + 'px'; };
  field.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); flow.tweak = null; renderAll(); } };
  field.oninput();
  field.focus({ preventScroll: true });
}
/** Keeps their words as the step. In a chat app they go along with the step, because nothing is saved from there. */
async function keepTweak(r, text) {
  const words = String(text || '').trim();
  if (!standaloneCfg) {
    r.agreedStep ||= r.doFirst;
    r.doFirst = words || r.agreedStep;
    if (r.doFirst === r.agreedStep) r.agreedStep = '';
    if (r.decisionBrief?.nextAction) r.decisionBrief.nextAction.headline = r.doFirst;
  } else {
    const res = await callMcpTool('council_finds', { run_id: r.runId, op: 'tweak', text: words, session_id: sessionForFolder(currentFolder()) });
    if (!res.ok || !res.result?.structuredContent?.finds) { setToast(res.error || 'Your change could not be saved.'); return false; }
    takeFinds(r.runId, res.result.structuredContent);
  }
  flow.tweak = null;
  flow.words = flow.buttons = '';
  renderAll();
  return true;
}
/** Their yes. Work starts on a separate copy. A decision with nothing to do here is kept as approved. */
async function approveStep(r, b) {
  if (nextOf(r).type === 'do_work') return doNext(r, b);
  b.disabled = true;
  const res = await callMcpTool('council_finds', { run_id: r.runId, op: 'approve', session_id: sessionForFolder(currentFolder()) });
  b.disabled = false;
  if (!res.ok) return setToast(res.error || 'Your yes could not be saved.');
  takeFinds(r.runId, res.result.structuredContent);
  if (typeof refreshLeft === 'function') refreshLeft();
}
const canApprove = (r) => Boolean(standaloneCfg && !r.work && !extractReviewDeliverable(r) && nextOf(r).executable && ['do_work', 'create_directive'].includes(nextOf(r).type));
/** Changing its words makes sense while nothing was done with it, and only where there is something to say yes to. */
const canTweak = (r) => !r.work && !extractReviewDeliverable(r) && Boolean(r.doFirst) && (canApprove(r) || !standaloneCfg || nextOf(r).type === 'your_step');
const straightOn = (r) => (standaloneCfg && nextOf(r).executable && !r.work && !extractReviewDeliverable(r) ? { do_work: 'Approve →', create_directive: r.finds?.approved ? '' : 'Approve →', reconvene: 'Let them respond to each other \u2192', your_step: 'I\u2019ve done this \u2192' }[nextOf(r).type] || '' : '');
/** Most are behind the step and somebody is not: a yes is there right away, and so is hearing them out. */
const asksRound = (r) => Boolean(nextOf(r).askAgain && !r.work && !r.finds?.approved && !extractReviewDeliverable(r) && r.decisionBrief?.againstStep?.length);
const flowDid = (id) => () => document.getElementById(id).click();
function drawFlowButtons(mode) {
  const box = flowEl('flowDo'), r = state.review;
  const copy = (b) => copyReviewText(String(extractReviewDeliverable(r) || r.doFirst || '').trim()).then(() => flashCopiedBtn(b, '✓ Copied'));
  const byHand = inEditor && !hostCapabilities?.message; // an editor that takes no messages: the step goes into its chat by hand
  const find = mode === 'behind' && openFind(r);
  const list = mode === 'answer' && tweaking(r) ? [
    [canApprove(r) ? 'Approve my version →' : 'Save my version', async (b) => { b.disabled = true; const yes = canApprove(r); if (await keepTweak(r, flow.tweak.text)) { if (yes) await approveStep(state.review, flowEl('flowDo').firstElementChild); } else b.disabled = false; }, 'primary'],
    canApprove(r) && ['Save it, not yet approved', () => keepTweak(r, flow.tweak.text)],
    ['Cancel', () => { flow.tweak = null; renderAll(); }, 'plain'],
  ].filter(Boolean) : find ? findButtons(r, find) : flow.journey && mode === 'behind' && stageOpen(r) !== 'answers' ? stageButtons(r, stageOpen(r)) : mode === 'answer' ? [
    byHand ? ['Copy', copy, 'primary'] : straightOn(r) ? [straightOn(r), (b) => (canApprove(r) ? approveStep(r, b) : takeTheStep(r, b)), 'primary', nextOf(r).worker?.reason || ''] : [r.finds?.approved && nextOf(r).type === 'create_directive' ? 'Get the instructions →' : yesIsNext(r) ? 'Continue →' : document.getElementById('playbackSendBtn').textContent, flowDid('playbackSendBtn'), 'primary'],
    asksRound(r) && ['Let them respond', () => askThemAgain(r), '', 'They see each other\u2019s points, without names, and keep or change their view. It uses your plans once more.'],
    ['More', openMore, 'more'],
  ].filter(Array.isArray) : mode === 'behind' ? (readsOf(r) ? memberButtons(r) : [
    ...(r.work ? [] : [canApprove(r) ? ['Approve →', (b) => approveStep(r, b), 'primary'] : ['To the ' + (consensus(r) ? 'decision' : 'next step') + ' →', () => openStage('next'), 'primary']]),
    ['More', openMore, 'more'],
  ].filter(Array.isArray)  ) : (flowWords(mode).buttons || []).map(([label, go, look]) => [label, go, look === 'ghost' ? 'plain' : look === 'primary' && mode === 'ask' && state.objective.trim() ? '' : look]);
  const key = JSON.stringify([mode, r?.runId, tweaking(r), find?.i, mode === 'behind' && readsOf(r), r?.work?.status, list.map((b) => [b[0], b[2]])]);
  if (key === flow.buttons) return;
  flow.buttons = key;
  const was = box.firstElementChild?.getClientRects().length && boxOf(box.firstElementChild);
  box.replaceChildren(...list.map(([label, go, look = '', why = '']) => {
    const b = el('button', 'btn ' + look, label);
    b.type = 'button';
    b.onclick = () => go(b);
    if (why) b.title = why;
    if (look.includes('more')) { b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-haspopup', 'true'); b.peeks = () => go(b, true); }
    return b;
  }));
  if (was) queueMicrotask(() => growFrom(box.firstElementChild, was)); // one main button turns into the next
}
/** Below the step, for who opens it: files and lines, what they disagreed on, the exact models, time and cost. */
function drawFlowDetails(mode) {
  const box = flowEl('flowDetails'), r = state.review, open = mode === 'answer' && state.details;
  const key = open ? JSON.stringify([r.runId, state.branch, r.decisionBrief?.cost, Boolean(state.verification)]) : '';
  if (key === flow.details) return;
  flow.details = key;
  if (!open) return box.replaceChildren();
  drawDetails(box, r);
  const row = el('div', 'details-do');
  [['Every raw answer', () => { inspecting = true; selectDevInspectorTab('seats'); renderDevInspector(); }], ['Save as a file', flowDid('exportReviewBtn')]].forEach(([label, go]) => {
    const b = el('button', 'btn', label);
    b.type = 'button';
    b.onclick = go;
    row.append(b);
  });
  box.append(row);
}
function drawFlowPane(mode) {
  if (mode === 'work') return livePane();
  if (mode !== 'behind') return;
  const r = state.review, at = answersAtSeats(r), i = at.findIndex((a) => a && a.name === readsOf(r));
  const find = i < 0 ? null : openFind(r), stage = flow.journey ? stageOpen(r) : 'answers';
  const key = JSON.stringify([r.runId, stage !== 'answers' && stagePaneKey(r, stage), i, find?.i, r.finds, state.details, seatsOf(r).map((s) => [s.provider, s.model])]);
  if (key === flow.shown) return;
  flow.shown = key;
  const pane = flowEl('flowPane');
  if (pane.childElementCount && pane.getClientRects().length && !restsNow()) pane.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  pane.replaceChildren();
  if (stage !== 'answers') return stagePane(pane, r, stage);
  if (find) return findPane(pane, r, at[i], find);
  (i < 0 ? togetherPane : memberPane)(pane, r, at, i);
}
/** The size of the step or the question: as large as leaves it whole. Only a very long one scrolls. */
function fitFlow() {
  const page = flowEl('flow'), stage = flowEl('flowStage'), say = flowEl('flowSay'), head = flowEl('flowHead'), mode = flow.mode;
  const room = page.parentElement.clientWidth, n = state.seats.length, count = flowEl('flowSeats').childElementCount - (flowEl('flowSeats').querySelectorAll('.free').length > 1 ? 1 : 0), rows = Number(flowEl('flowSeats').style.getPropertyValue('--rows')) || 1;
  page.classList.toggle('tall', room <= 900 || shortNow());
  page.classList.toggle('brief', shortNow());
  chatHint();
  drawSlimBar();
  page.classList.toggle('close', room > 900 && room < 1160);
  const cut = () => page.matches('.tall') && [...page.querySelectorAll(shortNow() ? '.flow-name,.flow-ai' : '.flow-name')].some((name) => name.scrollWidth > name.clientWidth + 1);
  page.classList.remove('led');
  if (!page.matches('.tall,.brief,.close') && [...page.querySelectorAll('.flow-name')].some((name) => name.querySelector('i') && name.scrollWidth > name.clientWidth + 1)) page.classList.add('led');
  page.classList.toggle('many', !shortNow() && room / Math.max(1, count) < 64);
  page.classList.remove('stair', 'snug', 'low', 'lower', 'lowest');
  if (cut()) page.classList.add(page.matches('.many') ? 'stair' : 'snug'); // every name stays whole
  if (!shortNow() && page.matches('.snug') && cut()) { page.classList.remove('snug'); page.classList.add('many', 'stair'); }
  const pitch = Math.max(46, Math.min(88, Math.floor((stage.clientHeight - 40) / rows)));
  stage.style.setProperty('--pitch', pitch + 'px');
  stage.style.setProperty('--sign', Math.min(56, Math.round(pitch * .74)) + 'px');
  if (!(mode === 'work' && flow.journey)) {
    head.style.removeProperty('--head');
    head.style.maxHeight = say.style.paddingTop = live.size = '';
  }
  stage.style.removeProperty('--gap');
  const tall = page.classList.contains('tall');
  // From where the parts stand, not from what scrolls: while the words slide in, that counts the slide as well
  const css = getComputedStyle(say), inside = () => say.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
  const past = () => {
    const parts = [...say.children].filter((p) => p.offsetHeight), last = parts[parts.length - 1];
    return last ? last.offsetTop + last.offsetHeight - parts[0].offsetTop - inside() : 0;
  };
  const over = () => (past() > 1 ? past() : 0);
  if (mode === 'work' && flow.journey) return fitLive(tall);
  if (mode !== 'answer' && mode !== 'work') {
    // With little height the threads get shorter first
    for (const gap of [44, 30, 22]) if (tall && over() > 0) stage.style.setProperty('--gap', gap + 'px');
    // Then the empty box and the headline, so the button is there without scrolling. The sentence goes last
    if (tall && (mode === 'ask' || mode === 'ideas')) {
      if (over() > 0) page.classList.add('low');
      for (const size of [22, 20]) if (over() > 0) head.style.setProperty('--head', size + 'px');
      if (over() > 0) page.classList.add('lower');
      const first = flowEl('flowDo').firstElementChild; // still cut off: the bubble has the exact models as well
      if (page.matches('.slim') ? over() > 0 : first && first.getBoundingClientRect().bottom > say.getBoundingClientRect().bottom - 12) page.classList.add('lowest');
    }
    return;
  }
  const long = head.classList.contains('long'), text = head.textContent.length, ways = flowEl('flowBands');
  ways.classList.remove('short');
  ways.style.maxHeight = '';
  const spare = () => (tall ? Math.max(0, stage.clientHeight - 10 - say.offsetTop - say.offsetHeight) : 0) - Math.ceil(past());
  const rest = () => { if (ways.matches('.short')) ways.style.maxHeight = Math.min(320, Math.max(52, ways.offsetHeight + spare())) + 'px'; }; // what is left goes to them
  if (!long) {
    // A short step may be large. A long one in large letters is hard to read, even when it fits
    const sizes = tall ? [30, 26, 23, 20, 18, 16.5] : [44, 38, 33, 28, 24, 21, 18.5];
    const from = text > 300 ? 4 : text > 200 ? 3 : text > 120 ? 2 : text > 70 ? 1 : 0;
    for (const size of sizes.slice(Math.min(from, sizes.length - 1))) {
      head.style.setProperty('--head', size + 'px');
      if (over() > 0 && size <= 28) ways.classList.add('short'); // the step comes first, and these scroll
      if (over() <= 0) return rest();
    }
  }
  rest();
  head.style.maxHeight = Math.max(96, head.offsetHeight - Math.max(0, over())) + 'px';
}
/**
 * Puts everything on one line: the middle of the question box at the height of the Lead. Gives the height at which the threads meet.
 */
function alignFlow(stage) {
  const say = flowEl('flowSay'), box = document.getElementById('composerCard'), asks = flow.mode === 'ask' || flow.mode === 'ideas', seats = flowEl('flowSeats'), half = seats.offsetTop + seats.offsetHeight / 2;
  if (flowEl('flow').classList.contains('tall')) { say.style.top = ''; return half; }
  let lift = 0;
  if (asks && box?.offsetHeight) {
    const now = parseFloat(say.style.top) || 0, parts = [...say.children].filter((p) => p.offsetHeight), last = parts[parts.length - 1];
    let middle = box.offsetHeight / 2 - now;
    for (let e = box; e && e !== stage; e = e.offsetParent) middle += e.offsetTop;
    const top = say.offsetTop - now, over = 8 - top - parts[0].offsetTop, under = stage.clientHeight - 8 - top - last.offsetTop - last.offsetHeight;
    lift = Math.round(Math.min(Math.max(half - middle, over), Math.max(under, over)));
    say.style.top = lift + 'px';
    return middle + lift;
  }
  say.style.top = '';
  return half;
}
/** What stood on the page of the question, as it looked when it was sent. The words themselves go up, so the box is empty here. */
function leavesOf() {
  if (restsNow() || document.hidden) return null;
  const stage = boxOf(flowEl('flowStage')), dot = flowEl('flowEnd'), parts = [flowEl('flowTop'), flowEl('flowHead'), document.getElementById('composerCard'), ...document.querySelectorAll('#flowSeats .free')];
  return {
    dot: dot && !flow.journey ? [Number(dot.getAttribute('cx')), Number(dot.getAttribute('cy'))] : null,
    parts: parts.filter((n) => n?.getClientRects().length).map((n) => {
      const c = n.cloneNode(n.id !== 'composerCard'), b = boxOf(n), zoom = n.currentCSSZoom || 1; // of the box only its frame: its words are on their way, and its buttons were pressed
      c.classList.add('flow-leaves');
      c.inert = true;
      c.setAttribute('aria-hidden', 'true');
      Object.assign(c.style, { left: b.x / zoom + 'px', top: b.y / zoom + 'px', width: b.w / zoom + 'px', height: b.h / zoom + 'px' });
      return c;
    }),
    lines: [...document.querySelectorAll('#flowLines .flow-thread[data-state="free"]:not([hidden])')].map((n) => n.cloneNode(true)), stage,
  };
}
/** It fades where it stood, while the page of the members comes up. */
function fadeLeaves(left) {
  const gone = [...left.parts, ...left.lines], svg = flowEl('flowLines');
  lightOfPress?.firstElementChild.getAnimations().forEach((a) => a.cancel()); // no light without its button
  flowEl('flow').append(...left.parts); // after the real ones, so whoever looks for a part by its name still finds the real one
  left.lines.forEach((g) => { g.classList.add('flow-leaves'); svg.append(g); });
  for (const n of gone) n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: n.id === 'flowHead' ? 140 : 260, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => n.remove());
}
const SLIDE_MS = 420;
/** How much of the way the white point still has to go, from where the threads met to its stop on the line. */
function slideLeft() {
  const s = flow.slides, t = s ? (performance.now() - s.at) / SLIDE_MS : 1;
  if (t >= 1) { flow.slides = null; return 0; }
  return (1 - Math.max(0, t)) ** 3;
}
/** Draws the threads from where the members stand to where they meet. */
function drawThreads(now) {
  const svg = flowEl('flowLines'), stage = flowEl('flowStage'), page = flowEl('flow');
  if (!stage.clientWidth) return;
  const meet = alignFlow(stage), tall = page.classList.contains('tall'), zero = boxOf(stage), gap = boxOf(flowEl('flowGap')), words = boxOf(flowEl('flowSay'));
  // On a narrow page the threads run right into the folder, because that is what everyone looks at
  const docks = tall && page.classList.contains('docks');
  placeStops();
  const journey = flow.journey, docks2 = journey && Object.fromEntries([...flowEl('flowPath').children].map((b) => { const c = boxOf(b.firstChild); return [b.dataset.stage, tall ? [c.x - zero.x + c.w / 2, c.y - zero.y - 5] : [c.x - zero.x - 4, c.y - zero.y + c.h / 2]]; }));
  const end = journey ? [tall ? docks2[journey.at][0] : words.x - zero.x + 2, tall ? words.y - zero.y + 4 : meet] : tall ? [zero.w / 2, gap.y - zero.y + gap.h + (docks ? parseFloat(getComputedStyle(flowEl('flowSay')).paddingTop) : -7)] : [words.x - zero.x + 14, meet];
  const left = journey ? slideLeft() : 0, from0 = left && flow.slides.dot, slid = ([x, y]) => (left ? [x + (from0[0] - x) * left, y + (from0[1] - y) * left] : [x, y]);
  const halts = journey && haltsAt(zero, tall ? 0 : docks2.ask[0] + 15), wide = tall ? 5 : 10;
  const built = now.map((n) => n.state === 'free').join() + tall;
  if (svg.dataset.built !== built) {
    svg.dataset.built = built;
    svg.innerHTML = now.map((n, i) => {
      let d = '';
      if (n.state === 'free') d = '<path data-j="0" stroke-width="1.2" stroke-dasharray="3 5"/>';
      else {
        for (let j = -wide; j <= wide; j++) d += '<path data-j="' + j + '" class="' + (j ? 'fine' : 'core') + '" pathLength="100" stroke-dasharray="100 0" stroke-opacity="' + (j ? (.34 - Math.abs(j) * (.24 / wide)).toFixed(3) : .92) + '" stroke-width="' + (j ? .75 : 1.35) + '"/>';
        d += '<path data-j="0" class="run" pathLength="100"/><circle class="knot" r="5"/><circle class="halt" r="5"/>';
      }
      // Its color from the start, or it would come in dark and change in sight
      const own = getComputedStyle(n.el).getPropertyValue('--tone') || 'var(--muted)';
      return '<g class="flow-thread" data-state="' + n.state + '" style="--n:' + i + ';--own:' + own + ';--tone:' + own + '">' + d + '</g>';
    }).join('') + '<path id="flowBack"/><path id="flowTreeLine" hidden/><path id="flowForkLine" hidden/><circle id="flowForkLight" r="3.6" hidden/><path id="flowHold"/><circle id="flowEnd" r="5.5"/>';
  }
  const row = boxOf(flowEl('flowSeats')), seatsEnd = row.y - zero.y + row.h + 3; // on a narrow page they all start under the names
  now.forEach((n, i) => {
    const g = svg.children[i], sign = boxOf(n.el.lastChild);
    g.toggleAttribute('hidden', !sign.w); // a place that is not shown has no thread
    // The signature is a drawing in a square. A thread starts at the edge of the drawing
    const from = tall ? [sign.x - zero.x + sign.w / 2, seatsEnd] : [sign.x - zero.x + sign.w * (n.state === 'free' ? .87 : 1), sign.y - zero.y + sign.h / 2];
    const own_ = halts?.[i], stays = own_ && (journey.at === 'answers' || n.state === 'silent');
    const [x, y] = from, [ex, ey] = stays ? [own_.x - 6, own_.y] : journey && n.state !== 'free' ? slid(docks2[dockOf(i, journey)] || docks2.next) : end, w = ex - x, h = ey - y, spread = Math.min(tall ? 3.4 : 3.6, (tall ? h : w) / (tall ? 18 : 60));
    for (const path of g.querySelectorAll('path')) {
      const a = Number(path.dataset.j) * spread;
      path.setAttribute('d', tall
        ? 'M' + x + ' ' + y + 'C' + (x + a) + ' ' + (y + h * .45) + ' ' + (ex - a * .35) + ' ' + (y + h * .5) + ' ' + ex + ' ' + ey
        : 'M' + x + ' ' + y + 'C' + (x + w * .41) + ' ' + (y + a) + ' ' + (x + w * .56) + ' ' + (ey - a * .35) + ' ' + ex + ' ' + ey);
      // Someone who would do something else does not reach the step
      if (!path.classList.contains('run') && n.state !== 'free') path.setAttribute('stroke-dasharray', n.tone === 'against' && !journey ? '80 100' : '100 0');
    }
    const halt = g.querySelector('.halt');
    if (halt) {
      halt.setAttribute('class', 'halt' + (own_?.seen ? ' on' : '') + (own_?.state === 'complete' ? ' full' : ['failed', 'cooldown'].includes(own_?.state) ? ' none' : ''));
      if (own_) { halt.setAttribute('cx', own_.x); halt.setAttribute('cy', own_.y); }
    }
    // The thread keeps the color of its member. How it stands to the step is a sign of its own on it
    const knot = g.querySelector('.knot'), tone = { partly: now.some((o) => o.tone === 'against') ? '' : 'var(--amber)', // beside someone who is against it, the others back the step
       against: 'var(--rose)', found: 'var(--rose)', flag: 'var(--amber)' }[n.tone];
    knot?.classList.toggle('on', Boolean(tone && sign.w));
    if (knot && tone && sign.w) {
      const way = g.querySelector('.core') || g.firstChild, p = way.getPointAtLength(way.getTotalLength() * (['found', 'flag'].includes(n.tone) ? .93 : n.tone === 'partly' ? .6 : .8));
      knot.setAttribute('cx', p.x);
      knot.setAttribute('cy', p.y);
      knot.style.fill = tone;
    }
    const own = getComputedStyle(n.el).getPropertyValue('--tone') || 'var(--muted)';
    g.dataset.state = n.state;
    g.style.setProperty('--own', own);
    g.style.setProperty('--tone', own);
  });
  const dot = flowEl('flowEnd');
  const stop = left ? boxOf(flowEl('flowPath').querySelector('[data-stage="' + journey.at + '"] .flow-dot')) : null, on = left ? slid([stop.x - zero.x + stop.w / 2, stop.y - zero.y + stop.h / 2]) : end;
  dot.setAttribute('cx', on[0]);
  dot.setAttribute('cy', on[1]);
  dot.classList.toggle('slides', left > 0);
  drawBack(zero);
  drawGlide(zero);
  drawFork(zero);
  placeTree(zero);
  lightThread();
}
/** An answer is in: its light runs down the thread of that member, once, and its stop takes it up. Nothing waits for it. */
function sendLight(i) {
  const svg = flowEl('flowLines'), thread = svg.children[i], way = thread?.querySelector('.core'), dot = thread?.querySelector('.halt.on') || flowEl('flowPath').querySelector('[data-stage="answers"] .flow-dot');
  if (!way || !dot || restsNow() || document.hidden) return;
  const own = thread.style.getPropertyValue('--own'), long = way.getTotalLength(), zero = boxOf(flowEl('flowStage')), at = boxOf(dot);
  const light = (r, frames, timing) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('class', 'flow-light');
    c.setAttribute('r', r);
    c.style.fill = own;
    svg.append(c);
    return c.animate(frames, { fill: 'both', ...timing }).finished.then(() => c.remove(), () => c.remove());
  };
  const steps = Array.from({ length: 25 }, (_, k) => { const p = way.getPointAtLength(long * k / 24); return { transform: 'translate(' + p.x + 'px,' + p.y + 'px)', opacity: k ? 1 : 0 }; });
  const to = 'translate(' + (at.x - zero.x + at.w / 2) + 'px,' + (at.y - zero.y + at.h / 2) + 'px)';
  light(4.5, steps, { duration: 760, easing: 'cubic-bezier(.45,0,.4,1)' });
  light(11, [{ transform: to + ' scale(1)', opacity: .75 }, { transform: to + ' scale(2.3)', opacity: 0 }], { delay: 720, duration: 520, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'none' });
}
function holdPath({ x, y, top, bottom, left, right }) {
  if (left !== undefined) return 'M' + left + ' ' + y + 'H' + right;
  if (bottom <= top) return '';
  const middle = (top + bottom) / 2, bend = y < top || y > bottom ? 'M' + x + ' ' + y + 'C' + (x - 26) + ' ' + y + ' ' + (x - 26) + ' ' + middle + ' ' + x + ' ' + middle : '';
  return bend + 'M' + x + ' ' + top + 'V' + bottom;
}
/**
 * The thread of whoever is pointed at stands out. So does that of whoever said the words that are open or pointed at, and it runs
 * into those words, whether that member agrees with the step or not: here it is about who said it.
 */
function lightThread() {
  const svg = flowEl('flowLines'), reads = [...document.querySelectorAll('.flow-seat')].findIndex((b) => b.getAttribute('aria-pressed') === 'true');
  const words = flow.said && flow.said.isConnected && flow.said.offsetParent ? flow.said : reads >= 0 && flow.mode === 'behind' ? flowEl('flowPane') : null;
  const said = !words ? [] : words.dataset.by ? words.dataset.by.split(',').map(Number) : reads >= 0 ? [reads] : [];
  lightPath();
  const near = flow.near && flow.journey ? tookPart(flow.near) : [];
  const picks = flow.pick >= 0 ? [flow.pick] : near.length ? near : said, says = words && flow.mode !== 'work' && (flow.pick < 0 || said.includes(flow.pick)) ? said : [];
  const threads = [...svg.querySelectorAll('.flow-thread')];
  svg.classList.toggle('picks', picks.length > 0);
  svg.classList.toggle('says', says.length > 0);
  threads.forEach((g, i) => { g.classList.toggle('lit', picks.includes(i)); g.classList.toggle('says', says.includes(i)); });
  if (!says.length) return;
  svg.style.setProperty('--says', says.length === 1 ? threads[says[0]].style.getPropertyValue('--own') : 'var(--ink)');
  // The line beside those words, as far as they can be seen. When the thread comes in elsewhere, it bends on to them
  const zero = flowEl('flowStage').getBoundingClientRect(), box = words.getBoundingClientRect(), all = (words.closest('#flowPane,#flowBands') || words).getBoundingClientRect(), dot = flowEl('flowEnd');
  const x = Number(dot.getAttribute('cx')), top = Math.max(box.top, all.top) - zero.top, bottom = Math.min(box.bottom, all.bottom) - zero.top;
  const y = Number(dot.getAttribute('cy'));
  flowEl('flowHold').setAttribute('d', holdPath(flowEl('flow').classList.contains('tall') ? { x, y, left: all.left - zero.left, right: all.right - zero.left } : { x, y, top, bottom }));
}
function drawFlow() {
  const page = flowEl('flow');
  if (!page) return;
  const on = flowShows();
  if (on !== flow.on) {
    flow.on = on;
    document.body.classList.toggle('flow-on', on);
    renderCouncilTable(); // the seats elsewhere are only drawn while someone can see them
  }
  if (!on) return;
  if (carry.on) return drawThreads(flow.now); // a member in someone's hand takes its thread along
  const mode = flowMode();
  if (mode !== 'answer' && mode !== 'behind') flow.behind = '';
  const at = (id) => document.getElementById(id).getBoundingClientRect();
  const held = flow.held && mode === 'work' && !state.holding ? at('flowHead') : null;
  flow.held = mode === 'work' && Boolean(state.holding);
  if (held) { flowEl('flowPath').classList.add('opens'); lying = true; }
  const was = flow.mode && mode !== flow.mode ? { flowSeats: at('flowSeats'), composerCard: at('composerCard'), typed: at('northStar').width ? at('northStar') : null, head: at('flowHead'), size: parseFloat(getComputedStyle(flowEl('flowHead')).fontSize), waited: flow.mode === 'work', stops: lineOpen() ? Object.fromEntries([...document.querySelectorAll('#flowPane .live-row')].map((n) => [n.dataset.by, n.getBoundingClientRect()])) : null, met: document.querySelector('#flowPath [data-stage="next"]')?.getBoundingClientRect(), ghost: flowEl('flowHead').cloneNode(true), left: mode === 'work' ? leavesOf() : null } : null;
  if (was) { was.ghost.removeAttribute('id'); was.ghost.setAttribute('aria-hidden', 'true'); was.ghost.className = 'flow-ghost'; was.ghost.style.fontSize = was.size + 'px'; }
  if (mode !== flow.mode) {
    if (mode !== 'setup') haveMet();
    if (flow.mode) lying = true; // the page changes under a mouse that lies still
    flow.mode = mode;
    if (mode !== 'work') { live.open.clear(); live.peek.clear(); page.classList.remove('opened'); }
    page.dataset.mode = mode;
    document.body.classList.toggle('flow-open', ['answer', 'behind', 'chat'].includes(mode));
  }
  if (mode === 'answer' || mode === 'behind') keepLooking(state.review);
  const before = was ? null : flow.now;
  flow.now = drawFlowSeats(mode);
  drawPath(mode);
  if (state.review?.work?.status === 'working' && (mode === 'answer' || mode === 'behind')) watchWork(state.review.runId);
  drawSlimBar();
  drawFlowWords(mode);
  page.classList.toggle('at-work', mode === 'behind' && Boolean(state.review?.work));
  page.classList.toggle('docks', flowEl('flowTop').firstElementChild?.id === 'folderSpot' && !flowEl('flowTop').querySelector('.copy-box'));
  drawFlowButtons(mode);
  drawTree();
  drawFlowPane(mode);
  drawFlowDetails(mode);
  drawRemark(mode);
  drawDoing();
  flowEl('devSwitch')?.setAttribute('aria-checked', String(state.details));
  withFolded(fitWithLine);
  if (standaloneCfg) freshList();
  if (was) flow.slides = was.left?.dot && flow.journey ? { dot: was.left.dot, at: performance.now() } : null;
  drawThreads(flow.now);
  if (was) flowEl('flowLines').querySelectorAll('.flow-light').forEach((n) => n.remove());
  else if (mode === 'work') flow.now.forEach((n, i) => { if (n.came && before?.[i] && !before[i].came) sendLight(i); });
  placeSignIn();
  if (held) openLine(held);
  if (was) unfoldFlow(was, mode);
  else if (mode === 'chat' && flow.waits && !state.chatAsk && !restsNow()) {
    // What the Lead says opens below the question, one part shortly after the other
    [...document.querySelectorAll('#leadTalk .talk-turn:last-child>:not(.talk-me)')].forEach((n, i) => n.animate([{ transform: 'translateY(6px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, delay: Math.min(i, 4) * 50, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' }));
  }
  flow.waits = Boolean(state.chatAsk);
}
/** Someone who wants less movement gets none. */
const restsNow = () => document.body.classList.contains('calm-mode') || matchMedia('(prefers-reduced-motion:reduce)').matches;
/**
 * From one screen to the next, everything comes from where it was. What someone typed rises out of the box and becomes the
 * headline. When the answer is there it goes up into the small line, and the answer opens from the point where the threads meet.
 * Only what changed moves, and nothing waits for it.
 */
function unfoldFlow(was, mode) {
  if (restsNow()) return;
  const page = flowEl('flow'), head = flowEl('flowHead'), tall = page.classList.contains('tall'), out = 'cubic-bezier(.23,1,.32,1)', runs = [];
  let moved = false;
  const play = (n, from, ms, delay = 0, easing = out) => { if (n?.animate && n.getClientRects().length) runs.push(n.animate([from, { transform: 'none', opacity: 1 }], { duration: ms, delay, easing, fill: 'backwards' })); };
  /** From an older place and size to where it stands now. */
  const come = (n, old, size, ms) => {
    const now = n.getBoundingClientRect();
    if (!now.width || !old?.width) return;
    const scale = size ? size / parseFloat(getComputedStyle(n).fontSize) : 1;
    n.style.transformOrigin = '0 0';
    play(n, { transform: 'translate(' + (old.left - now.left) + 'px,' + (old.top - now.top) + 'px) scale(' + scale + ')', opacity: size ? .7 : 1 }, ms);
  };
  for (const id of ['flowSeats', 'composerCard']) {
    const n = document.getElementById(id), now = n.getBoundingClientRect(), old = was[id];
    if (now.width && old.width && Math.abs(old.left - now.left) + Math.abs(old.top - now.top) > 2) { come(n, old, 0, 380); moved = moved || id === 'flowSeats'; }
  }
  const short = head.textContent.length < 160, top = flowEl('flowTop');
  if (mode === 'work') {
    if (was.left) fadeLeaves(was.left);
    if (flow.slides) moved = true;
    if (was.typed && short) come(head, was.typed, 16, 420); else play(head, { transform: 'translateY(8px)', opacity: 0 }, 300);
    play(flowEl('flowSub'), { opacity: 0 }, 200, 260);
  } else if (was.waited && mode === 'answer') {
    const line = top.querySelector('.asked');
    if (line && was.ghost.textContent.length < 160) {
      // What was asked goes up into its line. This copy is only there for the way
      const now = line.getBoundingClientRect(), g = was.ghost;
      Object.assign(g.style, { position: 'fixed', left: was.head.left + 'px', top: was.head.top + 'px', width: was.head.width + 'px', margin: 0, zIndex: 2, transformOrigin: '0 0', pointerEvents: 'none' });
      page.append(g);
      const goes = g.animate([{ transform: 'none', opacity: 1 }, { opacity: .5, offset: .6 }, { transform: 'translate(' + (now.left - was.head.left) + 'px,' + (now.top - was.head.top) + 'px) scale(' + 15.5 / was.size + ')', opacity: 0 }], { duration: 320, easing: out });
      goes.finished.catch(() => {}).then(() => g.remove());
    }
    play(top, { opacity: 0 }, 220, 140);
    // Out of the point: from the left, or on a narrow page from above
    const from = { transform: tall ? 'translateY(-10px) scale(.97)' : 'translateX(-16px) scale(.97)', opacity: 0 };
    ['flowHead', 'flowPane', 'flowDo'].forEach((id, i) => { const n = flowEl(id); n.style.transformOrigin = tall ? '50% 0' : '0 50%'; play(n, from, 360, 120 + Math.min(i, 2) * 60); });
    if (was.stops && was.met && !tall) { // the next step rises from its own stop
      const now = head.getBoundingClientRect();
      head.style.transformOrigin = '0 0';
      play(head, { transform: 'translate(' + (was.met.left - now.left) + 'px,' + (was.met.top - now.top) + 'px) scale(.5)', opacity: 0 }, 480, 60);
    }
    // What a member found goes from its row to the band it stands in now
    const bands = flowEl('flowBands'), rows = [...bands.children];
    if (!was.stops) play(bands, from, 360, 180);
    else {
      bands.classList.add('moves');
      rows.forEach((n) => { const old = was.stops[(n.dataset.by || '').split(',')[0]], now = n.getBoundingClientRect(); play(n, old?.width ? { transform: 'translate(' + (old.left - now.left) + 'px,' + (old.top - now.top) + 'px)', opacity: 0 } : { transform: 'none', opacity: 0 }, 460, 100); });
      Promise.allSettled(runs.map((r) => r.finished)).then(() => bands.classList.remove('moves'));
    }
  } else {
    // Into the talk, what someone typed goes from the box to where it stands from now on
    const mine = mode === 'chat' && was.typed && state.chatAsk && [...document.querySelectorAll('#leadTalk .talk-me')].at(-1);
    if (mine) come(mine, was.typed, 16, 380);
    const rest = mode === 'chat' ? document.querySelectorAll('#leadTalk>*,#leadTalk .talk-turn>*') : [top, head, flowEl('flowSub'), flowEl('flowBands'), flowEl('flowPane'), flowEl('flowDo')]; // whole: a part that slides inside a box brings up its scroll bar, and all words wrap anew
    for (const n of rest) if (n !== mine && !n.contains(mine || null)) play(n, { transform: 'translateY(6px)', opacity: 0 }, 220);
  }
  // While words slide in they count as longer than they are, so whether there is more below is looked at once more
  Promise.allSettled(runs.map((r) => r.finished)).then(() => scrollAreas.forEach(showMore));
  // A thread stays with its member on the way
  const until = performance.now() + SLIDE_MS + 40, along = () => { if (!flow.on || !flow.now) return; drawThreads(flow.now); if (performance.now() < until) requestAnimationFrame(along); };
  if (runs.length && moved) requestAnimationFrame(along);
}
function setUpFlow() {
  setUpCards(document.querySelector('main.workspace'));
  setUpTrail();
  const move = (id, to) => { const node = document.getElementById(id); if (node) flowEl(to).append(node); };
  ['driftSection', 'followUpPill', 'priorContext'].forEach((id) => move(id, 'flowBox'));
  flowEl('flowBox').append(document.querySelector('.lead-talk-box'));
  move('composerCard', 'flowBox');
  ['ideaCastLine', 'estMeta', 'availNote'].forEach((id) => move(id, 'flowFoot'));
  const dev = el('button', 'dev-switch');
  dev.id = 'devSwitch';
  dev.type = 'button';
  dev.setAttribute('role', 'switch');
  dev.title = 'Branch and commits, files and lines, exact models, time and cost';
  dev.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 8-4 4 4 4M16 8l4 4-4 4"/></svg><span>Dev</span>';
  dev.onclick = () => showDetails(!state.details);
  flowEl('flowFoot').append(dev);
  setUpSlimBar();
  setUpBox();
  scrollArea(flowEl('flowHead'), () => flow.words);
  scrollArea(flowEl('flowPane'), () => flow.shown);
  scrollArea(flowEl('flowBands'), () => flowEl('flowBands').dataset.shown);
  scrollArea(flowEl('flowDetails'), () => flow.details);
  setUpPath();
  setUpFork();
  setUpTree();
  setUpDoing();
  setUpBands();
  setUpLive();
  setUpDemo();
  if (standaloneCfg) setUpGlance(document.getElementById('railHistory'));
  document.addEventListener('close', haveMet, true); // a window of Council was open, so they have looked around
  const seats = flowEl('flowSeats');
  // The threads follow a mouse that points, not one that passes by: otherwise all of them flicker on its way
  let lights = 0;
  const lightSoon = (e, go) => { clearTimeout(lights); if (e.type === 'pointerover') lights = onceAtRest(go, 120); else go(); };
  const point = (e) => { const i = [...seats.children].indexOf(e.target.closest?.('.flow-seat:not(.free,[data-state="off"])')); lightSoon(e, () => { flow.pick = i; lightThread(); }); };
  const leave = (e) => lightSoon(e, () => { flow.pick = -1; lightThread(); });
  seats.addEventListener('pointerover', point);
  seats.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) point(e); });
  seats.addEventListener('pointerleave', leave);
  seats.addEventListener('focusout', leave);
  // Pointing at words shows who said them
  const words = (e) => { if (lying && flow.mode === 'work' && e.type === 'pointerover') return; const by = e.type === 'pointerleave' ? null : e.target.closest?.('[data-by]'); lightSoon(e, () => { flow.said = (by?.isConnected && by) || bandRow(unfolded.id) || null; lightThread(); }); };
  for (const box of [flowEl('flowPane'), flowEl('flowBands')]) ['pointerover', 'pointerleave', 'focusin'].forEach((when) => box.addEventListener(when, words));
  flowEl('flowPane').addEventListener('scroll', () => { if (flow.said) lightThread(); }, { capture: true, passive: true });
  const watch = new ResizeObserver(() => { if (flow.on && flow.now) drawThreads(flow.now); });
  ['flowStage', 'flowSeats', 'flowSay'].forEach((id) => watch.observe(flowEl(id)));
}
`;
