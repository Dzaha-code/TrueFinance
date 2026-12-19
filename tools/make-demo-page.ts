/**
 * Membuat halaman pratinjau `dist/index-demo.html` yang sudah berisi data contoh
 * di localStorage, supaya tampilan aplikasi bisa dipotret tanpa klik onboarding.
 * Alat bantu verifikasi saja — tidak dipakai di aplikasi produksi.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { seedDemo } from '../src/data/seed.ts';

const html = await readFile('dist/index.html', 'utf8');
const db = seedDemo();

// Tulis data contoh hanya bila belum ada data contoh di perangkat.
// Dengan begitu status tour (sudah dilewati) tidak ter-reset saat halaman dimuat ulang.
const bootstrap = `<script>
try {
  var raw = localStorage.getItem('truefinace.db');
  var isDemo = false;
  try { isDemo = !!(raw && JSON.parse(raw).meta && JSON.parse(raw).meta.demo); } catch (e) {}
  if (!isDemo) {
    localStorage.setItem('truefinace.db', ${JSON.stringify(JSON.stringify(db))});
  }
} catch (e) {}
</script>`;

const out = html.replace('<head>', `<head>\n${bootstrap}`);
await writeFile('dist/index-demo.html', out, 'utf8');
console.log('dist/index-demo.html dibuat · transaksi:', db.txs.length);
