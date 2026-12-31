import { SPRINGS } from './smooth-motion.mjs';

/**
 * The stage somebody looks at and the panel with its words are one shape. Pointing at another stage makes that shape glide there,
 * and the panel says how that stage stands. Leaving lets it glide back, a press keeps it.
 *
 * - Nothing floats over the words. The buttons stand under the panel, always in the same place, also while somebody looks around.
 * - Only from the yes to a step on, and only where the stages stand beside the words. On a narrow page they lie above them, and
 *   while members answer the line of stages is the whole screen.
 *
 * String.raw: no backticks or dollar-braces.
 */
export const GLIDE_HTML = '<svg id="flowGlide" aria-hidden="true"><path/></svg>';
export const PEEK_HTML = '<div id="flowPeek" aria-hidden="true"></div>';

export const GLIDE_CSS = String.raw`
#flowGlide,#flowPeek{display:none}
#flow.glides:not(.tall){--panel:var(--card)}
#flow.glides:not(.tall) #flowGlide{display:block;position:absolute;inset:0;z-index:-1;width:100%;height:100%;overflow:visible;pointer-events:none}
#flowGlide path{fill:var(--panel)}
/* The panel is always as high, for every stage: long words scroll in it, so the button under it never moves */
#flow.glides:not(.tall) #flowSay{justify-content:flex-start;padding-right:24px}
#flow.glides:not(.tall) #flowSay::before,#flow.glides:not(.tall) #flowSay::after{content:'';flex:none;height:max(0px,calc((100% - 600px)/2))}
#flow.glides:not(.tall) #flowSay:has(>#flowDetails:not(:empty))::after{display:none}
#flow.glides:not(.tall) #flowSay{gap:16px}
#flow.glides:not(.tall) #flowDo{margin-top:auto;padding-top:32px}
#flow.glides:not(.tall) #flowPath{align-self:start;top:calc(max(0px,calc((100% - 600px)/2)) + 12px);height:min(calc(100% - 162px),440px)}
#flow.glides:not(.tall) .flow-tip{display:none}
#flow.glides:not(.tall) .flow-stage.lit .stage-word{text-decoration:none}
#flow.glides.peeks:not(.tall) .flow-stage[aria-current]{font-weight:inherit}
#flow.glides:not(.tall) .flow-stage.lit.lit{font-weight:650}
#flow.tall #flowPath{z-index:7} /* a narrow page keeps the small card, in front of the files under it */
/* What a stage says to who only looks. It takes the place of the words, and never that of the buttons */
#flow.glides:not(.tall) #flowSay>:is(#flowTop,#flowHead,#flowSub,#flowBands,#flowPane){transition:opacity .14s}
#flow.glides.peeks:not(.tall) #flowSay>:is(#flowTop,#flowHead,#flowSub,#flowBands,#flowPane){opacity:0;pointer-events:none}
#flow.glides:not(.tall) #flowPeek{display:block;position:absolute;left:22px;right:24px;overflow:hidden;opacity:0;visibility:hidden;pointer-events:none;color:var(--ink);transition:opacity .14s,visibility 0s .14s}
#flow.glides.peeks:not(.tall) #flowPeek{opacity:1;visibility:visible;transition-delay:.05s,0s}
#flowPeek h3{margin:0;font:400 clamp(24px,2.2vw,30px)/1.2 var(--serif);letter-spacing:-.02em;text-wrap:balance}
#flowPeek h3.yours{font-style:italic}
#flowPeek h3.long{font-size:21px;line-height:1.3}
#flowPeek p{margin:8px 0 0;color:var(--muted);font-size:14.5px;line-height:21px}
#flowPeek .flow-facts{display:grid;gap:9px;margin-top:18px;font-size:15px;line-height:22px}
#flowPeek .flow-fact:has(b:not(:empty)){grid-template-columns:16px 1fr;gap:9px}
@media (prefers-reduced-motion:reduce){#flow.glides #flowSay>*,#flow.glides #flowPeek{transition:none!important}}
`;

