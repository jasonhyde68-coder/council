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
#flowTop .folder-spot.bare{flex:none;gap:7px;justify-content:center;padding:0 11px 0 12px}
#flowTop .folder-spot.bare .more{margin:0}
#flowTop .folder-spot:is([aria-expanded="true"],.waits){border-color:var(--accent)}
.one-screen.drops #flowTop .folder-spot{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 16%,var(--card));color:var(--accent)}
.one-screen.drops #flowTop .folder-spot small{color:inherit}
@media (hover:hover){#flowTop .folder-spot:hover{border-color:var(--accent);color:var(--ink)}}
@media (max-width:359px){#flowTop .folder-spot small{display:none}}
#flowTop .folder-spot .line-runs{color:var(--accent)}
@media (max-width:519px){#flowTop .folder-spot.has:has(small){display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:0 10px;align-content:center;text-align:left}#flowTop .folder-spot.has:has(small) .ico{grid-row:1/3}#flowTop .folder-spot.has span{grid-column:2;line-height:20px}#flowTop .folder-spot.has small{display:block;grid-area:2/2;font-size:12.5px;line-height:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#flowTop .folder-spot.has .more{grid-column:3}}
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
.one-screen .copy-box.brings .copy-dots i{animation:copyDots 1s calc(var(--n)*.14s) infinite}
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
@media (max-width:519px){#flowTop .folder-spot.has:has(~.copy-box){max-width:40%;padding-inline:9px}#flowTop .folder-spot:has(~.copy-box) .more{display:none}.copy-dots{gap:4px}.copy-dots i:nth-child(n+4){display:none}#flowTop .copy-spot{padding-inline:9px}}
@media (max-width:519px){#flowTop .folder-spot.has:has(~.copy-box) small{display:none!important}}
@media (max-width:399px){#flowTop:has(.copy-box){gap:5px}#flowTop .copy-box{gap:5px}#flowTop .folder-spot.has:has(~.copy-box){flex:none;padding:0 9px}#flowTop .folder-spot.has:has(~.copy-box) span{display:none}#flowTop .copy-spot{gap:7px;padding-inline:8px}#flowTop .copy-spot .ico{width:22px;height:22px}}
.one-screen #folderList{position:fixed;inset:auto;margin:0;box-sizing:border-box;width:min(330px,calc(100vw - 16px));max-height:min(420px,70dvh);overflow:auto;overscroll-behavior:contain;padding:7px;border:1px solid var(--line);border-radius:15px;background:var(--card);color:var(--ink);box-shadow:0 14px 38px -12px rgb(0 10 24 / .55)}
.one-screen #folderList button{display:flex;align-items:center;gap:10px;box-sizing:border-box;width:100%;min-height:44px;margin:0;padding:6px 10px;border:0;border-radius:10px;background:none;color:var(--ink);font:inherit;font-size:14px;text-align:left;cursor:pointer}
.one-screen #folderList button.first{color:var(--accent);font-weight:600}
.one-screen #folderList button>span{flex:1 1 0;min-width:0}
.one-screen #folderList button>span>*{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.one-screen #folderList small{color:var(--muted);font-size:12.5px;font-weight:400}
.one-screen #folderList .ico{flex:none;width:19px;height:19px;color:var(--muted)}
.one-screen #folderList .first .ico{color:var(--accent)}
.one-screen #folderList p{margin:6px 0 0;padding:9px 10px 5px;border-top:1px solid var(--line);color:var(--muted);font-size:12.5px;line-height:17px}
.one-screen #folderList h3{margin:9px 10px 3px;color:var(--muted);font:600 12.5px/17px var(--sans,inherit)}
.one-screen #folderList p.git-line{margin:0;padding:7px 10px 6px;border:0;overflow-wrap:anywhere}
.one-screen #folderList :is(code,.git-file span){color:var(--ink);font:500 12.5px/17px ui-monospace,Consolas,monospace}
.one-screen #folderList .more-folders{color:var(--muted);padding-left:39px}
.one-screen #folderList .git-row{align-items:flex-start;min-height:44px}
.one-screen #folderList .git-row code{flex:none;min-width:56px;padding-top:2px;color:var(--accent)}
.one-screen #folderList .git-row .ico{color:var(--by,var(--accent))}
.one-screen #folderList .git-file{display:flex;align-items:center;gap:10px;min-height:32px;padding:4px 10px}
.one-screen #folderList .git-file span{flex:1 1 0;min-width:0;overflow:hidden;direction:rtl;text-align:left;text-overflow:ellipsis;white-space:nowrap}
.one-screen #folderList .git-file small{flex:none}
.one-screen #folderList .git-take{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}
.one-screen #folderList p.git-line.end{margin-top:6px;padding-top:9px;border-top:1px solid var(--line)}
.one-screen #folderList .git-row b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;white-space:normal}
.one-screen #folderList p.edited{color:var(--ink)}
.one-screen .open-editor:disabled{opacity:.7;cursor:default}
.one-screen #folderList .git-take button{flex:1 1 0;justify-content:center;min-height:36px;font-size:12.5px}
@media (hover:hover){.one-screen #folderList button:hover{background:color-mix(in srgb,var(--ink) 8%,transparent)}}
`;

export const FOLDER_SPOT_JS = String.raw`
// ---- The place for a folder: open, attach, work ----
const FOLDER_ICO = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>';
const canAddFolder = () => Boolean(standaloneCfg?.browse);
/** Right after a folder opened: that it is there, and how much of it Council can read. */
const filesSeen = () => (folderNote?.busy ? 'Open · looking at its files…' : state.files === undefined ? 'Open' : state.files ? 'Open · ' + state.files.toLocaleString() + (state.files === 1 ? ' file' : ' files') + ' to read' : 'Open · nothing Council can read');
/** What the place says now. When this changes, it is drawn again. */
/** What Git says about this folder. Asked again after everything that can change it, never guessed in between. */
let folderGit = null;
const testWords = (t) => (t.moved ? 'changed since the tests ran' : t.state === 'passed' ? (!t.same ? 'tests passed before it was merged' : t.rewrote ? 'tests passed, some were rewritten' : 'tests passed') : { failed: 'tests failed', timeout: 'tests did not finish', already_failing: 'tests were failing before too', setup: 'tests could not run', rewired: 'changed how tests run', text: 'only text, not tested' }[t.state] || 'no tests to run');
/** The hash stands there once the last thing in the project came through Council. With Dev on it always does, with the branch. */
function gitWords() {
  const g = folderGit, top = g?.landed?.[0];
  if (!g?.git) return '';
  if (state.details) return [g.branch || 'no branch', g.hash, g.changed && g.changed + ' not committed'].filter(Boolean).join(' · ');
  return top?.council && top.hash === g.hash ? g.hash + ' · ' + testWords(top.council.tests) : '';
}
const folderWords = () => (browsing ? ['Say yes in the folder window', ''] : folderLoading && state.scope === 'repo' ? [state.repoName || 'Your project', 'Opening…'] : state.scope === 'repo' ? [state.repoName || 'Your project', folderNote?.kind === 'in' ? filesSeen() : gitWords()] : ['Add a folder', canAddFolder() ? 'or drop it here' : '']);
function folderSpot() {
  const [words, more] = folderWords(), has = state.scope === 'repo' && !browsing, bare = !has && !browsing, b = el('button', 'folder-spot' + (has ? ' has' : '') + (browsing ? ' waits' : '') + (bare ? ' bare' : ''));
  b.type = 'button';
  b.id = 'folderSpot';
  b.innerHTML = FOLDER_ICO + (has || browsing ? '' : '<path d="M12 10.5v5M9.5 13h5"/>') + '</svg>';
  if (!bare) b.append(el('span', '', words)); // with no folder the sign says enough
  if (more && !bare) b.append(el('small', '', more));
  if (has) b.title = words; // a narrow window may show only the sign
  if (bare) b.title = [words, more].filter(Boolean).join(', ');
  if (has || bare) b.insertAdjacentHTML('beforeend', '<svg class="ico more" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');
  b.setAttribute('aria-label', has ? 'Folder: ' + [words, more].filter(Boolean).join(', ') + '. Check it, add to your question, or another one' : bare ? 'Add a folder or a picture' : words);
  b.setAttribute('aria-haspopup', 'true');
  b.setAttribute('aria-expanded', 'false');
  b.disabled = !isIdle() || Boolean(state.chatAsk) || folderLoading;
  b.onclick = () => openFolderList();
  b.peeks = () => openFolderList(true);
  return b;
}
// ---- The separate copy: only of work that goes on now, and gone again once it is kept or thrown away ----
const copies = new Map();
/** The copy of the work that is open, and otherwise the latest one of this folder. */
const copyHere = () => {
  if (state.scope !== 'repo') return null;
  const all = [...copies.values()].reverse().filter((c) => folderKey(c.folder) === currentFolder()), open = ['ask', 'ideas'].includes(flow.mode) ? '' : state.review?.runId;
  return all.find((c) => c.runId === open) || all[0] || null;
};
const copyBox = el('span', 'copy-box');
copyBox.innerHTML = '<span class="copy-dots" aria-hidden="true">' + [0, 1, 2, 3].map((n) => '<i style="--n:' + n + '"></i>').join('') + '</span><button type="button" class="copy-spot">' + FOLDER_ICO + '</svg><span><b>Working copy</b><small role="status"></small></span></button>';
const copySpot = copyBox.querySelector('.copy-spot');
copySpot.onclick = () => openCopyList(copyHere());
copySpot.peeks = () => openCopyList(copyHere(), true);
copySpot.setAttribute('aria-haspopup', 'true');
const fileWord = (n) => n + (n === 1 ? ' file' : ' files');
function drawCopy() {
  const c = copyHere();
  if (!c) return;
  if (copyBox.dataset.at === 'making' && c.at === 'open') { copyBox.classList.remove('comes'); void copyBox.offsetWidth; copyBox.classList.add('comes'); }
  copyBox.dataset.at = c.at;
  copyBox.style.setProperty('--by', 'var(--ai-' + (c.by || 'other') + ')');
  const n = c.count, words = { making: 'Being made', open: n ? 'Changing · ' + fileWord(n) : c.read ? 'Reading · ' + fileWord(c.read) : 'At work', trying: c.looks ? 'Second look' : 'Trying it out', done: ((said) => (said === 'tests passed' ? 'Not kept yet' : said[0].toUpperCase() + said.slice(1)))(testWords(folderGit?.waiting?.find((w) => w.runId === c.runId)?.tests || c.tests)), stuck: 'Did not finish', kept: (c.hash ? c.hash + ' · ' : '') + 'kept' }[c.at];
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
function copySeen(runId, { work: w, folder, now, limit }) {
  const c = copies.get(runId) || { runId, folder, files: new Map(), count: 0, last: '' };
  if (w.status !== 'working' && !copies.has(runId)) return; // finished before anyone looked: that waits under "Your work"
  if (w.status === 'failed' && !w.copies?.length) return copyGone(runId, false);
  if (w.status === 'done' && !w.details?.changedFiles?.length) return copyGone(runId, false);
  Object.assign(c, { worker: w.worker, by: w.by, at: w.status === 'failed' ? 'stuck' : w.status === 'done' ? 'done' : now?.trying ? 'trying' : now ? 'open' : 'making' });
  c.looks = now?.looking || '';
  c.work = w;
  c.read = (w.log || []).find((x) => x.id === 'read')?.files?.length || 0;
  copies.set(runId, c);
  c.tests = { state: w.details?.tests || 'none', rewrote: Boolean(w.details?.editedTests), same: true };
  const fresh = (now?.files || []).filter(([name, at]) => c.files.get(name) !== at).sort((a, b) => a[1] - b[1]);
  fresh.forEach(([name, at]) => c.files.set(name, at));
  if (now?.files) c.count = now.files.length;
  if (w.status === 'done') c.count = w.details.changedFiles.length;
  if (fresh.length) c.last = fresh.at(-1)[0].split('/').pop();
  if (limit) c.limit = limit;
  drawFlow();
  drawCopy();
  drawPulse();
  fresh.slice(-6).forEach((_, i) => bringPiece(c, i * 170));
  if (fresh.length && copyHere() === c) bringsNow();
}
/** The dots between the two folders blink while files are being written, and stand still as soon as nothing goes across. */
function bringsNow() {
  copyBox.classList.add('brings');
  clearTimeout(bringsNow.ends);
  bringsNow.ends = setTimeout(() => copyBox.classList.remove('brings'), 2400); // the next look comes after a second and a half
}
/** Kept: the dots run back and the folder itself lights up, because now something went into it. Thrown away: only the copy goes. */
function copyGone(runId, kept, work = null) {
  const c = copies.get(runId);
  if (!c) return;
  if (!kept) { copies.delete(runId); return drawFlow(); }
  c.at = 'kept';
  c.hash = work?.details?.commit || '';
  drawFlow();
  drawCopy();
}
/** After a yes the work itself is on the screen, whichever button said it. */
function seeItDone(r) {
  if (!standaloneCfg || r.work?.status !== 'working' || state.review?.runId !== r.runId) return;
  copySeen(r.runId, { work: r.work, folder: state.repoPath, now: null });
  watchWork(r.runId);
  Object.assign(flow, { behind: '', stage: null });
  Object.assign(state, { saidBy: null, proseMode: false });
}
const atFolder = () => inSight(document.getElementById('folderSpot'));
/** Why it did not open, next to where someone looks for it. It stays until they try again. */
function folderSays() {
  return folderNote?.text ? el('span', 'folder-note ' + folderNote.kind, folderNote.text) : null;
}
const folderOpens = () => state.scope === 'repo' && (folderLoading || Boolean(folderNote?.busy));
/** From the moment a folder is picked until Council has looked at what is in it, its dotted line runs. */
function folderRuns() {
  if (folderOpens()) runLine(document.getElementById('folderSpot'));
}
const folderList = document.createElement('div');
folderList.id = 'folderList';
folderList.setAttribute('popover', 'manual'); // a press on the arrow it hangs from must not close and open it again
folderList.setAttribute('role', 'group');
folderList.setAttribute('aria-label', 'Folders');
document.body.append(folderList);
folderList.addEventListener('toggle', (e) => {
  const spot = listFrom?.spot.isConnected ? listFrom.spot : document.getElementById('folderSpot'), open = e.newState === 'open';
  if (!spot?.looks) spot?.setAttribute('aria-expanded', String(open)); // a quick look is no menu
  if (!open && (folderList.contains(document.activeElement) || (document.activeElement === document.body && !peek.on))) spot?.focus({ preventScroll: true });
  if (!open) peek.on = false;
});
/**
 * Every arrow in Council does the same: pointing at it opens it, leaving closes it, and a press keeps it open until the next one.
 * What has an arrow says how it opens with 'peeks'. A finger only presses.
 */
const peek = { on: false, wait: 0, shut: 0, at: null, from: null };
const listOpen = () => folderList.matches(':popover-open');
/**
 * Everything that is longer than its room goes on by itself while the mouse is near its lower or upper end: slowly at first, faster
 * right at the edge. Leaving the edge, a press, the wheel or the end stops it. It starts only for a mouse that moved there, and never
 * while it points at a button that does something, so nobody presses what just slid under the mouse.
 */
const follow = { list: null, speed: 0, frame: 0, before: 0, from: 0, at: 0 };
const followStop = () => { follow.speed = 0; cancelAnimationFrame(follow.frame); follow.frame = 0; };
/** The closest thing around it that really scrolls, but never the page itself. */
function scrollsAround(n) {
  for (; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    if (/^(TEXTAREA|INPUT|SELECT)$/.test(n.tagName) || n.matches?.('#flowBands.opens')) return null; // an open band has a way of its own
    if (n.scrollHeight > n.clientHeight + 4 && n.clientHeight > 60 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
  }
  return null;
}
function followStep(now) {
  const { list } = follow, max = list.scrollHeight - list.clientHeight, passed = Math.min(40, now - (follow.before || now));
  follow.before = now;
  if (!follow.speed || !list.isConnected) return followStop();
  follow.from ||= now;
  if (now - follow.from < 120) return void (follow.frame = requestAnimationFrame(followStep)); // only crossing the edge scrolls nothing
  if (Math.abs(follow.at - list.scrollTop) > 3) follow.at = list.scrollTop; // it was drawn anew meanwhile
  follow.at = Math.max(0, Math.min(max, follow.at + follow.speed * passed / 1000));
  list.scrollTop = follow.at;
  if (follow.at <= 0 && follow.speed < 0 || follow.at >= max && follow.speed > 0) return followStop();
  follow.frame = requestAnimationFrame(followStep);
}
function followMouse(e) {
  if (e.pointerType !== 'mouse' || e.buttons || !(e.movementX || e.movementY)) return;
  const EDGE = 54, SLOW = 40, FAST = 360, list = e.target.closest?.('.btn') ? null : scrollsAround(e.target);
  if (list !== follow.list) { followStop(); follow.list = list; }
  if (!list) return;
  const r = list.getBoundingClientRect(), edge = list.id === 'flowBands' ? 9 : Math.min(EDGE, r.height / 4) /* the lowest card has to stay where it is while somebody points at it */, low = edge - (r.bottom - e.clientY), high = edge - (e.clientY - r.top), deep = Math.max(low, high) / edge;
  if (deep <= 0 || e.clientX > r.right - 14) return followStop(); // on the bar they scroll by hand
  follow.speed = (low > high ? 1 : -1) * (SLOW + (FAST - SLOW) * Math.min(1, deep) ** 2);
  if (follow.frame) return;
  follow.before = follow.from = 0;
  follow.at = list.scrollTop;
  follow.frame = requestAnimationFrame(followStep);
}
document.addEventListener('pointermove', followMouse, { passive: true });
for (const type of ['pointerdown', 'wheel', 'keydown']) document.addEventListener(type, followStop, { passive: true, capture: true });
document.documentElement.addEventListener('pointerleave', followStop);
/**
 * The one rule for everything that opens by pointing: the mouse has been on it for a moment and has come to rest. Passing over opens
 * nothing, also not slowly, because each thing that opens moves the next one under the mouse. Gives a number, so clearTimeout calls it off.
 */
const mouseRest = { at: 0, x: 0, y: 0 };
document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || Math.hypot(e.screenX - mouseRest.x, e.screenY - mouseRest.y) < 6) return;
  Object.assign(mouseRest, { at: performance.now(), x: e.screenX, y: e.screenY });
}, { capture: true, passive: true });
function onceAtRest(go, least = 240) {
  const from = performance.now(), id = setInterval(() => {
    const now = performance.now();
    if (now - from < least || now - mouseRest.at < 110) return;
    clearInterval(id);
    go();
  }, 30);
  return id;
}
/** Leaving by a hair is not leaving. */
const LEAVE_MS = 320;
function peekStop() { clearTimeout(peek.wait); peek.from = null; }
/** For a panel of its own, like the menu: it stands open for the mouse until the mouse has left it and what it came from. */
let peekPanel = null;
function peekAt(from, box, close, goes = false) {
  const was = peekPanel;
  peekPanel = { from, box, close, goes, shut: 0 };
  if (was && was.from !== from) { clearTimeout(was.shut); was.close(); } // one at a time
}
/** Somebody is typing in it, has a list of it open, or goes through it with the keyboard. */
const inUse = (at, goes) => !goes || at.matches(':focus-visible') || (at.tagName === 'SELECT' && CSS.supports('selector(:open)') && at.matches(':open'));
function peekLeaves(target) {
  const p = peekPanel;
  if (!p) return;
  if (target && (p.from.contains(target) || p.box.contains(target) || (listOpen() && (folderList.contains(target) || inCloser(target)) && p.box.contains(listFrom?.spot)))) { clearTimeout(p.shut); p.shut = 0; return; }
  if (!p.shut) p.shut = setTimeout(() => { p.shut = 0; if (peekPanel !== p || (p.box.contains(document.activeElement) && inUse(document.activeElement, p.goes))) return; peekPanel = null; p.close(); }, p.goes ? 420 : LEAVE_MS);
}
document.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || e.buttons) return;
  const was = peek.at;
  peek.at = [e.screenX, e.screenY];
  if (!was || (was[0] === e.screenX && was[1] === e.screenY)) return; // the page moved, not the mouse
  peekLeaves(e.target);
  let n = e.target.closest?.('button,.depth-trigger,summary') || null;
  if (n && !n.peeks && n.tagName !== 'SUMMARY') n = null;
  const inside = folderList.contains(e.target) || inCloser(e.target) || (listOpen() && n === listFrom?.spot);
  if (inside || !peek.on) { clearTimeout(peek.shut); peek.shut = 0; }
  else if (listOpen() && !peek.shut) peek.shut = setTimeout(() => { peek.shut = 0; if (peek.on && !folderList.contains(document.activeElement)) folderList.hidePopover(); }, LEAVE_MS);
  for (const d of document.querySelectorAll('details[data-peek]')) if (!d.contains(e.target)) { delete d.dataset.peek; d.open = false; }
  if (!n || n.disabled || inside || (listOpen() && !peek.on)) return peekStop();
  if (n === peek.from) return;
  peekStop();
  if (n.tagName === 'SUMMARY' && (n.parentElement.open || !(standaloneCfg || n.closest('#flow,dialog')))) return; // inside a chat the page below would jump
  peek.from = n;
  peek.wait = onceAtRest(() => { peek.from = null; if (!n.isConnected) return; if (n.peeks) n.peeks(); else { n.parentElement.open = true; n.parentElement.dataset.peek = '1'; } });
});
document.documentElement.addEventListener('pointerleave', () => { peekStop(); peekLeaves(null); if (peek.on && listOpen()) folderList.hidePopover(); });
document.addEventListener('pointerdown', (e) => { peekStop(); if (listOpen() && !folderList.contains(e.target) && !listFrom?.spot.contains(e.target)) folderList.hidePopover(); }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && listOpen()) { e.stopPropagation(); e.preventDefault(); folderList.hidePopover(); } }, true);
// A press on a fold that only stood open for the mouse keeps it open
document.addEventListener('click', (e) => { const d = e.target.closest?.('summary')?.parentElement; if (d?.dataset.peek) { e.preventDefault(); delete d.dataset.peek; } }, true);
function folderRow(name, more, go, { look = '', icon = '</svg>' } = {}) {
  const b = el('button', look), words = el('span');
  b.type = 'button';
  b.innerHTML = FOLDER_ICO + icon;
  words.append(el('b', '', name));
  words.firstChild.style.fontWeight = look === 'first' ? '600' : '500';
  if (more) words.append(el('small', '', more));
  b.append(words);
  b.onclick = () => { folderList.hidePopover(); go(); };
  return b;
}
const folderAbove = (at) => String(at || '').split(/[\\/]/).filter(Boolean).slice(-3, -1).join(' › ');
/** One saved version: its hash, what it did, and what is known about it. It opens the differences. */
function landedRow(v) {
  const b = el('button', 'git-row'), words = el('span');
  b.type = 'button';
  words.append(el('b', '', v.council?.step || v.subject), el('small', '', [v.council ? testWords(v.council.tests) : v.by, v.council?.worker, dayOf(v.at) + ', ' + hourOf(v.at)].filter(Boolean).join(' · ')));
  b.append(el('code', 'hash', v.hash), words);
  b.title = v.subject;
  b.onclick = () => { folderList.hidePopover(); openCommit(v.hash); };
  return b;
}
/** One button for each editor that is on this computer. It says that it is opening, and why not when it could not. */
function editorButtons(runId) {
  return (standaloneCfg?.editors || []).map((e) => {
    const words = 'Open in ' + e.name, b = el('button', 'open-editor'), said = el('span', '', words);
    b.type = 'button';
    b.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 8-4 4 4 4M16 8l4 4-4 4"/></svg>';
    b.append(said);
    b.onclick = async () => {
      b.disabled = true;
      said.textContent = 'Opening ' + e.name + '…';
      const res = await callMcpTool('council_open_copy', { run_id: runId, editor: e.id });
      if (!res.ok) setToast(res.error || e.name + ' could not be opened.');
      setTimeout(() => { b.disabled = false; said.textContent = words; }, res.ok ? 2500 : 0);
    };
    return b;
  });
}
const editedWords = (n) => fileWord(n) + ' changed in the copy, not committed there. Keeping takes only what is committed.';
const editedIn = (runId) => folderGit?.waiting?.find((w) => w.runId === runId)?.edited || 0;
const linesOf = (files) => { const add = files.reduce((n, f) => n + (f.added || 0), 0), out = files.reduce((n, f) => n + (f.removed || 0), 0); return '+' + add + ' −' + out; };
function waitingRow(w) {
  const b = folderRow(w.step, [fileWord(w.files.length), linesOf(w.files), testWords(w.tests)].join(' · '), () => selectFolder(state.repoPath, w.runId));
  b.classList.add('git-row');
  b.style.setProperty('--by', 'var(--ai-' + (w.by || 'other') + ')');
  return b;
}
const listHead = (words) => el('h3', '', words);
/** Where the project stands, in the words Git uses: last in the list, to look something up. */
function savedRows(g) {
  if (!g.git) return [el('p', 'git-line end', 'No saved version in Git yet, so work cannot be done on a separate copy here.')];
  const line = el('p', 'git-line');
  line.append(el('code', '', (g.branch || 'no branch') + ' · ' + g.hash), ' ' + [g.changed ? fileWord(g.changed) + ' not committed' : 'all committed', g.ahead && g.ahead + (g.ahead === 1 ? ' commit' : ' commits') + ' not pushed'].filter(Boolean).join(' · '));
  return [listHead('Saved versions'), line, ...g.landed.map(landedRow)];
}
/** 'soon' while Council still looks at what is in the folder, so the row has its place from the start. */
const canCheck = () => (state.scope !== 'repo' || !isIdle() ? '' : folderOpens() ? 'soon' : state.readable > 0 || state.files > 0 ? 'now' : '');
/** What can go along with the question. The same buttons as behind the plus, which is there in a chat as well. */
function alongRows() {
  const rows = [['ctxFilesBtn', 'Files from this project', 'Council picks them, and you can change that', '<path d="M8.5 11.5h7M8.5 15h5"/></svg>'],
    ['ctxCodeChangesBtn', 'My latest changes', state.attachDiff ? 'They go along. Choose this again to leave them out' : 'What is not committed yet', '<path d="M12 10.5v5M9.5 13h5"/></svg>'],
    ['ctxAddScreenshotBtn', 'A picture', 'Or paste it, or drop it here', '<circle cx="9.5" cy="12" r="1.2"/><path d="m8 16 3-2.5 2 1.5 2.5-3"/></svg>']];
  const shown = rows.filter(([id]) => { const b = document.getElementById(id); return b && !b.classList.contains('hidden'); });
  return shown.length ? [listHead('Add to your question'), ...shown.map(([id, name, more, icon]) => folderRow(name, more, () => document.getElementById(id).click(), { icon }))] : [];
}
let checkShown = '';
let everyFolder = false;
/** What someone can do with this folder: have it checked, say yes to what waits, go to another one. A part with nothing in it is not there. */
function drawFolderList() {
  checkShown = canCheck();
  const here = currentFolder(), has = state.scope === 'repo', g = has ? folderGit : null;
  const others = (state.knownWorkspaces || []).filter((w) => !has || folderKey(w.path) !== here), shown = everyFolder ? others : others.slice(0, 4);
  const other = canAddFolder() ? addFolder : () => document.getElementById('phoneMenuBtn').click();
  folderList.setAttribute('aria-label', has ? 'What to do with ' + (state.repoName || 'this folder') : 'Folders');
  const more = el('button', 'more-folders', 'All ' + others.length + ' folders');
  more.type = 'button';
  more.onclick = () => { everyFolder = true; drawFolderList(); placeList(); folderList.querySelectorAll('.other')[4]?.focus(); };
  folderList.replaceChildren(
    ...(checkShown ? [folderRow('Check my project', checkShown === 'soon' ? 'Once its files have been looked at' : 'You see the files and the price first', () => (canCheck() === 'now' ? checkProject('quick') : undefined), { look: 'first', icon: '<path d="m9 13 2.2 2.2L15 11.5"/></svg>' })] : []),
    ...(g?.waiting?.length ? [listHead('Waits for your yes'), ...g.waiting.map(waitingRow)] : []),
    ...(has ? [...alongRows(), listHead('Another folder')] : []),
    folderRow(canAddFolder() ? 'Choose a folder' : 'Another folder', canAddFolder() ? 'No upload, no size limit. It stays where it is' : '', other, { look: has ? '' : 'first', icon: '<path d="M12 10.5v5M9.5 13h5"/></svg>' }),
    ...shown.map((w) => folderRow(w.name, folderAbove(w.path), () => attachFolder(w.path), { look: 'other' })),
    ...(shown.length < others.length ? [more] : []),
    ...(has ? [folderRow('No folder', 'For another question', () => attachFolder('__general__'))] : alongRows()),
    ...(g ? savedRows(g) : []));
}
/** What is in the copy, file by file, and what someone needs to go there themselves. */
function drawCopyList(c) {
  const w = folderGit?.waiting?.find((x) => x.runId === c.runId), rows = [];
  folderList.setAttribute('aria-label', 'Working copy');
  const see = folderRow({ done: 'See the work', stuck: 'See why it did not finish' }[c.at] || 'Watch', c.worker + (c.at === 'done' ? ' did it · not kept yet' : c.at === 'stuck' ? ' worked on it' : ' does it'), () => selectFolder(state.repoPath, c.runId), { look: 'first' });
  rows.push(see);
  const files = w ? w.files : [...c.files.keys()].map((file) => ({ file }));
  const editors = ['done', 'stuck'].includes(c.at) ? editorButtons(c.runId) : [];
  rows.push(...editors);
  if (w?.edited) rows.push(el('p', 'git-line edited', editedWords(w.edited)));
  if (files.length) rows.push(listHead(fileWord(files.length) + (w ? ' · ' + linesOf(w.files) : '')));
  files.slice(0, 60).forEach((f) => {
    const b = el(w ? 'button' : 'div', 'git-file'), more = f.added === undefined ? '' : '+' + f.added + ' −' + f.removed;
    b.append(el('span', '', f.file), el('small', '', more));
    b.title = f.file;
    if (w) { b.type = 'button'; b.onclick = async () => { folderList.hidePopover(); await selectFolder(state.repoPath, c.runId); if (state.review?.runId === c.runId) openChanges(state.review, f.file); }; }
    rows.push(b);
  });
  if (files.length > 60) rows.push(el('p', 'git-line', 'And ' + (files.length - 60) + ' more.'));
  if (w) {
    const line = el('p', 'git-line end'), take = el('div', 'git-take');
    line.append(el('code', '', w.branch + (w.hash ? ' · ' + w.hash : '')));
    rows.push(line);
    for (const [words, text] of [['Copy path', w.folder], ['Copy branch', w.branch]]) {
      const b = el('button', '', words);
      b.type = 'button';
      b.title = text;
      b.onclick = async () => { b.textContent = await navigator.clipboard.writeText(text).then(() => 'Copied', () => 'Your browser stopped that'); setTimeout(() => { b.textContent = words; }, 1600); };
      take.append(b);
    }
    rows.push(take);
  }
  folderList.replaceChildren(...rows);
}
/** Beside a chat the folder only says what the question is about. A new one is added in Council's own window, by a person. */
function drawPanelFolders() {
  const has = state.scope === 'repo', others = (state.knownWorkspaces || []).filter((w) => !has || folderKey(w.path) !== currentFolder()), shown = everyFolder ? others : others.slice(0, 4);
  const pick = (scope, w) => () => { state.scope = scope; if (w) { state.repoPath = w.path; state.repoName = w.name; } state.attachDiff = false; renderAll(); };
  const more = el('button', 'more-folders', 'All ' + others.length + ' folders');
  more.type = 'button';
  more.onclick = () => { everyFolder = true; drawPanelFolders(); placeList(); };
  folderList.setAttribute('aria-label', 'What your question is about');
  folderList.replaceChildren(listHead(has ? 'Another folder' : 'Folders'),
    ...shown.map((w) => folderRow(w.name, folderAbove(w.path), pick('repo', w), { look: 'other' })),
    ...(shown.length < others.length ? [more] : []),
    ...(has ? [folderRow('No folder', 'For another question', pick('general'))] : []),
    folderRow('Add a folder', 'Opens Council in its own window', async () => { const res = await callMcpTool('council_open_table', { window: true }); if (!res.ok) setToast('Council could not be opened. Start it from your desktop.'); }, { icon: '<path d="M12 10.5v5M9.5 13h5"/></svg>' }));
}
let listFrom = null;
function openList(spot, draw, peeks = false) {
  const again = folderList.matches(':popover-open'), focus = () => folderList.querySelector('button')?.focus({ preventScroll: true });
  if (again && listFrom?.spot === spot && peek.on && !peeks) { peek.on = false; return focus(); } // it stood open for the mouse, and now it stays
  if (again) { if (listFrom?.spot === spot && peeks) return; folderList.hidePopover(); if (listFrom?.spot === spot) return; }
  listFrom = { spot, draw };
  delete folderList.dataset.look;
  delete folderList.dataset.waits;
  draw();
  folderList.showPopover();
  placeList();
  peek.on = peeks;
  clearTimeout(peek.shut); // the mouse went straight on from another button: that one's closing is not for this list
  peek.shut = 0;
  if (!peeks) focus(); // nobody loses the place they type in because the mouse went by
  seeFolder();
}
function placeList() {
  const spot = listFrom.spot, zoom = spot.currentCSSZoom || 1, from = spot.getBoundingClientRect();
  const under = from.bottom + 6, room = innerHeight - under - 8;
  folderList.style.maxHeight = room >= 220 && !folderList.dataset.look ? Math.min(460, room / zoom) + 'px' : ''; // what was pressed stays in sight, and a long list scrolls
  const w = folderList.offsetWidth * zoom, h = folderList.offsetHeight * zoom;
  folderList.style.left = Math.max(8, Math.min(from.left, innerWidth - w - 8)) / zoom + 'px';
  const rail = folderList.dataset.look && spot.closest('#rail')?.getBoundingClientRect();
  if (rail && innerWidth - rail.right > w + 16) { // beside the list, so the next row stays in sight
    folderList.style.left = (rail.right + 8) / zoom + 'px';
    folderList.style.top = Math.max(8, Math.min(from.top, innerHeight - h - 8)) / zoom + 'px';
    return;
  }
  const menu = folderList.dataset.look && spot.closest('.top-right')?.getBoundingClientRect();
  if (menu) { // beside the menu, or in a narrow window at the end the mouse is not at, so the next rows stay free
    const beside = menu.left > w + 16;
    folderList.style.left = (beside ? menu.left - w - 8 : Math.max(8, (innerWidth - w) / 2)) / zoom + 'px';
    folderList.style.top = (beside ? Math.max(8, Math.min(from.top, innerHeight - h - 8)) : from.top + from.height / 2 > innerHeight / 2 ? Math.max(8, Math.min(from.top - h - 60, menu.top)) : Math.max(from.bottom + 8, innerHeight - h - 8)) / zoom + 'px';
    return;
  }
  const tree = spot.closest('#flowTree.beside')?.getBoundingClientRect();
  if (tree && tree.left > w + 16) { // the same beside the files
    folderList.style.left = (tree.left - w - 8) / zoom + 'px';
    folderList.style.top = Math.max(8, Math.min(from.top - 8, innerHeight - h - 8)) / zoom + 'px';
    return;
  }
  const above = folderList.dataset.look && h > room && from.top - 14 >= Math.min(h, 160); // a quick look never covers the button that a press is meant for
  if (above && h > from.top - 14) folderList.style.maxHeight = (from.top - 14) / zoom + 'px';
  folderList.style.top = (above ? from.top - 6 - folderList.offsetHeight * zoom : Math.max(8, Math.min(under, innerHeight - h - 8))) / zoom + 'px';
}
function openFolderList(peeks = false) {
  const spot = document.getElementById('folderSpot');
  if (!spot) return canAddFolder() ? addFolder() : undefined;
  everyFolder = false;
  openList(spot, drawFolderList, peeks === true);
}
const openCopyList = (c, peeks = false) => openList(copySpot, () => drawCopyList(c), peeks);
/** Looks again. An answer for a folder that is not open any more is thrown away. */
async function seeFolder() {
  if (!standaloneCfg) return;
  const here = currentFolder(), was = JSON.stringify(folderGit), edited = editedIn(state.review?.runId);
  if (folderGit && folderGit.here !== here) folderGit = null;
  const res = state.scope === 'repo' && state.repoPath ? await callMcpTool('council_folder_facts', { repo_path: state.repoPath }).catch(() => ({})) : {};
  if (here !== currentFolder()) return;
  const facts = res.result?.structuredContent;
  folderGit = facts ? { ...facts, here } : null;
  if (was === JSON.stringify(folderGit)) return;
  drawFlow();
  drawCopy();
  if (edited !== editedIn(state.review?.runId)) renderWork(state.review);
  redrawList();
}
/** The list is open while its folder finishes loading: then it says so by itself. */
function freshList() {
  if (listFrom?.spot?.id === 'folderSpot' && folderList.matches(':popover-open') && checkShown !== canCheck()) redrawList();
}
function redrawList() {
  if (!folderList.matches(':popover-open')) return;
  // The place may have been drawn anew, and whoever is in the list with the keyboard keeps their row
  if (listFrom.spot.id === 'folderSpot') listFrom.spot = document.getElementById('folderSpot') || listFrom.spot;
  const on = document.activeElement, all = [...folderList.querySelectorAll('button')], at = all.indexOf(on), words = on?.textContent;
  listFrom.draw();
  placeList();
  const rows = [...folderList.querySelectorAll('button')];
  if (at >= 0) (rows.find((b) => b.textContent === words) || rows[0])?.focus({ preventScroll: true });
}
setTimeout(seeFolder, 0);
window.addEventListener('focus', () => seeFolder()); // back from an editor or a terminal, where a commit may have been made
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
