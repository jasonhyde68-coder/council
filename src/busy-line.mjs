/**
 * Nobody should have to wonder whether something is happening. Whatever takes longer than a moment gets a dotted line that
 * runs around it until it is done: the folder while it opens, and any button that was pressed. Standing still, it means
 * waiting for you. No backticks and no dollar-braces in it.
 */
export const BUSY_LINE_CSS = String.raw`
.one-screen .runs{border-color:transparent!important}
.one-screen .line-runs{position:absolute;inset:.8px;width:calc(100% - 1.6px);height:calc(100% - 1.6px);margin:0;overflow:visible;pointer-events:none}
.one-screen .line-runs rect{fill:none;stroke:currentColor;stroke-width:1.6;stroke-dasharray:5 4;animation:lineRuns .7s linear infinite}
@keyframes lineRuns{to{stroke-dashoffset:-18}}
.one-screen.calm-mode .line-runs rect{animation:none}
@media (prefers-reduced-motion:reduce){.one-screen .line-runs rect{animation:none}}
`;

export const BUSY_LINE_JS = String.raw`
// ---- A dotted line that runs around whatever is not done yet ----
const inSight = (node) => Boolean(node?.isConnected && node.getClientRects().length);
/** Starts it, and gives back what ends it. */
function runLine(node) {
  if (!inSight(node) || node.querySelector(':scope > .line-runs')) return () => {};
  const look = getComputedStyle(node), placed = look.position === 'static';
  if (placed) node.style.position = 'relative';
  node.classList.add('runs');
  node.insertAdjacentHTML('beforeend', '<svg class="line-runs" aria-hidden="true"><rect width="100%" height="100%"/></svg>');
  const rect = node.lastElementChild.firstChild;
  rect.setAttribute('rx', Math.max(0, Math.min(parseFloat(look.borderTopLeftRadius) || 0, node.offsetHeight / 2) - 1));
  rect.setAttribute('pathLength', Math.max(1, Math.round(rect.getTotalLength() / 9)) * 9); // whole dots, so there is no seam
  rect.style.animationDelay = -(Date.now() % 700) + 'ms'; // drawn again, it goes on where it was
  return () => {
    node.classList.remove('runs');
    node.querySelector(':scope > .line-runs')?.remove();
    if (placed) node.style.position = '';
  };
}
let lastPress = null;
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('button,a,[role="button"]');
  lastPress = b ? { b, at: performance.now(), inRail: Boolean(b.closest('#rail')) } : null;
}, true);
// These show their own work: the threads, the chat, the folder
const SHOWS_ITSELF = /^council_(?:start|ask|lead|direct|reconvene|collect|browse_folder|workspace_view)$/;
// Looked up again in the background, whatever was pressed: nobody waits for these
const refreshes = (name, args) => (name === 'council_left' && !args.op) || (name === 'council_preview' && args.work_only) || /^council_(?:plan_usage|live_state|set_prefs)$/.test(name);
/** A press that is still not answered after a moment shows it, at what was pressed, or at "Your work" when that list is closed again. */
function showsWait(name, answer, args = {}) {
  const from = lastPress;
  if (!from || performance.now() - from.at > 80 || SHOWS_ITSELF.test(name) || refreshes(name, args)) return;
  let done = null;
  const timer = setTimeout(() => { done = runLine(inSight(from.b) ? from.b : from.inRail ? document.getElementById('railToggleBtn') : null); }, 300);
  answer.finally(() => { clearTimeout(timer); done?.(); });
}
`;
