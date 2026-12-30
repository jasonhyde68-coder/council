/**
 * The folder somebody works in, as a tree that hangs from its folder card: every file, open where the work is. It answers one
 * question at a glance: what is being done to my things? So it starts with one plain sentence, names what a changed file is for, and
 * shows before and after when somebody points at it.
 *
 * All names and marks come from Git on this computer. Which files are read is only known where an AI app reports it, and where it does
 * not, that is said. String.raw: no backticks or dollar-braces.
 */
export const TREE_HTML = '<div id="flowTree" role="region" aria-label="The files" hidden><button type="button" class="tree-says"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 12.4V4.2A1.2 1.2 0 0 1 3.2 3h3l1.5 1.7h5.1A1.2 1.2 0 0 1 14 5.9v6.5a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 12.4z"/></svg><span role="status"></span></button><div class="tree-more"><div class="tree-list scrolls"></div></div></div>';

export const TREE_CSS = String.raw`
#flowTreeLine{fill:none;stroke:var(--by,var(--muted));stroke-width:1.5;stroke-linecap:round;opacity:.75}
@container files (max-width:310px){#flowTree .tree-row em{grid-row:2;grid-column:2}}
#flowTree{container:files / inline-size;--rail:color-mix(in srgb,var(--by,var(--muted)) 62%,transparent);box-sizing:border-box;display:flex;flex-direction:column;min-width:0;color:var(--ink);font-size:14px;line-height:20px;text-align:left}
#flowTree[hidden]{display:none}
#flowTree.beside{position:absolute;z-index:1;padding:12px 6px 12px 16px;border:1px solid var(--line);border-radius:18px;background:var(--card)}
#flowTree.under{flex:0 1 auto;width:100%;min-height:92px;margin:0 0 4px;padding:9px 0 0 14px}
#flow.tall:is([data-mode="ask"],[data-mode="ideas"]) #flowTree.under{max-width:440px;align-self:center}
#flowLines [hidden]{display:none} /* a drawing does not know this word by itself */
#flowTree.beside.joined::before{content:'';position:absolute;top:var(--in);left:0;box-sizing:border-box;width:17px;height:calc(var(--list) - var(--in));border:solid var(--by);border-width:1.5px 1.5px 0 0;border-top-right-radius:10px;opacity:.75}
#flowTree .tree-says{position:relative;flex:none;display:block;box-sizing:border-box;width:100%;margin:0;padding:0 8px 7px 16px;border:0;border-radius:0;background:none;color:inherit;font-family:inherit;font-size:14.5px;font-weight:600;line-height:20px;text-align:left;text-wrap:pretty;cursor:default}
#flowTree .tree-says>svg{display:none;position:absolute;top:1px;left:-8px;width:19px;height:19px;fill:color-mix(in srgb,var(--by) 16%,transparent);stroke:var(--by);stroke-width:1.5;stroke-linejoin:round}
#flowTree:not(.joined) .tree-says>svg{display:block}
#flowTree.folds.joined .tree-says{padding-left:18px}
#flowTree .tree-more{display:contents}
#flowTree.folds{flex:none;min-height:0;position:relative;z-index:6;margin:2px 0 6px;padding:0 0 0 8px}
#flowTree.folds .tree-says{padding:6px 26px 6px 20px;border:1px solid transparent;border-radius:12px;cursor:pointer}
#flowTree.folds .tree-says>svg{top:7px;left:-5px}
#flowTree.folds .tree-says::after{content:'';position:absolute;top:12px;right:9px;width:7px;height:7px;border:solid var(--muted);border-width:0 1.6px 1.6px 0;transform:rotate(45deg);transition:transform .18s}
#flowTree.folds.out .tree-says::after{transform:translateY(3px) rotate(225deg)}
#flowTree.folds .tree-more{display:none}
#flowTree.folds.out .tree-more{position:absolute;top:100%;right:0;left:0;display:flex;flex-direction:column;max-height:var(--room,300px);padding:8px 4px 12px 14px;border:1px solid var(--line);border-radius:16px;background:var(--card);box-shadow:0 14px 34px rgba(0,0,0,.34)}
#flowTree .tree-list{flex:0 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding-right:6px}
#flowTree ul{margin:0;padding:0;list-style:none}
#flowTree li{position:relative;padding-left:17px}
#flowTree li::before{content:'';position:absolute;top:0;left:0;box-sizing:border-box;width:12px;height:15px;border:solid var(--rail);border-width:0 0 1.4px 1.4px;border-bottom-left-radius:7px}
#flowTree li:not(:last-child)::after{content:'';position:absolute;top:0;bottom:0;left:0;border-left:1.4px solid var(--rail)}
#flowTree li[data-way]::before{height:16px;border-color:var(--by);border-width:0 0 2.6px 2.6px} /* the line from the folder runs on to what is in hand */
#flowTree li:not(:last-child):has(~li[data-way])::after{border-left:2.6px solid var(--by)}
#flowTree li:has(~li[data-way])::before{border-left-color:transparent}
#flowTree .tree-rest{margin-top:3px}
#flowTree .tree-rest>.tree-row{color:var(--muted)}
#flowTree .tree-row{display:grid;grid-template-columns:16px minmax(0,1fr) auto;align-items:baseline;gap:0 7px;box-sizing:border-box;width:100%;min-height:29px;margin:0;padding:4px 6px 4px 2px;border:0;border-radius:8px;background:none;color:color-mix(in srgb,var(--ink) 78%,var(--card));font:inherit;font-weight:400;text-align:left}
#flowTree button.tree-row:hover{background:color-mix(in srgb,var(--ink) 7%,transparent);color:var(--ink)}
#flowTree button.tree-row:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
#flowTree .tree-row>svg{align-self:start;width:16px;height:16px;margin-top:2px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linejoin:round}
#flowTree .tree-row>i{align-self:start;justify-self:center;box-sizing:border-box;width:9px;height:9px;margin-top:6px;border:1.5px solid transparent;border-radius:50%}
#flowTree .tree-row[data-mark]{color:var(--ink)}
#flowTree .tree-row[data-mark="read"]>i{border-color:var(--who)}
#flowTree .tree-row:is([data-mark="changed"],[data-mark="new"],[data-mark="gone"])>i{border-color:var(--who);background:var(--who)}
#flowTree .tree-row:is([data-mark="changed"],[data-mark="new"],[data-mark="gone"]) b{font-weight:650}
#flowTree .tree-row[data-mark="gone"] b{text-decoration:line-through;text-decoration-thickness:1px}
#flowTree .tree-row b{font-weight:400;overflow-wrap:anywhere}
#flowTree .tree-row span small{display:block;color:var(--muted);font-size:13px;line-height:18px}
#flowTree .tree-row em{color:var(--muted);font-size:12.5px;font-style:normal;white-space:nowrap}
#flowTree .tree-row[data-hand]{background:color-mix(in srgb,var(--who) 13%,transparent)}
#flowTree .tree-row[data-last] em{color:var(--ink);font-weight:600}
#flowTree .tree-row.fresh{animation:flowTreeFresh 1.1s ease-out}
@keyframes flowTreeFresh{0%{background:color-mix(in srgb,var(--who) 34%,transparent)}}
#flowTree li.tree-foot::before{display:none}
#flowTree .tree-foot{margin:0;padding:8px 8px 4px 0;color:var(--muted);font-size:12.5px;line-height:17px;overflow-wrap:anywhere}
#flow.tree-under:not([data-mode="ask"],[data-mode="ideas"]) #flowPane:has(.work-steps.live){flex:none;margin-top:auto} /* the words stand right above the buttons, so the tree grows into the room between and moves nothing */
#flow.tree-under .find-what:has(+.work-steps.live){display:none} /* narrow: who is at it, what goes on now, and the files */
#flow.tall.forks #flowTop:has(.copy-box){margin-top:9px}
.one-screen #folderList[data-look] .look-row b.was{color:var(--rose)}
.one-screen #folderList[data-look] .look-row b.now{color:var(--green)}
.one-screen #folderList[data-look] .look-row b:is(.was,.now)+span{white-space:pre-wrap}
.calm-mode #flow #flowTree .tree-row.fresh{animation:none}
@media (prefers-reduced-motion:reduce){#flowTree .tree-row.fresh{animation:none}}
`;

