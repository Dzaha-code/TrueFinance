// Membuat ikon 1024x1024 dari geometri logo tanpa dependensi luar.
// Jalankan: node tools/make-icon.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const SIZE = 1024;
const SS = 4; // supersampling per sisi
const U = SIZE / 32; // unit SVG -> piksel

const hex = (h) => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16)
];

const ACCENT = hex('#0f6b4f');
const WHITE = [255, 255, 255];

function inRoundedRect(x, y, w, h, r) {
  if (x < 0 || y < 0 || x > w || y > h) return false;
  const cx = Math.min(Math.max(x, r), w - r);
  const cy = Math.min(Math.max(y, r), h - r);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

function inDiamond(x, y) {
  // belah ketupat (16,6.5) (20.2,16) (16,25.5) (11.8,16)
  const dx = Math.abs(x - 16);
  const dy = Math.abs(y - 16);
  return dx / 4.2 + dy / 9.5 <= 1;
}

function inCircle(x, y, cx, cy, r) {
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

const out = Buffer.alloc(SIZE * SIZE * 4);
const step = 1 / (SS + 0.5);

for (let py = 0; py < SIZE; py++) {
  for (let px = 0; px < SIZE; px++) {
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 0;
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const ux = (px + (sx + 0.5) * step) / U;
        const uy = (py + (sy + 0.5) * step) / U;
        if (!inRoundedRect(ux, uy, 32, 32, 9)) continue;
        let c = ACCENT;
        if (inDiamond(ux, uy) && !inCircle(ux, uy, 16, 16, 2)) c = WHITE;
        r += c[0];
        g += c[1];
        b += c[2];
        a += 1;
      }
    }
    const i = (py * SIZE + px) * 4;
    if (a === 0) {
      out[i] = 0; out[i + 1] = 0; out[i + 2] = 0; out[i + 3] = 0;
      continue;
    }
    out[i] = Math.round(r / a);
    out[i + 1] = Math.round(g / a);
    out[i + 2] = Math.round(b / a);
    out[i + 3] = Math.round((a / (SS * SS)) * 255);
  }
}

// --- PNG encoder minimal (RGBA, filter 0) ---
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0;
  out.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0))
]);

const target = process.argv[2] ?? 'src-tauri/icons/icon-1024.png';
writeFileSync(target, png);
console.log(`ikon ditulis: ${target} (${(png.length / 1024).toFixed(1)} KB, ${SIZE}x${SIZE})`);
