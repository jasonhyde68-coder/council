/**
 * "@" and "/" in the question box: "@" names a member or a file, "/" picks a lens or a move. The list hangs on the box, the
 * hands stay on the keyboard, and what was picked stands under the words as a tag. Nothing here sends anything.
 * No backticks and no dollar-braces in it.
 */
export const AT_SLASH_CSS = String.raw`
.one-screen #boxList{position:fixed;inset:auto;margin:0;box-sizing:border-box;width:min(400px,calc(100vw - 16px));max-height:320px;overflow:auto;overscroll-behavior:contain;padding:6px;border:1px solid var(--line);border-radius:15px;background:var(--card);color:var(--ink);box-shadow:0 14px 38px -12px rgb(0 10 24 / .55)}
.one-screen #boxList .box-head{padding:8px 10px 4px;color:var(--muted);font-size:12.5px;line-height:17px;font-weight:600}
.one-screen #boxList .box-row{display:flex;align-items:center;gap:10px;box-sizing:border-box;min-height:38px;padding:5px 10px;border-radius:9px;font-size:14px;line-height:19px;cursor:pointer}
.one-screen #boxList .box-row[aria-selected="true"]{background:var(--soft)}
.one-screen #boxList .box-row[aria-disabled="true"]{cursor:default;color:var(--muted)}
.one-screen #boxList .box-row i{flex:none;width:9px;height:9px;border-radius:50%;background:var(--own,var(--muted))}
.one-screen #boxList .box-row b{flex:none;max-width:62%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.one-screen #boxList .box-row small{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:12.5px}
.one-screen #boxList .box-row em{flex:none;color:var(--accent);font-size:12.5px;font-style:normal;font-weight:600}
@media (hover:none) and (pointer:coarse){.one-screen #boxList .box-row{min-height:44px}}
`;

