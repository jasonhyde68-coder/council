import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Direct links to the published installers. Empty until they are published, so the button never leads nowhere. */
export const PUBLISHED = { win32: '', darwin: '', linux: '' };

const INSTALLER = { win32: /setup.*\.exe$/i, darwin: /\.dmg$/i, linux: /\.appimage$/i };
const BUILT_HERE = fileURLToPath(new URL('../desktop/dist', import.meta.url));

/** The newest installer in a folder that runs on this kind of computer. */
export function newestInstaller(dir, platform = process.platform) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch { /* nothing was built here */ }
  return names.filter((name) => INSTALLER[platform]?.test(name))
    .map((name) => ({ file: path.join(dir, name), at: fs.statSync(path.join(dir, name)).mtimeMs }))
    .sort((a, b) => b.at - a.at)[0]?.file || '';
}

/** On Windows the installer always leaves a Start menu entry, also when someone picked another folder for the app. */
export function appInstalled({ platform = process.platform, env = process.env, home = os.homedir() } = {}) {
  const places = {
    win32: [env.APPDATA, env.PROGRAMDATA].filter(Boolean).map((base) => path.join(base, 'Microsoft/Windows/Start Menu/Programs/Council.lnk')),
    darwin: ['/Applications/Council.app', path.join(home, 'Applications/Council.app')],
  };
  return (places[platform] || []).some((place) => fs.existsSync(place));
}

/** The desktop app for someone who does not have it yet: a link, or a file on this computer. Otherwise null. */
export function appToOffer({ platform = process.platform, env = process.env, home, published = PUBLISHED, inside = Boolean(process.versions.electron) } = {}) {
  if (inside || appInstalled({ platform, env, home })) return null;
  if (published[platform]) return { link: published[platform] };
  const file = newestInstaller(env.COUNCIL_APP_DIR || BUILT_HERE, platform);
  return file ? { link: '/download/app', file } : null;
}
