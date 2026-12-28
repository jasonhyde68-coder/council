/**
 * The place for a folder on the main screen, above the question: open it, attach a folder, work. Pressing it opens a short
 * list right there, and a folder can be dropped anywhere in the window. While a step gets done, the separate copy it happens in
 * stands next to it: nothing moves there unless a file was really written. No backticks and no dollar-braces in it.
 */
export const FOLDER_SPOT_CSS = String.raw`
#flowTop .folder-spot{flex:0 1 auto;gap:10px;box-sizing:border-box;min-height:48px;padding:0 16px 0 12px;border:1.5px dashed color-mix(in srgb,var(--ink) 42%,transparent);border-radius:14px;background:color-mix(in srgb,var(--card) 62%,transparent);color:var(--ink);font-size:15.5px;font-weight:600;letter-spacing:-.01em;cursor:pointer;transition:border-color .16s,background-color .16s,color .16s}
#flowTop .folder-spot .ico{flex:none;width:30px;height:30px;color:var(--accent);fill:color-mix(in srgb,var(--accent) 20%,transparent)}
#flowTop .folder-spot small{flex:none;color:var(--muted);font-size:13.5px;font-weight:400;letter-spacing:0}
#flowTop .folder-spot .more{width:14px;height:14px;margin-left:-2px;color:var(--muted);fill:none}
#flowTop .folder-spot.has{border:1px solid var(--line)}
#flowTop .folder-spot:is([aria-expanded="true"],.waits){border-color:var(--accent)}
.one-screen.drops #flowTop .folder-spot{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 16%,var(--card));color:var(--accent)}
.one-screen.drops #flowTop .folder-spot small{color:inherit}
@media (hover:hover){#flowTop .folder-spot:hover{border-color:var(--accent);color:var(--ink)}}
@media (max-width:359px){#flowTop .folder-spot small{display:none}}
#flowTop .folder-spot .line-runs{color:var(--accent)}
#flowTop .folder-note.narrow{display:none}
@media (max-width:519px){#flowTop .folder-spot.has small{display:none}#flowTop .folder-note.narrow{display:block}}
#flowTop:has(.folder-note){flex-wrap:wrap}
#flowTop .folder-note{flex:0 1 auto;max-width:360px;margin-left:4px;font-size:14px;line-height:20px}
#flowTop .folder-note.no{color:var(--rose)}
#flowTop .folder-spot.waits .ico:first-child{animation:folderWaits 1.4s ease-in-out infinite}
@keyframes folderWaits{50%{opacity:.35}}
#flowTop .folder-spot:disabled{cursor:default;opacity:1}
#flowTop .copy-box{display:flex;align-items:center;gap:8px;flex:1 1 0;min-width:0}
.one-screen .copy-dots{flex:none;display:flex;gap:6px}
.one-screen .copy-dots i{width:5px;height:5px;border-radius:50%;background:var(--accent);opacity:.4}
.one-screen .copy-box[data-at="making"] .copy-dots i{animation:copyDots 1.2s calc(var(--n)*.14s) infinite}
.one-screen .copy-box[data-at="kept"] .copy-dots i{animation:copyDots 1s calc((3 - var(--n))*.14s) 2 backwards}
@keyframes copyDots{0%,60%,100%{opacity:.25}25%{opacity:1}}
#flowTop .copy-spot{flex:0 1 auto;gap:9px;box-sizing:border-box;min-height:48px;padding:4px 15px 4px 11px;border:1px solid var(--line);border-radius:14px;background:color-mix(in srgb,var(--card) 62%,transparent);color:var(--ink);text-align:left;transition:border-color .5s,background-color .5s,opacity .3s}
#flowTop .copy-spot:disabled{cursor:default;opacity:1;color:var(--ink)}
#flowTop .copy-spot .ico{flex:none;width:26px;height:26px;color:var(--by,var(--accent));fill:color-mix(in srgb,var(--by,var(--accent)) 20%,transparent)}
#flowTop .copy-spot b,#flowTop .copy-spot small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#flowTop .copy-spot b{font-size:13.5px;font-weight:600;line-height:18px}
#flowTop .copy-spot small{color:var(--muted);font-size:12.5px;line-height:16px}
.one-screen .copy-box[data-at="making"] .copy-spot{border-style:dashed!important}
#flowTop .copy-spot.lands,#flowTop .folder-spot.lands{border-color:var(--by,var(--accent));background:color-mix(in srgb,var(--by,var(--accent)) 26%,var(--card));transition-duration:.08s}
.one-screen .copy-box[data-at="kept"] .copy-spot{opacity:.45!important}
.one-screen .copy-box.comes .copy-spot{animation:copyComes .4s cubic-bezier(.23,1,.32,1)}
@keyframes copyComes{from{opacity:0;transform:translateX(-14px) scale(.94)}}
.one-screen .copy-piece{position:fixed;z-index:9;left:0;top:0;width:9px;height:9px;margin:-4.5px;border-radius:50%;background:var(--by);box-shadow:0 0 10px 1px var(--by);pointer-events:none}
@media (prefers-reduced-motion:reduce){.one-screen .copy-piece{display:none}}
@media (max-width:519px){#flowTop .folder-spot.has:has(~.copy-box){max-width:40%;padding-inline:9px}.copy-dots{gap:4px}.copy-dots i:nth-child(n+4){display:none}#flowTop .copy-spot{padding-inline:9px}}
.one-screen #folderList{position:fixed;inset:auto;margin:0;box-sizing:border-box;width:min(330px,calc(100vw - 16px));max-height:min(420px,70dvh);overflow:auto;overscroll-behavior:contain;padding:7px;border:1px solid var(--line);border-radius:15px;background:var(--card);color:var(--ink);box-shadow:0 14px 38px -12px rgb(0 10 24 / .55)}
.one-screen #folderList button{display:flex;align-items:center;gap:10px;box-sizing:border-box;width:100%;min-height:44px;margin:0;padding:6px 10px;border:0;border-radius:10px;background:none;color:var(--ink);font:inherit;font-size:14px;text-align:left;cursor:pointer}
.one-screen #folderList button.first{color:var(--accent);font-weight:600}
.one-screen #folderList button>span{flex:1 1 0;min-width:0}
.one-screen #folderList button>span>*{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.one-screen #folderList small{color:var(--muted);font-size:12.5px;font-weight:400}
.one-screen #folderList .ico{flex:none;width:19px;height:19px;color:var(--muted)}
.one-screen #folderList :is(.first,[aria-current]) .ico{color:var(--accent)}
.one-screen #folderList p{margin:6px 0 0;padding:9px 10px 5px;border-top:1px solid var(--line);color:var(--muted);font-size:12.5px;line-height:17px}
@media (hover:hover){.one-screen #folderList button:hover{background:color-mix(in srgb,var(--ink) 8%,transparent)}}
`;

