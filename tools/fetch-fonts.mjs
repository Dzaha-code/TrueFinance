/**
 * Mengunduh font OFL dari Google Fonts lalu menyimpannya lokal di public/fonts,
 * supaya aplikasi tidak memuat apa pun dari CDN saat berjalan (CSP ketat).
 * Jalankan sekali: node tools/fetch-fonts.mjs
 */
import { writeFile, mkdir } from 'node:fs/promises';

const FAMILIES = [
  { css: 'Plus+Jakarta+Sans:wght@400..700', file: 'plus-jakarta-sans.woff2', family: 'Plus Jakarta Sans' },
  { css: 'Instrument+Serif:ital@0;1', file: 'instrument-serif.woff2', family: 'Instrument Serif' }
];

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0 Safari/537.36';

await mkdir('public/fonts', { recursive: true });

for (const item of FAMILIES) {
  const url = `https://fonts.googleapis.com/css2?family=${item.css}&display=swap`;
  const css = await (await fetch(url, { headers: { 'User-Agent': UA } })).text();

  // ambil blok unicode-range latin (paling lengkap untuk teks Indonesia)
  const blocks = css.split('@font-face').slice(1);
  let target = null;
  for (const block of blocks) {
    if (/unicode-range:\s*U\+0000-00FF/.test(block) || !target) {
      const m = block.match(/url\((https:[^)]+\.woff2)\)/);
      if (m) target = m[1];
    }
  }
  if (!target) {
    console.error('gagal menemukan url woff2 untuk', item.family);
    continue;
  }
  const buf = Buffer.from(await (await fetch(target)).arrayBuffer());
  await writeFile(`public/fonts/${item.file}`, buf);
  console.log(`${item.file} · ${(buf.length / 1024).toFixed(0)} KB`);
}
