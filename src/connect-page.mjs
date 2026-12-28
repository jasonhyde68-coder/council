/**
 * The page's side of "Connect your apps": one press for the AI apps on this computer, one message for any other chat, and
 * the way back in for an answer from such a chat. No backticks and no dollar-braces in it.
 */
export const CONNECT_HTML = String.raw`<dialog id="connectDialog" class="guide-dialog connect-dialog" aria-labelledby="connectTitle">
  <div class="guide-head">
    <h2 id="connectTitle">Use Council in your AI apps</h2>
    <button id="closeConnectBtn" type="button" class="btn ghost" style="padding:4px 8px;font-size:15px;" aria-label="Close">×</button>
  </div>
  <section aria-labelledby="connectHereTitle">
    <h3 id="connectHereTitle">On this computer</h3>
    <div id="connectApps" class="connect-apps"></div>
    <div class="connect-do"><p id="connectSays" class="sub" aria-live="polite"></p><button id="connectAllBtn" type="button" class="btn"></button></div>
  </section>
  <section id="connectGpt" class="hidden" aria-labelledby="connectGptTitle">
    <h3 id="connectGptTitle">ChatGPT in the browser</h3>
    <div class="connect-do">
      <p id="gptSays" class="sub" aria-live="polite"></p>
      <output id="gptCode" class="hidden" aria-label="Code"></output>
      <span class="connect-next"><button id="gptBtn" type="button" class="btn"></button><button id="gptAlsoBtn" type="button" class="btn ghost hidden"></button></span>
    </div>
  </section>
  <section aria-labelledby="connectChatTitle">
    <h3 id="connectChatTitle">Muse, ChatGPT, Gemini and other chats</h3>
    <div class="connect-do"><p id="connectChatSays" class="sub" aria-live="polite"></p><button id="connectCopyBtn" type="button" class="btn"></button></div>
  </section>
</dialog>`;

export const CONNECT_CSS = String.raw`
.one-screen dialog.connect-dialog[open]{height:fit-content;background:var(--card)}
.one-screen .connect-dialog section{padding:14px 18px 16px;border-top:1px solid var(--line)}
.one-screen .connect-dialog h3{margin:0 0 10px;font-size:14px}
.one-screen .connect-apps{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:12px}
.one-screen .connect-apps:empty{display:none}
.one-screen .connect-app{padding:9px 12px;border:1px solid var(--line);border-radius:10px;background:var(--paper);font-size:13px}
.one-screen .connect-app b{display:block}
.one-screen .connect-app span{color:var(--muted);font-size:12px}
.one-screen .connect-app.on span{color:var(--green)}
.one-screen .connect-app.silent span{color:var(--rose);font-weight:600}
.one-screen .connect-do{display:flex;align-items:center;gap:16px;justify-content:space-between}
.one-screen .connect-do p{margin:0;font-size:13px;line-height:1.5}
.one-screen .connect-do .btn{flex:none}
.one-screen .connect-next{display:flex;gap:6px;flex:none}
.one-screen .connect-dialog #gptCode{flex:none;padding:6px 12px;border:1px solid var(--line);border-radius:10px;background:var(--paper);font:700 19px/1.2 ui-monospace,Consolas,monospace;letter-spacing:.08em;user-select:all}
.one-screen .connect-dialog #gptCode.hidden{display:none}
.one-screen #connectPill{background:none;color:var(--accent);border:1px solid color-mix(in srgb,var(--accent) 55%,transparent);border-radius:999px;font:inherit;font-size:var(--t-xs);font-weight:650;padding:5px 12px;cursor:pointer}
.one-screen #connectPill:hover{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,transparent)}
@media (max-width:640px){.one-screen .connect-do{flex-direction:column;align-items:stretch}.one-screen .connect-dialog #gptCode{text-align:center}.one-screen .connect-next{flex-direction:column}.one-screen .connect-apps{grid-template-columns:1fr 1fr}.one-screen .top-right>#connectPill{flex:1 1 100%;margin:0;text-align:center}}
`;

