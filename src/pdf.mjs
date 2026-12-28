/**
 * Turns one finished page into a PDF with the browser that is already on this computer. Nothing is installed and nothing goes
 * online: the page brings all it needs, and the browser gets a throwaway profile instead of someone's own.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const TIME_MS = 60_000;

export function findBrowser({ env = process.env, exists = fs.existsSync } = {}) {
  const { ProgramFiles, 'ProgramFiles(x86)': ProgramFiles86, LOCALAPPDATA } = env;
  return [
    ...[ProgramFiles, ProgramFiles86, LOCALAPPDATA].map((dir) => dir && path.join(dir, 'Google/Chrome/Application/chrome.exe')),
    ...[ProgramFiles86, ProgramFiles].map((dir) => dir && path.join(dir, 'Microsoft/Edge/Application/msedge.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
  ].find((file) => file && exists(file)) || '';
}

/** The PDF, or null when no browser here can make one. Then the page is printed from the screen instead. */
export async function htmlToPdf(html, { browser = findBrowser(), timeoutMs = TIME_MS } = {}) {
  if (!browser) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'council-pdf-'));
  const page = path.join(dir, 'page.html'), file = path.join(dir, 'page.pdf');
  try {
    fs.writeFileSync(page, html);
    await new Promise((done) => {
      const child = spawn(browser, [
        '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--disable-sync',
        `--user-data-dir=${path.join(dir, 'profile')}`, '--no-pdf-header-footer', `--print-to-pdf=${file}`, pathToFileURL(page).href,
      ], { stdio: 'ignore', windowsHide: true, timeout: timeoutMs });
      child.on('error', done).on('close', done);
    });
    const pdf = fs.existsSync(file) ? fs.readFileSync(file) : null;
    return pdf?.subarray(0, 4).toString() === '%PDF' ? pdf : null;
  } finally {
    // The browser may let go of its profile a moment after it has closed. What still cannot go is left to the system's own cleaning.
    await fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }).catch(() => {});
  }
}
