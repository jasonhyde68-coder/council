/**
 * How things move in Council, and the tab that opens the chat to the whole window.
 *
 * Everything runs on springs that can be turned around halfway: the next movement starts where the last one is, at the speed it has.
 * That idea is from github.com/fursonek/smooth. The speeds are those of Material's standard springs: the larger the part, the slower,
 * and hardly any swing, because this is a place to work in. Closing is quicker than opening and never swings.
 */

/** Spring speed (rad/s) and damping. 1 = never past its goal. */
export const SPRINGS = {
  open: [17.3, .9], // the whole window
  close: [26, 1],
  menu: [26.5, .9], // menus and windows on top of the page
  pick: [30, .9], // the chosen half of a switch
  touch: [37, 1],
};

/** Where a spring from 0 to 1 is after t seconds, when it starts with `speed`. */
function springAt([fast, damp], speed, t) {
  const fade = Math.exp(-damp * fast * t);
  const push = speed - damp * fast; // it starts 1 away from its goal
  if (damp >= 1) return 1 - fade * (1 - push * t);
  const turn = fast * Math.sqrt(1 - damp * damp);
  return 1 - fade * (Math.cos(turn * t) - push / turn * Math.sin(turn * t));
}

/** The seconds after which nobody can see it move. */
function springTime(spring, speed = 0) {
  let last = 0;
  for (let t = 0; t < 1.5; t += 1 / 120) if (Math.abs(springAt(spring, speed, t) - 1) > .002) last = t;
  return last + 1 / 120;
}

/** The same spring for CSS: transitions of menus and buttons. */
export function springEase(spring) {
  const time = springTime(spring);
  const steps = Array.from({ length: 25 }, (_, i) => (i === 24 ? 1 : springAt(spring, 0, time * i / 24)).toFixed(3) * 1);
  return { ease: `linear(${steps.join(',')})`, ms: Math.round(time * 1000) };
}

const vars = Object.entries(SPRINGS).map(([name, spring]) => {
  const { ease, ms } = springEase(spring);
  return `--${name}-ease:${ease};--${name}-ms:${ms}ms`;
}).join(';');

