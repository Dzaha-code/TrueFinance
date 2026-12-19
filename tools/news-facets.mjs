/**
 * Uji saringan Berita: cakupan (lokal/internasional) dan bahasa (id/en).
 * Yang diperiksa:
 *   - chip sumber ikut menyempit saat cakupan/bahasa berubah
 *   - setiap kartu berita punya atribut lang yang benar
 *   - kombinasi tanpa sumber menampilkan penjelasan, bukan daftar kosong
 *   - urutan heading h1 → h2 (tidak melompat)
 *
 * Jalankan: node tools/news-facets.mjs   (butuh vite preview 5274 + hub 5277)
 */
import { spawn } from 'node:child_process';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9341;
const APP = 'http://localhost:5274/index-demo.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=C:\\Users\\Dzaha\\AccioWork\\2026-11-24-20-42-06\\truefinace\\.chrome-facets',
  'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe'] });

for (let i = 0; i < 60; i++) {
  try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch { /* tunggu */ }
  await sleep(250);
}

const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let seq = 0;
const pending = new Map();
const errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id);
    pending.delete(m.id);
    m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    return;
  }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.text ?? 'exception');
};
const send = (method, params = {}) => {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
};
const ev = async (x) => {
  const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
};

const clickFacet = (group, label) => ev(`(() => {
  const g = [...document.querySelectorAll('.facet')].find((f) => f.getAttribute('aria-label')?.includes('${group}'));
  const b = [...(g?.querySelectorAll('button') ?? [])].find((x) => x.textContent.trim() === '${label}');
  if (!b) return 'tidak ada';
  b.click();
  return 'klik';
})()`);

const state = () => ev(`(() => {
  const items = [...document.querySelectorAll('.news-item:not(.is-skeleton)')];
  return {
    items: items.length,
    langs: [...new Set(items.map((i) => i.getAttribute('lang')))],
    sources: [...document.querySelectorAll('.news-filters .chip')].map((c) => c.textContent.trim().replace(/\\s+/g, ' ')),
    gap: document.querySelector('.news-gap')?.innerText?.split('\\n')[0] ?? '',
    headings: [...document.querySelectorAll('h1,h2,h3')].map((h) => h.tagName + ':' + h.textContent.trim().slice(0, 24))
  };
})()`);

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${APP}?f=1#/berita` });
await sleep(1600);
await ev(`(() => {
  const raw = localStorage.getItem('truefinace.db');
  if (raw) { const d = JSON.parse(raw); d.settings.tourDone = true; localStorage.setItem('truefinace.db', JSON.stringify(d)); }
  return 1;
})()`);
await send('Page.navigate', { url: `${APP}?f=2#/berita` });
await sleep(3500);

const hasil = {};
try {
  const all = await state();
  hasil.semua = { item: all.items, bahasa: all.langs, sumber: all.sources.length };
  hasil.headingRapi = !(all.headings.some((h, i) => i > 0 && Number(h[1]) > Number(all.headings[i - 1][1]) + 1));

  await clickFacet('Bahasa', 'English');
  await sleep(500);
  const en = await state();
  hasil.english = { item: en.items, bahasa: en.langs, sumber: en.sources };

  await clickFacet('Cakupan', 'Lokal');
  await sleep(500);
  const enLokal = await state();
  hasil.englishLokal = { item: enLokal.items, gap: enLokal.gap.slice(0, 80), sumber: enLokal.sources.length };

  await clickFacet('Bahasa', 'Indonesia');
  await sleep(600);
  const idLokal = await state();
  hasil.indonesiaLokal = { item: idLokal.items, bahasa: idLokal.langs, sumber: idLokal.sources };

  await clickFacet('Cakupan', 'Internasional');
  await sleep(600);
  const idGlobal = await state();
  hasil.indonesiaInternasional = { item: idGlobal.items, bahasa: idGlobal.langs, sumber: idGlobal.sources };

  hasil.lulus =
    all.items > 5 &&
    all.sources.length >= 5 &&
    hasil.headingRapi &&
    en.items > 0 && en.langs.length === 1 && en.langs[0] === 'en' && en.sources.every((s) => !/Indonesia|Antara|Kontan|Katadata|Tempo/.test(s)) &&
    enLokal.gap.length > 0 &&
    idLokal.items > 0 && idLokal.langs.length === 1 && idLokal.langs[0] === 'id' &&
    idGlobal.items > 0 && idGlobal.langs.length === 1 && idGlobal.langs[0] === 'id' &&
    errors.length === 0;

  hasil.errorKonsol = errors;
  console.log(JSON.stringify(hasil, null, 2));
  if (!hasil.lulus) process.exitCode = 1;
} catch (err) {
  console.error('GAGAL:', err.message);
  process.exitCode = 1;
} finally {
  ws.close();
  chrome.kill();
  await sleep(150);
  process.exit(process.exitCode ?? 0);
}
