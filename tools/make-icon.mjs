// Membuat ikon aplikasi tanpa dependensi:
//   src-tauri/icons/icon.png  (512×512, RGBA)
//   src-tauri/icons/icon.ico  (256×256, PNG payload — format ICO modern)
import { deflateSync } from 'node:zlib';
import { writeFile, mkdir } from 'node:fs/promises';

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

/** Latar hijau + belah ketupat putih (kompas), ukuran bebas. */
function makePng(size) {
  const px = Buffer.alloc(size * size * 4);
  const bg = [14, 107, 79, 255];
  const fg = [255, 255, 255, 255];
  const cx = size / 2;
  const cy = size / 2;
  const halfH = size * 0.30;
  const halfW = size * 0.14;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const inside = Math.abs(x - cx + 0.5) / halfW + Math.abs(y - cy + 0.5) / halfH <= 1;
      const c = inside ? fg : bg;
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = c[3];
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;

  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

/** ICO dengan satu entri PNG (dipakai tauri-build untuk resource Windows). */
function makeIco(png) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(1, 4); // count

  const entry = Buffer.alloc(16);
  entry[0] = 0; // width 256
  entry[1] = 0; // height 256
  entry[2] = 0; // palette
  entry[3] = 0; // reserved
  entry.writeUInt16LE(1, 4);  // planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(22, 12); // offset = 6 + 16

  return Buffer.concat([header, entry, png]);
}

await mkdir('src-tauri/icons', { recursive: true });
const png512 = makePng(512);
await writeFile('src-tauri/icons/icon.png', png512);
const ico = makeIco(makePng(256));
await writeFile('src-tauri/icons/icon.ico', ico);
console.log(`icon.png ${png512.length} bytes · icon.ico ${ico.length} bytes`);
