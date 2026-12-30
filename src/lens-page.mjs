/**
 * Choosing a lens at the question box: a line in the menu, a small window, and a tag at the box for what goes along.
 * Nothing is chosen until somebody chooses it, and the tag is all there is to see of it after that.
 */
export const LENS_CSS = String.raw`
.one-screen .context-check.lens-pick{width:min(620px,94vw)}
.one-screen .context-check.lens-pick>div:first-of-type,.one-screen .context-check.lens-pick>.scrolls{max-height:min(56vh,440px)}
.one-screen .lens-pick [role=status]{padding:0;background:none;color:var(--muted);font-size:13px}
.one-screen .lens-pick [role=radiogroup]{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:4px 12px;margin:0}
.one-screen .lens-pick h3{margin:14px 0 4px;font-size:13px;font-weight:600;color:var(--muted)}
.one-screen .lens-pick .lens{display:block;width:100%;min-height:44px;padding:8px 10px;border:1px solid transparent;border-radius:9px;background:none;color:var(--ink);font:inherit;text-align:left;cursor:pointer}
.one-screen .lens-pick .lens:hover{background:var(--soft)}
.one-screen .lens-pick .lens[aria-checked=true]{border-color:var(--accent)}
.one-screen .lens-pick .lens b{display:block;font-size:14px;font-weight:600}
.one-screen .lens-pick .lens small{margin:2px 0 0;font-size:12.5px;line-height:1.4}
.one-screen .lens-pick details{margin-top:12px;font-size:13px}
.one-screen .lens-pick details p{white-space:pre-wrap}
.one-screen .lens-pick .lens-more{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 0}
.one-screen .lens-pick label{display:block;padding:0;margin:12px 0 0;cursor:default}
.one-screen .lens-pick textarea{display:block;width:100%;box-sizing:border-box;min-height:130px;margin:6px 0;padding:8px 11px;border:1px solid var(--line);border-radius:9px;background:var(--side);color:var(--ink);font:inherit;resize:vertical}
.one-screen .ctx-chip .chip-name{color:inherit;font:inherit;padding:0}
`;