export const AT_SLASH_JS = String.raw`
/* ---- "@" and "/" in the question box ---- */
/** The word with a sign that is being typed right now. Only at the start or after a space, so an address or "and/or" never opens anything. */
function boxWord(text, caret) {
  const found = /(?:^|\s)(@[^\s@]*|\/[^\s\/]*)$/.exec(text.slice(0, caret));
  return found && { sign: found[1][0], find: found[1].slice(1), from: caret - found[1].length, to: caret };
}
/** How well a name fits what was typed: from its start, from the start of one of its words, anywhere, or not at all. */
function boxFits(find, name) {
  const plain = (t) => t.toLowerCase().replace(/[\s#]+/g, ''), want = plain(find);
  if (!want) return 1;
  if (plain(name).startsWith(want)) return 4;
  if (name.toLowerCase().split(/[\s#\/._-]+/).some((w) => w.startsWith(want))) return 3;
  return plain(name).includes(want) ? 2 : 0;
}
const boxTop = (find, items, words, most) => items.map((item, i) => ({ item, i, fits: Math.max(...words(item).map((w, n) => { const f = boxFits(find, w); return f && f - n * .5; })) }))
  .filter((x) => x.fits > 0).sort((a, b) => b.fits - a.fits || a.i - b.i).slice(0, most).map((x) => x.item);
/** Who somebody named. A seat that has changed hands since is not who was meant. */
const namedChairs = () => (state.picked?.members || []).filter((m) => state.seats?.[m.chair]?.id === m.id && state.seats[m.chair].model === m.model).map((m) => m.chair);
const namedMembers = () => namedChairs().map((i) => state.seats[i]);
const namedFiles = () => (state.scope === 'repo' && state.picked?.folder === currentFolder() ? state.picked.files : []);
const chairName = (i) => formatChairLabels(state.seats[i]).providerLabel + tableNumber(i);
const namedWords = () => { const who = namedChairs(); return who.length === 1 ? chairName(who[0]) : who.length ? who.length + ' members' : ''; };
function nameIt(kind, value) {
  if (kind === 'members' && typeof lensForTalk === 'function' && lensForTalk()) state.lens = null; // that one is for the Lead
  const now = state.picked || { members: [], files: [] }, files = namedFiles();
  const same = kind === 'members' ? (m) => m.chair === value.chair : (f) => f === value, list = kind === 'files' ? files : now.members;
  state.picked = { members: now.members, files, folder: currentFolder(), [kind]: list.some(same) ? list.filter((x) => !same(x)) : [...list, value] };
}
/** The tags under the words: what was named goes along, and a press on its cross takes it off. */
function boxTags() {
  const tag = (words, title, off) => {
    const chip = el('span', 'ctx-chip box-tag'), x = el('button', '', '\u00D7');
    x.type = 'button';
    x.setAttribute('aria-label', 'Take ' + words + ' off');
    x.onclick = () => { off(); renderAll(); flowEl('northStar').focus(); };
    chip.title = title;
    chip.append(el('span', '', words), x);
    return chip;
  };
  return [...namedChairs().map((chair) => tag('@' + chairName(chair), 'Only who is named here answers', () => nameIt('members', { chair }))),
    ...namedFiles().map((file) => tag('@' + file.split('/').at(-1), file, () => nameIt('files', file)))];
}
const boxNow = { word: null, rows: [], at: -1, shut: '', files: [], folder: '', read: 0, lenses: null };
const boxList = el('div');
boxList.id = 'boxList';
boxList.setAttribute('popover', 'manual');
boxList.setAttribute('role', 'listbox');
document.body.append(boxList);
const boxOpen = () => boxList.matches(':popover-open');
/** Which of the two signs somebody has used. After both the box no longer has to tell about them. */
const signsUsed = () => { try { return localStorage.getItem('council_box_signs') || ''; } catch { return ''; } };
function signUsed(sign) { if (!signsUsed().includes(sign)) try { localStorage.setItem('council_box_signs', signsUsed() + sign); } catch { /* it tells it once more next time */ } }
const signHint = () => (!standaloneCfg || state.firstVisit || (signsUsed().includes('@') && signsUsed().includes('/')) ? '' : state.scope === 'repo' ? '  @ for a member or file, / for a lens' : '  @ for a member, / for a lens');

/** The names of the files in this project, and the lenses. Both are read on this computer, and only once somebody types the sign. */
async function readForBox(sign) {
  if (sign === '/') {
    if (boxNow.lenses) return;
    const res = await callMcpTool('council_lenses', {});
    if (res.ok) boxNow.lenses = res.result.structuredContent.lenses;
  } else {
    const folder = currentFolder();
    if (state.scope !== 'repo' || !state.repoPath || (boxNow.folder === folder && Date.now() - boxNow.read < 20000)) return;
    if (boxNow.folder !== folder) boxNow.files = [];
    Object.assign(boxNow, { folder, read: Date.now() });
    const res = await callMcpTool('council_preview', { repo_path: state.repoPath, work_only: true, names: true });
    if (folder !== currentFolder()) return;
    if (!res.ok) boxNow.read = 0;
    boxNow.files = res.result?.structuredContent?.names || [];
  }
  if (boxNow.word?.sign === sign) lookAtBox();
}
function boxRows({ sign, find }) {
  if (sign === '@') {
    const members = boxTop(find, (state.seats || []).map((s, chair) => chair), (i) => [chairName(i), formatChairLabels(state.seats[i]).modelLabel], 7).map((i) => {
      const seat = state.seats[i], left = leftNow(seat), on = namedChairs().includes(i);
      return { name: chairName(i), more: left.needs ? left.parts[0][1] : formatChairLabels(seat).modelLabel, off: Boolean(left.needs), on, own: 'var(--ai-' + orbKind(seat.provider) + ')', go: () => nameIt('members', { chair: i, id: seat.id, model: seat.model }) };
    });
    const all = state.scope === 'repo' && boxNow.folder === currentFolder() ? boxNow.files : [], edited = (state.work?.edited || []).filter((f) => all.includes(f));
    const files = boxTop(find, find ? all : [...edited, ...all.filter((f) => !edited.includes(f))], (f) => [f.split('/').at(-1), f], find ? 12 : 5)
      .map((f) => ({ name: f.split('/').at(-1), more: f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '', on: namedFiles().includes(f), go: () => nameIt('files', f) }));
    return [['Ask only', members], ['Take a file along', files]];
  }
  const lenses = boxTop(find, boxNow.lenses || [], (l) => [l.name, l.description || ''], 30).map((l) => ({ name: l.name, more: l.description || (l.own ? 'Your own' : ''), on: state.lens?.id === l.id, go: () => takeLens(state.lens?.id === l.id ? null : l) }));
  const moves = boxTop(find, [
    { name: 'New question', more: 'Starts with an empty box', go: () => document.getElementById('railNewBtn').click() },
    state.scope === 'repo' && state.work?.edited?.length && { name: 'My latest changes', more: 'Go along with your question', on: state.attachDiff, go: () => toggleCodeChangesContext() },
    { name: 'Picture', more: 'Goes along with your question', go: () => document.getElementById('imageFileInput').click() },
    { name: 'All lenses', more: 'And your own', go: () => openLenses() },
    { name: 'Ideas', more: 'Members bring ideas instead of an answer', go: () => HOW_GO.ideas() },
    { name: 'Your work', more: 'Earlier questions, and what still waits', go: () => toggleRail(true) },
  ].filter(Boolean), (m) => [m.name], 6);
  return [['Look at it as', lenses], ['Do', moves]];
}
function shutBox() {
  boxNow.word = null;
  if (!boxOpen()) return;
  boxList.hidePopover();
  const field = flowEl('northStar');
  field.removeAttribute('aria-activedescendant');
  field.setAttribute('aria-expanded', 'false');
}
/** Looks at what is being typed, and shows, changes or closes the list. */
function lookAtBox() {
  const field = flowEl('northStar'), word = standaloneCfg && document.activeElement === field && state.askMode !== 'ideas' && isIdle() && field.selectionStart === field.selectionEnd ? boxWord(field.value, field.selectionStart) : null;
  const key = word && word.sign + word.from;
  if (!word) boxNow.shut = '';
  if (!word || boxNow.shut === key) return shutBox();
  const fresh = !boxNow.word || boxNow.word.sign !== word.sign || boxNow.word.find !== word.find;
  if (!boxNow.word || boxNow.word.sign !== word.sign) { boxNow.word = word; readForBox(word.sign); }
  boxNow.word = word;
  const groups = boxRows(word).filter(([, rows]) => rows.length);
  boxNow.rows = groups.flatMap(([, rows]) => rows);
  if (!boxNow.rows.length) { const kept = boxNow.word; shutBox(); boxNow.word = kept; return; } // it was only a word with a sign in it
  let n = 0;
  boxList.setAttribute('aria-label', word.sign === '@' ? 'Members and files' : 'Lenses and moves');
  boxList.replaceChildren(...groups.flatMap(([title, rows]) => [el('div', 'box-head', title), ...rows.map((row) => {
    const line = el('div', 'box-row'), i = n++;
    line.id = 'boxRow' + i;
    line.dataset.i = i;
    line.setAttribute('role', 'option');
    if (row.off) line.setAttribute('aria-disabled', 'true');
    if (row.own) { line.append(el('i')); line.style.setProperty('--own', row.own); }
    line.append(el('b', '', row.name), el('small', '', row.more));
    if (row.on) line.append(el('em', '', 'Take off'));
    line.title = row.more;
    return line;
  })]));
  if (!boxOpen()) { boxList.showPopover(); boxList.scrollTop = 0; field.setAttribute('aria-expanded', 'true'); }
  placeBox();
  if (fresh || boxNow.at >= boxNow.rows.length) boxNow.at = boxNow.rows.findIndex((r) => !r.off);
  pointInBox(boxNow.at);
}
/** Where there is room for it: under the box, or above it. */
function placeBox() {
  const card = flowEl('composerCard'), zoom = card.currentCSSZoom || 1, at = card.getBoundingClientRect(), under = innerHeight - at.bottom - 14, over = at.top - 14;
  const below = under >= 300 || under >= over;
  boxList.style.maxHeight = Math.min(320, Math.max(120, below ? under : over) / zoom) + 'px';
  boxList.style.left = Math.max(8, Math.min(at.left, innerWidth - boxList.offsetWidth * zoom - 8)) / zoom + 'px';
  boxList.style.top = (below ? at.bottom + 6 : at.top - 6 - boxList.offsetHeight * zoom) / zoom + 'px';
}
function pointInBox(i, look = true) {
  boxNow.at = i;
  for (const line of boxList.querySelectorAll('.box-row')) line.setAttribute('aria-selected', String(Number(line.dataset.i) === i));
  const line = document.getElementById('boxRow' + i);
  if (line) flowEl('northStar').setAttribute('aria-activedescendant', line.id);
  if (look && line) (i ? line : boxList.firstChild).scrollIntoView({ block: 'nearest' });
}
/** Takes the sign and what was typed after it out of the box again: it was a way to point, not part of the question. */
function takeFromBox(i) {
  const row = boxNow.rows[i], word = boxNow.word, field = flowEl('northStar');
  if (!row || row.off || !word) return;
  const before = field.value.slice(0, word.from), after = field.value.slice(word.to), text = before + (/\s$/.test(before) || !before ? after.replace(/^\s/, '') : after);
  shutBox();
  signUsed(word.sign);
  field.value = text;
  field.setSelectionRange(before.length, before.length);
  field.dispatchEvent(new Event('input', { bubbles: true }));
  row.go();
  renderAll();
}
function setUpBox() {
  const field = flowEl('northStar');
  field.setAttribute('aria-controls', 'boxList');
  field.setAttribute('aria-expanded', 'false');
  field.setAttribute('aria-autocomplete', 'list');
  field.addEventListener('input', lookAtBox);
  field.addEventListener('click', lookAtBox);
  field.addEventListener('keyup', (e) => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) lookAtBox(); });
  field.addEventListener('blur', shutBox);
  addEventListener('resize', shutBox);
  // Before anything else hears it: while the list is open, Enter picks and Escape only closes the list
  document.addEventListener('keydown', (e) => {
    if (!boxOpen() || e.target !== field || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], n = boxNow.rows.length;
    if (step) {
      let i = boxNow.at;
      for (let turn = 0; turn < n; turn++) { i = (i + step + n) % n; if (!boxNow.rows[i].off) break; }
      pointInBox(i);
    } else if ((e.key === 'Enter' && !e.shiftKey) || (e.key === 'Tab' && !e.shiftKey)) {
      if (boxNow.at < 0) return shutBox();
      takeFromBox(boxNow.at);
    } else if (e.key === 'Escape') {
      const { sign, from } = boxNow.word;
      shutBox();
      boxNow.shut = sign + from;
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  const line = (e) => e.target.closest?.('.box-row');
  boxList.addEventListener('pointerdown', (e) => e.preventDefault()); // the box keeps the keyboard
  boxList.addEventListener('mousedown', (e) => e.preventDefault());
  boxList.addEventListener('pointermove', (e) => { const row = line(e), i = Number(row?.dataset.i); if (row && i !== boxNow.at && !boxNow.rows[i].off) pointInBox(i, false); });
  boxList.addEventListener('click', (e) => { const row = line(e); if (row) takeFromBox(Number(row.dataset.i)); });
}
`;