export const GLIDE_JS = String.raw`
// ---- One shape for the stage and its panel ----
const glide = { on: false, open: '', to: '', at: 0, speed: 0, from: 0, frame: 0, back: 0, says: {}, shown: '' };
const GLIDE_SPRING = ${JSON.stringify(SPRINGS.menu)};
/** Which stage is open, and what each of them says to who points at it. */
function setGlide(mode, open, says) {
  glide.on = Boolean(flow.journey && mode !== 'work' && state.review?.work);
  flowEl('flow').classList.toggle('glides', glide.on);
  Object.assign(glide, { open, says });
  if (!glide.on) { clearTimeout(glide.back); Object.assign(glide, { to: '', back: 0 }); flowEl('flow').classList.remove('peeks'); return; }
  if (!glide.says[glide.to] || !(flow.near || glide.back) || flowEl('flowPath').classList.contains('picked')) glide.to = open; // nobody looks around: it goes along with the work
  drawPeek();
}
/** Whoever leaves by a hair has not left. */
function glideNear() {
  if (!glide.on) return;
  clearTimeout(glide.back);
  glide.back = 0;
  const go = (id) => { glide.back = 0; if (id === glide.to) return; glide.to = id; drawPeek(); glideOn(); };
  if (flow.near && glide.says[flow.near]) go(flow.near);
  else glide.back = setTimeout(() => go(glide.open), LEAVE_MS);
}
/** There is room for the thing itself here: the question, the step, what each of them said. How it stands comes under it. */
function lookAt(id, { says, rows }, r) {
  const cut = (t, n = 150) => (t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '\u2026' : t);
  if (id === 'ask' && r.question) return { head: cut(r.question, 260), own: true, sub: says, rows: rows.slice(1) };
  if (id === 'next' && r.doFirst) return { head: cut(r.doFirst, 260), sub: says, rows };
  if (id === 'done' && r.work?.summary?.changed) return { head: r.work.summary.changed, sub: says, rows };
  if (id === 'answers') return { head: says, rows: everyoneAsked(r).slice(0, 7).map((a, i) => [rows[i]?.[0] || '', ownName(a.name), a.failed ? rows[i]?.[2] || '' : cut(cleanPoint(a.parsed?.recommended_action || a.parsed?.verdict || rows[i]?.[2] || ''), 110)]) };
  return { head: says, rows };
}
function drawPeek() {
  const box = flowEl('flowPeek'), page = flowEl('flow'), looks = glide.to !== glide.open, about = glide.says[glide.to];
  page.classList.toggle('peeks', looks);
  if (!looks || !about) return;
  const key = JSON.stringify([glide.to, about]);
  if (key === glide.shown) return;
  const other = glide.shown && !glide.shown.startsWith('["' + glide.to + '"');
  glide.shown = key;
  const { head, own, sub, rows } = lookAt(glide.to, about, state.review);
  box.replaceChildren(el('h3', (own ? 'yours' : '') + (head.length > 110 ? ' long' : ''), head), ...(sub ? [el('p', '', sub)] : []), ...(rows.length ? [factRows(rows)] : []));
  if (other && !noMotion()) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
}
/** The middle of the stage the shape belongs to, from the top of the page's own room. */
function glideGoal(zero) {
  const dot = flowEl('flowPath').querySelector('[data-stage="' + glide.to + '"] .flow-dot');
  if (!dot) return null;
  const c = boxOf(dot);
  return c.y - zero.y + c.h / 2;
}
function glideOn() {
  if (glide.frame) return;
  glide.from = performance.now();
  const step = (now) => {
    glide.frame = 0;
    if (!glide.on || !document.contains(flowEl('flowGlide'))) return;
    const zero = boxOf(flowEl('flowStage')), goal = glideGoal(zero), [fast, damp] = GLIDE_SPRING, t = Math.min(.04, Math.max(.001, (now - glide.from) / 1000)) / 4;
    if (goal === null) return;
    glide.from = now;
    for (let i = 0; i < 4; i += 1) { glide.speed += (fast * fast * (goal - glide.at) - 2 * damp * fast * glide.speed) * t; glide.at += glide.speed * t; }
    const there = noMotion() || (Math.abs(goal - glide.at) < .3 && Math.abs(glide.speed) < 6);
    if (there) Object.assign(glide, { at: goal, speed: 0 });
    shapeGlide(zero);
    if (!there) glide.frame = requestAnimationFrame(step);
  };
  glide.frame = requestAnimationFrame(step);
}
/** After every change of the page. The shape only travels for a mouse or a press, never because the page got another size. */
function drawGlide(zero) {
  if (!glide.on || flowEl('flow').classList.contains('tall')) return;
  const goal = glideGoal(zero);
  if (goal === null) return;
  if (!glide.at || !glide.drawn || glide.last === glide.to) { if (!glide.frame) Object.assign(glide, { at: goal, speed: 0 }); } else glideOn();
  glide.last = glide.to;
  shapeGlide(zero);
}
function shapeGlide(zero) {
  const say = boxOf(flowEl('flowSay')), nav = boxOf(flowEl('flowPath')), acts = boxOf(flowEl('flowDo')), zoom = flowEl('flowStage').currentCSSZoom || 1;
  const first = [...flowEl('flowSay').children].filter((n) => n.id !== 'flowPeek' && n.id !== 'flowTree' && n.offsetHeight).map(boxOf)[0];
  if (!first || !say.w) return;
  const n = (v) => (v / zoom).toFixed(2), r = 18, c = 14, h = 20, x = say.x - zero.x + 2 * zoom, right = say.x - zero.x + say.w, left = nav.x - zero.x - 9 * zoom;
  const top = Math.min(first.y - zero.y - 18 * zoom, nav.y - zero.y - 6 * zoom), end = acts.h ? acts.y - zero.y + 16 * zoom : nav.y - zero.y + nav.h + 6 * zoom;
  const X = +n(x), W = +n(right), A = +n(top), B = +n(end), Y = +n(glide.at), L = +n(left);
  flowEl('flowGlide').firstElementChild.setAttribute('d', 'M' + (X + r) + ' ' + A + 'H' + (W - r) + 'Q' + W + ' ' + A + ' ' + W + ' ' + (A + r) + 'V' + (B - r) + 'Q' + W + ' ' + B + ' ' + (W - r) + ' ' + B + 'H' + (X + r) + 'Q' + X + ' ' + B + ' ' + X + ' ' + (B - r)
    + 'V' + (Y + h + c) + 'Q' + X + ' ' + (Y + h) + ' ' + (X - c) + ' ' + (Y + h) + 'H' + (L + h) + 'A' + h + ' ' + h + ' 0 0 1 ' + (L + h) + ' ' + (Y - h) + 'H' + (X - c) + 'Q' + X + ' ' + (Y - h) + ' ' + X + ' ' + (Y - h - c) + 'V' + (A + r) + 'Q' + X + ' ' + A + ' ' + (X + r) + ' ' + A + 'Z');
  const peek = flowEl('flowPeek').style, from = n(top + zero.y - say.y + 22 * zoom) + 'px', tall = n(end - top - 40 * zoom) + 'px';
  if (peek.top !== from) peek.top = from;
  if (peek.height !== tall) peek.height = tall;
  glide.drawn = true;
}
`;
