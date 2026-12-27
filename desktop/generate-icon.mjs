import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, 'assets');
const outFile = path.join(outDir, 'icon.png');
fs.mkdirSync(outDir, { recursive: true });

// Generate a crisp 256x256 RGBA PNG of Council's sign on a dark rounded square: three strands that run into one point.
// The same drawing as appIcon() in src/flow-page.mjs.
const W = 256;
const H = 256;
const raw = Buffer.alloc((W * 4 + 1) * H);

const cx = 128;
const cy = 128;
const at = (x, y) => [51 + x * 4.3, 51 + y * 4.3]; // the drawing is 36 by 36
const curve = (p) => Array.from({ length: 161 }, (_, i) => { const t = i / 160, u = 1 - t; return [0, 1].map((k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]); });
const strands = [
  { points: curve([at(2, 6), at(18, 6), at(12, 18), at(30, 18)]), col: [233, 138, 99] }, // Orange
  { points: curve([at(2, 18), at(12, 18), at(20, 18), at(30, 18)]), col: [47, 181, 141] }, // Green
  { points: curve([at(2, 30), at(18, 30), at(12, 18), at(30, 18)]), col: [143, 140, 245] }, // Violet-blue
];
const end = at(30, 18);

function blend(dst, src, a) {
  return Math.round(dst * (1 - a) + src * a);
}

for (let y = 0; y < H; y++) {
  const rowStart = y * (W * 4 + 1);
  raw[rowStart] = 0; // PNG filter type 0
  for (let x = 0; x < W; x++) {
    // Rounded square mask (radius 48)
    const dx = Math.max(0, Math.abs(x - cx) - (116 - 44));
    const dy = Math.max(0, Math.abs(y - cy) - (116 - 44));
    const cornerDist = Math.hypot(dx, dy);
    let alpha = cornerDist <= 44 ? 1 : cornerDist < 46 ? (46 - cornerDist) / 2 : 0;

    let r = 16;
    let g = 19;
    let b = 23;

    if (alpha > 0) {
      for (const strand of strands) {
        const d = Math.min(...strand.points.map((p) => Math.hypot(x - p[0], y - p[1])));
        const a = Math.min(1, Math.max(0, 7 - d));
        r = blend(r, strand.col[0], a);
        g = blend(g, strand.col[1], a);
        b = blend(b, strand.col[2], a);
      }
      const a = Math.min(1, Math.max(0, 20.5 - Math.hypot(x - end[0], y - end[1])));
      r = blend(r, 245, a);
      g = blend(g, 242, a);
      b = blend(b, 234, a);
    }

    const idx = rowStart + 1 + x * 4;
    raw[idx] = r;
    raw[idx + 1] = g;
    raw[idx + 2] = b;
    raw[idx + 3] = Math.round(alpha * 255);
  }
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

fs.writeFileSync(outFile, png);
console.log(`Generated ${outFile} (${png.length} bytes)`);
