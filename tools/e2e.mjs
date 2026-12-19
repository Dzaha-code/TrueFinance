/**
 * E2E ringan lewat Chrome DevTools Protocol (tanpa dependensi):
 * - ukuran viewport benar (390px / 1440px) via Emulation.setDeviceMetricsOverride
 * - tema dipaksa eksplisit (light/dark) supaya tidak tertukar dengan auto-dark Chrome
 * - tangkapan onboarding (data kosong) + seluruh layar dengan data contoh
 * - uji alur Quick Add: buka, isi nominal, simpan, periksa saldo berubah
 * - kumpulkan error console
 *
 * Jalankan: node tools/e2e.mjs  (butuh `vite preview` di port 5274)
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9333;
const BASE = process.env.TF_BASE ?? 'http://localhost:5274';
const DEMO = `${BASE}/index-demo.html`;
const PLAIN = `${BASE}/index.html`;
const OUT = 'shots';

mkdirSync('shots', { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--hide-scrollbars',
  '--force-color-profile=srgb',
  '--enable-unsafe-swiftshader',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=' + process.cwd() + '/.chrome-e2e',
  'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe'] });

chrome.on('exit', (code) => { if (code) console.error('[chrome exit]', code); });

async function waitForDevtools() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return;
    } catch { /* belum siap */ }
    await sleep(250);
  }
  throw new Error('DevTools tidak merespons');
}

await waitForDevtools();
const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });

let seq = 0;
const pending = new Map();
const consoleErrors = [];

ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
    consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(msg.params.exceptionDetails?.text ?? 'exception');
  }
};

function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text);
  return res.result.value;
}

async function goto(path) {
  await send('Page.navigate', { url: path });
  await sleep(950);
}

async function shot(name, width, height) {
  const scrollHeight = await evaluate('Math.max(document.body.scrollHeight, document.documentElement.scrollHeight)');
  const h = Math.min(scrollHeight, 4000);
  const { data } = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height: h, scale: 1 }
  });
  await writeFile(`${OUT}/${name}.png`, Buffer.from(data, 'base64'));
  return { name, height: h };
}

await send('Page.enable');
await send('Runtime.enable');

const results = [];

// halaman demo harus ada — build menghapus dist, jadi jalankan "npm run demo:page" setelah build
const demoCheck = await fetch(DEMO);
if (!demoCheck.ok || !(await demoCheck.text()).includes("localStorage.setItem('truefinace.db'")) {
  throw new Error('dist/index-demo.html tidak ada. Jalankan: npm run demo:page');
}

/* ---------------- onboarding (data kosong) ---------------- */
await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 820, deviceScaleFactor: 1, mobile: false });
await goto(PLAIN);
await evaluate(`localStorage.removeItem('truefinace.db'); 'ok'`);
await goto(PLAIN);
await evaluate(`document.documentElement.dataset.theme = 'light'; 'ok'`);
await sleep(200);
results.push(await shot('onb-light', 900, 820));
await evaluate(`(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Mulai');
  if (btn) btn.click();
  return true;
})()`);
await sleep(350);
results.push(await shot('onb-accounts', 900, 1200));

/* ---------------- desktop: semua layar, tema gelap ---------------- */
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
const pages = ['beranda', 'transaksi', 'rencana', 'aset', 'laporan', 'pengaturan'];

// tandai tour sudah selesai di penyimpanan agar tangkapan layar bersih
// (tour sendiri diuji terpisah di tools/tour-test.mjs)
await goto(`${DEMO}#/beranda`);
await evaluate(`(() => {
  const raw = localStorage.getItem('truefinace.db');
  if (!raw) return 'no-db';
  const data = JSON.parse(raw);
  data.settings.tourDone = true;
  localStorage.setItem('truefinace.db', JSON.stringify(data));
  return 'ok';
})()`);
await send('Page.reload', { ignoreCache: false });
await sleep(1500);

for (const p of pages) {
  await goto(`${DEMO}#/${p}`);
  await evaluate(`document.documentElement.dataset.theme = 'dark'; 'ok'`);
  await sleep(220);
  results.push(await shot(`d-${p}`, 1440, 1000));
}

/* ---------------- desktop terang ---------------- */
await goto(`${DEMO}#/beranda`);
await evaluate(`document.documentElement.dataset.theme = 'light'; 'ok'`);
await sleep(220);
results.push(await shot('d-beranda-light', 1440, 1000));

/* ---------------- galeri desain ---------------- */
await goto(`${DEMO}#/design`);
await evaluate(`document.documentElement.dataset.theme = 'light'; 'ok'`);
await sleep(300);
const swatches = await evaluate(`document.querySelectorAll('.swatch').length`);
results.push(await shot('design-gallery', 1440, 1000));

/* ---------------- mobile 390 ---------------- */
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 860, deviceScaleFactor: 2, mobile: true });
await goto(`${DEMO}#/beranda`);
await evaluate(`document.documentElement.dataset.theme = 'dark'; 'ok'`);
await sleep(220);
const overflow = await evaluate('document.documentElement.scrollWidth - window.innerWidth');
results.push(await shot('m-beranda', 390, 860));

/* ---------------- uji Quick Add ---------------- */
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await goto(`${DEMO}#/beranda`);
await evaluate(`document.documentElement.dataset.theme = 'dark'; 'ok'`);
const before = await evaluate(`document.querySelector('.balance')?.innerText ?? ''`);

const opened = await evaluate(`(() => {
  const btn = document.querySelector('.topnav .actions .btn-accent');
  if (!btn) return 'no-button';
  btn.click();
  return 'clicked';
})()`);
await sleep(350);
const sheetVisible = await evaluate(`!!document.querySelector('#qa-amount')`);

await evaluate(`(() => {
  const el = document.querySelector('#qa-amount');
  if (!el) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(el, '25000');
  el.dispatchEvent(new Event('input', { bubbles: true }));
  const cat = document.querySelector('.sheet .chip');
  if (cat) cat.click();
  return true;
})()`);
await sleep(250);
const { data: qaShot } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1440, height: 1000, scale: 1 } });
await writeFile(`${OUT}/m-quickadd.png`, Buffer.from(qaShot, 'base64'));

await evaluate(`(() => {
  const form = document.querySelector('.sheet form');
  if (!form) return false;
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  return true;
})()`);
await sleep(500);
const after = await evaluate(`document.querySelector('.balance')?.innerText ?? ''`);
const toast = await evaluate(`document.querySelector('.toast')?.innerText ?? ''`);

/* ---------------- privasi: angka jadi bintang ---------------- */
await evaluate(`(() => {
  const btn = document.querySelector('.topnav .privacy-btn');
  if (btn) btn.click();
  return true;
})()`);
await sleep(400);
const masked = await evaluate(`document.querySelector('.balance')?.innerText ?? ''`);
const { data: maskShot } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1440, height: 460, scale: 1 } });
await writeFile(`${OUT}/m-privacy.png`, Buffer.from(maskShot, 'base64'));

const summary = {
  viewportMobileOverflowPx: overflow,
  quickAddOpened: opened === 'clicked' && sheetVisible,
  saldoSebelum: before,
  saldoSesudah: after,
  saldoBerubah: before !== after,
  toast,
  angkaSaatPrivasi: masked,
  privasiMenyamarkan: /[★☆✳＊#░▒≠]/.test(masked),
  consoleErrors,
  screenshots: results.length + 2
};
console.log(JSON.stringify(summary, null, 2));

ws.close();
chrome.kill();



