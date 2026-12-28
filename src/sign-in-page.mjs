/**
 * The page's side of signing in: one press opens the maker's page, one line says what is going on, and the member is
 * ready as soon as its own app says so. The line stands in the window of a member, or low on the screen when no such
 * window is open. No backticks and no dollar-braces in it.
 */
export const SIGN_IN_CSS = String.raw`
.one-screen #signIns{position:fixed;inset:auto 12px 44px;z-index:40;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none}
.one-screen #signIns:empty{display:none}
.one-screen #signIns .sign-box{pointer-events:auto;display:flex;flex-wrap:wrap;align-items:center;gap:8px;box-sizing:border-box;max-width:min(820px,100%);padding:12px 12px 12px 16px;border:1px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink);box-shadow:var(--sh-3,0 12px 32px rgb(0 0 0 / .24))}
.one-screen #signIns .sign-box p{flex:1 1 280px;margin:0 8px 0 0;font-size:14px;font-weight:400;line-height:20px}
.one-screen .sign-box button{width:auto;min-height:32px;margin:0;padding:6px 12px;border:1px solid var(--line);border-radius:10px;background:none;color:var(--ink);font:inherit;font-size:13px;cursor:pointer}
.one-screen .sign-box button:hover{border-color:var(--accent)}
.one-screen .sign-box button.main{border-color:var(--blaze);background:var(--blaze);color:var(--on-blaze);font-weight:600}
/* One filled button at a time: a question that waits comes before Done */
.one-screen:has(#cliSignInBar .sign-box .main) #applySeatsBtn{border-color:var(--line);background:none;color:var(--ink)}
.one-screen #cliSignInBar .sign-box{display:flex;flex:1 1 100%;flex-wrap:wrap;align-items:center;gap:8px;padding-top:8px;border-top:1px solid var(--line)}
.one-screen #cliSignInBar .sign-box p{flex:1 1 100%;margin:0;font-size:14px;line-height:20px}
.one-screen .sign-box form{display:flex;flex:1 1 100%;flex-wrap:wrap;gap:8px;margin:0}
.one-screen .sign-box input{flex:1 1 160px;min-width:0;min-height:32px;box-sizing:border-box;margin:0;padding:6px 12px;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--ink);font:inherit;font-size:14px}
@media (max-width:600px){.one-screen #signIns{inset:auto 10px 10px}.one-screen #signIns .sign-box p{flex-basis:100%;margin:0}}
@media (pointer:coarse){.one-screen .sign-box :is(button,input){min-height:44px}}
`;

