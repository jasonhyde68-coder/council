/**
 * The five space styles: Orbit by night and by day, Aurora, Saturn and Eclipse. The table gets a metal rim and hangs in the sky.
 *
 * Their colors are in styles.mjs with the others. Here is what goes beyond colors, and each style only fills in its own materials:
 * - the picture behind the page (src/pictures). It never moves and shows only behind the table; pages with something to read stay plain;
 * - the glass bars above and below;
 * - the metal rim with a groove. It catches the color of every orb ('--orb-shine-on', set by placeOrbs);
 * - the surface in the middle, also when the question box is dimmed or not there, and one strong color for the main button.
 *
 * '@@' stands for any of the five, '@L' for the light ones. String.raw: no backticks or dollar-braces.
 */
const RULES = String.raw`
/* ---- The space styles: the picture, and what is written on it ---- */
@@{background:radial-gradient(ellipse 64% 68% at 50% 47%,var(--haze),transparent),var(--sky) var(--sky-at)/cover no-repeat,var(--paper)}
@@:not(:has(#viewStart.orbs:not(.hidden))) main.workspace{background:var(--veil)}
@@ header.topbar{border:0 solid var(--glass-line);border-width:0 0 1px;background:var(--glass)}
@@ .footer{border:0 solid var(--glass-line);border-width:1px 0 0;background:var(--glass)}
@media (min-width:900px) and (min-height:760px){
@@ header.topbar{margin:8px 10px 0;border-width:1px;border-radius:14px}
@@ .footer{margin:0 10px 8px;border-width:1px;border-radius:12px}
@@ aside.rail{margin:8px 0 8px 10px;border:1px solid var(--glass-line);border-radius:14px}
}
@@ header.topbar :is(.segmented,select,#railToggleBtn){border-color:var(--glass-line);background-color:color-mix(in srgb,var(--card) 62%,transparent)}
@@ .top-right .segmented .active{background:var(--chosen);color:var(--on-chosen)}
@@ #councilTableStage .ask-modes{border-color:var(--glass-line);background:var(--glass)}
@@ #councilTableStage .ask-modes .btn[aria-pressed="true"]{border-color:transparent;background:var(--chosen-soft);color:var(--on-chosen)}
@@ #appPill{border:1px solid var(--glass-line);background:none;color:var(--ink)}
@@ header.topbar .rail-brand svg{color:var(--logo)}
@@ #viewStart.orbs :is(.orb-words,#orbsBench,#estMeta){text-shadow:0 0 2px var(--word-back),0 0 5px var(--word-back),0 0 12px var(--word-back)}

@@ #viewStart.orbs :is(#orbsBench,#estMeta):not(:empty,.hidden){width:max-content;max-width:100%;padding:2px 12px;border-radius:var(--r-pill);background:var(--glass)}

/* The metal rim: two bands with a groove between them, lit by the orbs that sit on it */
@@ #viewStart.orbs .table-center-surface{border-color:var(--metal-edge);background:var(--orb-shine-on,none),linear-gradient(98deg,transparent 7%,var(--metal-light) 12%,transparent 18% 27%,var(--metal-light) 31%,transparent 37% 42%,var(--metal-soft) 47%,transparent 53% 60%,var(--metal-light) 65%,transparent 71% 80%,var(--metal-light) 86%,transparent 92%),linear-gradient(180deg,var(--metal));box-shadow:var(--metal-depth)}
@@ #viewStart.orbs #councilTableStage[data-count] .table-center-surface::before{content:'';position:absolute;inset:13px;border:1.5px solid var(--metal-groove);border-radius:clamp(105px,calc(18vh - 13px),157px);box-shadow:0 0 0 1.5px var(--metal-cut),inset 0 0 0 1.5px var(--metal-cut),inset 0 3px 9px var(--metal-cut);pointer-events:none}
@@ #viewStart.orbs #councilTableStage[data-count] .table-center-surface::after{content:'';position:absolute;display:block;inset:calc(var(--orb)*.55) calc(var(--orb)*.62);border:1px solid var(--box-edge);border-radius:clamp(86px,14vh,138px);background:var(--box);box-shadow:0 0 0 1.5px var(--metal-cut),inset 0 0 36px var(--box-light);pointer-events:none}
@@ #viewStart.orbs.orb-3 #councilTableStage[data-count] .table-center-surface::after{top:22px;bottom:22px}
@@.picking #viewStart.orbs #councilTableStage[data-count] .table-center-surface::after{inset:22px 24px 13px;border-radius:40px}
@@.picking #viewStart.orbs #councilTableStage[data-count] .table-center-surface::before{border-radius:47px}
@@ #viewStart.orbs #viewPick{position:relative;z-index:1}
@@ #viewStart.orbs #councilTableStage[data-count] .table-center-surface:has(#tablePlaybackCard:not(.hidden))::before{border-radius:31px}
@@ #viewStart.orbs #councilTableStage[data-count] .table-center-surface:has(#tablePlaybackCard:not(.hidden))::after{inset:24px;border-radius:26px}
@@ #viewStart.orbs #composerCard:not(.hidden){border-color:var(--box-edge);background:var(--box);box-shadow:0 0 0 1.5px var(--metal-cut),inset 0 0 36px var(--box-light)}
@@ #viewStart.orbs #composerCard::before{content:none}
@@ #viewStart.orbs .on-rim .table-chair.vacant{border-color:color-mix(in srgb,var(--ink) 80%,transparent);background:color-mix(in srgb,var(--paper) 74%,transparent)}
@L #viewStart.orbs .on-rim .table-chair.vacant{background:color-mix(in srgb,var(--card) 90%,transparent)}

/* The Lead's button is the light one, Council's has the style's strong color */
@@ .ask-pair #copyPrompt:not(:disabled){border:1.5px solid var(--main-edge);background:var(--main);color:var(--on-main);box-shadow:0 2px 10px rgb(0 0 0 / .28)}
@@ .ask-pair #askLeadBtn.primary:not(:disabled){border-color:var(--main-edge);background:var(--chosen-soft);color:var(--on-chosen)}
@@ .ask-pair .btn:not(:disabled):hover{filter:brightness(1.08)}
@@ #viewStart.orbs .on-rim .chair-model{color:var(--ink);font-weight:500}
@L .fuel-row:not(.low,.warn) .chair-fuel-fill{background:#12874a}

/* The Lead on one line: LEAD Claude */
@@ #viewStart.orbs:not(.snug) [data-side="lead"] .orb-who{grid-template-columns:auto auto;gap:1px 7px;max-width:290px}
@@ #viewStart.orbs:not(.snug) [data-side="lead"] .orb-who .chair-name{grid-area:1/2}
@@ #viewStart.orbs:not(.snug) [data-side="lead"] .orb-who .chair-crown{grid-area:1/1;padding:0;border:0;background:none;color:var(--lead-word);font-size:16px;line-height:1.2}
@@ #viewStart.orbs:not(.snug) [data-side="lead"] .orb-who .chair-status{grid-area:auto/1/auto/-1}
`;