export const SMOOTH_CSS = String.raw`
.one-screen{` + vars + String.raw`}

/* The tab on the edge of the box, and the glass that grows from it */
.one-screen #wideTab,.one-screen .wide-glass{display:none}
.one-screen #viewStart:not(.ideas-mode) #wideTab.on{
  position:absolute;z-index:4;left:50%;bottom:0;display:grid;place-items:center;box-sizing:border-box;width:54px;height:20px;padding:0;margin:0;
  border:1px solid color-mix(in srgb,var(--ink) 26%,transparent);border-radius:999px;color:var(--ink);cursor:pointer;
  background:linear-gradient(180deg,color-mix(in srgb,var(--ink) 11%,transparent),transparent),var(--card);
  box-shadow:0 2px 7px rgb(0 0 0 / .24);translate:-50% var(--tab-drop,2px)
}
.one-screen #viewStart:not(.orbs) #wideTab{--tab-drop:55%}
.one-screen #wideTab::after{content:'';position:absolute;inset:-9px -14px}
.one-screen #wideTab svg{width:18px;height:11px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:scale var(--open-ms) var(--open-ease)}
.one-screen #wideTab:is(:hover,:focus-visible){border-color:var(--accent);color:var(--accent)}
.one-screen #wideTab:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.one-screen #viewStart .is-wide #wideTab.on{position:fixed;width:74px;height:22px;border-bottom:0;border-radius:13px 13px 0 0;translate:-50% 0}
.one-screen .is-wide #wideTab svg{scale:1 -1}
.one-screen .wide-layer>.wide-glass{
  position:fixed;z-index:-1;inset:-1px auto auto -1px;display:block;box-sizing:border-box;width:calc(100vw + 2px);height:calc(100dvh + 2px);overflow:hidden;border:1px solid transparent
}
.one-screen .wide-glass::before,.one-screen .wide-glass::after{content:'';position:absolute;inset:0;background:var(--wide-skin,none)}
.one-screen .wide-glass::before{background:radial-gradient(ellipse 60% 50% at 50% 0,rgb(var(--glow) / .1),transparent),var(--paper)}

.one-screen .wide-warm{position:fixed;inset:0;width:100vw;height:100dvh;margin:0;opacity:.004;pointer-events:none}
.one-screen .wide-warm>:not(.wide-glass){position:absolute;left:30%;top:40%;font-size:19px}

/* What stands in the whole window: one readable column. One part goes on top of the page and takes the rest with it: each one that goes there costs time. */
.one-screen .wide-layer{color:var(--ink);overflow:visible!important;transition:none!important}
.one-screen .wide-layer,.one-screen .wide-chat .lead-talk-box{background:none!important;border-color:transparent!important;box-shadow:none!important;backdrop-filter:none!important}
.one-screen .wide-layer::before,.one-screen .wide-chat .lead-talk-box::before{content:none!important}
.one-screen .wide-chat{padding:0;border:0!important}
.one-screen .wide-layer>#toast{position:fixed;z-index:1;max-width:calc(50vw - 60px)}
.one-screen .footer>:last-child{margin-left:auto} /* it stays on the right while the line beside it is in the window */
.one-screen .is-wide{
  position:fixed!important;inset:0!important;box-sizing:border-box!important;width:min(900px,100vw)!important;max-width:none!important;height:100dvh!important;
  max-height:none!important;min-height:0!important;margin:0 auto!important;border-radius:0!important
}
.one-screen .is-wide.wide-chat{padding:22px 0 44px!important}
.one-screen .is-wide.wide-chat .mode-row{display:none!important}
.one-screen #tablePlaybackCard.is-wide{padding:30px 32px 52px!important;gap:18px}
.one-screen #tablePlaybackCard.is-wide .playback-head{margin-top:auto}
.one-screen #tablePlaybackCard.is-wide .playback-action{flex:0 1 auto;min-height:0;max-height:none!important;font-size:19px;font-weight:550;line-height:1.6}
.one-screen #tablePlaybackCard.is-wide .playback-voice-note{font-size:14px}
.one-screen #tablePlaybackCard.is-wide .playback-bar{margin-bottom:auto}
.one-screen #composerCard.is-wide:not(.hidden){display:flex!important;flex-direction:column;padding:78px 32px 34px!important}
.one-screen #viewStart #composerCard.is-wide .composer-bar{flex:none;padding:0!important}
.one-screen #viewStart #composerCard.is-wide .ask-pair #askLeadBtn{top:26px}
.one-screen #viewStart #composerCard.is-wide .ask-pair #copyPrompt{bottom:34px!important}
.one-screen #composerCard.is-wide #northStar{flex:1 1 0;height:auto!important;min-height:0!important;max-height:none!important;font-size:19px!important;line-height:1.6}
@media(max-width:899px){
  .one-screen .is-wide.wide-chat{padding:14px 12px 36px!important}
  .one-screen #tablePlaybackCard.is-wide{padding:20px 18px 46px!important}
  .one-screen #tablePlaybackCard.is-wide .playback-action,.one-screen #composerCard.is-wide #northStar{font-size:17px!important}
  .one-screen #composerCard.is-wide:not(.hidden){padding:74px 16px 34px!important}
  .one-screen .wide-layer>#toast{display:none}
}

/* The chat's own box, without the lines and the double frame it had among the cards */
.one-screen .chatting #councilTableStage[data-count] .table-center-surface::after{display:none!important}
.one-screen .chatting #composerCard #northStar{outline:none;border-color:transparent;box-shadow:none;resize:none}
.one-screen .chatting #composerCard:focus-within{border-color:var(--accent)}

/* The chosen half of a switch glides to where you press */
.one-screen #navTabs{padding:2px!important;border-radius:999px}
.one-screen #navTabs .nav-tab{padding:3px 12px;border-radius:999px}
.one-screen .glides{position:relative}
.one-screen .glides>:not(.glide){position:relative;z-index:1}
.one-screen .glides>.glide{position:absolute;z-index:0;top:0;left:0;box-sizing:border-box;border:1px solid transparent;border-radius:var(--glide-round,999px);pointer-events:none}
.one-screen .glides>.glide.off{display:none}
.one-screen .glides:has(>.glide:not(.off))>:is([aria-pressed="true"],.active){background:none!important;border-color:transparent!important;box-shadow:none!important}

@media(prefers-reduced-motion:no-preference){
  /* A button gives way when it is pressed. Light from the point of the press is only for the buttons that start something. */
  .one-screen:not(.calm-mode) :is(.btn,.seg-btn,.icon-btn,#wideTab,#railToggleBtn):enabled{transition:scale var(--touch-ms) var(--touch-ease),background-color .15s,border-color .15s,color .15s}
  .one-screen:not(.calm-mode) :is(.btn,.seg-btn,.icon-btn,#wideTab,#railToggleBtn):enabled:active{scale:.96}
  .one-screen #pressLight{position:fixed;z-index:60;overflow:hidden;pointer-events:none}
  .one-screen #pressLight i{position:absolute;width:2px;height:2px;border-radius:50%;background:currentColor;opacity:0}

  /* Menus and windows grow out of what you pressed, and leave without a swing */
  .one-screen:not(.calm-mode) :is(.ctx-menu,.prefs-menu,#activityDrawer){transform-origin:calc(100% - 20px) 0;transition:scale var(--menu-ms) var(--menu-ease),opacity .12s,display .12s allow-discrete}
  .one-screen:not(.calm-mode) .ctx-menu{transform-origin:18px 100%}
  .one-screen:not(.calm-mode) :is(.ctx-menu,.prefs-menu,#activityDrawer).hidden{scale:.94;opacity:0;transition:scale .08s,opacity .08s,display .08s allow-discrete}
  .one-screen:not(.calm-mode) dialog{
    transform-origin:var(--grow-x,50%) var(--grow-y,50%);scale:.97;opacity:0;
    transition:scale .12s,opacity .08s,display .12s allow-discrete,overlay .12s allow-discrete
  }
  .one-screen:not(.calm-mode) dialog[open]{
    scale:1;opacity:1;transition:scale var(--menu-ms) var(--menu-ease),opacity .15s,display .15s allow-discrete,overlay .15s allow-discrete
  }
  .one-screen:not(.calm-mode) dialog::backdrop{opacity:0;transition:opacity .15s,display .15s allow-discrete,overlay .15s allow-discrete}
  .one-screen:not(.calm-mode) dialog[open]::backdrop{opacity:1}
  @starting-style{
    .one-screen:not(.calm-mode) :is(.ctx-menu,.prefs-menu,#activityDrawer):not(.hidden){scale:.92;opacity:0}
    .one-screen:not(.calm-mode) dialog[open]{scale:.94;opacity:0}
    .one-screen:not(.calm-mode) dialog[open]::backdrop{opacity:0}
  }
}
`;

