/**
 * What someone sees from the first moment until the table is there: Council's mark, its name and its motto, in the colors
 * and on the sky they picked. The page needs a second or two, because Council first looks up where the project stands, and
 * everything drawn before that is covered. String.raw: no backticks or dollar-braces in the page's part.
 */
import { skyOf } from './space-look.mjs';
import { pageColors } from './styles.mjs';

const START = pageColors()[0];

/** The top of the page. Sent first, with the opening screen, while the rest is still being made. */
export const PAGE_HEAD = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="${START.paper}" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-title" content="Council" />
<link rel="manifest" href="/manifest.webmanifest" />
<link rel="icon" type="image/svg+xml" href="/icon.svg" />
<title>Council</title>`;

const CSS = String.raw`
html:has(#opening){overflow:hidden}
/* Its own copy of the three colors: this is drawn before the page and its styles are there */
#opening{--leaf-1:#d97757;--leaf-2:#10a37f;--leaf-3:#7b7ceb}
#opening{position:fixed;inset:0;z-index:2147483000;display:grid;place-content:center;justify-items:center;box-sizing:border-box;padding:24px;background:var(--paper);color:var(--ink);font:400 16px/1.4 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:normal;text-align:center;transition:opacity .3s ease}
#opening.sky{background:radial-gradient(ellipse 64% 68% at 50% 47%,var(--haze),transparent),var(--sky) var(--sky-at)/cover no-repeat,var(--paper);text-shadow:0 0 2px var(--word-back),0 0 6px var(--word-back),0 0 14px var(--word-back)}
#opening.gone{opacity:0;pointer-events:none}
#opening svg{display:block;width:92px;height:85px;color:var(--logo);transform-origin:50% 51.35%;animation:opening-orbit 9s linear infinite}
#opening b{display:block;margin:14px 0 0;font-size:30px;font-weight:700;line-height:1.2}
#opening p{margin:6px 0 0;font-size:16px;font-weight:600;line-height:1.4}
@media (max-width:420px){#opening{padding:12px}#opening p{font-size:clamp(11.5px,4.3vw,16px);white-space:nowrap}}
#opening button{justify-self:center;margin:18px 0 0;padding:9px 20px;border:0;border-radius:999px;background:var(--ink);color:var(--paper);font:inherit;font-weight:700;cursor:pointer}
@keyframes opening-orbit{to{transform:rotate(120deg)}}
@media (prefers-reduced-motion:reduce){#opening{transition:none}#opening svg{animation:none}}
`;

// One ring of the mark, drawn three times. The same drawing as #mark in the page, which is not there yet.
const RING = '<ellipse cx="40" cy="23" rx="18" ry="21"/><ellipse cx="40" cy="23" rx="12.5" ry="15.5" opacity=".6"/>';
const MARK = `<svg viewBox="0 0 80 74" aria-hidden="true"><g fill="none" stroke-width="2">${[0, 120, 240].map((turn, i) => `<g transform="rotate(${turn} 40 38)" style="stroke:var(--leaf-${i + 1},currentColor)">${RING}</g>`).join('')}</g><circle cx="40" cy="38" r="3.4" fill="currentColor"/></svg>`;

const FIRST_JS = String.raw`(function () {
  var opening = document.getElementById('opening');
  var style = '';
  try { style = localStorage.getItem('council_shown') || localStorage.getItem('council_style') || ''; } catch (e) {}
  if (/^[a-z]+$/.test(style)) opening.dataset.style = style;
  var look = getComputedStyle(opening);
  opening.classList.toggle('sky', Boolean(look.getPropertyValue('--sky')));
  document.querySelector('meta[name="theme-color"]').content = look.getPropertyValue('--paper').trim();
  // The shortcut asks for the whole screen. Chrome opens the window at its last size, so it is set before anything is drawn.
  if (!/[?&]full\b/.test(location.search)) return;
  history.replaceState(null, '', location.pathname);
  if (outerWidth >= screen.availWidth && outerHeight >= screen.availHeight) return;
  moveTo(screen.availLeft || 0, screen.availTop || 0);
  resizeTo(screen.availWidth, screen.availHeight);
})();`;

/** The first piece of the page: complete enough to be drawn on its own. */
export function openingHtml() {
  const looks = pageColors().map(({ id, paper, ink, accent }) => {
    const own = { paper, ink, logo: accent, ...skyOf(id) };
    return `#opening[data-style="${id}"]{${Object.entries(own).map(([name, value]) => `--${name}:${value}`).join(';')}}`;
  });
  return `${PAGE_HEAD}
<style>#opening{--paper:${START.paper};--ink:${START.ink};--logo:${START.accent}}${CSS}${looks.join('\n')}</style>
</head>
<body class="dark" data-surface="standalone">
<div id="opening" role="status">${MARK}<b>Council</b><p>One invocation. Multiple minds. One direction.</p></div>
<script>${FIRST_JS}</script>
`;
}

const LAST_JS = String.raw`(function () {
  var opening = document.getElementById('opening');
  if (!opening) return;
  var sky = (getComputedStyle(document.body).getPropertyValue('--sky').match(/url\(["']?([^"')]+)/) || [])[1];
  var picture = new Image();
  if (sky) picture.src = sky;
  var drawn = function () { return new Promise(function (done) { requestAnimationFrame(function () { requestAnimationFrame(done); }); }); };
  // The table comes up whole: with its letters and its sky. A slow picture does not hold it up for long.
  Promise.race([
    Promise.all([sky ? picture.decode().catch(function () {}) : 0, document.fonts && document.fonts.ready]),
    new Promise(function (done) { setTimeout(done, 1200); }),
  ]).then(drawn).then(function () {
    opening.classList.add('gone');
    setTimeout(function () { opening.remove(); }, 320);
  });
})();`;

/** Everything after the opening screen. `html` is the whole page as card-ui.mjs draws it. */
export function afterOpening(html) {
  const [head, rest] = [html.slice(0, PAGE_HEAD.length), html.slice(PAGE_HEAD.length)];
  const between = /<\/style>\s*<\/head>\s*<body [^>]*>/;
  const end = rest.lastIndexOf('</body>');
  if (head !== PAGE_HEAD || !between.test(rest) || end < 0) throw new Error('The page does not begin the way its opening screen expects.');
  return rest.slice(0, end).replace(between, '</style>') + `<script>${LAST_JS}</script>\n` + rest.slice(end);
}

/** When the page could not be made after its opening screen was sent. */
export const OPENING_FAILED = String.raw`<script>(function () {
  var opening = document.getElementById('opening');
  opening.querySelector('svg').style.animation = 'none';
  opening.querySelector('p').textContent = 'Council could not open this page.';
  var again = document.createElement('button');
  again.textContent = 'Try again';
  again.onclick = function () { location.reload(); };
  opening.append(again);
})();</script></body></html>`;
