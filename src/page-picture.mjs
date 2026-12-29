/**
 * Pictures of a page in a finished copy, for whoever looks at the work a second time. They are made with the browser that is
 * already on this computer, with a throwaway profile. The page can reach nothing but its own project: no website, no other
 * program on this computer, no file outside the copy. So letters or pictures it loads from the internet are missing in them.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { findBrowser } from './pdf.mjs';

const TIME_MS = 25_000;
const HOST = 'page.invalid';
const KINDS = { html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf' };
const isPage = (file) => /\.html?$/i.test(file);
/** Wide and like a phone. */
const SIZES = [['wide', 1280, 1600], ['phone', 390, 1400]];

/** The pages this work can be seen on: those it changed, or the first page near a style, a script or a picture it changed. */
export function pagesOf(dir, changedFiles, most = 2) {
  const there = (file) => { try { return fs.statSync(path.join(dir, file)).isFile(); } catch { return false; } };
  const pages = changedFiles.filter((f) => isPage(f) && there(f));
  if (!pages.length) {
    for (const file of changedFiles.filter((f) => /\.(css|m?js|svg|png|jpe?g|gif|webp)$/i.test(f) && !/(^|\/)(tests?|__tests__|spec|node_modules)\//i.test(f))) {
      for (let at = path.posix.dirname(file); ; at = path.posix.dirname(at)) {
        const page = path.posix.join(at, 'index.html');
        if (there(page)) { pages.push(page); break; }
        if (at === '.' || at === '/' || at.startsWith('..')) break;
      }
    }
  }
  return [...new Set(pages)].slice(0, most);
}

/** Gives out files of this folder and nothing else: nothing hidden, and nothing a link leads out to. */
function serve(dir) {
  const root = fs.realpathSync(dir);
  return http.createServer((req, res) => {
    const no = () => { res.writeHead(404); res.end(); };
    try {
      const url = new URL(req.url, `http://${HOST}`), name = decodeURIComponent(url.pathname);
      const headers = { 'cache-control': 'no-store', 'content-security-policy': "default-src 'self' 'unsafe-inline' data: blob:; form-action 'none'" };
      if (req.method !== 'GET' || req.headers.host !== HOST) return no();
      if (name === '/__frame') { // the browser's own window cannot be as narrow as a phone
        res.writeHead(200, { ...headers, 'content-type': KINDS.html });
        return res.end(`<!doctype html><style>body{margin:0;background:#fff}iframe{border:0;display:block}</style><iframe width="${Number(url.searchParams.get('w')) || 390}" height="${Number(url.searchParams.get('h')) || 1400}" src="${encodeURI(String(url.searchParams.get('page') || '')).replaceAll('"', '%22')}"></iframe>`);
      }
      if (name.split('/').some((part) => part.startsWith('.'))) return no();
      const file = fs.realpathSync(path.join(root, name)), kind = KINDS[path.extname(file).slice(1).toLowerCase()];
      if (!file.startsWith(root + path.sep) || !kind || !fs.statSync(file).isFile()) return no();
      res.writeHead(200, { ...headers, 'content-type': kind });
      res.end(fs.readFileSync(file));
    } catch { no(); }
  });
}

/** Takes them into `into` and gives what came out: [{ page, size, file }]. Without a browser, or when it does not work, none. */
export async function picturesOf({ dir, pages, into, browser = findBrowser(), timeoutMs = TIME_MS }) {
  if (!browser || !pages.length) return [];
  const server = serve(dir), profiles = fs.mkdtempSync(path.join(os.tmpdir(), 'council-look-'));
  try {
    await new Promise((done, no) => { server.on('error', no); server.listen(0, '127.0.0.1', done); });
    fs.mkdirSync(into, { recursive: true });
    const shots = pages.flatMap((page, p) => SIZES.map(([size, w, h]) => ({ page, size, w, h, file: path.join(into, `${p + 1}-${size}.png`) })));
    await Promise.all(shots.map((shot, n) => new Promise((done) => {
      const at = '/' + shot.page.split('/').map(encodeURIComponent).join('/');
      const child = spawn(browser, [
        '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--disable-sync', '--mute-audio', '--hide-scrollbars',
        `--host-resolver-rules=MAP ${HOST}:80 127.0.0.1:${server.address().port}, MAP * ~NOTFOUND`, '--no-proxy-server', '--virtual-time-budget=4000',
        `--user-data-dir=${path.join(profiles, String(n))}`, `--window-size=${Math.max(shot.w, 520)},${shot.h}`, `--screenshot=${shot.file}`,
        `http://${HOST}${shot.size === 'phone' ? `/__frame?w=${shot.w}&h=${shot.h}&page=${encodeURIComponent(at)}` : at}`,
      ], { stdio: 'ignore', windowsHide: true, timeout: timeoutMs });
      child.on('error', done).on('close', done);
    })));
    return shots.filter((s) => { try { return fs.statSync(s.file).size > 500; } catch { return false; } }).map(({ page, size, file }) => ({ page, size, file }));
  } catch {
    return [];
  } finally {
    server.close();
    server.closeAllConnections?.();
    await fs.promises.rm(profiles, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }).catch(() => {});
  }
}
