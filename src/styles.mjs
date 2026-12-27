/**
 * The color styles people can pick in Settings. Each is built from one small set of colors that belong together:
 * the page, the left menu beside it, and one strong color for buttons and highlights.
 * `base` says which of the two drawn themes (dark or light) the rest of the page follows.
 */
const PLAIN = [
  { id: 'dark', name: 'Dark', base: 'dark', colors: ['#003740', '#fe6700'] },
  { id: 'light', name: 'Light', base: 'light', colors: ['#f3fafc', '#003740', '#fe6700'] },
];
/** The five with a picture behind the table. What they are made of is in space-look.mjs. */
const SPACE = [
  {
    id: 'orbit', name: 'Orbit night', base: 'dark', colors: ['#050a18', '#3b5bb5', '#f0c25a'],
    page: {
      paper: '#050a18', side: '#0b1428', card: '#0f1a33', line: '#3a4a6b', ink: '#f4f7ff', muted: '#b9c5dd',
      blaze: '#f0c25a', 'blaze-hover': '#ffd98a', 'on-blaze': '#1d1403', accent: '#f5cf7a', glow: '240 194 90',
      green: '#6fe39a', rose: '#ff9f9f', amber: '#ffd166', gemini: '#cdbfff',
    },
    menu: {
      side: '#0b1428', card: '#13203c', line: '#3a4a6b', ink: '#f4f7ff', muted: '#b9c5dd',
      blaze: '#f0c25a', 'blaze-hover': '#ffd98a', 'on-blaze': '#1d1403', accent: '#f5cf7a', glow: '240 194 90', green: '#6fe39a', rose: '#ff9f9f',
    },
  },
  {
    id: 'orbitday', name: 'Orbit day', base: 'light', colors: ['#7fa9e6', '#f4f8ff', '#e0b25c'],
    page: {
      paper: '#b4cff5', side: '#dbe7fa', card: '#f5f9ff', line: '#8fa9d4', ink: '#0b1546', muted: '#2a3766',
      blaze: '#dfb159', 'blaze-hover': '#eec473', 'on-blaze': '#1d1403', accent: '#1f3285', glow: '223 177 89',
      green: '#07502f', rose: '#8a0f2c', amber: '#5e3600', gemini: '#432892',
    },
    menu: {
      side: '#dbe7fa', card: '#f5f9ff', line: '#8fa9d4', ink: '#0b1546', muted: '#2a3766',
      blaze: '#dfb159', 'blaze-hover': '#eec473', 'on-blaze': '#1d1403', accent: '#1f3285', glow: '223 177 89', green: '#07502f', rose: '#8a0f2c',
    },
  },
  {
    id: 'aurora', name: 'Aurora', base: 'dark', colors: ['#03161b', '#1f8a68', '#7ff0a8'],
    page: {
      paper: '#03161b', side: '#07222a', card: '#0d2f36', line: '#336468', ink: '#f2fffb', muted: '#b3d0cd',
      blaze: '#7ff0a8', 'blaze-hover': '#a5f7c2', 'on-blaze': '#03211a', accent: '#8cf5b8', glow: '127 240 168',
      green: '#6ff0a0', rose: '#ffa3a3', amber: '#ffd76a', gemini: '#cfbfff',
    },
    menu: {
      side: '#07222a', card: '#0d2f36', line: '#336468', ink: '#f2fffb', muted: '#b3d0cd',
      blaze: '#7ff0a8', 'blaze-hover': '#a5f7c2', 'on-blaze': '#03211a', accent: '#8cf5b8', glow: '127 240 168', green: '#6ff0a0', rose: '#ffa3a3',
    },
  },
  {
    id: 'saturn', name: 'Saturn', base: 'light', colors: ['#d9c2ea', '#dba794', '#560f4b'],
    page: {
      paper: '#d9c2ea', side: '#eadbf3', card: '#fcf6fd', line: '#b795c4', ink: '#2b0833', muted: '#4c2a55',
      blaze: '#560f4b', 'blaze-hover': '#701a62', 'on-blaze': '#fff1f8', accent: '#5a1250', glow: '150 60 130',
      green: '#07482b', rose: '#820b2c', amber: '#5c3200', gemini: '#43208a',
    },
    menu: {
      side: '#eadbf3', card: '#fcf6fd', line: '#b795c4', ink: '#2b0833', muted: '#4c2a55',
      blaze: '#560f4b', 'blaze-hover': '#701a62', 'on-blaze': '#fff1f8', accent: '#5a1250', glow: '150 60 130', green: '#07482b', rose: '#820b2c',
    },
  },
  {
    id: 'eclipse', name: 'Eclipse', base: 'dark', colors: ['#0a0705', '#8a5b39', '#f5a83c'],
    page: {
      paper: '#0a0705', side: '#16100b', card: '#211914', line: '#5c4735', ink: '#fff8ef', muted: '#d3c1ae',
      blaze: '#f5a83c', 'blaze-hover': '#ffc06b', 'on-blaze': '#1f0f00', accent: '#ffbf6e', glow: '245 168 60',
      green: '#74e07e', rose: '#ff9d8c', amber: '#ffd45e', gemini: '#cdbcff',
    },
    menu: {
      side: '#16100b', card: '#211914', line: '#5c4735', ink: '#fff8ef', muted: '#d3c1ae',
      blaze: '#f5a83c', 'blaze-hover': '#ffc06b', 'on-blaze': '#1f0f00', accent: '#ffbf6e', glow: '245 168 60', green: '#74e07e', rose: '#ff9d8c',
    },
  },
];
const SETS = [
  {
    id: 'apricot', name: 'Apricot', base: 'light', colors: ['#ffbd78', '#0b4b4b'],
    page: {
      paper: '#ffbd78', side: '#ffd6a8', card: '#fff6ea', line: '#e09a55', ink: '#062f2f', muted: '#33453f',
      blaze: '#0b4b4b', 'blaze-hover': '#10605f', 'on-blaze': '#ffe9d0', accent: '#7d2a00', glow: '11 75 75',
      green: '#0a5142', rose: '#8f1730', amber: '#6b3a00', gemini: '#3b3f9b',
    },
    menu: {
      side: '#0b4b4b', card: '#125a59', line: '#2f7370', ink: '#fff1df', muted: '#c9ded6',
      blaze: '#ffbd78', 'blaze-hover': '#ffd3a3', 'on-blaze': '#062f2f', accent: '#ffd0a0', glow: '255 189 120', green: '#a5efd0', rose: '#ffd2d0',
    },
  },
  {
    id: 'santorini', name: 'Santorini', base: 'light', colors: ['#f7eee3', '#1a6a9f', '#2d1962'],
    page: {
      paper: '#f7eee3', side: '#ebdfce', card: '#fffaf3', line: '#d6c3ab', ink: '#2d1962', muted: '#584b78',
      blaze: '#1a6a9f', 'blaze-hover': '#14527c', 'on-blaze': '#ffffff', accent: '#155a88', glow: '26 106 159',
      green: '#0b5f4c', rose: '#a3213a', amber: '#7a4300', gemini: '#5a35a8',
    },
    menu: {
      side: '#1a6a9f', card: '#155a88', line: '#4b8db9', ink: '#ffffff', muted: '#e6eff6',
      blaze: '#f7eee3', 'blaze-hover': '#ffffff', 'on-blaze': '#2d1962', accent: '#ffe6c4', glow: '16 44 92', green: '#dcffee', rose: '#fff0f1',
    },
  },
  {
    id: 'twilight', name: 'Twilight', base: 'light', colors: ['#51a5a4', '#531745'],
    page: {
      paper: '#51a5a4', side: '#8cc7c5', card: '#f2fbfa', line: '#3a8785', ink: '#2a0a22', muted: '#3a112f',
      blaze: '#531745', 'blaze-hover': '#6d2360', 'on-blaze': '#e9fbfa', accent: '#3d0c32', glow: '83 23 69',
      green: '#04281f', rose: '#4a0412', amber: '#3d2000', gemini: '#251d63',
    },
    menu: {
      side: '#531745', card: '#672256', line: '#8a4a7b', ink: '#fdf2fa', muted: '#e3cbdd',
      blaze: '#51a5a4', 'blaze-hover': '#7cc9c7', 'on-blaze': '#2a0a22', accent: '#8ad6d4', glow: '81 165 164', green: '#9af0c8', rose: '#ffbfca',
    },
  },
  {
    id: 'blackberry', name: 'Blackberry', base: 'light', colors: ['#8fa6c1', '#43182f'],
    page: {
      paper: '#8fa6c1', side: '#b9c8da', card: '#f4f7fb', line: '#6f88a5', ink: '#2b0d1d', muted: '#40213a',
      blaze: '#43182f', 'blaze-hover': '#5f2444', 'on-blaze': '#eaf1f9', accent: '#4f1233', glow: '67 24 47',
      green: '#063326', rose: '#5c0818', amber: '#4f2c00', gemini: '#2d2470',
    },
    menu: {
      side: '#43182f', card: '#572540', line: '#7d4a66', ink: '#f4f7fb', muted: '#d3dce8',
      blaze: '#8fa6c1', 'blaze-hover': '#b3c4d8', 'on-blaze': '#2b0d1d', accent: '#b3c8e0', glow: '143 166 193', green: '#9af0c8', rose: '#ffbfca',
    },
  },
  {
    id: 'lacquer', name: 'Lacquer', base: 'dark', colors: ['#ad2b10', '#eaa34b', '#0e0702'],
    page: {
      paper: '#0e0702', side: '#080301', card: '#22110a', line: '#573018', ink: '#fdf0e0', muted: '#d3bba2',
      blaze: '#eaa34b', 'blaze-hover': '#f6c480', 'on-blaze': '#1c0d04', accent: '#eaa34b', glow: '234 163 75', tint: '#f6c480',
      green: '#86dcab', rose: '#ff9d94', amber: '#ffd166', gemini: '#c5bcff',
    },
    menu: {
      side: '#ad2b10', card: '#8c200a', line: '#cf5a3c', ink: '#fff8ef', muted: '#fbe3cb',
      blaze: '#eaa34b', 'blaze-hover': '#f6c480', 'on-blaze': '#1c0d04', accent: '#ffe0b0', glow: '234 163 75', green: '#d2ffdf', rose: '#ffe4df',
    },
  },
  {
    id: 'spa', name: 'Spa day', base: 'light', colors: ['#ead7d5', '#b3a1c6', '#205a61'],
    page: {
      paper: '#ead7d5', side: '#dfcad3', card: '#fdf6f5', line: '#cbb0b6', ink: '#12363b', muted: '#3e4c57',
      blaze: '#205a61', 'blaze-hover': '#2a717a', 'on-blaze': '#fdf3f1', accent: '#194a51', glow: '32 90 97',
      green: '#0b5545', rose: '#8c1c33', amber: '#6e3f00', gemini: '#4f3a86',
    },
    menu: {
      side: '#b3a1c6', card: '#cfc2dd', line: '#9682ae', ink: '#0d2c31', muted: '#24343f',
      blaze: '#205a61', 'blaze-hover': '#2a717a', 'on-blaze': '#fdf3f1', accent: '#0e3439', glow: '32 90 97', green: '#073a2e', rose: '#5e0e25',
    },
  },
];

