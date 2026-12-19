// Uji pemasangan perangkat lewat antarmuka: buka Pengaturan, isi alamat hub + kode,
// klik "Pasangkan perangkat", lalu pastikan data tidak berkurang dan hub menerima data.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { seedDemo } from '../src/data/seed.ts';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP = 9355;
const HUB_PORT = 5392;
const APP = 'http://localhost:5274/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dir = await mkdtemp(join(tmpdir(), 'truefinace-pair-'));
const local = seedDemo();
local.meta.demo = false;
local.settings.onboarded = true;
local.settings.tourDone = true;
const jumlahAwal = local.txs.length;
const akunAwal = local.accounts.length;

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

// kode dibuat dari sisi hub (loopback) — sama seperti yang muncul di terminal
const pairRes = await (await fetch(`http://127.0.0.1:${HUB_PORT}/api/pair/start`, { method: 'POST' })).json();
const code = pairRes.code;

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--force-color-profile=srgb', '--remote-debugging-port=' + CDP,
  '--user-data-dir=C:\\Users\\Dzaha\\AccioWork\\2026-11-24-20-42-06\\truefinace\\.chrome-pair',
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
    source: `localStorage.setItem('truefinace.db', ${JSON.stringify(JSON.stringify(local))}); localStorage.removeItem('truefinace.sync');`
  });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${APP}#/pengaturan` });
  await sleep(1600);
  await ev(`document.documentElement.dataset.theme = 'light'; 'ok'`);
  await sleep(300);

  const kartuAda = await ev(`!!document.querySelector('[data-tour="pengaturan-sync"]')`);
  hasil.kartuSyncTampil = kartuAda;
  await shot('sync-sebelum', 1440, 1100);

  // isi form seperti pengguna
  await ev(`(() => {
    const set = (sel, val) => {
      const el = document.querySelector(sel);
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    set('#sync-url', 'http://127.0.0.1:${HUB_PORT}');
    set('#sync-code', '${code}');
    return true;
  })()`);
  await sleep(200);
  const tombolAktif = await ev(`(() => {
    const b = [...document.querySelectorAll('[data-tour="pengaturan-sync"] button')].find((x) => /Pasangkan/.test(x.textContent));
    return b ? !b.disabled : false;
  })()`);
  hasil.tombolAktif = tombolAktif;

  await ev(`[...document.querySelectorAll('[data-tour="pengaturan-sync"] button')].find((x) => /Pasangkan/.test(x.textContent))?.click(); 'ok'`);
  await sleep(2600);

  hasil.setelahPasang = await ev(`(() => {
    const cfg = localStorage.getItem('truefinace.sync');
    const db = JSON.parse(localStorage.getItem('truefinace.db'));
    const kartu = document.querySelector('[data-tour="pengaturan-sync"]');
    return {
      punyaToken: !!cfg && !!JSON.parse(cfg).token,
      namaPerangkat: cfg ? JSON.parse(cfg).deviceName : null,
      badge: kartu?.querySelector('.badge')?.textContent?.trim() ?? '',
      transaksi: db.txs.length,
      akun: db.accounts.length
    };
  })()`);

  await ev(`document.documentElement.dataset.theme = 'dark'; 'ok'`);
  await sleep(300);
  await shot('sync-sesudah', 1440, 1100);

  // hub harus sudah menerima data dari aplikasi
  const hubDb = JSON.parse(await readFile(join(dir, 'db.json'), 'utf8'));
  hasil.hub = { transaksi: hubDb.txs.length, akun: hubDb.accounts.length };

  // HP 390
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(600);
  await ev(`document.documentElement.dataset.theme = 'light'; 'ok'`);
  await sleep(300);
  hasil.overflowMobile = await ev('document.documentElement.scrollWidth - document.documentElement.clientWidth');
  await shot('sync-mobile', 390, 4000, 2);

  hasil.dataUtuh = hasil.setelahPasang.transaksi === jumlahAwal && hasil.setelahPasang.akun === akunAwal;
  hasil.hubMenerima = hasil.hub.transaksi === jumlahAwal && hasil.hub.akun === akunAwal;
  hasil.consoleErrors = errors;
  hasil.lulus = kartuAda && tombolAktif && hasil.setelahPasang.punyaToken && hasil.dataUtuh && hasil.hubMenerima && errors.length === 0;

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

