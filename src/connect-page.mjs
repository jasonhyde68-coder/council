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
.one-screen .connect-do{display:flex;align-items:center;gap:16px;justify-content:space-between}
.one-screen .connect-do p{margin:0;font-size:13px;line-height:1.5}
.one-screen .connect-do .btn{flex:none}
.one-screen #connectPill{background:var(--green);color:#ffffff;border:1px solid transparent;border-radius:999px;font:inherit;font-size:var(--t-xs);font-weight:650;padding:5px 12px;cursor:pointer}
.one-screen.dark #connectPill{color:var(--paper)}
.one-screen #connectPill:hover{filter:brightness(1.06)}
@media (max-width:640px){.one-screen .connect-do{flex-direction:column;align-items:stretch}.one-screen .connect-apps{grid-template-columns:1fr 1fr}.one-screen .top-right>#connectPill{flex:1 1 100%;margin:0;text-align:center}}
`;

export const CONNECT_JS = String.raw`
// ---- Council in someone's other AI apps. Only the computer Council runs on can change them, so elsewhere none of this shows ----
let myApps = standaloneCfg?.apps || null;
let connecting = '';
const toConnect = () => (myApps || []).filter((a) => a.state === 'off' || a.state === 'old');
const appWords = { on: ['Connected', 'Connected'], off: ['Not connected', 'Not connected yet'], old: ['Out of date', 'Needs an update'], unreadable: ['Config unreadable', 'Its settings could not be read'] };
function connectLabel() {
  const todo = toConnect();
  const verb = todo.some((a) => a.state === 'off') ? 'Connect ' : 'Update ';
  if (todo.length === 1) return verb + todo[0].name;
  if (todo.length < myApps.length) return verb + 'the other ' + todo.length;
  return verb + (todo.length === 2 ? 'both' : 'all ' + todo.length);
}
function renderConnect() {
  if (!myApps) return;
  const todo = toConnect();
  document.getElementById('connectApps').replaceChildren(...myApps.map((a) => {
    const box = document.createElement('div');
    box.className = 'connect-app' + (a.state === 'on' ? ' on' : '');
    box.append(Object.assign(document.createElement('b'), { textContent: a.name }), Object.assign(document.createElement('span'), { textContent: say(...appWords[a.state]) }));
    return box;
  }));
  const works = myApps.some((a) => a.state === 'on');
  document.getElementById('connectSays').textContent = connecting === 'busy' ? 'One moment…' : connecting
    || (!myApps.length ? 'Council works inside Claude Code, Codex, Antigravity and Cursor. None of them was found here.'
    : todo.length ? say('Adds the MCP server and the /council skill. Other settings stay as they are.', 'Then /council works there. Nothing else in the app changes.')
    : works ? 'Type /council and your question in any of them.' : '');
  const all = document.getElementById('connectAllBtn');
  all.classList.toggle('hidden', !todo.length);
  all.classList.toggle('primary', Boolean(todo.length));
  all.disabled = connecting === 'busy';
  if (todo.length) all.textContent = connectLabel();
  const copy = document.getElementById('connectCopyBtn');
  copy.textContent = 'Copy the message';
  copy.classList.toggle('primary', !todo.length);
  if (!copy.dataset.used) document.getElementById('connectChatSays').textContent = say(
    'Cloud chats cannot reach this machine, so /council there gets role-play. This prompt forces a disclosed solo answer you can paste back for review.',
    'They can\'t reach this computer, so an AI there can only pretend to be Council. Paste this message there, and it says so and gives its own answer. Bring that here, and the others check it.');
}
/** One button at the top: what is not connected yet comes before the app to download. */
function renderConnectOffer() {
  const todo = toConnect();
  const pill = document.getElementById('connectPill');
  pill.textContent = todo.some((a) => a.state === 'off') ? 'Connect your apps' : 'Update /council';
  pill.classList.toggle('hidden', !todo.length);
  document.getElementById('connectRow').classList.toggle('hidden', !myApps);
  document.querySelectorAll('[data-open-connect]').forEach((b) => b.classList.toggle('hidden', !myApps));
  document.querySelector('.top-right')?.classList.toggle('to-connect', Boolean(todo.length));
}
function openConnect() {
  if (!myApps) return setToast('Open Council on the computer it runs on to connect your apps.');
  closeGuideDialog();
  connecting = '';
  delete document.getElementById('connectCopyBtn').dataset.used;
  renderConnect();
  const dialog = document.getElementById('connectDialog');
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('.btn.primary')?.focus();
}
async function connectMyApps() {
  connecting = 'busy';
  renderConnect();
  const res = await callMcpTool('council_connect_apps', {}).catch(() => null);
  const got = res?.ok && res.result?.structuredContent;
  if (got) myApps = got.apps;
  connecting = !got ? 'That did not work. Try again.'
    : got.failed.length ? got.failed.map((f) => f.name).join(', ') + ' could not be changed. ' + say(got.failed[0].why, 'Close it, then try again.')
    : 'Done. In a new chat there, type /council and your question.';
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
