import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, 'assets');
const outFile = path.join(outDir, 'icon.png');
fs.mkdirSync(outDir, { recursive: true });

// Generate a crisp 256x256 RGBA PNG of Council's 3-ring emblem on a dark rounded square
const W = 256;
const H = 256;
const raw = Buffer.alloc((W * 4 + 1) * H);

const cx = 128;
const cy = 128;
const rings = [
  { x: cx, y: cy - 34, r: 44, col: [238, 147, 80] }, // Warm terracotta/amber
  { x: cx - 30, y: cy + 20, r: 44, col: [153, 118, 231] }, // Soft violet
  { x: cx + 30, y: cy + 20, r: 44, col: [67, 187, 156] }, // Emerald/teal
];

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

    let r = 18;
    let g = 21;
    let b = 27;

    if (alpha > 0) {
      // Subtle radial glow in center
      const centerD = Math.hypot(x - cx, y - cy);
      const glow = Math.max(0, 1 - centerD / 120) * 0.14;
      r = blend(r, 238, glow);
      g = blend(g, 147, glow);
      b = blend(b, 80, glow);

      // Draw 3 intersecting rings
      for (const ring of rings) {
        const d = Math.abs(Math.hypot(x - ring.x, y - ring.y) - ring.r);
        if (d < 6.5) {
          const a = d <= 4.5 ? 0.95 : ((6.5 - d) / 2) * 0.95;
          r = blend(r, ring.col[0], a);
          g = blend(g, ring.col[1], a);
          b = blend(b, ring.col[2], a);
        }
      }

      // Bright center core dot
      if (centerD < 11) {
        const a = centerD <= 9 ? 1 : (11 - centerD) / 2;
        r = blend(r, 255, a);
        g = blend(g, 215, a);
        b = blend(b, 168, a);
      }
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
