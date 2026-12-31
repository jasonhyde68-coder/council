/**
 * The page's side of signing in. All of it is in one place: a small card under the name of that AI in the header. It
 * opens by itself when a member still has to sign in, and every other "Sign in" leads there. One press opens the
 * maker's page, and the member is ready as soon as its own app says so. No backticks and no dollar-braces in it.
 */
export const SIGN_IN_CSS = String.raw`
.one-screen #signIns{position:fixed;z-index:61;top:0;left:0;box-sizing:border-box;width:max-content;max-width:min(320px,calc(100vw - 16px))}
.one-screen .sign-box{display:none;flex-wrap:wrap;align-items:center;gap:8px;box-sizing:border-box;padding:12px 16px;border:1px solid color-mix(in srgb,var(--orb-tint,var(--line)) 45%,var(--line));border-radius:14px;outline:0;background:var(--card);color:var(--ink);box-shadow:0 12px 32px -8px rgb(0 10 24 / .4)}
.one-screen .sign-box.open{display:flex}
.one-screen .sign-box p{flex:1 1 100%;margin:0;font-size:14px;line-height:20px}
.one-screen .sign-box .plan-says{flex:1 1 100%;color:var(--muted);font-size:13px;line-height:18px}
.one-screen .sign-box .plan-says>*{display:block}
.one-screen .sign-box .plan-says>:empty{display:none}
.one-screen .sign-box button{width:auto;min-height:32px;margin:0;padding:6px 12px;border:1px solid var(--line);border-radius:10px;background:none;color:var(--ink);font:inherit;font-size:13px;cursor:pointer}
.one-screen .sign-box button:not(.main){padding-inline:8px;border-color:transparent;color:var(--muted)}
.one-screen .sign-box p~button:not(.main):nth-of-type(1){margin-left:-8px}
.one-screen .sign-box button:not(.main):hover{color:var(--accent)}
.one-screen .sign-box button.main{border-color:var(--blaze);background:var(--blaze);color:var(--on-blaze);font-weight:600}
.one-screen .sign-box button:disabled{opacity:.62}
.one-screen .sign-box form{display:flex;flex:1 1 100%;gap:8px;margin:0}
.one-screen .sign-box input{flex:1 1 0;min-width:0;min-height:32px;box-sizing:border-box;margin:0;padding:6px 12px;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--ink);font:inherit;font-size:14px}
@media (pointer:coarse){.one-screen .sign-box :is(button,input){min-height:44px}}
`;