export const STYLES = [...SPACE, ...PLAIN, ...SETS];

function colorsOf(t) {
  const all = {
    ...t, fg: t.ink, tint: t.tint || t.accent, paper: t.paper || t.side, panel: t.card, amber: t.amber || t.accent, 'seat-claude': t.accent, 'seat-codex': t.green, 'seat-gemini': t.gemini || t.accent,
    soft: `rgb(${t.glow} / .12)`, 'green-soft': `color-mix(in srgb, ${t.green} 8%, transparent)`, 'rose-soft': `color-mix(in srgb, ${t.rose} 8%, transparent)`,
    'grid-dot': `color-mix(in srgb, ${t.ink} 7%, transparent)`,
  };
  delete all.gemini;
  return Object.entries(all).map(([k, v]) => `--${k}:${v}`).join(';');
}

/** The rules for every set. The two plain styles are the page's own light and dark theme. */
/** The page's main colors in every style, for the opening screen. Dark is what it starts from. */
export function pageColors() {
  return [{ id: 'light', paper: '#f3fafc', ink: '#002934', accent: '#a92e00' }, ...[...SPACE, ...SETS].map(({ id, page }) => ({ id, ...page }))];
}

export function styleCss() {
  return [...SPACE, ...SETS].map(({ id, page, menu }) => `.one-screen[data-style="${id}"]{${colorsOf(page)}}
.one-screen[data-style="${id}"] :is(aside.rail,.footer,[aria-controls="rail"][aria-expanded="true"]){${colorsOf(menu)}}`).join('\n');
}

/** One button per style: its colors side by side, with its name below. */
export function styleButtons() {
  return STYLES.map(({ id, name, base, colors }) => `<button type="button" class="style-pick" aria-pressed="${id === 'dark'}" data-style-id="${id}" data-base="${base}">`
    + `<span class="style-colors" aria-hidden="true">${colors.map((c) => `<i style="background:${c}"></i>`).join('')}</span><span>${name}</span></button>`).join('');
}
