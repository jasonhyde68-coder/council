import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'assets');

// Council's sign on a dark rounded square: three strands that run into one point. The same drawing as appIcon() in src/flow-page.mjs.
// Made twice: icon.png for the desktop app, icon.ico for a Windows shortcut, with every size Windows asks for.
const at = (x, y) => [51 + x * 4.3, 51 + y * 4.3]; // the drawing is 36 by 36, on a square of 256
const curve = (p) => Array.from({ length: 161 }, (_, i) => { const t = i / 160, u = 1 - t; return [0, 1].map((k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]); });
const strands = [
  { points: curve([at(2, 6), at(18, 6), at(12, 18), at(30, 18)]), col: [233, 138, 99] }, // Orange
  { points: curve([at(2, 18), at(12, 18), at(20, 18), at(30, 18)]), col: [47, 181, 141] }, // Green
  { points: curve([at(2, 30), at(18, 30), at(12, 18), at(30, 18)]), col: [143, 140, 245] }, // Violet-blue
];
const end = at(30, 18);
const blend = (under, over, a) => under.map((c, i) => Math.round(c * (1 - a) + over[i] * a));
const share = (a) => Math.min(1, Math.max(0, a));

/** The picture in one size, as rows of red, green, blue and see-through. Small ones get thicker strands, or they fade away. */
function draw(size) {
  const px = 256 / size; // how much of the drawing one dot covers
  const strand = Math.max(6.5, px * 0.8), point = Math.max(20, px * 1.7);
  const out = Buffer.alloc(size * size * 4);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const x = size === 256 ? col : (col + 0.5) * px, y = size === 256 ? row : (row + 0.5) * px;
      const corner = Math.hypot(Math.max(0, Math.abs(x - 128) - 72), Math.max(0, Math.abs(y - 128) - 72));
      const soft = Math.max(2, px);
      const alpha = corner <= 44 ? 1 : share((44 + soft - corner) / soft);
      let c = [16, 19, 23];
      for (const s of strands) c = blend(c, s.col, share((strand - Math.min(...s.points.map((p) => Math.hypot(x - p[0], y - p[1])))) / px + 0.5));
      c = blend(c, [245, 242, 234], share((point - Math.hypot(x - end[0], y - end[1])) / px + 0.5));
      out.set([...c, Math.round(alpha * 255)], (row * size + col) * 4);
    }
  }
  return out;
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

function png(size) {
  const dots = draw(size), rows = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) dots.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6], 8); // 8 bits each for red, green, blue and see-through
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** A small size the way every Windows program can read it: from the bottom up, blue first, and a second layer that stays empty. */
function bitmap(size) {
  const dots = draw(size), head = Buffer.alloc(40), body = Buffer.alloc(size * size * 4), mask = Buffer.alloc(Math.ceil(size / 32) * 4 * size);
  head.writeUInt32LE(40, 0);
  head.writeInt32LE(size, 4);
  head.writeInt32LE(size * 2, 8);
  head.writeUInt16LE(1, 12);
  head.writeUInt16LE(32, 14);
  head.writeUInt32LE(body.length + mask.length, 20);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const from = (y * size + x) * 4;
      body.set([dots[from + 2], dots[from + 1], dots[from], dots[from + 3]], ((size - 1 - y) * size + x) * 4);
    }
  }
  return Buffer.concat([head, body, mask]);
}

function ico(sizes) {
  const pictures = sizes.map((size) => (size === 256 ? png(size) : bitmap(size)));
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  let from = head.length;
  sizes.forEach((size, i) => {
    const line = 6 + 16 * i;
    head.set([size % 256, size % 256], line); // 256 is written as 0
    head.writeUInt16LE(1, line + 4);
    head.writeUInt16LE(32, line + 6);
    head.writeUInt32LE(pictures[i].length, line + 8);
    head.writeUInt32LE(from, line + 12);
    from += pictures[i].length;
  });
  return Buffer.concat([head, ...pictures]);
}

fs.mkdirSync(outDir, { recursive: true });
for (const [name, file] of [['icon.png', png(256)], ['icon.ico', ico([16, 20, 24, 32, 40, 48, 64, 256])]]) {
  fs.writeFileSync(path.join(outDir, name), file);
  console.log(`Generated ${name} (${file.length} bytes)`);
}
