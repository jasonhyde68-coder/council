/**
 * What Council does with a folder, as a small picture: the folder makes a copy, something changes in the copy, and only a yes brings
 * it back. It stands in the empty space of a narrow home page, plays once when Council opens, and then stands still. Pointing at it
 * or a press plays it again. It is no sign of real work, so it has no names and no numbers. String.raw: no backticks or dollar-braces.
 */
const FOLDER = 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z';
const folderAt = (x, name, inside) => `<g transform="translate(${x} 4) scale(2.7)"><g class="${name}"><path d="${FOLDER}"/><path class="demo-line" d="M7 12h10"/>${inside}</g></g>`;

export const DEMO_HTML = `<div id="flowDemo" hidden><button type="button" aria-label="How Council works on a folder: it makes a copy, changes the copy, and your folder only changes when you say yes. Show it again" title="Council works on a copy. Your folder only changes when you say yes.">
            <svg viewBox="0 0 220 72" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              ${folderAt(2, 'demo-yours', '<path class="demo-change back" pathLength="1" d="M7 15.5h6.5"/>')}
              ${[86, 98, 122, 134].map((x, i) => `<circle class="demo-dot" style="--i:${i}" cx="${x}" cy="38" r="1.9"/>`).join('')}
              <circle class="demo-yes" cx="110" cy="38" r="5"/>
              ${folderAt(153, 'demo-copy', '<path class="demo-change" pathLength="1" d="M7 15.5h6.5"/>')}
              <circle class="demo-light" cx="150" cy="38" r="3"/>
            </svg></button></div>`;

export const DEMO_CSS = String.raw`
#flowDemo{display:none}
#flow.slim:not(.brief)[data-mode="ask"] #flowDemo:not([hidden]){flex:1 1 0;display:grid;place-items:center;min-height:0;margin-block:-5px;overflow:hidden;container-type:size}
#flowDemo button{display:block;width:min(220px,82cqw);padding:8px 0;border:0;background:none;color:var(--ink);opacity:.82;cursor:pointer;transition:opacity .2s}
#flowDemo button:hover{opacity:1}
#flow:has(#northStar:not(:placeholder-shown)) #flowDemo button{opacity:0;pointer-events:none} /* they are writing */
#flowDemo svg{display:block;width:100%;height:auto;overflow:visible}
#flowDemo g path{stroke:currentColor;stroke-width:.75}
#flowDemo .demo-line{opacity:.45}
#flowDemo .demo-copy>path:first-child{stroke:var(--green);stroke-dasharray:1.5 1.6}
#flowDemo .demo-change{stroke:var(--green)!important;stroke-width:1.1!important}
#flowDemo .demo-dot{fill:var(--muted)}
#flowDemo .demo-yes{fill:var(--green);transform-box:fill-box;transform-origin:center}
#flowDemo .demo-light{fill:var(--green);opacity:0}
@container (max-height:78px){#flowDemo button{display:none}}
#flowDemo.plays .demo-copy{animation:demoCopy .9s .45s cubic-bezier(.23,1,.32,1) backwards}
#flowDemo.plays .demo-dot{animation:demoIn .25s calc(1.1s + var(--i)*.09s) backwards}
#flowDemo.plays .demo-change{stroke-dasharray:1;animation:demoDraw .6s 1.9s ease-out backwards}
#flowDemo.plays .demo-yes{animation:demoYes .5s 3.1s cubic-bezier(.2,1.4,.4,1) backwards}
#flowDemo.plays .demo-light{animation:demoLight .85s 3.6s cubic-bezier(.4,0,.3,1)}
#flowDemo.plays .demo-change.back{animation:demoDraw .5s 4.4s ease-out backwards}
@keyframes demoCopy{from{opacity:0;transform:translateX(-56px)}}
@keyframes demoIn{from{opacity:0}}
@keyframes demoDraw{from{stroke-dashoffset:1;opacity:0}1%{opacity:1}to{stroke-dashoffset:0}}
@keyframes demoYes{from{opacity:0;transform:scale(.2)}60%{transform:scale(1.5)}}
@keyframes demoLight{0%{opacity:1}90%{opacity:1}to{opacity:0;transform:translateX(-84px)}}
`;

export const DEMO_JS = String.raw`
/* ---- What Council does with a folder, as a small picture ---- */
let demoSeen = false;
function playDemo() {
  const box = flowEl('flowDemo');
  if (restsNow()) return;
  box.classList.remove('plays');
  void box.offsetWidth; // from the start again
  box.classList.add('plays');
  const turn = playDemo.turn = (playDemo.turn || 0) + 1;
  // Done is done: left on, it would start again whenever the window changes its size
  Promise.allSettled(box.getAnimations({ subtree: true }).map((a) => a.finished)).then(() => { if (turn === playDemo.turn) box.classList.remove('plays'); });
}
/** Only at the empty question. With a real copy next to the folder there is something real to see. */
function drawDemo(mode) {
  const box = flowEl('flowDemo');
  if (!box) return;
  box.hidden = mode !== 'ask' || Boolean(state.parentRunId) || Boolean(standaloneCfg && copyHere());
  if (demoSeen || box.hidden || state.objective?.trim()) return; // while something is written it is not in sight
  requestAnimationFrame(() => { if (demoSeen || !box.firstElementChild.getClientRects().length) return; demoSeen = true; playDemo(); });
}
function setUpDemo() {
  const box = flowEl('flowDemo'), press = box.firstElementChild;
  const play = () => { if (!box.classList.contains('plays')) playDemo(); };
  let pointed = false;
  press.onclick = play;
  press.addEventListener('pointermove', (e) => { if (pointed || e.pointerType !== 'mouse' || !(e.movementX || e.movementY)) return; pointed = true; play(); });
  press.addEventListener('pointerleave', () => { pointed = false; });
}
`;
