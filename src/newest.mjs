/**
 * Closing Council's window does not stop Council: it goes on in the background, so that the next window is there at once. After
 * an update that would be the old Council for as long as the computer is on. So whoever opens Council asks the one that is
 * running whether its files have changed since it started. If they have and it has nothing in hand, it makes room for a new one.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = path.dirname(fileURLToPath(import.meta.url));
const wait = (ms) => new Promise((next) => setTimeout(next, ms));

/** Changes as soon as one of Council's own files does. */
export function filesNow(dir = src) {
  return fs.readdirSync(dir).filter((name) => name.endsWith('.mjs')).sort().map((name) => {
    const { mtimeMs, size } = fs.statSync(path.join(dir, name));
    return `${name} ${mtimeMs} ${size}`;
  }).join('\n');
}

const running = (port) => new Promise((done) => {
  const door = net.connect(port, '127.0.0.1', () => { door.destroy(); done(true); }).on('error', () => done(false));
});

/**
 * Asks a running Council to make room if it is an older one. One from before this was possible does not understand, and stays.
 * On a busy computer the answer can take long, and it leaves all the same: whoever stops waiting too soon opens a window onto nothing.
 */
async function askToMakeRoom(port) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/newest`, { method: 'POST', headers: { 'x-council-opening': '1' }, signal: AbortSignal.timeout(12_000) });
    return res.ok && (await res.json()).leaving === true;
  } catch {
    return false;
  }
}

/** Has the newest Council running at this port, as far as that is possible without stopping work. */
export async function bringUp(port, { root = path.join(src, '..'), env = process.env } = {}) {
  let there = await running(port);
  if (there && (await askToMakeRoom(port))) {
    for (const from = Date.now(); there && Date.now() - from < 12_000; there = await running(port)) await wait(25);
  }
  if (there) return;
  spawn(process.execPath, ['--no-warnings', path.join(root, 'src', 'cli.mjs'), 'ui', '--port', String(port), '--no-open'], {
    cwd: root, env, detached: true, stdio: 'ignore', windowsHide: true,
  }).unref();
  for (const from = Date.now(); Date.now() - from < 15_000 && !(await running(port)); ) await wait(40);
}