const DARK_DEPTH = '0 30px 60px -16px rgb(0 0 0 / .85),0 0 0 1px rgb(0 0 0 / .7),inset 0 1.5px 2px rgb(255 255 255 / .34),inset 0 -2px 4px rgb(0 0 0 / .5)';
const LIGHT_DEPTH = '0 26px 50px -18px rgb(40 30 80 / .5),0 0 0 1px rgb(60 50 90 / .3),inset 0 1.5px 2px rgb(255 255 255 / .9),inset 0 -2px 4px rgb(60 50 90 / .3)';

/** What each style is made of. 'metal' runs from the top of the rim to the bottom, 'metal-light' is where light falls on it. */
const MATERIALS = {
  orbit: {
    'sky-at': '70% bottom', haze: 'rgb(4 9 22 / .45)', veil: 'rgb(5 10 24 / .86)', glass: 'rgb(12 21 42 / .74)', 'glass-line': 'rgb(150 172 214 / .4)', 'word-back': 'rgb(3 7 18 / .92)',
    chosen: 'linear-gradient(180deg,#f9e3ae,#dfb159)', 'chosen-soft': 'linear-gradient(180deg,#fbf4e4,#e6d8ba)', 'on-chosen': '#1d1403', logo: '#f0a24a', 'lead-word': '#f7d27c',
    metal: '#4b566b,#2c3547 14%,#1c2333 30%,#3a4458 46%,#1a2130 60%,#262e40 82%,#3d475b',
    'metal-light': 'rgb(214 224 243 / .5)', 'metal-soft': 'rgb(214 224 243 / .26)',
    'metal-edge': 'rgb(206 219 243 / .8)', 'metal-groove': 'rgb(196 211 238 / .55)', 'metal-cut': 'rgb(3 6 14 / .72)', 'metal-depth': DARK_DEPTH,
    box: 'linear-gradient(180deg,#060c1c,#0a1530 70%,#0b1838)', 'box-edge': 'rgb(160 192 246 / .66)', 'box-light': 'rgb(64 116 214 / .17)',
    main: 'linear-gradient(180deg,#6b4d16,#3b2908)', 'on-main': '#fff4d8', 'main-edge': '#f3cd77',
  },
  orbitday: {
    'sky-at': '70% bottom', haze: 'rgb(210 227 252 / .6)', veil: 'rgb(214 228 249 / .92)', glass: 'rgb(233 241 254 / .8)', 'glass-line': 'rgb(255 255 255 / .9)', 'word-back': 'rgb(226 238 255 / .95)',
    chosen: 'linear-gradient(180deg,#f9e3ae,#dfb159)', 'chosen-soft': 'linear-gradient(180deg,#fdf6e6,#ecdcb8)', 'on-chosen': '#1d1403', logo: '#d98a1e', 'lead-word': '#0b1546',
    metal: '#eef3fa,#c3cee0 14%,#a3b1c9 30%,#e3e9f3 46%,#9facc5 60%,#bfcadc 82%,#e4eaf4',
    'metal-light': 'rgb(255 255 255 / .92)', 'metal-soft': 'rgb(255 255 255 / .5)',
    'metal-edge': 'rgb(255 255 255 / .95)', 'metal-groove': 'rgb(255 255 255 / .95)', 'metal-cut': 'rgb(74 92 134 / .42)', 'metal-depth': LIGHT_DEPTH,
    box: 'linear-gradient(180deg,#f3f8ff,#fdfeff 45%,#eaf2ff)', 'box-edge': 'rgb(255 255 255 / .95)', 'box-light': 'rgb(120 160 226 / .22)',
    main: 'linear-gradient(180deg,#f9e3ae,#dfb159)', 'on-main': '#1d1403', 'main-edge': '#b98a2f',
  },
  aurora: {
    'sky-at': 'center bottom', haze: 'rgb(3 18 24 / .4)', veil: 'rgb(3 20 26 / .88)', glass: 'rgb(7 34 41 / .74)', 'glass-line': 'rgb(142 214 196 / .42)', 'word-back': 'rgb(2 16 20 / .92)',
    chosen: 'linear-gradient(180deg,#d6ffe2,#8ff0b0)', 'chosen-soft': 'linear-gradient(180deg,#d6ffe2,#8ff0b0)', 'on-chosen': '#04231a', logo: '#f0a24a', 'lead-word': '#f8e37e',
    metal: '#5c726b,#344542 14%,#1d2928 30%,#4b605b 46%,#1b2625 60%,#2b3a38 82%,#4c625c',
    'metal-light': 'rgb(206 246 228 / .5)', 'metal-soft': 'rgb(140 240 200 / .3)',
    'metal-edge': 'rgb(146 246 206 / .85)', 'metal-groove': 'rgb(150 232 202 / .6)', 'metal-cut': 'rgb(1 12 12 / .7)', 'metal-depth': DARK_DEPTH + ',0 0 22px rgb(70 220 160 / .2)',
    box: 'linear-gradient(160deg,#143a3e,#1a4448 55%,#12363a)', 'box-edge': 'rgb(146 246 206 / .75)', 'box-light': 'rgb(120 230 200 / .1)',
    main: 'linear-gradient(180deg,#c9ffd9,#6fe79b)', 'on-main': '#04231a', 'main-edge': '#d8ffe5',
  },
  saturn: {
    'sky-at': '70% bottom', haze: 'rgb(243 226 247 / .55)', veil: 'rgb(238 224 246 / .92)', glass: 'rgb(250 239 252 / .78)', 'glass-line': 'rgb(255 255 255 / .9)', 'word-back': 'rgb(247 233 250 / .95)',
    chosen: 'linear-gradient(180deg,#fdebc8,#eec48b)', 'chosen-soft': 'linear-gradient(180deg,#fdf0dc,#f1d3ab)', 'on-chosen': '#2b0833', logo: '#d98a1e', 'lead-word': '#2b0833',
    metal: '#f2d3c5,#d8a898 14%,#ba8879 30%,#ecc9b9 46%,#b78475 60%,#cf9f8f 82%,#eac6b6',
    'metal-light': 'rgb(255 247 240 / .85)', 'metal-soft': 'rgb(255 240 230 / .5)',
    'metal-edge': 'rgb(255 247 240 / .95)', 'metal-groove': 'rgb(255 243 234 / .95)', 'metal-cut': 'rgb(132 76 70 / .42)', 'metal-depth': LIGHT_DEPTH,
    box: 'linear-gradient(180deg,#fbf4fc,#fffdff 45%,#f8edfa)', 'box-edge': 'rgb(255 255 255 / .95)', 'box-light': 'rgb(206 150 214 / .2)',
    main: 'linear-gradient(180deg,#6d1a5f,#3c0834)', 'on-main': '#fff3fa', 'main-edge': '#c98ba0',
  },
  eclipse: {
    'sky-at': 'right 70%', haze: 'rgb(8 6 4 / .3)', veil: 'rgb(10 7 5 / .9)', glass: 'rgb(24 18 13 / .78)', 'glass-line': 'rgb(200 158 116 / .42)', 'word-back': 'rgb(6 4 3 / .92)',
    chosen: 'linear-gradient(180deg,#ffd48f,#f0a03a)', 'chosen-soft': 'linear-gradient(180deg,#ffe7c8,#eebd84)', 'on-chosen': '#1f0f00', logo: '#f5a13c', 'lead-word': '#f9cb73',
    metal: '#a46d45,#6b432a 14%,#3e2718 30%,#83553a 46%,#382214 60%,#5a3823 82%,#8f5e3c',
    'metal-light': 'rgb(255 214 172 / .62)', 'metal-soft': 'rgb(255 200 150 / .3)',
    'metal-edge': 'rgb(255 206 160 / .85)', 'metal-groove': 'rgb(255 208 164 / .55)', 'metal-cut': 'rgb(10 5 2 / .7)', 'metal-depth': DARK_DEPTH,
    box: 'linear-gradient(100deg,#1b1b1d,#252527 30%,#1e1e20 55%,#2b2b2d 78%,#1c1c1e)', 'box-edge': 'rgb(224 206 188 / .7)', 'box-light': 'rgb(255 255 255 / .03)',
    main: 'linear-gradient(180deg,#8a5212,#4a2905)', 'on-main': '#fff2dc', 'main-edge': '#ffbc5e',
  },
};
const LIGHT = ['orbitday', 'saturn'];

