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
  // The window stays out of sight until it has its size and its opening screen is painted
  const comeUp = await lookAtWindows();
  start(browser, [`--app=${address}?${comeUp ? 'unseen' : 'full'}`, '--start-maximized']);
  await comeUp?.();
} else start('explorer.exe', [address]);

/**
 * Chrome opens a window at an old size, blank, and changes it while it is being looked at. So the new Council window opens
 * beside the screen, at its full size, and comes in once the page says that its opening screen is painted, or after a second
 * and a half. Only a Council window that was not there before is touched. Node can ask Windows this itself since version 26;
 * with an older one the page sets the size, in plain sight.
 */
async function lookAtWindows() {
  let user, dwm;
  const [bool, number, pointer] = ['int32', 'int32', 'pointer'];
  try {
    const { dlopen } = await import('node:ffi');
    user = dlopen('user32.dll', {
      FindWindowExW: { arguments: [pointer, pointer, pointer, pointer], return: pointer },
      GetWindowTextW: { arguments: [pointer, pointer, number], return: number },
      IsWindowVisible: { arguments: [pointer], return: bool },
      ShowWindow: { arguments: [pointer, number], return: bool },
      GetSystemMetrics: { arguments: [number], return: number },
      SetWindowPos: { arguments: [pointer, pointer, number, number, number, number, number], return: bool },
      GetWindowPlacement: { arguments: [pointer, pointer], return: bool },
      SetWindowPlacement: { arguments: [pointer, pointer], return: bool },
    }).functions;
    dwm = dlopen('dwmapi.dll', { DwmSetWindowAttribute: { arguments: [pointer, number, pointer, number], return: number } }).functions;
  } catch {
    return null;
  }
  const kind = Buffer.from('Chrome_WidgetWin_1\0', 'utf16le');
  const all = () => {
    const found = [];
    for (let at = user.FindWindowExW(0n, 0n, kind, 0n); at; at = user.FindWindowExW(0n, at, kind, 0n)) found.push(at);
    return found;
  };
  const titleOf = (window) => { const text = Buffer.alloc(128); return text.toString('utf16le', 0, 2 * user.GetWindowTextW(window, text, 63)); };
  const until = async (seen, ms) => {
    for (const from = Date.now(); Date.now() - from < ms; await wait(4)) { const found = seen(); if (found) return found; }
    return null;
  };
  const before = new Set(all());
  const [MAXIMIZED, NO_SLIDING, KEEP_ORDER] = [3, 3, 0x14];
  return async () => {
    // Before its page is there, Chrome calls the window after the address
    const window = await until(() => all().find((one) => !before.has(one) && /^(127\.0\.0\.1_|Council)/.test(titleOf(one))), 10_000);
    if (!window) return;
    const place = Buffer.alloc(44); // where it goes when someone makes it smaller later
    place.writeUInt32LE(44, 0);
    user.GetWindowPlacement(window, place);
    place.writeUInt32LE(MAXIMIZED, 8);
    const slides = (on) => dwm.DwmSetWindowAttribute(window, NO_SLIDING, Buffer.from([on ? 0 : 1, 0, 0, 0]), 4);
    // The size of a full window, and the right edge of all screens. A line of its clear border stays on it: Chrome does not
    // paint what is nowhere to be seen, and under the screen the taskbar would cover it.
    const [width, height, left, wide] = [61, 62, 76, 78].map((what) => user.GetSystemMetrics(what));
    try {
      user.SetWindowPos(window, 0n, left + wide - 2, 0, width, height, KEEP_ORDER);
      slides(false);
      await until(() => user.IsWindowVisible(window), 3000);
      await until(() => titleOf(window) === 'Council\u200b', 1500); // PAINTED in src/opening.mjs
    } finally {
      user.ShowWindow(window, MAXIMIZED);
      user.SetWindowPlacement(window, place);
      await wait(400);
      slides(true);
    }
  };
}