export const TREE_JS = String.raw`
/* ---- The files somebody works in ---- */
const treeShows = () => !(document.getElementById('flowTree')?.hidden ?? true);
const trees = new Map(), TREE_MOST = 150, REST = '*', TREE_FOLDER = '<path d="M2 12.4V4.2A1.2 1.2 0 0 1 3.2 3h3l1.5 1.7h5.1A1.2 1.2 0 0 1 14 5.9v6.5a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 12.4z"/>';
/** Names with slashes become folders in folders. */
function treeOf(files) {
  const top = { path: '', dirs: new Map(), files: [] };
  for (const file of files) {
    const parts = file.split('/'), name = parts.pop();
    let at = top;
    for (const p of parts) { if (!at.dirs.has(p)) at.dirs.set(p, { path: at.path + p + '/', dirs: new Map(), files: [] }); at = at.dirs.get(p); }
    at.files.push([name, file]);
  }
  return top;
}
/** The files somebody has in hand: the last one and the one before it. First what is written, and before that what is read. */
function inHand(w, written) {
  const log = (id) => (w.log || []).find((x) => x.id === id)?.files || [];
  return w.status !== 'working' ? [] : (w.looking ? log('look') : w.trying ? [] : written.length ? written : log('read')).slice(-2).reverse();
}
/** What changed in one sentence, and one for all the rest. That the rest is as it was is only said about the copy, compared with where it began. */
function treeSays({ marks, total, where }, w) {
  const all = Object.values(marks), n = (m) => all.filter((x) => x === m).length, rest = total - all.length;
  if (!all.length) return [w.status === 'working' ? 'No file has changed so far' : 'No file was changed', total === 1 ? 'The one file here' : 'All ' + total + ' files'];
  const words = [n('changed') && fileWord(n('changed')) + ' changed', n('new') && (n('changed') ? n('new') + ' new' : n('new') + (n('new') === 1 ? ' new file' : ' new files')), n('gone') && (n('changed') || n('new') ? n('gone') : fileWord(n('gone'))) + ' deleted'].filter(Boolean).join(', ');
  return [words, !rest ? '' : where !== 'copy' ? (rest === 1 ? 'The other file' : 'The other ' + rest + ' files') : rest === 1 ? 'The other file is as it was' : 'The other ' + rest + ' files are as they were'];
}
/** Who did what with each file: changed, or only read. Reading is known from what the app itself reports, and never assumed. */
function treeMarks(marks, w) {
  const out = new Map(), log = (id) => (w.log || []).find((x) => x.id === id)?.files || [], looker = w.looking || w.look, seen = log('look');
  const add = (file, who) => { const m = out.get(file) || { mark: 'read', readers: [] }; if (!m.readers.some((x) => x.name === who.name)) m.readers.push(who); out.set(file, m); };
  for (const f of log('read')) add(f, { name: w.worker, by: w.by });
  if (looker?.name) for (const f of seen) add(f, { name: looker.name, by: looker.by || w.by });
  for (const [f, mark] of Object.entries(marks)) out.set(f, { readers: [], ...out.get(f), mark, who: { name: w.worker, by: w.by } });
  return out;
}
const shortWho = (name) => String(name || '').replace(/^Claude /, '');
/** Which piece of work the tree is about right now, or null where there is none to show. */
function treeAbout() {
  if (!standaloneCfg || !flow.on) return null;
  const r = state.review, tall = flowEl('flow').classList.contains('tall');
  if (['answer', 'behind', 'work'].includes(flow.mode) && r?.work && ['work', 'check', 'done'].includes(stageOpen(r)) && flow.sure !== r.runId) return { runId: r.runId, w: r.work, r };
  const c = tall && flow.mode === 'ask' ? copyHere() : null; // on the home page it fills the free room under the two folders
  return c && !['making', 'kept'].includes(c.at) && copySpot.isConnected ? { runId: c.runId, w: c.work || trees.get(c.runId)?.data?.work || null } : null;
}
/** Read anew when a file came, went or was written, and when the work got a step further. Never by the clock. */
function readTree(at) {
  const c = copies.get(at.runId), w = at.w || {}, t = trees.get(at.runId) || { key: '', data: null, busy: false, open: new Set(), shut: new Set(), peek: new Set(), all: new Set(), shown: '', failed: false };
  trees.set(at.runId, t);
  const key = JSON.stringify([w.status, Boolean(w.copy), Boolean(w.trying), w.kept, w.finishedAt, c?.count, [...(c?.files || [])]]);
  if (t.key === key || t.busy) return t;
  t.busy = true;
  callMcpTool('council_tree', { run_id: at.runId }).then((res) => {
    const d = res.result?.structuredContent;
    t.failed = !d?.files;
    if (d?.files) t.data = d;
  }, () => { t.failed = true; }).then(() => { t.busy = false; t.key = key; if (flow.on) drawFlow(); });
  return t;
}
function drawTree() {
  const box = flowEl('flowTree'), at = treeAbout(), t = at && readTree(at), w = at && (at.w || t.data?.work);
  if (!at || !t.data || !w) { box.hidden = true; return; }
  box.hidden = false;
  box.style.setProperty('--by', 'var(--ai-' + (w.by || 'other') + ')');
  const marks = treeMarks(t.data.marks, w), about = w.details?.about || {}, log = (id) => (w.log || []).find((x) => x.id === id)?.files || [];
  const hand = inHand(w, [...(copies.get(at.runId)?.files || [])].filter(([, when]) => when).sort((a, b) => a[1] - b[1]).map(([f]) => f).filter((f) => marks.has(f))), last = hand[0] || '';
  // It grows from where the work is: only what changed or is in hand, each in its folder. All the rest is one line, there to be opened
  const front = [...marks].filter(([f, m]) => m.mark !== 'read' || hand.includes(f)).map(([f]) => f), behind = t.data.files.filter((f) => !front.includes(f)), dirsOf = (list) => new Set(list.flatMap((f) => f.split('/').slice(0, -1).map((_, i, all) => all.slice(0, i + 1).join('/') + '/')));
  const auto = dirsOf(hand.length ? hand : front), openNow = (dir) => t.open.has(dir) || t.peek.has(dir) || (auto.has(dir) && !t.shut.has(dir));
  const says = treeSays(t.data, w), looker = w.looking || w.look, quiet = [w.by !== 'claude' && !log('read').length && w.worker, looker?.name && looker.by && looker.by !== 'claude' && !log('look').length && looker.name].filter(Boolean);
  const left = t.data.left || [], foot = [quiet.length && inWords([...new Set(quiet)]) + (new Set(quiet).size > 1 ? ' do' : ' does') + ' not report which files ' + (new Set(quiet).size > 1 ? 'they read.' : 'it reads.'), left.length && 'Not shown, because Git leaves it out: ' + left.slice(0, 3).join(', ') + (left.length > 3 ? ' and ' + (left.length - 3) + ' more' : '') + '.', t.data.total > t.data.files.length && 'This folder has ' + t.data.total + ' files. The first ' + t.data.files.length + ' are here, and every one that changed.'].filter(Boolean).join(' ');
  const key = JSON.stringify([at.runId, says, foot, [...marks], about, hand, [...t.open], [...t.shut], [...t.peek], [...t.all], t.data.total, w.kept]);
  if (t.shown === key && box.dataset.run === at.runId) return;
  if (listFrom?.spot && box.contains(listFrom.spot) && listOpen()) return; // somebody reads about one of its files right now
  const list = box.querySelector('.tree-list'), rest = box.dataset.run === at.runId ? list.scrollTop : 0, was = box.dataset.run === at.runId ? t.marked : null, held = document.activeElement?.closest?.('#flowTree [data-at]')?.dataset.at;
  t.shown = key;
  box.dataset.run = at.runId;
  box.querySelector('.tree-says span').textContent = says[0];
  box.querySelector('.tree-says').title = t.data.where === 'copy' ? 'The working copy. Your own files stay as they are until you keep it.' : 'Your folder' + (state.repoName ? ', ' + state.repoName : '');
  const fileRow = ([name, file]) => {
    const m = marks.get(file), looks = m && m.mark !== 'read', now = hand.indexOf(file), row = el(looks ? 'button' : 'div', 'tree-row'), words = el('span'), who = m?.who || m?.readers[0];
    row.dataset.file = row.dataset.at = file;
    words.append(el('b', '', name));
    if (about[file] && looks) words.append(el('small', '', about[file]));
    row.append(el('i'), words);
    if (m) {
      row.dataset.mark = m.mark;
      row.style.setProperty('--who', 'var(--ai-' + (who.by || 'other') + ')');
      if (now >= 0) row.dataset.hand = String(now);
      if (file === last) row.dataset.last = '1';
      const did = { read: 'read', changed: 'changed', new: 'new', gone: 'deleted' }[m.mark] + (file === last && m.mark === 'read' ? ' last' : '');
      row.append(el('em', '', did + ' \u00b7 ' + (m.mark === 'read' ? m.readers.map((x) => shortWho(x.name)).join(', ') : shortWho(who.name))));
      if (was && was.get(file) !== m.mark) row.classList.add('fresh');
    }
    if (looks) { row.type = 'button'; row.looks = true; row.peeks = () => fileLook(row, at, file, m, about[file]); row.onclick = () => (at.r && !w.kept && w.status === 'done' ? openChanges(at.r, file) : fileLook(row, at, file, m, about[file], true)); }
    return row;
  };
  // A folder with nothing in it but one more folder is one row with both names
  const chain = (name, dir) => { while (!dir.files.length && dir.dirs.size === 1) { const [[next, inner]] = dir.dirs; name += ' / ' + next; dir = inner; } return [name, dir]; };
  const toggle = (id) => () => { if (t.peek.has(id) && !t.open.has(id)) { t.open.add(id); t.shut.delete(id); } else if (openNow(id)) { t.open.delete(id); t.shut.add(id); } else { t.open.add(id); t.shut.delete(id); } t.peek.delete(id); drawFlow(); };
  const folderRow = (id, name, note, line) => {
    const row = el('button', 'tree-row'), words = el('span');
    row.type = 'button';
    row.dataset.dir = row.dataset.at = id;
    row.setAttribute('aria-expanded', String(openNow(id)));
    row.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true">' + (line || TREE_FOLDER) + '</svg>';
    words.append(el('b', '', name));
    row.append(words);
    if (note) row.append(el('em', '', note));
    row.onclick = toggle(id);
    return row;
  };
  const branch = (node, pre) => {
    const ul = el('ul'), sorted = (list) => [...list].sort((a, b) => a[0].localeCompare(b[0])), files = sorted(node.files), some = files.slice(0, t.all.has(pre + node.path) ? Infinity : TREE_MOST);
    for (const [first, one] of sorted(node.dirs)) {
      const [name, dir] = chain(first, one), id = pre + dir.path, li = el('li'), inside = openNow(id) ? 0 : (pre ? [...marks.keys()].filter((f) => !front.includes(f)) : front).filter((f) => f.startsWith(dir.path)).length;
      li.append(folderRow(id, name, inside ? inside + (pre ? ' read' : ' changed') : ''));
      if (openNow(id)) li.append(branch(dir, pre));
      if (!pre && hand.some((f) => f.startsWith(dir.path))) li.dataset.way = '1';
      ul.append(li);
    }
    for (const f of some) { const li = el('li'); li.append(fileRow(f)); if (!pre && hand.includes(f[1])) li.dataset.way = '1'; ul.append(li); }
    if (some.length < files.length) { const li = el('li'), row = el('button', 'tree-row'), words = el('span', '', 'and ' + (files.length - some.length) + ' more files here'); row.type = 'button'; row.append(el('i'), words); row.onclick = () => { t.all.add(pre + node.path); drawFlow(); }; li.append(row); ul.append(li); }
    return ul;
  };
  const tree = branch(treeOf(front), '');
  if (behind.length || foot) {
    const li = el('li', 'tree-rest'), read = [...marks.values()].length - front.length, open = openNow(REST);
    li.append(folderRow(REST, says[1] || 'Not shown', !open && read ? read + ' read' : '', '<path d="M3 4h10M3 8h10M3 12h10"/>'));
    if (open) { const all = branch(treeOf(behind), REST); if (foot) all.append(Object.assign(el('li', 'tree-foot'), { textContent: foot })); li.append(all); }
    tree.append(li);
  }
  list.replaceChildren(tree);
  t.marked = new Map([...marks].map(([f, m]) => [f, m.mark])); // only what is different since glows, never what was merely unfolded
  list.scrollTop = rest;
  requestAnimationFrame(() => showMore({ el: list }));
  if (held) list.querySelector('[data-at="' + CSS.escape(held) + '"]')?.focus({ preventScroll: true });
  requestAnimationFrame(() => treeInSight(!was));
}
/** The file somebody has in hand stays in sight, and a tree that opens starts at what changed. Unless the mouse is in here: then nothing moves by itself. */
function treeInSight(starts = false) {
  const box = flowEl('flowTree'), list = box.querySelector('.tree-list'), row = !box.matches(':hover') && (list.querySelector('[data-last]') || (starts && list.querySelector('[data-mark]:not([data-mark="read"])')));
  if (!row || !list.clientHeight) return;
  const a = boxOf(row), b = boxOf(list), zoom = box.currentCSSZoom || 1;
  if (a.y < b.y) list.scrollTop -= (b.y - a.y + 6) / zoom; else if (a.y + a.h > b.y + b.h - 30) list.scrollTop += (a.y + a.h - b.y - b.h + 34) / zoom;
  showMore({ el: list });
}
/** Beside the work when there is room, otherwise right under the folders. Either way a line runs from the folder into it. */
function placeTree(zero) {
  const box = flowEl('flowTree'), line = flowEl('flowLines').querySelector('#flowTreeLine'), page = flowEl('flow'), stage = flowEl('flowStage');
  const from = copySpot.isConnected && copySpot.getClientRects().length && copyHere()?.runId === box.dataset.run ? copySpot : null; // never from the copy of another work
  line?.toggleAttribute('hidden', box.hidden || !from);
  if (box.hidden) return page.classList.remove('has-tree', 'tree-under');
  page.classList.add('has-tree');
  const say = boxOf(flowEl('flowSay')), zoom = box.currentCSSZoom || 1, w = state.review?.work, x = say.x + say.w + 34, wide = Math.min(430, innerWidth - 42 - x), beside = !page.classList.contains('tall') && wide >= 236;
  // In a narrow window the decision needs the room once the work is done. The files are then one line, and open over it
  const folds = !beside && !['ask', 'ideas'].includes(flow.mode) && w?.status !== 'working';
  if (beside !== box.classList.contains('beside') || !/beside|under/.test(box.className)) {
    box.className = beside ? 'beside' : 'under';
    if (beside) stage.append(box); else flowEl('flowTop').after(box);
    box.style.cssText = '--by:' + box.style.getPropertyValue('--by');
    box.dataset.spot = '';
  }
  box.classList.toggle('folds', folds);
  page.classList.toggle('tree-under', !beside);
  if (!folds) box.classList.remove('out', 'held');
  const says = box.querySelector('.tree-says');
  says.tabIndex = folds ? 0 : -1;
  if (folds) says.setAttribute('aria-expanded', String(box.classList.contains('out'))); else says.removeAttribute('aria-expanded');
  box.classList.toggle('joined', Boolean(from && line));
  line?.toggleAttribute('hidden', !from);
  if (folds) box.style.setProperty('--room', Math.max(160, innerHeight - boxOf(says).y - boxOf(says).h - 90) / zoom + 'px');
  if (beside) {
    const spot = [box.dataset.run, innerWidth, innerHeight, from ? Math.round(boxOf(from).y) : ''].join('|');
    if (box.dataset.spot !== spot && (!box.dataset.spot || !box.matches(':hover'))) { // it stands level with its folder, so the line never runs through the words. Under the mouse it stays where it is
      box.dataset.spot = spot;
      box.dataset.top = String(Math.max(zero.y + 14, from ? Math.min(boxOf(from).y + 2, zero.y + zero.h * .5) : Math.min(zero.y + 60, zero.y + zero.h * .3)));
    }
    const top = Number(box.dataset.top);
    Object.assign(box.style, { left: (x - zero.x) / zoom + 'px', top: (top - zero.y) / zoom + 'px', width: wide / zoom + 'px', maxHeight: (innerHeight - 78 - top) / zoom + 'px' });
  }
  if (!line || !from) return;
  if (box.dataset.tall !== String(Math.round(boxOf(box).h))) { box.dataset.tall = String(Math.round(boxOf(box).h)); requestAnimationFrame(() => treeInSight()); }
  const a = boxOf(from), edge = boxOf(box), list = boxOf(folds ? says : box.querySelector('.tree-list')), ends = folds ? [list.x - zero.x + 1, list.y - zero.y + 9] : beside ? [edge.x - zero.x, Math.max(edge.y + 16, Math.min(a.y + a.h / 2, list.y - 12)) - zero.y] : [list.x - zero.x + .7, list.y - zero.y + 2], ico = boxOf(from.querySelector('.ico') || from);
  line.style.setProperty('--by', box.style.getPropertyValue('--by'));
  if (beside) {
    const y = a.y - zero.y + a.h / 2, sx = a.x + a.w - zero.x, half = (ends[0] - sx) / 2;
    box.style.setProperty('--in', (ends[1] + zero.y - edge.y) / zoom - 1.5 + 'px');
    box.style.setProperty('--list', (list.y - edge.y) / zoom + 'px');
    line.setAttribute('d', 'M' + sx + ' ' + y + (Math.abs(y - ends[1]) < 1.5 ? 'H' + ends[0] : 'C' + (sx + half) + ' ' + y + ' ' + (ends[0] - half) + ' ' + ends[1] + ' ' + ends[0] + ' ' + ends[1]));
  } else {
    const sx = ico.x - zero.x + ico.w / 2, sy = a.y - zero.y + a.h, mid = sy + 7, r = Math.min(7, Math.abs(sx - ends[0]) / 2), way = sx > ends[0] ? -1 : 1;
    line.setAttribute('d', 'M' + sx + ' ' + sy + (Math.abs(sx - ends[0]) < 3 ? '' : 'Q' + sx + ' ' + mid + ' ' + (sx + way * r) + ' ' + mid + 'H' + (ends[0] - way * r) + 'Q' + ends[0] + ' ' + mid + ' ' + ends[0] + ' ' + (mid + r)) + 'V' + ends[1] + (folds ? 'q0 7 7 7h3' : ''));
  }
}
const MOST_ROWS = 300;
/** Lines as they stand in the file, without the room in front that all of them share. */
function asWritten(lines) {
  const full = lines.map((l) => l.text.replace(/\t/g, '  ').trimEnd()), front = Math.min(...full.filter(Boolean).map((t) => t.length - t.trimStart().length), 80);
  return full.map((t) => t.slice(front).slice(0, 400)).join('\n').replace(/^\n+|\n+$/g, '');
}
/** Every change in a file as before and now, one after the other. Only a very long one is cut, and then it says how much more there is. */
function changeRows(change) {
  if (!change) return [['', 'The lines cannot be shown any more.']];
  if (change.state === 'gone') return [['', 'This file was taken out.']];
  const lines = change.lines, first = lines.findIndex((l) => l.kind === 'added' || l.kind === 'removed');
  if (first < 0) return [['', change.state === 'new' ? 'A new file, without text to show.' : 'Changed, without text to show.']];
  const rows = [], all = change.added + change.removed, turned = (l) => l?.kind === 'added' || l?.kind === 'removed';
  let shown = 0;
  for (let at = first; at < lines.length && shown < MOST_ROWS; at++) {
    if (!turned(lines[at])) continue;
    const part = [];
    while (turned(lines[at]) && shown < MOST_ROWS) { part.push(lines[at++]); shown++; }
    const of = (kind) => asWritten(part.filter((l) => l.kind === kind)), before = of('removed'), now = of('added');
    if (before) rows.push(['Before', before]);
    if (now || before) rows.push([change.state === 'new' ? 'New' : 'Now', now || 'taken out']);
    at--;
  }
  if (!rows.length) rows.push(['', 'Only empty lines changed.']);
  if (all > shown) rows.push(['', 'and ' + (all - shown) + ' more changed ' + (all - shown === 1 ? 'line' : 'lines')]);
  return rows;
}
async function fileLook(b, at, file, m, words = '', stays = false) {
  const t = trees.get(at.runId), kind = file.split('/').pop() + ' \u00b7 ' + { changed: 'changed by ', new: 'new, by ', gone: 'deleted by ' }[m.mark] + m.who.name, w = at.w || {};
  let rows = null;
  const draw = () => {
    folderList.dataset.look = '1';
    folderList.setAttribute('aria-label', 'What changed in ' + file);
    const body = lookBox('', kind, words, rows || []);
    body.forEach((n) => { const name = n.querySelector?.('b'); if (name?.textContent === 'Before') name.className = 'was'; else if (/^(Now|New)$/.test(name?.textContent || '')) name.className = 'now'; });
    folderList.replaceChildren(...body, ...(rows ? at.r && w.status === 'done' && !w.kept && /^and \d+ more/.test(rows.at(-1)[1]) ? lookAside(['All changed lines', 'Opens the changes, file by file', () => openChanges(at.r, file)]) : [] : [el('p', 'look-wait', 'Opening\u2026')]));
  };
  if (listFrom?.spot === b && listOpen()) { if (stays) peek.on = false; return; }
  openList(b, draw, !stays);
  looks.card = null;
  const res = await callMcpTool('council_tree', { run_id: at.runId, file }).catch(() => ({}));
  if (listFrom?.spot !== b || !listOpen()) return;
  rows = changeRows(res.result?.structuredContent?.change);
  draw();
  placeList();
}
function setUpTree() {
  const box = flowEl('flowTree');
  let wait = 0, next = '', shut = 0;
  const now = () => trees.get(box.dataset.run);
  box.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons || !(e.movementX || e.movementY)) return;
    clearTimeout(shut);
    const dir = e.target.closest?.('[data-dir]')?.dataset.dir || '', t = now();
    if (dir === next) return;
    clearTimeout(wait);
    next = dir;
    if (!dir || !t || e.target.closest('[data-dir]').getAttribute('aria-expanded') === 'true') return;
    wait = onceAtRest(() => { t.peek.add(dir); drawFlow(); });
  });
  // The one line of a narrow window: pointing opens it, leaving closes it, a press keeps it
  const says = box.querySelector('.tree-says'), out = (on, held = false) => { box.classList.toggle('out', on); box.classList.toggle('held', on && held); says.setAttribute('aria-expanded', String(on)); if (on) showMore({ el: list }); }, list = box.querySelector('.tree-list');
  list.addEventListener('scroll', () => showMore({ el: list }), { passive: true });
  says.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && box.classList.contains('folds') && !box.classList.contains('out')) wait = onceAtRest(() => out(true)); });
  says.onclick = () => { if (box.classList.contains('folds')) { clearTimeout(wait); out(!box.classList.contains('held'), true); } };
  document.addEventListener('pointerdown', (e) => { if (box.classList.contains('out') && !box.contains(e.target) && !folderList.contains(e.target)) out(false); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.classList.contains('out')) { e.stopPropagation(); out(false); says.focus(); } });
  box.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && box.classList.contains('out') && !box.classList.contains('held')) setTimeout(() => { if (!box.matches(':hover') && !folderList.matches(':hover')) out(false); }, 260);
    clearTimeout(wait);
    next = '';
    if (e.pointerType !== 'mouse') return;
    clearTimeout(shut);
    shut = setTimeout(() => { const t = now(); if (!t?.peek.size) return; t.peek.clear(); drawFlow(); }, 320);
  });
}
`;
