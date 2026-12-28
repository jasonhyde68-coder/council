/**
 * Where a folder is that someone dropped on Council. A browser gives a page the name of a dropped folder and what is in it,
 * never its address. This looks for it in the places where people keep things, by names only: no file is opened. What it
 * finds is only where the folder window opens. The person still says yes there, so this lets nobody into a folder.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SKIP_RE = /^(?:\.|node_modules$|dist$|build$|coverage$|vendor$|__pycache__$|venv$|appdata$|\$)/i;
const plain = (name) => typeof name === 'string' && name.length > 0 && name.length < 256 && !/[\\/:*?"<>|\x00-\x1f]/.test(name) && !/^\.+$/.test(name);

/** The address of the one folder that has this name and these things in it, or '' when there is none, or more than one. */
export async function findDropped(near, { known = [], home = os.homedir(), giveUpMs = 900, maxDeep = 3 } = {}) {
  if (!plain(near?.name) || !Array.isArray(near.inside)) return '';
  const inside = near.inside.filter(plain).slice(0, 60);
  const wanted = near.name.toLowerCase();
  const until = Date.now() + giveUpMs;
  const list = (dir) => fs.promises.readdir(dir, { withFileTypes: true }).catch(() => []);
  const cloud = (await list(home)).filter((e) => e.isDirectory() && /^onedrive/i.test(e.name)).map((e) => path.join(home, e.name));
  const usual = [home, ...cloud].flatMap((at) => ['Desktop', 'Documents', 'Downloads'].map((name) => path.join(at, name)));
  const seen = new Set();
  const found = [];
  let level = [...known.map((folder) => path.dirname(folder)), ...usual, home, ...cloud];
  for (let deep = 0; level.length && deep < maxDeep; deep++) {
    const next = [];
    for (const dir of level) {
      const key = path.resolve(dir).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      if (Date.now() > until) return found.length === 1 ? found[0] : '';
      for (const e of await list(dir)) {
        if (!e.isDirectory()) continue;
        const at = path.join(dir, e.name);
        if (e.name.toLowerCase() === wanted && !found.some((f) => f.toLowerCase() === at.toLowerCase())) {
          const has = new Set((await list(at)).map((x) => x.name));
          if (inside.every((name) => has.has(name))) found.push(at);
        }
        if (!SKIP_RE.test(e.name)) next.push(at);
      }
    }
    level = next;
  }
  return found.length === 1 ? found[0] : '';
}
