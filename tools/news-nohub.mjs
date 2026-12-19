// Uji halaman Berita TANPA hub: harus tetap bisa dibaca lewat Antara langsung.
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { seedDemo } from '../src/data/seed.ts';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP = 9359;
const APP = 'http://localhost:5274/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const local = seedDemo();
local.meta.demo = false;
local.settings.onboarded = true;
local.settings.tourDone = true;

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--force-color-profile=srgb', '--remote-debugging-port=' + CDP,
  '--user-data-dir=C:\\Users\\Dzaha\\AccioWork\\2026-11-24-20-42-06\\truefinace\\.chrome-nohub',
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
const ev = async (x) => {
  const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
};

const hasil = {};
try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('truefinace.db', ${JSON.stringify(JSON.stringify(local))});
             localStorage.removeItem('truefinace.hub'); localStorage.removeItem('truefinace.sync');`
  });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${APP}#/berita` });
  await sleep(6000);
  await ev(`document.documentElement.dataset.theme = 'light'; 'ok'`);
  await sleep(300);

  hasil.ringkas = await ev(`(() => ({
    item: document.querySelectorAll('.news-item').length,
    banner: document.querySelector('.news-mode')?.textContent?.trim() ?? '',
    sumber: [...document.querySelectorAll('.news-filters .chip')].map((b) => b.textContent.trim()),
    judulPertama: document.querySelector('.news-title')?.textContent?.trim() ?? '',
    setupTampil: !!document.querySelector('.news-setup'),
    error: document.querySelector('.error-text')?.textContent ?? ''
  }))()`);

  const { data } = await send('Page.captureScreenshot', {
    format: 'png', captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: 1440, height: 1100, scale: 1 }
  });
  await writeFile('shots/berita-tanpa-hub.png', Buffer.from(data, 'base64'));

  hasil.consoleErrors = errors;
  hasil.mode = hasil.ringkas.banner ? 'langsung (tanpa hub)' : 'hub';
  // Bila hub kebetulan menyala di port 5277, aplikasi memang harus memakainya.
  // Yang diuji di sini: halaman tetap terisi dan tidak mentok di kartu setup.
  hasil.lulus =
    hasil.ringkas.item >= 10 &&
    hasil.ringkas.judulPertama.length > 10 &&
    !hasil.ringkas.setupTampil &&
    errors.length === 0;

  console.log(JSON.stringify(hasil, null, 2));
  if (!hasil.lulus) process.exitCode = 1;
} catch (err) {
  console.error('GAGAL:', err.message);
  process.exitCode = 1;
} finally {
  ws.close();
  chrome.kill();
}
