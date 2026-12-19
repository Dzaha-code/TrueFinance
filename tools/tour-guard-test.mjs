// Uji pengaman tour: panduan tidak boleh mengosongkan data pengguna sendiri,
// plus cek bento tidak menyisakan lubang dan animasi pindah halaman aktif.
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { seedDemo } from '../src/data/seed.ts';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9341;
const URL = 'http://localhost:5274/index.html';
const OUT = 'shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// data "milik pengguna": isi contoh, tapi bukan mode demo
const db = seedDemo();
db.meta.demo = false;
db.settings.onboarded = true;
db.settings.tourDone = true;
const snapshot = {
  accounts: db.accounts.length,
  txs: db.txs.length,
  categories: db.categories.length
};

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--force-color-profile=srgb', '--enable-unsafe-swiftshader',
  '--use-gl=angle', '--use-angle=swiftshader',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=C:\\Users\\Dzaha\\AccioWork\\2026-11-24-20-42-06\\truefinace\\.chrome-g',
  'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe'] });

for (let i = 0; i < 40; i++) {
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
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? reject(new Error(m.error.message)) : resolve(m.result);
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
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
};
const shot = async (name) => {
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1440, height: 1000, scale: 1 } });
  await writeFile(`${OUT}/${name}.png`, Buffer.from(data, 'base64'));
};

await send('Page.enable');
await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `localStorage.setItem('truefinace.db', ${JSON.stringify(JSON.stringify(db))});`
});
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL });
await sleep(1400);

// tema terang supaya kebal auto-dark headless
await evaluate(`document.documentElement.dataset.theme = 'light'; 'ok'`);
await sleep(250);

const before = await evaluate(`(() => {
  const raw = localStorage.getItem('truefinace.db');
  const d = JSON.parse(raw);
  return {
    accounts: d.accounts.length,
    txs: d.txs.length,
    onboardingTampil: !!document.querySelector('.onb-card'),
    saldoTeks: document.querySelector('[data-tour="saldo"] .balance')?.innerText ?? ''
  };
})()`);

// ukur lubang bento: kartu dalam satu baris harus sama tinggi
const bento = await evaluate(`(() => {
  const grid = document.querySelector('.bento');
  if (!grid) return null;
  const kids = [...grid.children].map((el) => {
    const r = el.getBoundingClientRect();
    return { cls: el.className, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
  });
  const rows = {};
  for (const k of kids) (rows[k.top] ??= []).push(k);
  const perRow = Object.entries(rows).map(([top, items]) => ({
    top: Number(top),
    items: items.length,
    tinggi: items.map((i) => i.bottom - i.top),
    selisih: Math.max(...items.map((i) => i.bottom - i.top)) - Math.min(...items.map((i) => i.bottom - i.top))
  }));
  return { anak: kids.length, baris: perRow, alignItems: getComputedStyle(grid).alignItems };
})()`);

const anim = await evaluate(`(() => {
  const p = document.querySelector('.page');
  const cs = p ? getComputedStyle(p) : null;
  return { adaPage: !!p, animasi: cs?.animationName ?? '', durasi: cs?.animationDuration ?? '' };
})()`);

// buka panduan dari rail
await evaluate(`document.querySelector('.rail [aria-label="Panduan"]')?.click(); 'ok'`);
await sleep(900);
const opened = await evaluate(`document.querySelector('.tour-card h3')?.textContent ?? ''`);

const titles = [];
for (let i = 0; i < 16; i++) {
  const title = await evaluate(`document.querySelector('.tour-card h3')?.textContent ?? ''`);
  titles.push(title);
  if (title === 'Panduan selesai' || title === 'Saatnya atur akunmu') break;
  await evaluate(`document.querySelector('.tour-card [data-primary]')?.click(); 'ok'`);
  await sleep(820);
}

const finalStep = await evaluate(`({
  judul: document.querySelector('.tour-card h3')?.textContent ?? '',
  isi: document.querySelector('.tour-card p')?.textContent ?? '',
  tombol: [...document.querySelectorAll('.tour-card button')].map((b) => b.textContent.trim())
})`);
await shot('tour-guard-final');

await evaluate(`document.querySelector('.tour-card [data-primary]')?.click(); 'ok'`);
await sleep(700);

const after = await evaluate(`(() => {
  const raw = localStorage.getItem('truefinace.db');
  const d = JSON.parse(raw);
  return {
    overlayTutup: !document.querySelector('.tour-card'),
    onboardingTampil: !!document.querySelector('.onb-card'),
    accounts: d.accounts.length,
    txs: d.txs.length
  };
})()`);

console.log(JSON.stringify({
  snapshot,
  before,
  bento,
  anim,
  opened,
  langkahDikunjungi: titles.length - 1,
  finalStep,
  after,
  dataUtuh: after.accounts === before.accounts && after.txs === before.txs,
  consoleErrors: errors
}, null, 2));

ws.close();
chrome.kill();
