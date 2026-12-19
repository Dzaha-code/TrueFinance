// Uji halaman Berita di browser: hub hidup, daftar berita terisi, filter sumber jalan.
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { seedDemo } from '../src/data/seed.ts';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP = 9357;
const HUB_PORT = 5395;
const APP = 'http://localhost:5274/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dir = await mkdtemp(join(tmpdir(), 'truefinace-newsui-'));
const local = seedDemo();
local.meta.demo = false;
local.settings.onboarded = true;
local.settings.tourDone = true;

const hub = spawn(process.execPath, ['--experimental-strip-types', 'server/hub.mjs'], {
  env: { ...process.env, PORT: String(HUB_PORT), TRUEFINACE_DATA: dir },
  stdio: ['ignore', 'pipe', 'pipe']
});
let hubLog = '';
hub.stdout.on('data', (d) => { hubLog += String(d); });
hub.stderr.on('data', (d) => { hubLog += String(d); });

for (let i = 0; i < 60; i++) {
  try { if ((await fetch(`http://127.0.0.1:${HUB_PORT}/health`)).ok) break; } catch { /* tunggu */ }
  await sleep(200);
}

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--force-color-profile=srgb', '--remote-debugging-port=' + CDP,
  '--user-data-dir=C:\\Users\\Dzaha\\AccioWork\\2026-11-24-20-42-06\\truefinace\\.chrome-news',
  'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe'] });

for (let i = 0; i < 60; i++) {
  try { if ((await fetch(`http://127.0.0.1:${CDP}/json/version`)).ok) break; } catch { /* tunggu */ }
  await sleep(250);
}

const target = await (await fetch(`http://127.0.0.1:${CDP}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let seq = 0;
const pending = new Map();
const errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    return;
  }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.text ?? 'exception');
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    errors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
};
const send = (method, params = {}) => {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
};
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
};

async function shot(name, width, height, scale = 1) {
  const full = await ev('Math.min(4000, Math.max(document.body.scrollHeight, document.documentElement.scrollHeight))');
  const { data } = await send('Page.captureScreenshot', {
    format: 'png', captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height: Math.min(height, full), scale }
  });
  await writeFile(`shots/${name}.png`, Buffer.from(data, 'base64'));
}

const hasil = {};
try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('truefinace.db', ${JSON.stringify(JSON.stringify(local))});
             localStorage.setItem('truefinace.hub', 'http://127.0.0.1:${HUB_PORT}');`
  });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${APP}#/berita` });
  await sleep(2200);
  await ev(`document.documentElement.dataset.theme = 'light'; 'ok'`);
  await sleep(300);

  hasil.ringkas = await ev(`(() => ({
    judul: document.querySelector('.greet h1')?.textContent ?? '',
    item: document.querySelectorAll('.news-item').length,
    sumber: [...document.querySelectorAll('.news-filters .chip')].map((b) => b.textContent.trim()),
    judulPertama: document.querySelector('.news-title')?.textContent?.trim() ?? '',
    tautanPertama: document.querySelector('.news-title a')?.href ?? '',
    waktuPertama: document.querySelector('.news-time')?.textContent ?? '',
    error: document.querySelector('.error-text')?.textContent ?? ''
  }))()`);

  await shot('berita-desktop', 1440, 1400);

  // filter salah satu sumber
  const filterHasil = await ev(`(async () => {
    const chips = [...document.querySelectorAll('.news-filters .chip')];
    const target = chips.find((b) => b.textContent.includes('Kontan')) ?? chips[1];
    target.click();
    await new Promise((r) => setTimeout(r, 350));
    const items = [...document.querySelectorAll('.news-item')];
    return {
      label: target.textContent.trim(),
      jumlah: items.length,
      semuaKontan: items.every((el) => (el.querySelector('.news-source')?.textContent ?? '').includes('Kontan'))
    };
  })()`);
  hasil.filter = filterHasil;
  await shot('berita-filter', 1440, 1000);

  // kembali ke semua
  await ev(`[...document.querySelectorAll('.news-filters .chip')][0].click(); 'ok'`);
  await sleep(300);

  // HP
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(600);
  await ev(`document.documentElement.dataset.theme = 'dark'; 'ok'`);
  await sleep(300);
  hasil.overflowMobile = await ev('document.documentElement.scrollWidth - document.documentElement.clientWidth');
  await shot('berita-mobile', 390, 3000, 1);

  hasil.consoleErrors = errors;
  hasil.lulus =
    hasil.ringkas.item >= 15 &&
    hasil.ringkas.sumber.length >= 5 &&
    hasil.ringkas.tautanPertama.startsWith('http') &&
    !hasil.ringkas.error &&
    filterHasil.jumlah > 0 &&
    filterHasil.semuaKontan &&
    hasil.overflowMobile === 0 &&
    errors.length === 0;

  console.log(JSON.stringify(hasil, null, 2));
  if (!hasil.lulus) process.exitCode = 1;
} catch (err) {
  console.error('GAGAL:', err.message);
  console.error(hubLog);
  process.exitCode = 1;
} finally {
  ws.close();
  chrome.kill();
  hub.kill();
  await sleep(200);
  await rm(dir, { recursive: true, force: true }).catch(() => {});
}
