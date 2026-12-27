/**
 * Opens Council in a window of its own, and starts it first when it is not running. The desktop shortcut runs this through
 * launch-council-app.vbs. Keep that script down to this one step: a script that asks the network for something and starts
 * hidden PowerShell is taken for a virus, and McAfee removed one that did.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2]) || 4173;
const start = (program, args) => spawn(program, args, { cwd: root, detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
const wait = (ms) => new Promise((next) => setTimeout(next, ms));

const running = () => new Promise((done) => {
  const door = net.connect(port, '127.0.0.1', () => { door.destroy(); done(true); }).on('error', () => done(false));
});

if (!(await running())) {
  spawn(process.execPath, ['--no-warnings', path.join(root, 'src', 'cli.mjs'), 'ui', '--port', String(port), '--no-open'], {
    cwd: root, detached: true, stdio: 'ignore', windowsHide: true,
  }).unref();
  for (const from = Date.now(); Date.now() - from < 15_000 && !(await running()); ) await wait(40);
}

const { ProgramFiles, 'ProgramFiles(x86)': ProgramFiles86, LOCALAPPDATA } = process.env;
const browser = [
  ...[ProgramFiles, ProgramFiles86, LOCALAPPDATA].map((dir) => dir && path.join(dir, 'Google/Chrome/Application/chrome.exe')),
  ...[ProgramFiles86, ProgramFiles].map((dir) => dir && path.join(dir, 'Microsoft/Edge/Application/msedge.exe')),
].find((file) => file && fs.existsSync(file));
const address = `http://127.0.0.1:${port}/`;
if (browser) {
  // A browser that is already running ignores --start-maximized, so the page is asked to take the whole screen too
  const maximizeNew = await lookAtWindows();
  start(browser, [`--app=${address}?full`, '--start-maximized']);
  await maximizeNew?.();
} else start('explorer.exe', [address]);

/**
 * The page gives its window the whole screen, but Windows still draws the edge of a loose window around it. This makes it a
 * maximized one. Only a Council window that was not there before is touched, and only while it is in front. Node can ask
 * Windows this itself since version 26; with an older one the window stays as the page made it.
 */
async function lookAtWindows() {
  let user, dwm;
  const [bool, number, pointer] = ['int32', 'int32', 'pointer'];
  try {
    const { dlopen } = await import('node:ffi');
    user = dlopen('user32.dll', {
      FindWindowExW: { arguments: [pointer, pointer, pointer, pointer], return: pointer },
      GetForegroundWindow: { arguments: [], return: pointer },
      ShowWindow: { arguments: [pointer, number], return: bool },
    }).functions;
    dwm = dlopen('dwmapi.dll', { DwmSetWindowAttribute: { arguments: [pointer, number, pointer, number], return: number } }).functions;
  } catch {
    return null;
  }
  const text = (words) => Buffer.from(words + '\0', 'utf16le');
  const [kind, title] = [text('Chrome_WidgetWin_1'), text('Council')];
  const open = () => {
    const found = [];
    for (let at = user.FindWindowExW(0n, 0n, kind, title); at; at = user.FindWindowExW(0n, at, kind, title)) found.push(at);
    return found;
  };
  const before = new Set(open());
  // Windows slides a window to its place, and the name on the opening screen would be seen twice for a moment
  const slides = (window, on) => dwm.DwmSetWindowAttribute(window, 3, Buffer.from([on ? 0 : 1, 0, 0, 0]), 4);
  return async () => {
    for (const from = Date.now(); Date.now() - from < 10_000; await wait(30)) {
      const window = open().find((one) => !before.has(one) && one === user.GetForegroundWindow());
      if (!window) continue;
      await wait(100); // the page is taking the whole screen right now
      slides(window, false);
      user.ShowWindow(window, 3);
      await wait(400);
      slides(window, true);
      return;
    }
  };
}