export const SPACE_STYLES = Object.keys(MATERIALS);
/** The addresses of their pictures, which the app serves from src/pictures. */
export const SPACE_PICTURES = SPACE_STYLES.map((id) => `/space-${id}.webp`);
/** The sky alone, for the opening screen. Nothing for a style without one. */
export function skyOf(id) {
  if (!MATERIALS[id]) return {};
  const { logo, haze, 'sky-at': at, 'word-back': back } = MATERIALS[id];
  return { sky: `url(/space-${id}.webp)`, 'sky-at': at, haze, 'word-back': back, logo };
}
const styles = (ids) => `.one-screen:is(${ids.map((id) => `[data-style="${id}"]`).join(',')})`;

/** The rules for the space styles, and a small picture of each on its button in Settings. */
export function spaceCss() {
  const own = SPACE_STYLES.map((id) => {
    const sky = `url(/space-${id}.webp)`;
    return `${styles([id])}{${Object.entries({ sky, ...MATERIALS[id] }).map(([k, v]) => `--${k}:${v}`).join(';')}}
.one-screen .style-pick[data-style-id="${id}"] .style-colors{background:${sky} center/cover}`;
  });
  return [...own, RULES.replaceAll('@@', styles(SPACE_STYLES)).replaceAll('@L', styles(LIGHT))].join('\n');
}
