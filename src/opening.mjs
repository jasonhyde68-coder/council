/**
 * What someone sees from the first moment until the table is there: Council's mark, its name and its motto, in the colors
 * and on the sky they picked. The page needs a second or two, because Council first looks up where the project stands, and
 * everything drawn before that is covered. String.raw: no backticks or dollar-braces in the page's part.
 */
import { STRANDS_CSS, strandsSvg } from './flow-page.mjs';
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

/** The page says with this that its opening screen is painted. Nobody can see it in the title: it has no width. */
export const PAINTED = 'Council\u200b';

const WAYS = `url('data:image/svg+xml,${encodeURIComponent(strandsSvg(false).replace(/<circle.*?>/, '').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/style="[^"]*"/g, 'stroke="#000"')).replaceAll("'", '%27')}')`;

const CSS = String.raw`
html:has(#opening){overflow:hidden}
${STRANDS_CSS}#opening{position:fixed;inset:0;z-index:2147483000;display:grid;place-content:center;justify-items:center;box-sizing:border-box;padding:24px;background:var(--paper);color:var(--ink);font:400 16px/1.4 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:normal;text-align:center}
#opening::before{content:'';position:absolute;inset:0;z-index:-1;background:radial-gradient(ellipse 64% 68% at 50% 47%,var(--haze),transparent),var(--sky) var(--sky-at)/cover no-repeat;opacity:0;transition:opacity .3s ease}
#opening.sky::before{opacity:1}
#opening.at-once::before{transition:none}
#opening>*{transition:opacity .2s ease}
#opening.at-once>*{opacity:0} /* the window grows a little when it comes up, and the mark would jump with it */
#opening.sky{text-shadow:0 0 2px var(--word-back),0 0 6px var(--word-back),0 0 14px var(--word-back)}
/* First the page behind it is painted, unseen. Then the mark leaves, and only then the page comes: never one over the other */
#opening.near{opacity:.999}
#opening.gone{opacity:0;pointer-events:none;transition:opacity .28s ease .13s}
#opening.gone>*{opacity:0;transition:opacity .14s ease}
#opening svg{display:block;width:84px;height:84px;color:var(--logo)}
/* The light moves without the page's help, so it goes on while the page is busy starting */
#opening .mark{position:relative;display:block;width:84px;height:84px}
#opening .light{position:absolute;inset:0;overflow:hidden;-webkit-mask:${WAYS} center/100% no-repeat;mask:${WAYS} center/100% no-repeat}
#opening .light::after{content:'';position:absolute;inset:0 auto 0 0;width:22px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.7),transparent);transform:translateX(-24px);animation:openingLight 2.4s cubic-bezier(.45,.05,.4,1) infinite;will-change:transform}
@keyframes openingLight{45%,100%{transform:translateX(88px)}}
#opening b{display:block;margin:12px 0 0;font-size:30px;font-weight:700;line-height:1.2}
#opening p{margin:7px 0 0;font:italic 400 15px/1.4 Georgia,"Times New Roman",serif;opacity:.8}
@media (max-width:420px){#opening{padding:12px}#opening p{font-size:clamp(11.5px,4vw,15px);white-space:nowrap}}
#opening button{justify-self:center;margin:18px 0 0;padding:9px 20px;border:0;border-radius:999px;background:var(--ink);color:var(--paper);font:inherit;font-weight:700;cursor:pointer}
@media (prefers-reduced-motion:reduce){#opening,#opening *,#opening::before{transition:none!important}#opening .light{display:none}}
`;

const MARK = `<span class="mark">${strandsSvg(false)}<span class="light"></span></span>`;

const FIRST_JS = String.raw`(function () {
  var opening = document.getElementById('opening');
  var style = '';
  try { style = localStorage.getItem('council_shown') || localStorage.getItem('council_style') || ''; } catch (e) {}
  if (/^[a-z]+$/.test(style)) opening.dataset.style = style;
  var look = getComputedStyle(opening);
  // The sky comes as a whole, never in pieces or all at once a moment later
  var sky = (look.getPropertyValue('--sky').match(/url\(["']?([^"')]+)/) || [])[1], ready = Promise.resolve();
  if (sky) {
    var picture = new Image();
    picture.src = sky;
    ready = picture.decode().then(function () { opening.classList.add('sky'); }, function () {});
  }
  document.querySelector('meta[name="theme-color"]').content = look.getPropertyValue('--paper').trim();
  var asked = (location.search.match(/[?&](full|unseen)\b/) || [])[1];
  if (!asked) return;
  history.replaceState(null, '', location.pathname);
  if (asked === 'unseen') {
    // The shortcut keeps the window beside the screen, at its full size. It brings it in once this is painted.
    var wait = function (ms) { return new Promise(function (done) { setTimeout(done, ms); }); };
    var whole = new Promise(function (done) {
      var look = function () { if (outerWidth >= screen.availWidth) done(); };
      addEventListener('resize', look);
      look();
    });
    opening.classList.add('at-once');
    Promise.race([Promise.all([ready, whole]), wait(800)]).then(function () {
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        document.title = 'Council\u200b';
        var up = new Promise(function (done) { addEventListener('resize', done, { once: true }); });
        Promise.race([up, wait(500)]).then(function () { opening.classList.remove('at-once'); });
        setTimeout(function () { if (document.title === 'Council\u200b') document.title = 'Council'; }, 2500);
      }); });
    });
    return;
  }
  // Without that, Chrome opens the window at its last size, so it is set before anything is drawn.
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
  ]).then(drawn).then(function () { opening.classList.add('near'); }).then(drawn).then(drawn).then(function () {
    opening.classList.add('gone');
    setTimeout(function () { opening.remove(); }, 440);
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
  opening.querySelectorAll('.light').forEach(function (light) { light.remove(); });
  opening.querySelector('p').textContent = 'Council could not open this page.';
  var again = document.createElement('button');
  again.textContent = 'Try again';
  again.onclick = function () { location.reload(); };
  opening.append(again);
})();</script></body></html>`;