export const CONNECT_JS = String.raw`
// ---- Council in someone's other AI apps. Only the computer Council runs on can change them, so elsewhere none of this shows ----
let myApps = standaloneCfg?.apps || null;
let connecting = '';
let trying = false;
const toConnect = () => (myApps || []).filter((a) => ['off', 'old', 'silent'].includes(a.state));
// 'on' is what the settings say, 'works' is what Council answered when it was started the way that app does it
const appWords = { works: ['Connected', 'Connected'], on: ['Configured, not tested', 'Set up, not tested yet'], silent: ['Does not start', 'Does not start'], off: ['Not connected', 'Not connected yet'], old: ['Out of date', 'Needs an update'], unreadable: ['Config unreadable', 'Its settings could not be read'] };
const whyWords = {
  missing: ['start command not found', 'the program that starts it is missing'],
  stopped: ['the process exits before it answers', 'it stops before it answers'],
  slow: ['no answer within 20 s', 'no answer within 20 seconds'],
  other: ['the listed server has no council_ask', 'something else answers in its place'],
  off: ['disabled in its settings', 'it is switched off there'],
};
const whySilent = () => (myApps || []).filter((a) => a.state === 'silent').map((a) => a.name + ': ' + say(...whyWords[a.why]) + '.').join(' ');
function connectLabel() {
  const todo = toConnect();
  if (todo.every((a) => a.why === 'slow')) return 'Try again';
  const verb = todo.some((a) => a.state === 'off') ? 'Connect ' : todo.some((a) => a.state === 'old') ? 'Update ' : 'Fix ';
  if (todo.length === 1) return verb + todo[0].name;
  if (todo.length < myApps.length) return verb + 'the other ' + todo.length;
  return verb + (todo.length === 2 ? 'both' : 'all ' + todo.length);
}
function renderConnect() {
  if (!myApps) return;
  const todo = toConnect();
  document.getElementById('connectApps').replaceChildren(...myApps.map((a) => {
    const box = document.createElement('div');
    const asking = trying && ['on', 'works', 'silent'].includes(a.state);
    box.className = 'connect-app' + (asking ? '' : a.state === 'works' ? ' on' : a.state === 'silent' ? ' silent' : '');
    box.append(Object.assign(document.createElement('b'), { textContent: a.name }), Object.assign(document.createElement('span'), { textContent: asking ? 'Checking…' : say(...appWords[a.state]) }));
    return box;
  }));
  const works = myApps.some((a) => a.state === 'works');
  document.getElementById('connectSays').textContent = connecting === 'busy' ? 'One moment…' : trying ? 'Starting Council the way each app does…' : connecting || whySilent()
    || (!myApps.length ? 'Council works inside Claude Code, Codex, Antigravity and Cursor. None of them was found here.'
    : todo.length ? say('Adds the MCP server and the /council skill. Other settings stay as they are.', 'Then /council works there. Nothing else in the app changes.')
    : works ? 'Type /council and your question in any of them. An app that was open before the last update needs a restart first.' : '');
  const all = document.getElementById('connectAllBtn');
  all.classList.toggle('hidden', !todo.length);
  all.classList.toggle('primary', Boolean(todo.length));
  all.disabled = trying || connecting === 'busy';
  if (todo.length) all.textContent = connectLabel();
  const copy = document.getElementById('connectCopyBtn');
  copy.textContent = 'Copy the message';
  copy.classList.toggle('primary', !todo.length && !gptDoor);
  renderGpt();
  if (!copy.dataset.used) document.getElementById('connectChatSays').textContent = say(
    'Cloud chats cannot reach this machine, so /council there gets role-play. This prompt forces a disclosed solo answer you can paste back for review.',
    'They can\'t reach this computer, so an AI there can only pretend to be Council. Paste this message there, and it says so and gives its own answer. Bring that here, and the others check it.');
}
/** One button at the top: what is not connected yet comes before the app to download. */
function renderConnectOffer() {
  const todo = toConnect();
  const pill = document.getElementById('connectPill');
  pill.textContent = todo.some((a) => a.state === 'off') ? 'Connect your apps' : todo.some((a) => a.state === 'old') ? 'Update /council' : 'Fix /council';
  pill.classList.toggle('hidden', !todo.length);
  document.getElementById('connectRow').classList.toggle('hidden', !myApps);
  document.querySelectorAll('[data-open-connect]').forEach((b) => b.classList.toggle('hidden', !myApps));
  document.querySelector('.top-right')?.classList.toggle('to-connect', Boolean(todo.length));
}
// ChatGPT in the browser. There is one button, and it is always the next step. What it needs is copied and opened by itself.
let gptDoor = standaloneCfg?.door || null;
let gptBusy = false;
let gptAt = 'code'; // while a code waits: 'page' until ChatGPT is open with the address copied, then 'code'
let gptNote = '';
let gptClock = 0;
function gptStep() {
  const s = gptDoor.state;
  if (gptBusy || s === 'starting') return { says: 'One moment…', next: gptBusy || 'Connect ChatGPT', wait: true };
  if (gptDoor.problem) return { says: 'Council can\'t be reached from the internet right now.', next: 'Try again', go: connectGpt };
  if (s === 'waiting' && gptAt === 'page') return { says: gptNote, next: 'Open ChatGPT', go: openGptPage };
  if (s === 'waiting') return { says: gptNote || 'Paste the address under "Add custom MCP server". Then ChatGPT asks for this code.', code: gptDoor.code, next: 'Copy the code', go: copyGptCode, also: 'Open ChatGPT again', alsoGo: openGptPage };
  if (s === 'connected') return { says: 'Connected. Pick Council with @ in a chat there.', next: 'Open ChatGPT', go: () => openTab('https://chatgpt.com/'), also: 'Disconnect', alsoGo: closeGpt };
  if (s === 'lost') return { says: 'Council can\'t be reached from the internet right now. It keeps trying.', next: 'Disconnect', go: closeGpt };
  return { says: gptNote || say('Read-only: questions go in, answers come out. Plan members only, 40 a day.', 'Ask Council from a chat there.'), next: 'Connect ChatGPT', go: connectGpt };
}
function renderGpt() {
  document.getElementById('connectGpt').classList.toggle('hidden', !gptDoor);
  if (!gptDoor) return;
  document.getElementById('connectChatTitle').textContent = 'Muse, Gemini and other chats';
  const step = gptStep();
  document.getElementById('gptSays').textContent = step.says;
  const code = document.getElementById('gptCode');
  code.textContent = step.code || '';
  code.classList.toggle('hidden', !step.code);
  const next = document.getElementById('gptBtn');
  next.textContent = step.next;
  next.disabled = Boolean(step.wait);
  next.onclick = step.go;
  // One orange button on the screen: what was started comes before what could be started
  const mine = gptBusy || gptDoor.state === 'waiting' || !toConnect().length;
  next.classList.toggle('primary', Boolean(mine));
  document.getElementById('connectAllBtn').classList.toggle('primary', !mine);
  const also = document.getElementById('gptAlsoBtn');
  also.classList.toggle('hidden', !step.also);
  also.textContent = step.also || '';
  also.onclick = step.alsoGo || null;
}
async function askDoor(what) {
  const res = await callMcpTool('council_door', { do: what }).catch(() => null);
  return (res?.ok && res.result?.structuredContent) || null;
}
/** While a code is on the screen, it changes to "Connected" by itself once ChatGPT has signed in. */
function watchGpt() {
  clearTimeout(gptClock);
  if (!document.getElementById('connectDialog').open || !['starting', 'waiting', 'lost'].includes(gptDoor?.state)) return;
  gptClock = setTimeout(async () => {
    const was = gptDoor.code;
    const got = await askDoor('look');
    if (got && !gptBusy) {
      if (got.code !== was) gptNote = '';
      gptDoor = got;
      renderGpt();
    }
    watchGpt();
  }, 2000);
}
async function connectGpt() {
  gptBusy = 'Connect ChatGPT';
  gptNote = '';
  renderGpt();
  const got = await askDoor('open');
  gptBusy = false;
  gptDoor = got || { ...gptDoor, problem: true };
  if (gptDoor.state === 'waiting' && !gptDoor.problem) await openGptPage();
  renderGpt();
  watchGpt();
}
function openTab(url) {
  const tab = window.open(url, '_blank');
  if (tab) tab.opener = null;
  return Boolean(tab);
}
/** ChatGPT opens where a connection is added, with the address ready to paste. */
async function openGptPage() {
  const copied = await navigator.clipboard.writeText(gptDoor.address).then(() => true, () => false);
  gptAt = copied && openTab('https://chatgpt.com/plugins') ? 'code' : 'page';
  gptNote = gptAt === 'code' ? '' : 'Your browser stopped that. Once more opens it.';
  renderGpt();
}
async function copyGptCode() {
  gptNote = await navigator.clipboard.writeText(gptDoor.code).then(() => 'Copied. Paste it where ChatGPT asks for it.', () => 'Your browser stopped that. The code can be typed too.');
  renderGpt();
}
async function closeGpt() {
  gptBusy = 'Disconnect';
  renderGpt();
  const got = await askDoor('close');
  gptBusy = false;
  if (got) gptDoor = got;
  gptNote = got ? 'Disconnected. ChatGPT can\'t ask Council any more.' : 'That did not work. Try again.';
  renderGpt();
}
function openConnect() {
  if (!myApps) return setToast('Open Council on the computer it runs on to connect your apps.');
  closeGuideDialog();
  connecting = '';
  delete document.getElementById('connectCopyBtn').dataset.used;
  renderConnect();
  const dialog = document.getElementById('connectDialog');
  if (!dialog.open) dialog.showModal();
  gptNote = '';
  renderGpt();
  dialog.querySelector('.btn.primary')?.focus();
  tryMyApps();
  if (gptDoor) askDoor('look').then((got) => { if (got && !gptBusy) { gptDoor = got; renderGpt(); watchGpt(); } });
}
/** Nothing is called connected before Council has answered. */
async function tryMyApps() {
  if (trying || !myApps.some((a) => ['on', 'works', 'silent'].includes(a.state))) return;
  trying = true;
  renderConnect();
  const res = await callMcpTool('council_try_apps', {}).catch(() => null);
  trying = false;
  const got = res?.ok && res.result?.structuredContent;
  myApps = got ? got.apps : myApps.map((a) => (a.state === 'works' ? { ...a, state: 'on' } : a));
  if (!got) connecting = 'The test did not run. Open this screen again to repeat it.';
  renderConnect();
  renderConnectOffer();
  if (toConnect().length) document.getElementById('connectAllBtn').focus();
}
async function connectMyApps() {
  connecting = 'busy';
  renderConnect();
  const res = await callMcpTool('council_connect_apps', {}).catch(() => null);
  const got = res?.ok && res.result?.structuredContent;
  if (got) myApps = got.apps;
  connecting = !got ? 'That did not work. Try again.'
    : got.failed.length ? got.failed.map((f) => f.name).join(', ') + ' could not be changed. ' + say(got.failed[0].why, 'Close it, then try again.')
    : whySilent() || 'Done, Council answered. An app that is open now needs a restart before /council works there.';
  renderConnect();
  renderConnectOffer();
}
async function copyForChat() {
  const says = document.getElementById('connectChatSays');
  try {
    await navigator.clipboard.writeText(CHAT_MESSAGE);
    document.getElementById('connectCopyBtn').dataset.used = 'yes';
    says.textContent = 'Copied. Paste it into a chat there, then ask with /council. Bring the answer back to the question box here.';
  } catch {
    says.textContent = 'Your browser blocked copying. Try again.';
  }
}
function isBroughtIn(text) { return String(text || '').startsWith('Another AI app gave me the answer below.'); }
/** An answer brought in from another AI app, turned into a question for the Council. Empty for any other text. */
function fromAnotherApp(text) {
  const lines = String(text || '').trim().split(/\r?\n/);
  const first = lines.slice(0, 3).findIndex((line) => /not connected to council/i.test(line));
  if (first < 0 || !/next step/i.test(text)) return '';
  const answer = lines.slice(first + 1).join('\n').trim();
  return answer && 'Another AI app gave me the answer below. Which parts of that answer are wrong, what is missing, and is the next step the right one?\n\n' + answer;
}
document.getElementById('northStar')?.addEventListener('paste', (e) => {
  const question = fromAnotherApp(e.clipboardData?.getData('text/plain'));
  if (!question) return;
  e.preventDefault();
  e.target.value = question;
  e.target.dispatchEvent(new Event('input', { bubbles: true }));
  e.target.setSelectionRange(0, 0);
  e.target.scrollTop = 0;
  setToast('That came from another AI app. Ask Council has the others check it.');
});
document.getElementById('connectPill').onclick = openConnect;
document.getElementById('connectBtn').onclick = openConnect;
document.getElementById('connectAllBtn').onclick = connectMyApps;
document.getElementById('connectCopyBtn').onclick = copyForChat;
document.getElementById('closeConnectBtn').onclick = () => document.getElementById('connectDialog').close();
document.querySelectorAll('[data-open-connect]').forEach((b) => { b.onclick = openConnect; });
renderConnectOffer();
`;
