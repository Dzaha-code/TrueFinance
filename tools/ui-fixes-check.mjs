/**
 * Uji regresi tiga perbaikan UI:
 * 1. Tirai dialog tetap gelap di tema gelap (dulu memakai --ink yang hampir putih).
 * 2. Layar kunci menerima ketikan keyboard fisik (angka, Backspace), tanpa klik.
 * 3. Tombol hub muncul di Pengaturan tanpa menyuruh pengguna mengetik perintah.
 *
 * Jalankan: node tools/ui-fixes-check.mjs   (butuh server di TF_BASE)
 */
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9339;
const BASE = process.env.TF_BASE ?? 'http://localhost:5275';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=' + process.cwd() + '/.chrome-fix',
  'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe'] });

for (let i = 0; i < 40; i++) {
  try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch { /* belum */ }
  await sleep(250);
}
const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let seq = 0;
const pending = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? reject(new Error(m.error.message)) : resolve(m.result);
  }
};
const send = (method, params = {}) => {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
};
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
};
const key = async (k, code) => {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, text: k.length === 1 ? k : undefined, windowsVirtualKeyCode: k.charCodeAt(0) });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code });
  await sleep(120);
};

await send('Page.enable');
await send('Runtime.enable');
// profil Chrome dipakai ulang antar-jalan; bersihkan data supaya seed (termasuk PIN uji) segar
try { await send('Storage.clearDataForOrigin', { origin: BASE, storageTypes: 'local_storage' }); } catch { /* diabaikan */ }
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false, screenWidth: 1280, screenHeight: 900 });
await send('Page.navigate', { url: `${BASE}/index-demo.html` });
await sleep(1800);

// panduan otomatis menutupi dialog; lewati supaya pengukuran bersih
await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Lewati');
  if (b) b.click();
  return !!b;
})()`);
await sleep(400);

const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// aplikasi terkunci sejak awal (lockEnabled pada data uji) → buka dulu
if (await evaluate("!!document.querySelector('.lock-card')")) {
  for (const d of ['1', '2', '3', '4', '5', '6']) await key(d, `Digit${d}`);
  await sleep(900);
}
check('PIN uji membuka aplikasi', !(await evaluate("!!document.querySelector('.lock-card')")));

// ---------- 1. tirai dialog di tema gelap ----------
await evaluate("document.documentElement.dataset.theme='dark'; true");
await evaluate(`(() => { const b = document.querySelector('[data-tour="tambah"]'); b && b.click(); return true; })()`);
await sleep(500);
const scrim = await evaluate(`(() => {
  const el = document.querySelector('.overlay');
  if (!el) return null;
  return getComputedStyle(el).backgroundColor;
})()`);
const scrimDark = (() => {
  if (!scrim) return false;
  const m = scrim.match(/rgba?\(([^)]+)\)/);
  if (!m) return false;
  const parts = m[1].split(',').map((n) => parseFloat(n));
  const [r, g, b, a = 1] = parts;
  // tirai harus gelap: rata-rata kanal < 60 dan cukup pekat
  return (r + g + b) / 3 < 60 && a >= 0.4;
})();
check('tirai dialog gelap di tema gelap', scrimDark, scrim ?? 'overlay tidak ada');

const shot = await send('Page.captureScreenshot', { format: 'png' });
await writeFile('shots/dark-overlay.png', Buffer.from(shot.data, 'base64'));

await key('Escape', 'Escape');
await sleep(400);

// ---------- 2. tombol hub ada di Pengaturan ----------
await evaluate("location.hash = '#/pengaturan'; true");
await sleep(900);
const hubBtn = await evaluate(`(() => {
  const buttons = [...document.querySelectorAll('button')].map((b) => b.textContent.trim());
  return buttons.find((t) => /nyalakan hub|salin perintah hub/i.test(t)) ?? null;
})()`);
check('tombol hub tersedia tanpa terminal', Boolean(hubBtn), hubBtn ?? 'tidak ditemukan');

const mentionsCmd = await evaluate("/npm run hub/i.test(document.body.innerText)");
check('tidak lagi menyuruh pengguna mengetik npm run hub', !mentionsCmd);

// ---------- 3. layar kunci menerima keyboard ----------
await evaluate(`(() => {
  const btn = [...document.querySelectorAll('.rail button')].find((b) => b.getAttribute('aria-label') === 'Kunci aplikasi');
  if (btn) btn.click();
  return !!btn;
})()`);
await sleep(600);
const dots = async () => evaluate("document.querySelectorAll('.pin-dots .on').length");
check('layar kunci tampil', (await evaluate("!!document.querySelector('.lock-card')")));

await key('4', 'Digit4');
check('ketikan angka di keyboard masuk', (await dots()) === 1, `${await dots()} titik aktif`);
await key('5', 'Digit5');
await key('6', 'Digit6');
check('tiga angka tercatat', (await dots()) === 3, `${await dots()} titik aktif`);
await key('Backspace', 'Backspace');
check('Backspace menghapus satu digit', (await dots()) === 2, `${await dots()} titik aktif`);
await key('Enter', 'Enter');
await sleep(300);
check('Enter dengan 2 digit tidak membuka', await evaluate("!!document.querySelector('.lock-card')"));

// PIN uji 123456 diketik penuh dari keyboard → harus terbuka
while ((await dots()) > 0) await key('Backspace', 'Backspace');
for (const d of ['1', '2', '3', '4', '5', '6']) await key(d, `Digit${d}`);
await sleep(900);
check('PIN benar dari keyboard membuka aplikasi', !(await evaluate("!!document.querySelector('.lock-card')")));

// kunci lagi, lalu 5 kali PIN salah → harus ada jeda
await evaluate(`(() => {
  const btn = [...document.querySelectorAll('.rail button')].find((b) => b.getAttribute('aria-label') === 'Kunci aplikasi');
  if (btn) btn.click();
  return !!btn;
})()`);
await sleep(500);
for (let attempt = 0; attempt < 5; attempt++) {
  for (const d of ['9', '9', '9', '9', '9', '9']) await key(d, `Digit${d}`);
  await sleep(400);
}
const cooldownText = await evaluate("document.body.innerText.match(/Terlalu banyak percobaan[^.]*/i)?.[0] ?? ''");
check('5 PIN salah memicu jeda 30 detik', /Terlalu banyak percobaan/.test(cooldownText), cooldownText || 'tidak ada pesan');

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} lulus, ${failed} gagal`);
ws.close();
chrome.kill();
process.exit(failed ? 1 : 0);