export const SIGN_IN_JS = String.raw`
// ---- Signing in: one press, sign in on the maker's page, and Council goes on by itself ----
const signing = new Map();
const signHolder = document.createElement('div');
signHolder.id = 'signIns';

const signTrouble = (job) => ['failed', 'late', 'unsure'].includes(job.state) || (job.state === 'waiting' && (job.wrongCode || job.lost));
const signBegan = (job) => !['first', 'in', 'sure'].includes(job.state);
/** What stands at the name of an AI while its sign-in runs. */
function signWord(id) {
  const job = signing.get(id);
  return !job || !signBegan(job) ? null : signTrouble(job) ? ['', 'Try again', 'low'] : ['', 'Signing in…', 'warn'];
}
/** Where an AI stands on the page: at its member, or in the row of plans where no members can be seen. */
function signChip(id) {
  const chip = document.querySelector('.plan-chip[data-ai="' + id + '"]');
  const seat = chip?.getClientRects().length ? null : document.querySelector('.flow-seat[data-seat="' + state.seats.findIndex((s) => s.provider === id) + '"]');
  return seat?.getClientRects().length ? seat : chip;
}
const openSign = () => [...signing.values()].find((job) => job.open);
/** One card at a time, under the name it is about. Without that name on the screen it hangs from the right of the header. */
function placeSignIn() {
  const open = openSign();
  for (const job of signing.values()) job.box.classList.toggle('open', job === open);
  document.querySelectorAll('.plan-chip,.flow-seat[data-seat]').forEach((chip) => (open && chip === signChip(open.id) ? chip.setAttribute('aria-expanded', 'true') : chip.removeAttribute('aria-expanded')));
  if (!open) return;
  const zoom = signHolder.currentCSSZoom || 1, edge = 8;
  const at = [signChip(open.id), document.querySelector('header.topbar')].find((el) => el?.getClientRects().length);
  const from = at ? boxOf(at) : { x: 0, y: 0, w: innerWidth, h: 0 };
  const member = at?.matches('.flow-seat'), beside = member && !at.closest('.tall'); // beside a member it lies over its thread, so nobody else is behind it
  const w = signHolder.offsetWidth * zoom, x = beside ? from.x + from.w + 9 : member ? from.x + from.w / 2 - 40 : at?.matches('.plan-chip') ? from.x : innerWidth - w - 16;
  signHolder.style.left = Math.max(edge, Math.min(x, innerWidth - w - edge)) / zoom + 'px';
  signHolder.style.top = (beside ? Math.max(edge, from.y + from.h / 2 - 26) : from.y + from.h + edge) / zoom + 'px';
}
function showSign(job, on) {
  if (on) for (const other of [...signing.values()]) if (other !== job && other.open) foldSign(other);
  job.open = on;
  placeSignIn();
}
/** Out of the way. What has begun goes on, and its name in the header says so; what has not is over. */
function foldSign(job) {
  if (signBegan(job)) showSign(job, false);
  else job.end('cancelled');
}
let signFirst = true; // until someone says not now
/** Before the first question: whoever sits here and still has to sign in, one after the other. */
function firstSignIn() {
  const waits = (id) => state.providers?.[id]?.cliAvailable && state.providers[id].cliSignedIn === false && state.seats.some((seat) => seat.provider === id && leftNow(seat).signIn);
  const calm = isIdle() && state.view === 'start' && (!flow.on || flow.mode === 'ask') && !document.body.classList.contains('no-table');
  const asked = [...signing.values()].find((job) => job.state === 'first');
  if (asked && (!calm || !waits(asked.id))) asked.end('replaced');
  if (!standaloneCfg || !signFirst || !calm || signing.size || document.querySelector('dialog[open]')) return;
  const id = ['claude', 'codex', 'gemini', 'grok'].find(waits);
  if (id) signInTo(id, { first: true });
}
/** A press on the name of an AI, or on "Sign in" at a member. details: what is known about its plan, for who is signed in. */
async function pressSignIn(id, details) {
  const job = signing.get(id);
  if (job && job.state !== 'first') return job.open ? foldSign(job) : showSign(job, true);
  if ((await signInTo(id, { details })) === 'missing') copySetUp(id);
}
document.addEventListener('pointerdown', (e) => {
  const open = openSign();
  if (open && !signHolder.contains(e.target) && e.target.closest?.('.plan-chip,.flow-seat') !== signChip(open.id)) foldSign(open);
}, true);
document.addEventListener('keydown', (e) => { const open = e.key === 'Escape' && openSign(); if (open) foldSign(open); });
window.addEventListener('resize', () => requestAnimationFrame(placeSignIn));
if (window.ResizeObserver) new ResizeObserver(() => placeSignIn()).observe(signHolder); // it is as wide as its words, and those change
/** Copies what puts the app of an AI on this computer. */
async function copySetUp(id) {
  const windows = /win/i.test(navigator.platform || '');
  await copyReviewText({
    claude: 'npm install -g @anthropic-ai/claude-code',
    codex: 'npm install -g @openai/codex',
    gemini: windows ? 'irm https://antigravity.google/cli/install.ps1 | iex' : 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
    grok: windows ? 'irm https://x.ai/cli/install.ps1 | iex' : 'curl -fsSL https://x.ai/cli/install.sh | bash',
  }[id]);
  const name = memberName({ seat: id });
  setToast(say('Copied the install command for ' + name + '.', 'Copied. This command, in a terminal window, sets up ' + name + '.'));
}
/** These sign the last account out before their page opens. */
const signsOutFirst = (id) => ['codex', 'gemini', 'grok'].includes(id);
/**
 * Signs in to one AI. Hands back how it ended: 'done', 'cancelled', 'missing' when its app is not here, or 'replaced'.
 * another: someone is signed in already. again: that sign-in was refused, so it is about the same account.
 * first: Council asks, nobody pressed anything. details: signed in, and this is what there is to know.
 */
function signInTo(id, { another = false, again = false, first = false, details } = {}) {
  if (!standaloneCfg) return signInElsewhere();
  signing.get(id)?.end('replaced');
  const box = document.createElement('div');
  box.className = 'sign-box';
  box.tabIndex = -1;
  box.setAttribute('role', 'group');
  const job = { id, name: memberName({ seat: id }), another, again, details, box, state: first ? 'first' : details ? 'in' : 'sure' };
  box.setAttribute('aria-label', 'Sign in to ' + job.name);
  box.style.setProperty('--orb-tint', ORB_COLORS[orbKind(id)]);
  const over = new Promise((resolve) => {
    job.end = (how) => {
      const had = box.contains(document.activeElement);
      if (signing.get(id) === job) signing.delete(id);
      if (how === 'done') signFirst = true;
      else if (how === 'cancelled' && job.state !== 'in') signFirst = false;
      job.over = true;
      box.remove();
      if (job.word) renderAll();
      placeSignIn();
      if (had) signChip(id)?.focus({ preventScroll: true });
      resolve(how);
    };
  });
  if (!signHolder.parentElement) document.body.append(signHolder);
  signHolder.append(box);
  signing.set(id, job);
  showSign(job, true);
  if (first || details) drawSignIn(job);
  else if (another && (!again || signsOutFirst(id))) drawSignIn(job, true);
  else runSignIn(job);
  if (!first && !box.contains(document.activeElement)) box.focus({ preventScroll: true });
  return over;
}
/** An editor has no sign-in of its own: Council's own window does it, and the panel follows. */
async function signInElsewhere() {
  const res = await callMcpTool('council_open_table', {});
  if (!res?.ok || res.result?.isError) setToast('Sign in on the computer Council runs on.');
  return 'elsewhere';
}
async function askSignIn(job, args) {
  const res = await callMcpTool('council_cli_login', { provider: job.id, attempt: job.attempt, ...args }).catch(() => null);
  return (res?.ok && res.result?.structuredContent) || { state: 'failed' };
}
async function runSignIn(job, check) {
  // Another window may begin its own; each only hears about the one it began
  Object.assign(job, { state: check ? 'checking' : 'opening', page: '', code: false, wrongCode: false, lost: false, typing: false, sent: false, attempt: Math.random().toString(36).slice(2) + Date.now() });
  drawSignIn(job);
  let now = await askSignIn(job, check ? { step: 'check' } : { another: job.another });
  while (!job.over && now.state === 'waiting') {
    const waits = Boolean(now.page || now.code);
    const same = waits === (job.state === 'waiting') && now.page === job.page && now.code === job.code && !now.wrongCode;
    Object.assign(job, { state: waits ? 'waiting' : check ? 'checking' : 'opening', page: now.page, code: now.code, wrongCode: now.wrongCode });
    if (now.wrongCode) job.sent = false;
    if (!same) drawSignIn(job);
    now = await askSignIn(job, { step: 'look', rev: now.rev });
  }
  if (now.state === 'late' && !job.over) now = { ...(await askSignIn(job, { step: 'cancel' })), state: 'late' }; // how it stands once the app has ended
  if (job.over) return;
  if (now.providers) state.providers = now.providers;
  if (['failed', 'late', 'unsure'].includes(now.state)) {
    job.state = now.state;
    drawSignIn(job);
    return renderAll(); // the app may have signed out, so it may stand differently everywhere
  }
  job.end(now.state);
  if (now.state !== 'done') return;
  setToast(state.providers?.[job.id]?.ready ? 'You are signed in. ' + job.name + ' is ready.' : 'You are signed in to ' + job.name + '.');
  // What is left of this plan, and which models it has
  const left = await callMcpTool('council_plan_usage', { after_answer: true }).catch(() => null);
  if (left?.result?.structuredContent?.providers) {
    state.providers = left.result.structuredContent.providers;
    renderAll();
  }
}
const isSignedOut = (job) => state.providers?.[job.id]?.cliSignedIn === false;
async function cancelSignIn(job) {
  const began = signBegan(job);
  job.end('cancelled');
  if (!began) return;
  const now = await askSignIn(job, { step: 'cancel' });
  if (now.stuck) setToast('Cancelled, but the sign-in of ' + job.name + ' may still be running.');
  if (!now.providers) return;
  state.providers = now.providers;
  renderAll();
  if (job.another && isSignedOut(job)) setToast('Cancelled. ' + job.name + ' is signed out now.');
}
/** The card: what is going on, and what can be done about it. */
function drawSignIn(job, focus) {
  const { box, name } = job;
  const at = document.activeElement;
  const had = focus || (at !== box && box.contains(at)) || (at === document.body && job.open && (job.wrongCode || job.lost)); // the field was off while the code was looked at
  const typed = box.querySelector('input')?.value || '';
  const cancel = ['Cancel', () => cancelSignIn(job)];
  const again = ['Try again', () => runSignIn(job), 'main'];
  const close = ['Close', () => job.end('cancelled')];
  const signedOut = job.another && isSignedOut(job) ? ' You are signed out of ' + name + ' now.' : '';
  const openPage = job.page && ['Open page', () => {
    window.open(job.page, '_blank', 'noopener');
    // This one cannot come back by itself when the app takes a code: the page shows it
    if (job.code) { job.typing = true; drawSignIn(job, true); }
  }];
  const [words, steps] = {
    first: ['Sign in, and ' + name + ' can answer.', [['Sign in', () => runSignIn(job), 'main'], ['Not now', close[1]]]],
    in: ['You are signed in to ' + name + '.', [['Use another account', () => { Object.assign(job, { state: 'sure', another: true }); drawSignIn(job, true); }]]],
    sure: [(job.again ? 'Sign in to ' + name + ' again? It counts' : 'Change the account for ' + name + '? It changes') + ' everywhere on this computer, also for work it is doing right now.' + (signsOutFirst(job.id) ? ' ' + name + ' signs you out first.' : ''), [[job.again ? 'Sign in again' : 'Use another account', () => runSignIn(job), 'main'], cancel]],
    opening: ['Opening the sign-in page for ' + name + '…', [cancel]],
    checking: ['Asking ' + name + '…', [cancel]],
    waiting: [job.sent ? 'Checking the code…' : job.lost ? 'The code did not get through. Use it once more.' : job.wrongCode ? 'That code did not work. Copy it from the page once more.' : job.typing ? 'Paste the code from the ' + name + ' page.' : 'Waiting for your ' + name + ' sign-in…',
      [openPage, job.code && !job.typing && ['Enter a code', () => { job.typing = true; drawSignIn(job, true); }], cancel]],
    failed: [name + ' did not finish the sign-in.' + signedOut, [again, close]],
    unsure: [name + ' did not say whether you are signed in.', [['Check again', () => runSignIn(job, true), 'main'], close]],
    late: ['Nobody signed in to ' + name + ' for ten minutes, so Council stopped waiting.' + signedOut, [again, close]],
  }[job.state];
  box.replaceChildren();
  const p = document.createElement('p');
  p.setAttribute('role', 'status');
  p.textContent = words;
  box.append(p);
  if (job.state === 'in' && job.details.length) {
    const says = document.createElement('div');
    says.className = 'plan-says';
    says.append(...job.details);
    box.append(says);
  }
  for (const [label, go, main] of steps.filter(Boolean)) {
    const b = document.createElement('button');
    b.type = 'button';
    if (main) b.className = main;
    b.textContent = label;
    b.onclick = go;
    box.append(b);
  }
  if (job.state === 'waiting' && job.typing) {
    const form = document.createElement('form');
    const input = document.createElement('input');
    Object.assign(input, { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: 'One-time code', value: job.wrongCode ? '' : typed, disabled: Boolean(job.sent) });
    input.setAttribute('aria-label', 'Code from the sign-in page');
    const use = document.createElement('button');
    use.className = 'main';
    use.textContent = 'Use code';
    use.disabled = Boolean(job.sent);
    form.append(input, use);
    form.onsubmit = async (e) => {
      e.preventDefault();
      const code = input.value.trim();
      if (!code) return input.focus();
      Object.assign(job, { sent: true, wrongCode: false, lost: false });
      drawSignIn(job);
      const got = await askSignIn(job, { step: 'code', code });
      if (got.rev || job.over || job.state !== 'waiting') return;
      Object.assign(job, { sent: false, lost: true });
      drawSignIn(job);
    };
    box.append(form);
  }
  if (had) (box.querySelector('input:not([disabled])') || box.querySelector('.main') || box.querySelector('button'))?.focus();
  if (signTrouble(job) && !job.open) showSign(job, true); // it was folded, and now it needs someone
  placeSignIn();
  const word = signWord(job.id)?.[1];
  if (word === job.word) return;
  job.word = word;
  renderAll();
}
`;
