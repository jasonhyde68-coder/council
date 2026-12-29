import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import ffmpegPath from 'ffmpeg-static';

const ROOT = import.meta.dirname;
const FRAMES_DIR = path.join(ROOT, 'frames');
const ASSETS_DIR = path.join(ROOT, 'assets');
const OUTPUT_MP4 = path.join(ROOT, 'council-opening-v2.mp4');
const CONTACT_SHEET = path.join(ROOT, 'contact-sheet.png');
const SOUND_WAV = path.join(ASSETS_DIR, 'sound-design.wav');
const INDEX_URL = 'file:///' + path.join(ROOT, 'index.html').replaceAll('\\', '/') + '?render=1';
const EDGE_EXE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const CHROME_EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const FPS = Number(process.env.FPS || 60);
const DURATION = 65;
const TOTAL_FRAMES = FPS * DURATION;
const FRAMES_ONLY = process.argv.includes('--frames-only');
const scaleIdx = process.argv.indexOf('--scale');
const SCALE = scaleIdx !== -1 ? Number(process.argv[scaleIdx + 1] || 1) : 1; // --scale 2 -> 3840x2160 4K!

const KEYFRAMES = [
  ['01-mind-chaos.png', 2.8],
  ['02-mind-peak.png', 7.1],
  ['03-interruption.png', 8.6],
  ['04-invocation-composer.png', 13.7],
  ['05-invocation-answer.png', 18.4],
  ['06-breadth-business.png', 21.8],
  ['07-breadth-dev.png', 25.4],
  ['08-discovery-branch.png', 40.5],
  ['09-journey-check-return.png', 46.4],
  ['10-journey-done.png', 49.2],
  ['11-viewer-turn.png', 58.0],
  ['12-signature.png', 63.8],
];

fs.mkdirSync(FRAMES_DIR, { recursive: true });
fs.mkdirSync(ASSETS_DIR, { recursive: true });

// Ensure original sound-design.wav exists
if (!fs.existsSync(SOUND_WAV)) {
  execFileSync(process.execPath, [path.join(ROOT, 'sound.mjs')], { stdio: 'inherit', windowsHide: true });
}

// Copy Council's official brand assets into local assets/
const brandSrc = 'C:/Users/jason/code/STOMEL/council/.claude/worktrees/smooth/intro-video/captures/brand';
if (fs.existsSync(brandSrc)) {
  for (const f of fs.readdirSync(brandSrc)) {
    fs.copyFileSync(path.join(brandSrc, f), path.join(ASSETS_DIR, f));
  }
}

const executablePath = fs.existsSync(EDGE_EXE) ? EDGE_EXE : CHROME_EXE;
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--disable-gpu', '--hide-scrollbars', `--force-device-scale-factor=${SCALE}`],
});

try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: SCALE,
  });
  await page.goto(INDEX_URL, { waitUntil: 'load' });

  // 1. Capture 12 representative keyframes across every major beat
  for (const [file, sec] of KEYFRAMES) {
    await page.evaluate((t) => window.__renderAt(t), sec);
    const outPath = path.join(FRAMES_DIR, file);
    await page.screenshot({ path: outPath, type: 'png' });
    console.log(`Keyframe ${file} @ ${sec.toFixed(1)}s`);
  }

  // 2. Build 4x3 visual contact-sheet.png (2560x1080) from the 12 keyframes
  const inputs = KEYFRAMES.flatMap(([f]) => ['-i', path.join(FRAMES_DIR, f)]);
  execFileSync(
    ffmpegPath,
    [
      '-y',
      ...inputs,
      '-filter_complex',
      'concat=n=12:v=1:a=0,scale=640:360,tile=4x3:padding=8:margin=8:color=#0d1117',
      '-frames:v', '1',
      CONTACT_SHEET,
    ],
    { stdio: 'ignore', windowsHide: true }
  );
  console.log(`Generated contact sheet: ${CONTACT_SHEET}`);

  // 3. Encode complete 65s deterministic 60fps MP4 with original sound-design.wav muxed
  if (!FRAMES_ONLY) {
    const outFile = SCALE === 2 ? path.join(ROOT, 'council-opening-v2-4k.mp4') : OUTPUT_MP4;
    console.log(`Encoding ${TOTAL_FRAMES} frames (${1920 * SCALE}x${1080 * SCALE} @ ${FPS}fps) -> ${outFile}`);
    const ff = spawn(
      ffmpegPath,
      [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'mjpeg',
        '-r', String(FPS),
        '-i', '-',
        '-i', SOUND_WAV,
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '16',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-shortest',
        '-movflags', '+faststart',
        outFile,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true }
    );

    let ffErr = '';
    ff.stderr.on('data', (chunk) => { ffErr += chunk.toString(); });
    const done = new Promise((resolve, reject) => {
      ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${ffErr.slice(-500)}`))));
      ff.on('error', reject);
    });

    for (let f = 0; f < TOTAL_FRAMES; f++) {
      const t = f / FPS;
      await page.evaluate((sec) => window.__renderAt(sec), t);
      const buf = await page.screenshot({ type: 'jpeg', quality: 94 });
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if (f % 300 === 0 || f === TOTAL_FRAMES - 1) {
        console.log(`  Rendered frame ${f + 1}/${TOTAL_FRAMES} (${t.toFixed(2)}s)`);
      }
    }
    ff.stdin.end();
    await done;
    console.log(`Done! Saved ${outFile} (${(fs.statSync(outFile).size / (1024 * 1024)).toFixed(2)} MB)`);
  }
} finally {
  await browser.close();
}