export const SMOOTH_JS = `const SPRINGS = ${JSON.stringify(SPRINGS)};\n${springAt}\n${springTime}\n` + String.raw`
const noMotion = () => document.body.classList.contains('calm-mode') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const boxOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };

/**
 * Plays 'draw(progress)' for each element on one spring from 0 to 1. The browser gets the whole path in advance, so a busy page does not make it stutter.
 * 'now()' tells where it is and how fast, for whatever comes next.
 */
function springPlay(spring, speed, parts, done) {
  const time = springTime(spring, speed);
  const count = Math.max(2, Math.ceil(time * 60));
  const path = Array.from({ length: count + 1 }, (_, i) => i === count ? 1 : springAt(spring, speed, time * i / count));
  const plays = parts.map(({ el, draw, pseudoElement }) => el.animate(path.map((p, i) => draw(p, i / count)), { duration: time * 1000, fill: 'backwards', pseudoElement }));
  plays[0].onfinish = () => done?.();
  return {
    now() {
      const t = (plays[0].currentTime || 0) / 1000;
      if (t >= time) return { at: 1, speed: 0 };
      return { at: springAt(spring, speed, t), speed: (springAt(spring, speed, t + .001) - springAt(spring, speed, t)) / .001 };
    },
    stop() { plays[0].onfinish = null; plays.forEach((p) => p.cancel()); },
  };
}

/* ---- The chat in the whole window ---- */
const wideBox = { on: false, layer: null, run: null, home: null };
const wideRim = () => document.querySelector('#councilTableStage .table-center-surface');

/** What the tab opens: the chat with the Lead, the answer on the table, or the box you write in. */
function wideLayer() {
  const view = document.getElementById('viewStart');
  if (view.matches('.hidden,.ideas-mode') || document.body.matches('.no-table,.picking')) return null;
  const stage = document.getElementById('councilTableStage');
  if (view.classList.contains('chatting')) return stage;
  const answer = document.getElementById('tablePlaybackCard');
  if (!answer.classList.contains('hidden')) return answer;
  const write = document.getElementById('composerCard');
  return write.classList.contains('hidden') || stage.classList.contains('live') ? null : write;
}
const wideSkin = (layer) => layer.id === 'councilTableStage' ? layer.querySelector('.lead-talk-box') : layer;
function wideParts(layer) {
  // Each button on its own: two of them stand apart from the row they are in
  const each = (el) => el.matches('.composer-bar') || getComputedStyle(el).display === 'contents' ? [...el.children].flatMap(each) : el;
  const parts = layer.id === 'councilTableStage' ? layer.querySelectorAll('.mode-row,.lead-side>*,#leadTalk,.table-center-surface') : layer.children;
  return [...parts].flatMap(each).filter((el) => !el.matches('#wideTab,#wideGlass,#toast,#pressLight') && el.getClientRects().length);
}
/** Holds something exactly where it stood in the page. Drawn smaller there, its own pixels are smaller too. */
function widePin(el, box) {
  const n = (k) => box?.[k] / wideBox.home?.zoom + 'px';
  const css = { position: 'fixed', inset: 'auto', left: n('x'), top: n('y'), width: n('w'), height: n('h'), maxWidth: 'none', margin: '0', boxSizing: 'border-box' };
  for (const k in css) el.style[k] = box ? css[k] : '';
}
/** On small screens the table is drawn a little smaller. The filled window never is, and neither is the glass on its way there. */
function wideZoom(layer, on) {
  const { zoom, own } = wideBox.home;
  layer.style.zoom = on && zoom !== 1 ? own / zoom : '';
  for (const id of ['wideGlass', 'toast']) document.getElementById(id).style.zoom = on || zoom === 1 ? '' : 1 / zoom;
}
function wideTab() {
  const tab = document.getElementById('wideTab');
  const layer = wideLayer();
  if (tab.classList.contains('on') !== Boolean(layer)) tab.classList.toggle('on', Boolean(layer));
  tab.title = wideBox.on ? 'Back to the table (Esc)' : 'Open in the whole window (Alt+Enter)';
  tab.setAttribute('aria-label', wideBox.on ? 'Back to the table' : 'Open in the whole window');
  tab.setAttribute('aria-expanded', String(wideBox.on));
  return layer;
}
const wideKept = (work) => { // what you were typing in stays what you are typing in
  const focus = document.activeElement;
  work();
  if (focus && focus !== document.body && focus !== document.activeElement) focus.focus({ preventScroll: true });
};
function wideLift(layer) {
  layer.classList.add('wide-layer');
  layer.classList.toggle('wide-chat', layer.id === 'councilTableStage');
  layer.append(document.getElementById('wideGlass'), document.getElementById('wideTab'), document.getElementById('toast'));
  layer.setAttribute('popover', 'manual');
  layer.showPopover();
}
function wideDrop(layer) {
  layer.hidePopover();
  layer.removeAttribute('popover');
  layer.classList.remove('wide-layer', 'wide-chat', 'is-wide');
  widePin(layer, null);
  wideZoom(layer, true); // nothing keeps a size of its own
  layer.style.zoom = '';
  const rim = wideRim(), tab = document.getElementById('wideTab'), toast = document.getElementById('toast');
  rim.append(tab);
  rim.style.height = '';
  widePin(toast, null);
  widePin(tab, null);
  tab.style.translate = '';
  wideBox.toastHome.before(toast);
  document.body.append(document.getElementById('wideGlass'));
}
/** Where it stands on the table. Its size there can depend on what was typed meanwhile. */
function wideHome(layer) {
  const tab = document.getElementById('wideTab');
  const zoom = layer.currentCSSZoom || 1;
  return {
    key: wideKey(layer), zoom, own: parseFloat(getComputedStyle(layer).zoom) || 1, layer: boxOf(layer), skin: boxOf(wideSkin(layer)), tab: boxOf(tab),
    round: (parseFloat(getComputedStyle(wideSkin(layer)).borderTopLeftRadius) || 0) * zoom,
  };
}
/** The glass starts out looking like the box it grows from. */
function wideDress(glass, layer) {
  const look = getComputedStyle(wideSkin(layer));
  glass.style.setProperty('--wide-skin', [look.backgroundImage === 'none' ? '' : look.backgroundImage, look.backgroundColor].filter(Boolean).join(','));
  glass.style.borderColor = look.borderTopColor;
}
/** Whatever a graphics card draws for the first time takes it a moment. So it draws this movement once when nobody is waiting for it, too faint to see. */
function wideWarm() {
  const layer = wideLayer();
  if (!layer || wideBox.layer || noMotion() || document.hidden || document.querySelector('dialog[open]')) return;
  const box = document.createElement('div'), glass = document.createElement('div'), words = document.createElement('p');
  box.className = 'wide-layer wide-warm'; glass.className = 'wide-glass';
  box.setAttribute('aria-hidden', 'true'); box.setAttribute('popover', 'manual'); box.inert = true;
  words.textContent = document.getElementById('northStar').placeholder;
  const button = document.getElementById('askLeadBtn').cloneNode(true);
  button.removeAttribute('id');
  wideDress(glass, layer);
  box.append(glass, words, button);
  document.body.append(box);
  box.showPopover();
  const far = 'inset(-6px -6px -6px -6px)', time = { duration: 220 };
  glass.animate([{ transform: 'translate(300px,200px)', width: '800px', height: '300px', borderRadius: '100px' }, { transform: 'none', width: innerWidth + 'px', height: innerHeight + 'px', borderRadius: '0px' }], time);
  glass.animate([{ opacity: 0 }, { opacity: 1 }], { ...time, pseudoElement: '::before' });
  for (const el of [words, button]) el.animate([{ translate: '20px 90px', clipPath: 'inset(-6px 9px 9px -6px)', opacity: 0 }, { translate: '0 0', clipPath: far, opacity: 1 }], time);
  setTimeout(() => box.remove(), 300);
}
const wideKey = (layer) => [innerWidth, innerHeight, layer.id === 'composerCard' && document.getElementById('northStar').value, layer.id === 'tablePlaybackCard' && document.getElementById('playbackActionText').textContent].join();

function wideDone() {
  const { layer } = wideBox;
  wideBox.run = null;
  if (wideBox.on || !layer) return;
  wideKept(() => { wideDrop(layer); wideBox.layer = null; layoutScreen(); });
}

/** Opens or closes it. Pressed halfway, it turns around where it is. */
function setWide(on, { jump = false } = {}) {
  const layer = wideBox.layer || wideLayer();
  if (!layer || wideBox.on === on) return;
  const tab = document.getElementById('wideTab'), glass = document.getElementById('wideGlass'), rim = wideRim();
  const fresh = !wideBox.layer;
  const scrolled = scrollAreas.filter((a) => layer.contains(a.el)).map((a) => [a, a.top]);
  const moving = wideBox.run?.now() || { at: 1, speed: 0 };
  // Where everything is this moment, also in the middle of a movement
  const from = new Map([...wideParts(layer), tab].map((el) => [el, boxOf(el)]));
  if (fresh) {
    wideBox.home = wideHome(layer);
    const line = document.getElementById('toast');
    wideDress(glass, layer);
    if (layer.id !== 'councilTableStage') rim.style.height = rim.offsetHeight + 'px'; // the table under it stays as it is
    wideBox.toastHome ??= document.createComment('toast');
    line.before(wideBox.toastHome);
    const { x, y } = boxOf(line);
    Object.assign(line.style, { left: x + 'px', top: y + 'px' }); // what Council says at the bottom is still seen
  }
  const skin = fresh ? wideBox.home.skin : boxOf(glass);
  const round = fresh ? wideBox.home.round : parseFloat(getComputedStyle(glass).borderTopLeftRadius) || 0;
  const covered = fresh ? 0 : parseFloat(getComputedStyle(glass, '::before').opacity);
  wideBox.run?.stop();
  wideBox.on = on;
  wideKept(() => {
    if (fresh) wideLift(layer);
    wideBox.layer = layer;
    if (!on && wideKey(layer) !== wideBox.home.key) { // back in its place for a moment, to see where that is now
      wideDrop(layer);
      wideBox.layer = null;
      layoutScreen();
      wideBox.home = wideHome(layer);
      if (layer.id !== 'councilTableStage') rim.style.height = rim.offsetHeight + 'px';
      const line = document.getElementById('toast'), { x, y } = boxOf(line);
      Object.assign(line.style, { left: x + 'px', top: y + 'px' });
      wideLift(layer);
      wideBox.layer = layer;
    }
    layer.classList.toggle('is-wide', on);
    wideZoom(layer, on);
    widePin(layer, on ? null : wideBox.home.layer);
    widePin(tab, on ? null : { ...wideBox.home.tab, x: wideBox.home.tab.x + wideBox.home.tab.w / 2 });
    tab.style.translate = on ? '' : '-50% 0';
  });
  wideTab();
  const after = [...wideParts(layer), tab].map((el) => [el, boxOf(el)]);
  scrolled.forEach(([a, top]) => { a.el.scrollTop = top; a.top = a.el.scrollTop; showMore(a); });
  if (jump || noMotion()) return wideDone();

  const to = on ? { x: -1, y: -1, w: innerWidth + 2, h: innerHeight + 2 } : wideBox.home.skin;
  const toRound = on ? 0 : wideBox.home.round;
  const mix = (a, b, p) => a + (b - a) * p;
  const px = (n) => n.toFixed(2) + 'px';
  const own = (n) => px(on ? n : n / wideBox.home.zoom);
  const quick = moving.at < 1 ? .4 : 0; // turned around halfway: what you read never goes away
  const parts = [{ el: glass, draw: (p) => ({
    // It is placed at -1px, and its way is measured from the corner of the window
    transform: 'translate(' + px(mix(skin.x, to.x, p) + 1) + ',' + px(mix(skin.y, to.y, p) + 1) + ')',
    width: px(Math.max(0, mix(skin.w, to.w, p))), height: px(Math.max(0, mix(skin.h, to.h, p))), borderRadius: px(Math.max(0, mix(round, toRound, p))),
  }) }, { el: glass, pseudoElement: '::before', draw: (p) => ({ opacity: on ? Math.min(1, covered + p * 5) : Math.min(covered, Math.max(0, (1 - p) * 5)) }) }];
  const spring = SPRINGS[on ? 'open' : 'close'];
  const time = springTime(spring);
  for (const [el, b] of after) {
    const a = from.get(el);
    if (el === tab) {
      parts.push({ el, draw: (p) => ({ transform: 'translate(' + own((a.x + a.w / 2 - b.x - b.w / 2) * (1 - p)) + ',' + own((a.y + a.h - b.y - b.h) * (1 - p)) + ')' }) });
      continue;
    }
    if (!a) { parts.push({ el, draw: (p) => ({ opacity: Math.min(1, Math.max(0, p * 2.5 - 1.5)) }) }); continue; } // it comes when the others have made room
    const same = Math.abs(a.w - b.w) < 1; // the same lines, so there is nothing to blend
    parts.push({ el, draw: (p, t) => ({
      translate: own((a.x - b.x) * (1 - p)) + ' ' + own((a.y - b.y) * (1 - p)),
      clipPath: p < 1 ? 'inset(-6px ' + own(Math.max(0, b.w - a.w) * (1 - p) - 6) + ' ' + own(Math.max(0, b.h - a.h) * (1 - p) - 6) + ' -6px)' : 'none',
      opacity: same ? 1 : Math.min(1, quick + t * time / .13),
    }) });
  }
  // The way back is only as long as the way that was made, so the speed counts for more on it
  const speed = moving.at < 1 ? -moving.speed / Math.max(.15, moving.at) : 0;
  wideBox.run = springPlay(spring, Math.max(-20, Math.min(20, speed)), parts, wideDone);
}

/** The question, the answer and the chat take each other's place while the window is filled. */
function wideFollow() {
  if (!standaloneCfg) return;
  const next = wideTab();
  if (next && !wideBox.warm) wideBox.warm = setTimeout(() => requestIdleCallback(wideWarm), 1200);
  if (wideBox.on && !document.getElementById('shortcutsModal').classList.contains('hidden')) return setWide(false); // it opens on the page itself
  if (!wideBox.layer || next === wideBox.layer) return;
  const on = wideBox.on;
  wideBox.run?.stop();
  wideBox.on = false;
  wideDone();
  if (on && next && next === wideLayer()) setWide(true, { jump: true });
}

/* ---- The chosen half of a switch ---- */
const glides = new Map();
function setGlides() {
  if (!standaloneCfg) return;
  for (const row of document.querySelectorAll('.segmented,.ask-modes,.nav-tabs')) {
    const chosen = row.querySelector(':scope>:is([aria-pressed="true"],.active)');
    let g = glides.get(row);
    if (!g) {
      if (!chosen) continue;
      const el = Object.assign(document.createElement('span'), { className: 'glide off' });
      el.setAttribute('aria-hidden', 'true');
      row.classList.add('glides');
      row.prepend(el);
      glides.set(row, g = { el });
    }
    if (!chosen || !chosen.offsetWidth) { if (!g.el.classList.contains('off')) g.el.classList.add('off'); g.chosen = null; continue; }
    const to = { x: chosen.offsetLeft, y: chosen.offsetTop, w: chosen.offsetWidth, h: chosen.offsetHeight };
    const style = document.body.dataset.style;
    if (g.chosen === chosen && g.look === style && ['x', 'y', 'w', 'h'].every((k) => g.to[k] === to[k])) continue;
    const before = g.chosen, was = g.to, run = g.run?.now();
    const from = was && run ? Object.fromEntries(Object.keys(to).map((k) => [k, g.from[k] + (was[k] - g.from[k]) * run.at])) : was;
    g.run?.stop(); g.run = null;
    g.el.classList.add('off'); // its own look, before the glide takes it over
    const look = getComputedStyle(chosen);
    g.el.style.cssText = 'background:' + (look.backgroundImage === 'none' ? '' : look.backgroundImage + ' ') + look.backgroundColor + ';border-color:' + look.borderTopColor
      + ';box-shadow:' + look.boxShadow + ';--glide-round:' + look.borderTopLeftRadius + ';width:' + to.w + 'px;height:' + to.h + 'px;transform:translate(' + to.x + 'px,' + to.y + 'px)';
    g.el.classList.remove('off');
    Object.assign(g, { chosen, look: style, from, to });
    if (!before || before === chosen || noMotion()) continue;
    const at = (k, p) => (from[k] + (to[k] - from[k]) * p).toFixed(2) + 'px';
    g.run = springPlay(SPRINGS.pick, run ? run.speed * .5 : 0, [{ el: g.el, draw: (p) => ({ transform: 'translate(' + at('x', p) + ',' + at('y', p) + ')', width: at('w', p) }) }], () => { g.run = null; });
  }
}

/* ---- Light from the point of the press ---- */
let pressed = null;
function pressLight(e) {
  pressed = { x: e.clientX, y: e.clientY };
  const b = e.target.closest?.('.btn.primary,.btn.emerald,#askLeadBtn,#copyPrompt,#wideTab');
  if (!b || b.disabled || noMotion()) return;
  const light = document.getElementById('pressLight'), home = b.closest('dialog[open],.wide-layer') || document.body;
  if (light.parentElement !== home) home.append(light); // in front of whatever is open
  const r = b.getBoundingClientRect(), look = getComputedStyle(b);
  Object.assign(light.style, { left: 0, top: 0, width: r.width + 'px', height: r.height + 'px', color: look.color, borderRadius: look.borderRadius });
  const from = light.getBoundingClientRect(); // a window that has just grown counts from its own corner
  Object.assign(light.style, { left: r.left - from.left + 'px', top: r.top - from.top + 'px' });
  const reach = Math.hypot(Math.max(pressed.x - r.left, r.right - pressed.x), Math.max(pressed.y - r.top, r.bottom - pressed.y));
  const dot = light.firstElementChild;
  Object.assign(dot.style, { left: pressed.x - r.left - 1 + 'px', top: pressed.y - r.top - 1 + 'px' });
  dot.getAnimations().forEach((a) => a.cancel());
  dot.animate([{ transform: 'scale(4)', opacity: .2 }, { transform: 'scale(' + reach + ')', opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.2,.7,.3,1)' });
}

if (standaloneCfg) {
  const make = (tag, id, html) => { const el = Object.assign(document.createElement(tag), { id, innerHTML: html || '' }); return el; };
  const tab = make('button', 'wideTab', '<svg viewBox="0 0 18 11" aria-hidden="true"><path d="M3 7.6 9 2.6l6 5"/></svg>');
  tab.type = 'button';
  tab.onclick = () => setWide(!wideBox.on);
  tab.addEventListener('pointerdown', (e) => e.preventDefault()); // the place you were typing keeps the keyboard
  document.querySelector('#councilTableStage .table-center-surface').append(tab);
  const glass = make('div', 'wideGlass');
  glass.className = 'wide-glass';
  const light = make('div', 'pressLight', '<i></i>');
  light.setAttribute('aria-hidden', 'true');
  document.body.append(glass, light);
  document.addEventListener('pointerdown', pressLight, { passive: true, capture: true });
  // A window grows out of what was pressed
  const show = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    show.call(this);
    const { offsetLeft: x, offsetTop: y, offsetWidth: w } = this, p = pressed;
    if (p && w) { this.style.setProperty('--grow-x', p.x - x + 'px'); this.style.setProperty('--grow-y', p.y - y + 'px'); }
  };
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape' && wideBox.on && document.getElementById('contextMenu').classList.contains('hidden')) { e.preventDefault(); setWide(false); }
    if (e.key === 'Enter' && e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey && !e.repeat) { e.preventDefault(); setWide(!wideBox.on); }
    byKey = e.key === 'Tab';
  });
  // The keyboard goes round in the filled window. Anything else that takes it, such as the search, is on the page behind.
  let byKey = false;
  document.addEventListener('focusin', (e) => {
    if (!wideBox.on || wideBox.layer.contains(e.target) || e.target.closest('dialog')) return;
    if (!byKey) return setWide(false);
    const all = [...wideBox.layer.querySelectorAll('button:enabled,textarea:enabled,select:enabled,a[href]')].filter((el) => el.getClientRects().length);
    (e.relatedTarget === all.at(-1) ? all[0] : all.at(-1))?.focus();
  });
}
`;
