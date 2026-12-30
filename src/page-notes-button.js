/* Leave a note on anything on the page. Only there when it was switched on, see page-notes.mjs. */
(() => {
  const host = document.createElement('div'); host.id = 'noteHost'; document.body.append(host); const room = host.attachShadow({ mode: 'open' });
  const css = document.createElement('style'); css.textContent = `
#noteRoom{position:fixed;inset:0;z-index:2147483000;pointer-events:none;font:14px/20px system-ui,sans-serif;text-align:left}
#noteRoom *{box-sizing:border-box}
#noteRoom button{font:600 14px/20px system-ui,sans-serif;cursor:pointer;pointer-events:auto}
#noteBar{position:absolute;right:16px;bottom:16px;display:flex;gap:6px}
#noteBar button{padding:9px 16px;border-radius:999px;border:0;background:#ffd166;color:#1b1500;box-shadow:0 4px 18px #0006}
#noteMadeUp{padding:9px 16px;border-radius:999px;background:#1b1500;color:#ffd166;font:600 14px/20px system-ui,sans-serif}
#noteBar button.on{background:#1b1500;color:#ffd166;outline:2px solid #ffd166}
#noteFrame{position:absolute;border:2px solid #ffd166;border-radius:8px;background:#ffd16622;display:none}
#noteBox{position:absolute;width:min(320px,calc(100vw - 24px));padding:14px;border-radius:14px;background:#fff9e8;color:#1b1500;box-shadow:0 12px 40px #000a;pointer-events:auto;display:none}
#noteBox small{display:block;margin-bottom:8px;color:#6a5a28;font-size:12.5px;overflow-wrap:anywhere}
#noteBox textarea{width:100%;min-height:76px;padding:9px;border:1px solid #cdbb80;border-radius:9px;background:#fff;color:#1b1500;font:15px/21px system-ui,sans-serif;resize:vertical}
#noteBox div{display:flex;gap:8px;margin-top:10px}
#noteBox button{padding:7px 14px;border-radius:999px;border:1px solid #cdbb80;background:none;color:#1b1500}
#noteBox button.save{background:#1b1500;color:#ffd166;border-color:#1b1500}
.notePin{position:absolute;width:24px;height:24px;padding:0!important;border:0;border-radius:50%;background:#ffd166;color:#1b1500;box-shadow:0 2px 8px #0008}
#noteList{position:absolute;right:16px;bottom:66px;width:min(340px,calc(100vw - 24px));max-height:60vh;overflow:auto;padding:12px 14px;border-radius:14px;background:#fff9e8;color:#1b1500;box-shadow:0 12px 40px #000a;pointer-events:auto;display:none}
#noteList p{margin:0;padding:8px 0;border-bottom:1px solid #e6d9aa;overflow-wrap:anywhere}#noteList p:last-child{border:0}#noteList small{display:block;color:#6a5a28}
@media(max-width:600px){#noteBar{bottom:auto;top:62px;right:8px}#noteBar button,#noteMadeUp{padding:5px 11px;font-size:12.5px}#noteList{bottom:auto;top:100px;right:8px}}
@media(max-width:420px){#noteBar{top:6px;right:60px;flex-direction:column-reverse;align-items:flex-end;gap:1px}#noteBar button{padding:2px 10px;font-size:12px;white-space:nowrap}#noteCount{display:none!important}#noteMadeUp{padding:0 6px;font-size:11px;line-height:16px;white-space:nowrap}#noteList{top:60px}}`;
  const cross = document.createElement('style'); cross.textContent = 'body.noting,body.noting *{cursor:crosshair!important}#noteHost{position:absolute;width:0;height:0;margin:0;padding:0;border:0}'; document.head.append(cross);
  const own = document.createElement('div'); own.id = 'noteRoom'; own.setAttribute('popover', 'manual'); room.append(css, own); css.textContent += '#noteRoom:popover-open{width:auto;height:auto;margin:0;padding:0;border:0;background:none;color:inherit;overflow:visible}';
  const make = (tag, id, text) => { const n = document.createElement(tag); if (id) n.id = id; if (text) n.textContent = text; return n; };
  const bar = make('div', 'noteBar'), add = make('button', 'noteAdd', 'Leave a note'), count = make('button', 'noteCount'), frame = make('div', 'noteFrame'), box = make('div', 'noteBox'), list = make('div', 'noteList'), pins = make('div', 'notePins');
  if (window.madeUpMembers) bar.append(make('span', 'noteMadeUp', 'Made-up answers'));
  bar.append(count, add); own.append(pins, frame, box, list, bar); own.showPopover();
  let notes = [], on = false, over = null;
  const tidy = (t) => String(t || '').replace(/\s+/g, ' ').trim();
  const nameOf = (n) => (n === document.body ? 'The whole page' : tidy(n.getAttribute('aria-label') || n.innerText || n.placeholder || n.title || n.id || n.tagName).slice(0, 90));
  const wayTo = (n) => { const way = []; for (; n && n !== document.body; n = n.parentElement) { if (n.id) { way.unshift('#' + CSS.escape(n.id)); break; } way.unshift(n.tagName.toLowerCase() + ':nth-of-type(' + ([...n.parentElement.children].filter((x) => x.tagName === n.tagName).indexOf(n) + 1) + ')'); } return way.join('>') || 'body'; };
  const where = () => { try { return cards.trail.at(-1)?.label || (state.view === 'start' ? 'Home' : state.view); } catch { return ''; } };
  const ask = async (args) => { const r = await callMcpTool('council_page_notes', args).catch(() => null), all = r?.ok && r.result?.structuredContent?.notes; return Array.isArray(all) ? all : null; };
  const keep = async (args) => { const all = await ask(args); if (all) notes = all; else { add.textContent = 'Not saved. Try again'; setTimeout(draw, 3000); return false; } draw(); return true; };
  function draw() { add.textContent = on ? 'Click what you mean' : 'Leave a note'; add.classList.toggle('on', on); document.body.classList.toggle('noting', on); count.style.display = notes.length ? '' : 'none'; count.textContent = notes.length + (notes.length === 1 ? ' note' : ' notes'); if (!on) frame.style.display = 'none'; place(); }
  function place() {
    const modal = [...document.querySelectorAll('dialog[open]')].filter((d) => d.matches(':modal')).at(-1) || document.body; if (host.parentElement !== modal) { modal.append(host); own.showPopover(); }
    const now = (notes.flatMap((n, i) => { if (n.screen !== where()) return []; let el; try { el = document.querySelector(n.path); } catch {} if (!el || !modal.contains(el) || !el.checkVisibility() || (el !== document.body && nameOf(el) !== n.what)) return []; const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return []; const o = own.getBoundingClientRect(), b = make('button', '', String(i + 1)); b.className = 'notePin'; b.title = n.note; b.style.left = Math.min(innerWidth - 28, Math.max(2, r.left - 10)) - o.left + 'px'; b.style.top = Math.max(2, r.top - 10) - o.top + 'px'; b.onclick = () => write(n, r); return [b]; }));
    const key = now.map((b) => b.textContent + b.title + b.style.cssText).join('|'); if (key !== place.was) { place.was = key; pins.replaceChildren(...now); }
  }
  function write(n, r) {
    const fresh = !notes.includes(n), text = make('textarea'), row = make('div'), save = make('button', '', 'Save'), stop = make('button', '', fresh ? 'Cancel' : 'Delete'), close = () => { box.style.display = 'none'; frame.style.display = 'none'; };
    text.value = n.note || ''; text.placeholder = 'What should be different?'; save.className = 'save'; list.style.display = 'none';
    save.onclick = async () => { if (!text.value.trim()) return text.focus(); n.note = text.value.trim(); save.textContent = 'Saving'; if (await keep({ save: n })) close(); else save.textContent = 'Save'; };
    stop.onclick = () => { if (!fresh) keep({ remove: n.at }); close(); };
    text.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save.onclick(); } if (e.key === 'Escape') close(); };
    row.append(save, stop); box.replaceChildren(make('small', '', n.what), text, row); box.style.display = 'block';
    const o = own.getBoundingClientRect(), h = box.offsetHeight; box.style.left = Math.max(12, Math.min(r.left, innerWidth - box.offsetWidth - 12)) - o.left + 'px'; box.style.top = (r.bottom + h + 20 < innerHeight ? r.bottom + 10 : Math.max(12, Math.min(r.top - h - 10, innerHeight - h - 12))) - o.top + 'px'; text.focus();
  }
  const at = (e) => { const n = document.elementsFromPoint(e.clientX, e.clientY).find((x) => !host.contains(x)); return n?.closest('button,a,textarea,input,summary') || n || document.body; };
  addEventListener('pointermove', (e) => { if (!on) return; over = host.contains(e.target) ? null : at(e); if (!over) return void (frame.style.display = 'none'); const r = over.getBoundingClientRect(), o = own.getBoundingClientRect(); Object.assign(frame.style, { display: 'block', left: r.left - o.left - 3 + 'px', top: r.top - o.top - 3 + 'px', width: r.width + 6 + 'px', height: r.height + 6 + 'px' }); }, true);
  for (const kind of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) addEventListener(kind, (e) => {
    if (!on || host.contains(e.target)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (kind !== 'click') return;
    const n = at(e), r = n.getBoundingClientRect(); let run = ''; try { run = state.review?.runId || ''; } catch {}
    on = false; draw(); write({ at: new Date().toISOString(), screen: where(), run, what: nameOf(n), path: wayTo(n), box: [r.left, r.top, r.width, r.height].map(Math.round), size: innerWidth + 'x' + innerHeight }, r);
  }, true);
  addEventListener('keydown', (e) => { if (host.contains(e.target)) { if (e.key !== 'Escape' && e.key !== 'Enter') e.stopImmediatePropagation(); } else if (on && e.key === 'Escape') { on = false; draw(); e.stopImmediatePropagation(); } }, true);
  for (const kind of ['click', 'pointerdown', 'mousedown', 'keydown', 'input', 'change']) host.addEventListener(kind, (e) => e.stopPropagation());
  add.onclick = () => { on = !on; box.style.display = list.style.display = 'none'; draw(); };
  count.onclick = () => { const open = list.style.display !== 'block'; list.replaceChildren(...notes.map((n, i) => { const p = make('p', '', (i + 1) + '. ' + n.note); p.append(make('small', '', n.screen + ': ' + n.what)); return p; })); list.style.display = open ? 'block' : 'none'; };
  setInterval(place, 500); addEventListener('resize', place);
  draw();
  const first = (tries) => ask({}).then((all) => { if (all) { notes = all; draw(); } else if (tries) setTimeout(() => first(tries - 1), 1000); });
  first(5);
})();
