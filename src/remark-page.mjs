/**
 * One line on every opened page of an answer or its work, to say something about what is on the screen. It goes to the Lead,
 * with what they were looking at, and the talk goes on from there. String.raw: no backticks or dollar-braces.
 */
export const REMARK_CSS = String.raw`
.one-screen #flowRemark{display:flex;align-items:center;gap:6px;box-sizing:border-box;width:min(100%,528px);margin:8px 0 0;padding:2px 5px 2px 16px;border:1px solid var(--line);border-radius:999px;background:var(--card)}
.one-screen #flowRemark:is([hidden],.no-room){display:none}
.one-screen #flowRemark:focus-within{border-color:var(--accent)}
.one-screen #flowRemark input{flex:1 1 0;min-width:0;min-height:36px;padding:0;border:0;outline:0;background:none;color:var(--ink);font-family:inherit;font-size:15px;line-height:1.3}
.one-screen #flowRemark input::placeholder{color:var(--muted);opacity:1}
.one-screen #flowRemark button{flex:none;min-height:34px;padding:5px 15px;border:0;border-radius:999px;background:none;color:var(--accent);font-size:14px;font-weight:600;cursor:pointer}
.one-screen #flowRemark button:disabled{color:var(--muted);cursor:default}
`;

export const REMARK_JS = String.raw`
/* ---- Saying something about the page that is open ---- */
const remarks = new Map(); // what was typed waits with the answer it is about
/** What the Lead gets along with it: the page they had open, its step, and what came of it. */
function aboutPage(r, seen) {
  const w = r.work, did = w?.summary, files = w?.details?.changedFiles || [];
  return [
    'They say this about the page they have open: "' + String(seen || '').slice(0, 300) + '".',
    r.doFirst && 'The step: ' + String(r.doFirst).slice(0, 1200),
    w?.status === 'working' && 'It is being worked on right now, on a separate copy.',
    did && 'What happened when it was done: ' + [did.changed, did.proof, did.decide].filter(Boolean).join(' '),
    files.length && 'Files changed: ' + files.slice(0, 12).map((f) => f.path || f).join(', '),
    did && (w.kept ? 'It is in their project now.' : 'It is still on a separate copy, not in their project.'),
  ].filter(Boolean).join('\n').slice(0, 2400);
}
function drawRemark(mode) {
  const r = state.review, lead = leadNow(), on = Boolean(standaloneCfg && ['answer', 'behind'].includes(mode) && r?.runId && lead && isIdle() && !tweaking(r));
  let box = flowEl('flowRemark');
  if (!box) {
    if (!on) return;
    box = el('form');
    box.id = 'flowRemark';
    const field = el('input'), send = el('button', '', 'Send');
    Object.assign(field, { type: 'text', maxLength: 2000, autocomplete: 'off', enterKeyHint: 'send' });
    send.disabled = true;
    field.oninput = () => { remarks.set(box.dataset.run, field.value); send.disabled = !field.value.trim(); };
    box.onsubmit = (e) => { e.preventDefault(); sayRemark(field.value.trim()); };
    box.append(field, send);
    flowEl('flowDetails').before(box);
  }
  box.hidden = !on;
  if (!on) return;
  const [field, send] = box.children, hint = 'Say something about this to ' + lead.name + '\u2026';
  if (field.placeholder !== hint) { field.placeholder = hint; field.setAttribute('aria-label', hint.slice(0, -1)); }
  if (box.dataset.run === r.runId) return;
  box.dataset.run = r.runId;
  field.value = remarks.get(r.runId) || '';
  send.disabled = !field.value.trim();
}
/** What the members found comes first: where the line would push some of it out of sight, the answer page goes without it. */
function fitWithLine() {
  const line = flowEl('flowRemark'), found = flowEl('flowBands');
  line?.classList.remove('no-room');
  fitFlow();
  if (!line || line.hidden || flow.mode !== 'answer' || found.scrollHeight <= found.clientHeight + 4 || line.contains(document.activeElement)) return;
  line.classList.add('no-room');
  fitFlow();
}
async function sayRemark(text) {
  const r = state.review;
  if (!text || !r?.runId || !isIdle() || state.paused) return;
  const about = aboutPage(r, flowEl('flowHead').textContent);
  if (r.chatId) await openChat(r.chatId, false); else newChat(); // work that came out of a talk is talked about there
  if (r.chatId && state.chat?.id !== r.chatId) return;
  await askLead(text, { whole: true, parent_run_id: r.runId, context_summary: about });
  if (state.chat?.turns?.some((t) => t.ask === text)) remarks.delete(r.runId);
  const box = flowEl('flowRemark');
  if (box?.dataset.run === r.runId) box.dataset.run = '';
}
`;
