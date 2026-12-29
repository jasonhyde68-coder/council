import path from 'node:path';
import { execFile, spawn } from 'node:child_process';

const CLI = path.join(import.meta.dirname, 'cli.mjs');
/** Where Council may be open already: its page in the browser, or the desktop app. */
const PLACES = [4173, 4177];
const SPARE = 4183;

/** On Windows a bare & ends the command, and everything after it in the address would get lost. */
export const startsBrowser = (url, system = process.platform) => (system === 'win32' ? ['cmd.exe', ['/c', 'start', '', url.replaceAll('&', '^&')]] : [system === 'darwin' ? 'open' : 'xdg-open', [url]]);

export function openBrowserUrl(url) {
  try {
    execFile(...startsBrowser(url), { windowsHide: true });
  } catch {
    // Non-fatal if browser cannot be opened automatically
  }
}

/** Another program can have the same port, so it has to say itself that it is Council. The page would say so too, but it takes seconds to make. */
async function isCouncil(port) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/manifest.webmanifest`, { signal: AbortSignal.timeout(4000) });
    return (await res.json())?.short_name === 'Council';
  } catch {
    return false;
  }
}

/** Runs on after the AI app that asked for it closes. The marks of that app stay behind, so members do not think they run inside it. */
function startCouncil(port) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^CLAUDE_?CODE/i.test(name)));
  const child = spawn(process.execPath, ['--no-warnings', CLI, 'ui', '--port', String(port), '--no-open'], { env, detached: true, stdio: 'ignore', windowsHide: true });
  child.on('error', () => {});
  child.unref();
  return child;
}

/** Shows the table in a window of its own: the one that is running, or a new one. */
/** `lead` is the AI app it was called from: Council then opens with that one as the Lead. `run` is an answer to open there. `setup` is for who asked for that already: Council then looks right away who can answer. */
export async function openTable({ lead = '', run = '', setup = false, places = PLACES, spare = SPARE, start = startCouncil, open = openBrowserUrl, waitMs = 12_000 } = {}) {
  const asks = Object.entries({ lead, run, setup: setup ? 1 : '' }).filter(([, value]) => value).map((one) => one.join('=')).join('&');
  const from = asks ? `/?${asks}` : '';
  for (const port of places) {
    if (await isCouncil(port)) {
      open(`http://127.0.0.1:${port}${from}`);
      return { url: `http://127.0.0.1:${port}`, started: false };
    }
  }
  for (const port of [places[0], spare]) {
    let gone = false;
    start(port)?.on?.('exit', () => { gone = true; }); // the port is taken by something else
    for (const end = Date.now() + waitMs; Date.now() < end && !gone;) {
      if (await isCouncil(port)) {
        open(`http://127.0.0.1:${port}${from}`);
        return { url: `http://127.0.0.1:${port}`, started: true };
      }
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw new Error(`Council's page did not open. This opens it from a terminal: node "${CLI.replaceAll('\\', '/')}" ui`);
}
