// Uji endpoint berita hub: sumber hidup, item lengkap, urut terbaru, cache bekerja.
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 5394;
const BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dir = await mkdtemp(join(tmpdir(), 'truefinace-news-'));
const hub = spawn(process.execPath, ['--experimental-strip-types', 'server/hub.mjs'], {
  env: { ...process.env, PORT: String(PORT), TRUEFINACE_DATA: dir },
  stdio: ['ignore', 'pipe', 'pipe']
});
let log = '';
hub.stdout.on('data', (d) => { log += String(d); });
hub.stderr.on('data', (d) => { log += String(d); });

for (let i = 0; i < 60; i++) {
  try { if ((await fetch(`${BASE}/health`)).ok) break; } catch { /* tunggu */ }
  await sleep(200);
}

const hasil = {};
try {
  const t0 = Date.now();
  const first = await (await fetch(`${BASE}/api/news?limit=30`)).json();
  hasil.ambilPertamaMs = Date.now() - t0;
  hasil.ok = first.ok;
  hasil.jumlahItem = first.items?.length ?? 0;
  hasil.sumber = (first.sources ?? []).map((s) => `${s.name}:${s.ok ? s.count : 'x'}`);

  const items = first.items ?? [];
  hasil.itemLengkap = items.every((i) => i.title && i.url?.startsWith('http') && i.sourceName);
  hasil.semuaAdaTanggal = items.filter((i) => i.publishedAt).length;
  hasil.urutTerbaru = items.every((item, idx) => idx === 0 || (items[idx - 1].publishedAt ?? '') >= (item.publishedAt ?? ''));
  hasil.unik = new Set(items.map((i) => i.url)).size === items.length;
  hasil.contoh = items.slice(0, 3).map((i) => `[${i.sourceName}] ${i.title}`);

  const t1 = Date.now();
  const second = await (await fetch(`${BASE}/api/news?limit=30`)).json();
  hasil.ambilKeduaMs = Date.now() - t1;
  hasil.cacheBekerja = second.cached === true && second.updatedAt === first.updatedAt;

  const filter = await (await fetch(`${BASE}/api/news?sumber=kontan`)).json();
  hasil.filterSumber = filter.items.every((i) => i.source === 'kontan') && filter.items.length > 0;

  hasil.lulus =
    hasil.ok === true &&
    hasil.jumlahItem >= 20 &&
    hasil.itemLengkap &&
    hasil.urutTerbaru &&
    hasil.unik &&
    hasil.cacheBekerja &&
    hasil.filterSumber &&
    (first.sources ?? []).filter((s) => s.ok).length >= 3;

  console.log(JSON.stringify(hasil, null, 2));
  if (!hasil.lulus) process.exitCode = 1;
} catch (err) {
  console.error('GAGAL:', err.message);
  console.error(log);
  process.exitCode = 1;
} finally {
  hub.kill();
  await sleep(150);
  await rm(dir, { recursive: true, force: true }).catch(() => {});
}