export const SIGN_IN_JS = String.raw`
// ---- Signing in: one press, sign in on the maker's page, and Council goes on by itself ----
const signing = new Map();
const signHolder = document.createElement('div');
signHolder.id = 'signIns';
document.body.append(signHolder);

/** The line stands where it was asked for: in the window of a member, or under the plan buttons while they show. Otherwise low on the screen. */
function homeSignIns() {
  const bar = document.getElementById('cliSignInBar');
  const shows = bar?.getClientRects().length && !bar.closest('details:not([open])'); // one that is closing can still be seen for a moment
  for (const job of signing.values()) {
    if (job.box.isConnected && job.box.closest('dialog')) continue;
    const home = job.inBar && shows ? bar : signHolder;
    if (job.box.parentElement !== home) home.append(job.box);
  }
}
document.addEventListener('toggle', homeSignIns, true);
/** Copies what puts the app of an AI on this computer. */
async function copySetUp(id) {
  const windows = /win/i.test(navigator.platform || '');
  await copyReviewText({
    claude: 'npm install -g @anthropic-ai/claude-code',
    codex: 'npm install -g @openai/codex',
    gemini: windows ? 'irm https://antigravity.google/cli/install.ps1 | iex' : 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
  }[id]);
  const name = memberName({ seat: id });
  setToast(say('Copied the install command for ' + name + '.', 'Copied. This command, in a terminal window, sets up ' + name + '.'));
}
/** These sign the last account out before their page opens. */
const signsOutFirst = (id) => ['codex', 'gemini'].includes(id);
/**
 * Signs in to one AI. Hands back how it ended: 'done', 'cancelled', 'missing' when its app is not here, or 'replaced'.
 * another: someone is signed in already. again: that sign-in was refused, so it is about the same account.
 */
function signInTo(id, { another = false, again = false, inBar = false } = {}) {
  if (!standaloneCfg) return signInElsewhere();
  signing.get(id)?.end('replaced');
  const box = document.createElement('div');
  box.className = 'sign-box pick-next';
  const job = { id, name: memberName({ seat: id }), another, again, inBar, box, state: 'sure' };
  const over = new Promise((resolve) => {
    job.end = (how) => {
      if (signing.get(id) === job) signing.delete(id);
      job.over = true;
      box.remove();
      resolve(how);
    };
  });
  signing.set(id, job);
  homeSignIns();
  if (another && (!again || signsOutFirst(id))) drawSignIn(job, true);
  else runSignIn(job);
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
    return renderAll();
  }
  job.end(now.state);
  renderAll();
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
  const began = job.state !== 'sure';
  job.end('cancelled');
  if (!began) return;
  const now = await askSignIn(job, { step: 'cancel' });
  if (now.stuck) setToast('Cancelled, but the sign-in of ' + job.name + ' may still be running.');
  if (!now.providers) return;
  state.providers = now.providers;
  renderAll();
  if (job.another && isSignedOut(job)) setToast('Cancelled. ' + job.name + ' is signed out now.');
}
/** The one line: what is going on, and what can be done about it. */
function drawSignIn(job, focus) {
  const { box, name } = job;
  const had = focus || box.contains(document.activeElement);
  const typed = box.querySelector('input')?.value || '';
  const cancel = ['Cancel', () => cancelSignIn(job)];
  const again = ['Try again', () => runSignIn(job), 'main'];
  const close = ['Close', () => job.end('cancelled')];
  const signedOut = job.another && isSignedOut(job) ? ' You are signed out of ' + name + ' now.' : '';
  const openPage = job.page && ['Open the sign-in page', () => {
    window.open(job.page, '_blank', 'noopener');
    // This one cannot come back by itself when the app takes a code: the page shows it
    if (job.code) { job.typing = true; drawSignIn(job, true); }
  }];
  const [words, steps] = {
    sure: [(job.again ? 'Sign in to ' + name + ' again? It counts' : 'Change the account for ' + name + '? It changes') + ' everywhere on this computer, also for work it is doing right now.' + (signsOutFirst(job.id) ? ' ' + name + ' signs you out first.' : ''), [[job.again ? 'Sign in again' : 'Use another account', () => runSignIn(job), 'main'], cancel]],
    opening: ['Opening the sign-in page for ' + name + '…', [cancel]],
    checking: ['Asking ' + name + '…', [cancel]],
    waiting: [job.sent ? 'Checking the code…' : job.lost ? 'The code did not get through. Use it once more.' : job.wrongCode ? 'That code did not work. Copy it from the page once more.' : 'Sign in to ' + name + ' on the page that opened. Council goes on by itself.',
      [openPage, job.code && !job.typing && ['The page shows a code', () => { job.typing = true; drawSignIn(job, true); }], cancel]],
    failed: [name + ' did not finish the sign-in.' + signedOut, [again, close]],
    unsure: [name + ' did not say whether you are signed in.', [['Check again', () => runSignIn(job, true), 'main'], close]],
    late: ['Nobody signed in to ' + name + ' for ten minutes, so Council stopped waiting.' + signedOut, [again, close]],
  }[job.state];
  box.replaceChildren();
  const p = document.createElement('p');
  p.setAttribute('role', 'status');
  p.textContent = words;
  box.append(p);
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
    Object.assign(input, { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: 'Paste the code from the page', value: job.wrongCode ? '' : typed, disabled: Boolean(job.sent) });
    input.setAttribute('aria-label', 'Code from the sign-in page');
    const use = document.createElement('button');
    use.textContent = 'Use this code';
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
  if (had) (box.querySelector('input:not([disabled])') || box.querySelector('button'))?.focus();
}
`;