export const FOLDER_SPOT_JS = String.raw`
// ---- The place for a folder: open, attach, work ----
const FOLDER_ICO = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>';
const canAddFolder = () => Boolean(standaloneCfg?.browse);
/** Right after a folder opened: that it is there, and how much of it Council can read. */
const filesSeen = () => (folderNote?.busy ? 'Open · looking at its files…' : state.files === undefined ? 'Open' : state.files ? 'Open · ' + state.files.toLocaleString() + (state.files === 1 ? ' file' : ' files') + ' to read' : 'Open · nothing Council can read');
/** What the place says now. When this changes, it is drawn again. */
const folderWords = () => (browsing ? ['Say yes in the folder window', ''] : folderLoading && state.scope === 'repo' ? [state.repoName || 'Your project', 'Opening…'] : state.scope === 'repo' ? [state.repoName || 'Your project', folderNote?.kind === 'in' ? filesSeen() : ''] : ['Add a folder', canAddFolder() ? 'or drop it here' : '']);
function folderSpot() {
  const [words, more] = folderWords(), has = state.scope === 'repo' && !browsing, b = el('button', 'folder-spot' + (has ? ' has' : '') + (browsing ? ' waits' : ''));
  b.type = 'button';
  b.id = 'folderSpot';
  b.innerHTML = FOLDER_ICO + (has || browsing ? '' : '<path d="M12 10.5v5M9.5 13h5"/>') + '</svg>';
  b.append(el('span', '', words));
  if (more) b.append(el('small', '', more));
  if (has) b.insertAdjacentHTML('beforeend', '<svg class="ico more" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');
  b.setAttribute('aria-label', has ? 'Folder: ' + words + '. Choose another' : words);
  b.setAttribute('aria-haspopup', 'true');
  b.setAttribute('aria-expanded', 'false');
  b.disabled = !isIdle() || Boolean(state.chatAsk) || folderLoading;
  b.onclick = () => (!has && canAddFolder() && !state.knownWorkspaces?.length ? addFolder() : openFolderList());
  return b;
}
// ---- The separate copy: only of work that goes on now, and gone again once it is kept or thrown away ----
const copies = new Map();
const copyHere = () => (state.scope === 'repo' ? [...copies.values()].reverse().find((c) => folderKey(c.folder) === currentFolder()) : null);
const copyBox = el('span', 'copy-box');
copyBox.innerHTML = '<span class="copy-dots" aria-hidden="true">' + [0, 1, 2, 3].map((n) => '<i style="--n:' + n + '"></i>').join('') + '</span><button type="button" class="copy-spot">' + FOLDER_ICO + '</svg><span><b>Working copy</b><small role="status"></small></span></button>';
const copySpot = copyBox.querySelector('.copy-spot');
copySpot.onclick = () => openHistoricalRun(copyHere().runId);
const fileWord = (n) => n + (n === 1 ? ' file' : ' files');
function drawCopy() {
  const c = copyHere();
  if (!c) return;
  if (copyBox.dataset.at === 'making' && c.at === 'open') { copyBox.classList.remove('comes'); void copyBox.offsetWidth; copyBox.classList.add('comes'); }
  copyBox.dataset.at = c.at;
  copyBox.style.setProperty('--by', 'var(--ai-' + (c.by || 'other') + ')');
  const n = c.count, words = { making: 'Being made', open: c.last ? c.last + (n > 1 ? ' · ' + fileWord(n) : '') : c.worker + ' is reading', trying: 'Trying it out · ' + fileWord(n), done: fileWord(n) + ' · Look at it', stuck: 'Did not finish · See why', kept: 'Now in your project' }[c.at];
  const small = copySpot.querySelector('small');
  if (small.textContent !== words) small.textContent = words;
  copySpot.title = c.at === 'kept' ? '' : c.worker + ' works in this copy. Your own files stay as they are until you keep it.';
  copySpot.disabled = ['making', 'kept'].includes(c.at);
  if (c.at !== 'kept' || c.shown || !flowShows()) return; // pressed on the answer, seen on the main screen
  c.shown = true;
  setTimeout(() => lands(document.getElementById('folderSpot'), c.by), 700);
  setTimeout(() => { copies.delete(c.runId); drawFlow(); }, 3600);
}
function lands(spot, by) {
  if (!spot) return;
  if (by) spot.style.setProperty('--by', 'var(--ai-' + by + ')');
  spot.classList.add('lands');
  setTimeout(() => spot.classList.remove('lands'), 650);
}
/** One file that was really written: a dot in the color of who wrote it, from its sign into the copy. */
function bringPiece(c, wait) {
  setTimeout(() => {
    if (copyHere() !== c || !copySpot.isConnected || !copySpot.getClientRects().length || document.hidden) return;
    const i = state.seats.findIndex((s) => s.provider === c.by), sign = flowEl('flowSeats').children[i]?.querySelector('.flow-sign');
    if (!sign?.getClientRects().length || noMotion()) return lands(copySpot);
    const mid = (node) => { const b = node.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
    const [x, y] = mid(sign), [tx, ty] = mid(copySpot.querySelector('.ico')), dot = el('i', 'copy-piece');
    dot.style.setProperty('--by', 'var(--ai-' + c.by + ')');
    document.body.append(dot);
    const zoom = dot.currentCSSZoom || 1, at = (px, py, s, o) => ({ transform: 'translate(' + px / zoom + 'px,' + py / zoom + 'px) scale(' + s + ')', opacity: o });
    const steps = Array.from({ length: 13 }, (_, k) => { const t = k / 12, u = 1 - t; return at(u * u * x + 2 * u * t * (x + (tx - x) * .35) + t * t * tx, u * u * y + 2 * u * t * (ty - 18) + t * t * ty, t < .1 ? .4 + t * 6 : 1 - Math.max(0, t - .8) * 2, k ? 1 : 0); });
    const go = dot.animate(steps, { duration: 850, easing: 'cubic-bezier(.45,.05,.35,1)' });
    go.onfinish = go.oncancel = () => { dot.remove(); lands(copySpot); };
  }, wait);
}
/** The latest about one piece of work. Every file that is new or was written again since the last look counts once. */
function copySeen(runId, { work: w, folder, now }) {
  const c = copies.get(runId) || { runId, folder, files: new Map(), count: 0, last: '' };
  if (w.status !== 'working' && !copies.has(runId)) return; // finished before anyone looked: that waits under "Your work"
  if (w.status === 'failed' && !w.copies?.length) return copyGone(runId, false);
  if (w.status === 'done' && !w.details?.changedFiles?.length) return copyGone(runId, false);
  Object.assign(c, { worker: w.worker, by: w.by, at: w.status === 'failed' ? 'stuck' : w.status === 'done' ? 'done' : now?.trying ? 'trying' : now ? 'open' : 'making' });
  copies.set(runId, c);
  const fresh = (now?.files || []).filter(([name, at]) => c.files.get(name) !== at).sort((a, b) => a[1] - b[1]);
  fresh.forEach(([name, at]) => c.files.set(name, at));
  if (now?.files) c.count = now.files.length;
  if (w.status === 'done') c.count = w.details.changedFiles.length;
  if (fresh.length) c.last = fresh.at(-1)[0].split('/').pop();
  drawFlow();
  drawCopy();
  fresh.slice(-6).forEach((_, i) => bringPiece(c, i * 170));
}
/** Kept: the dots run back and the folder itself lights up, because now something went into it. Thrown away: only the copy goes. */
function copyGone(runId, kept) {
  const c = copies.get(runId);
  if (!c) return;
  if (!kept) { copies.delete(runId); return drawFlow(); }
  c.at = 'kept';
  drawFlow();
  drawCopy();
}
/** After a yes the main screen comes back, because that is where the copy can be seen filling up. */
function watchFromHome(r) {
  if (!standaloneCfg || r.work?.status !== 'working' || state.review?.runId !== r.runId) return;
  copySeen(r.runId, { work: r.work, folder: state.repoPath, now: null });
  watchWork(r.runId);
  document.getElementById('railNewBtn').click();
}
const atFolder = () => inSight(document.getElementById('folderSpot'));
/** Why it did not open, next to where someone looks for it. It stays until they try again. A narrow page has what the place says here too. */
function folderSays() {
  if (folderNote?.text) return el('span', 'folder-note ' + folderNote.kind, folderNote.text);
  const more = state.scope === 'repo' && !browsing && folderWords()[1];
  return more ? el('span', 'folder-note narrow', more) : null;
}
const folderOpens = () => state.scope === 'repo' && (folderLoading || Boolean(folderNote?.busy));
/** From the moment a folder is picked until Council has looked at what is in it, its dotted line runs. */
function folderRuns() {
  if (folderOpens()) runLine(document.getElementById('folderSpot'));
}
const folderList = document.createElement('div');
folderList.id = 'folderList';
folderList.setAttribute('popover', 'auto');
folderList.setAttribute('role', 'group');
folderList.setAttribute('aria-label', 'Folders');
document.body.append(folderList);
folderList.addEventListener('toggle', (e) => {
  const spot = document.getElementById('folderSpot'), open = e.newState === 'open';
  spot?.setAttribute('aria-expanded', String(open));
  if (!open && (folderList.contains(document.activeElement) || document.activeElement === document.body)) spot?.focus({ preventScroll: true });
});
function folderRow(name, more, go, { look = '', icon = '</svg>', now = false } = {}) {
  const b = el('button', look), words = el('span');
  b.type = 'button';
  b.innerHTML = FOLDER_ICO + icon;
  words.append(el('b', '', name));
  words.firstChild.style.fontWeight = look || now ? '600' : '500';
  if (more) words.append(el('small', '', more));
  b.append(words);
  if (now) b.setAttribute('aria-current', 'true');
  b.onclick = () => { folderList.hidePopover(); go(); };
  return b;
}
const folderAbove = (at) => String(at || '').split(/[\\/]/).filter(Boolean).slice(-3, -1).join(' › ');
function openFolderList() {
  const spot = document.getElementById('folderSpot'), here = currentFolder();
  if (!spot) return canAddFolder() ? addFolder() : undefined;
  if (folderList.matches(':popover-open')) return folderList.hidePopover();
  const known = [...(state.knownWorkspaces || [])].sort((a, b) => (folderKey(b.path) === here) - (folderKey(a.path) === here));
  const other = canAddFolder() ? addFolder : () => document.getElementById('phoneMenuBtn').click();
  folderList.replaceChildren(
    folderRow(canAddFolder() ? 'Choose a folder' : 'Another folder', canAddFolder() ? 'Or drop one in this window' : '', other, { look: 'first', icon: '<path d="M12 10.5v5M9.5 13h5"/></svg>' }),
    ...known.map((w) => folderRow(w.name, folderAbove(w.path), () => attachFolder(w.path), { now: folderKey(w.path) === here })),
    ...(state.scope === 'repo' ? [folderRow('No folder', 'For another question', () => attachFolder('__general__'))] : []),
    el('p', '', 'No upload, no size limit. It stays where it is.'));
  const zoom = spot.currentCSSZoom || 1, from = spot.getBoundingClientRect();
  folderList.showPopover();
  const w = folderList.offsetWidth * zoom, h = folderList.offsetHeight * zoom, under = from.bottom + 6;
  folderList.style.left = Math.max(8, Math.min(from.left, innerWidth - w - 8)) / zoom + 'px';
  folderList.style.top = Math.max(8, Math.min(under, innerHeight - h - 8)) / zoom + 'px';
  folderList.querySelector('button').focus({ preventScroll: true });
}
/** Attached, and on with the work: the next thing is the question. */
async function attachFolder(at) {
  if (folderKey(at) !== currentFolder() || state.scope === 'general') await selectFolder(at, '', state.view === 'start' && Boolean(state.objective.trim()));
  readyToAsk();
}
function readyToAsk() {
  if (!flowShows() || document.querySelector('dialog[open]')) return;
  document.getElementById('northStar').focus({ preventScroll: true });
}
async function addFolder(near) {
  const before = currentFolder();
  await browseFolder(near);
  if (currentFolder() !== before) readyToAsk();
}
/** What was dropped: a folder, pictures, or files that Council only reads from their folder. */
async function takeDropped(items, files) {
  const folder = items.map((it) => it.webkitGetAsEntry?.()).find((e) => e?.isDirectory);
  if (folder) {
    if (!canAddFolder()) return setToast('A folder can only be added on the computer Council runs on.');
    if (!isIdle()) return setToast('Members are still answering. Drop it again when they are done.');
    noteFolder();
    const inside = await new Promise((done) => { folder.createReader().readEntries((list) => done(list.map((e) => e.name)), () => done([])); });
    return addFolder({ name: folder.name, inside });
  }
  const pictures = files.filter((f) => f.type.startsWith('image/'));
  if (pictures.length) return addImageFiles(pictures);
  if (!files.length) return;
  const zip = files.some((f) => /\.(?:zip|rar|7z|tar|gz)$/i.test(f.name));
  const why = zip ? 'Unpack it first, then drop the folder.' : 'Drop the folder that file is in. Council reads it from there.';
  noteFolder('no', why, 12000);
  tellFolder(why, canAddFolder() ? ['Choose a folder', () => addFolder()] : undefined);
}
const bringsFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
document.addEventListener('dragover', (e) => { if (bringsFiles(e)) { e.preventDefault(); document.body.classList.add('drops'); } });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('drops'); });
document.addEventListener('drop', (e) => {
  document.body.classList.remove('drops');
  if (!bringsFiles(e) || e.defaultPrevented) return; // the question box has taken a picture
  e.preventDefault(); // without this the browser opens the file and Council is gone
  takeDropped(Array.from(e.dataTransfer.items || []), Array.from(e.dataTransfer.files || []));
});
`;