export const LENS_JS = String.raw`
const lensId = () => state.lens?.id || null;
const takeLens = (lens) => {
  state.lens = lens ? { id: lens.id, name: lens.name, form: lens.form || '' } : null;
  if (lensForTalk() && state.picked?.members.length) state.picked = { ...state.picked, members: [] }; // the Lead answers this one
};
/** A lens that asks one question at a time has nothing to say to a whole Council. */
const lensForTalk = () => state.lens?.form === 'lead-chat';
/** So with one of those every way to ask goes to the Lead, and the button says so before anybody presses it. */
const talkOnly = () => lensForTalk() && state.askMode !== 'ideas' && Boolean(leadNow());
function lensChip() {
  if (!state.lens) return null;
  const chip = document.createElement('span'), name = document.createElement('button'), off = document.createElement('button');
  chip.className = 'ctx-chip lens-chip';
  name.type = off.type = 'button';
  name.className = 'chip-name';
  name.textContent = 'Lens: ' + state.lens.name;
  name.title = lensForTalk() ? 'It asks one question at a time, in a talk with your Lead' : 'See what it adds, or choose another';
  name.onclick = () => openLenses();
  off.textContent = '\u00D7';
  off.setAttribute('aria-label', 'Take the lens off');
  off.onclick = () => { takeLens(null); renderAll(); document.getElementById('northStar').focus(); };
  chip.append(name, off);
  return chip;
}
async function openLenses() {
  document.querySelector('.lens-pick')?.close();
  const dialog = document.createElement('dialog');
  dialog.className = 'context-check lens-pick';
  dialog.setAttribute('aria-labelledby', 'lensHeading');
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  const add = (tag, text, parent = dialog, cls = '') => { const el = document.createElement(tag); el.textContent = text; if (cls) el.className = cls; parent.append(el); return el; };
  const button = (text, fn, parent, cls = 'btn') => { const b = add('button', text, parent, cls); b.type = 'button'; b.onclick = fn; return b; };
  const fresh = (title) => { dialog.replaceChildren(); add('h2', title).id = 'lensHeading'; };
  const back = () => { dialog.close(); renderAll(); document.getElementById('northStar').focus(); };
  const pick = (lens) => { takeLens(lens); back(); };
  let all = [];
  async function load() {
    const res = await callMcpTool('council_lenses', {});
    if (res.ok) all = res.result.structuredContent.lenses;
    return res;
  }
  function list() {
    fresh('Choose a lens');
    add('p', 'A way of looking at your question. It goes along with it, and your words stay as they are.');
    const body = add('div', ''), now = lensId();
    const group = (title, lenses) => {
      if (!lenses.length) return;
      if (title) add('h3', title, body);
      const box = add('div', '', body);
      box.setAttribute('role', 'radiogroup');
      box.setAttribute('aria-label', title || 'For any question');
      for (const l of lenses) {
        const b = button('', () => pick(l), box, 'lens');
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(l.id === now));
        add('b', l.name, b);
        if (l.description) add('small', l.description, b);
      }
    };
    group('', all.filter((l) => !l.own && l.form !== 'lead-chat'));
    if (!inEditor) group('For a talk with your Lead', all.filter((l) => l.form === 'lead-chat'));
    group('Your own', all.filter((l) => l.own));
    const chosen = all.find((l) => l.id === now);
    if (chosen) {
      const fold = add('details', '', body);
      add('summary', 'What \u201C' + chosen.name + '\u201D adds', fold);
      if (chosen.own) add('p', chosen.text, fold);
      else {
        add('p', chosen.everyone, fold);
        if (chosen.form !== 'lead-chat') add('p', 'Only for members: ' + chosen.members, fold);
        add('p', (chosen.form === 'lead-chat' ? '' : 'For putting the answers together, or for your Lead: ') + chosen.combining, fold);
      }
      if (chosen.own && !inEditor) {
        const more = add('div', '', fold, 'lens-more');
        button('Change it', () => write(chosen), more);
        button('Remove it', async (e) => {
          e.target.disabled = true;
          const res = await callMcpTool('council_lenses', { op: 'delete', id: chosen.id, version: chosen.version });
          if (!res.ok) { e.target.disabled = false; return setToast(res.error || 'That did not work. Try it once more.'); }
          takeLens(null);
          renderAll();
          all = res.result.structuredContent.lenses;
          list();
        }, more);
      }
    }
    add('small', 'The ready-made ones are new. Whether they make answers better has not been measured yet.' + (inEditor ? ' You can write your own in Council\u2019s window.' : ''), body);
    if (typeof scrollArea === 'function') scrollArea(body);
    const foot = add('footer', '');
    if (!inEditor) button('Write your own', () => write(null), foot);
    button(now ? 'Ask without a lens' : 'Close', () => (now ? pick(null) : back()), foot);
    (dialog.querySelector('[aria-checked=true]') || dialog.querySelector('.lens'))?.focus();
  }
  function write(old) {
    fresh(old ? 'Change your lens' : 'Write your own lens');
    const form = add('form', ''), nameLabel = add('label', 'Name', form), name = add('input', '', nameLabel), textLabel = add('label', 'How should they look at your question?', form), text = add('textarea', '', textLabel);
    name.type = 'text';
    name.maxLength = 80;
    text.maxLength = 4000;
    text.placeholder = 'Look at it as somebody who has to pay for it. Say what you would leave out.';
    if (old) { name.value = old.name; text.value = old.text; }
    const said = add('p', 'It stays on this computer and goes along only when you choose it.', form);
    said.setAttribute('role', 'status');
    const foot = add('footer', '', form);
    button('Back', list, foot);
    const save = add('button', 'Save and use it', foot, 'btn primary');
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (save.disabled) return;
      if (!name.value.trim()) return name.focus();
      if (!text.value.trim()) return text.focus();
      save.disabled = true;
      const res = await callMcpTool('council_lenses', { op: 'save', id: old?.id, version: old?.version, name: name.value, text: text.value });
      save.disabled = false;
      if (!res.ok) { said.textContent = res.error || 'That did not work. Try it once more.'; return; }
      if (dialog.open) pick(res.result.structuredContent.lens);
    };
    name.focus();
  }
  const res = await load();
  if (!dialog.isConnected) return;
  fresh('Choose a lens');
  dialog.showModal();
  if (!res.ok) { add('p', res.error || 'The lenses could not be opened just now.'); button('Close', back, add('footer', '')); return; }
  list();
}
document.getElementById('ctxLensBtn')?.addEventListener('click', openLenses);
`;
