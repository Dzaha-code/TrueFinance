// Tangkapan beranda untuk dua keadaan: data kosong (akun ada, transaksi nol)
// dan data contoh. Sekaligus mengukur apakah ada sel bento yang "bolong".
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { seedDemo } from '../src/data/seed.ts';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9343;
const URL = 'http://localhost:5274/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeEmptyish() {
  const db = seedDemo();
  db.meta.demo = false;
  db.settings.onboarded = true;
  db.settings.tourDone = true;
  db.txs = [];
  db.budgets = [];
  db.recurring = [];
  db.goals = [];
  db.contributions = [];
  db.assets = [];
  db.assetTxs = [];
  db.valuations = [];
  db.debts = [];
  db.debtPayments = [];
  return db;
}

function makeDemo() {
  const db = seedDemo();
  db.settings.tourDone = true;
  return db;
}

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--force-color-profile=srgb', '--enable-unsafe-swiftshader',
  '--use-gl=angle', '--use-angle=swiftshader',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=C:\\Users\\Dzaha\\AccioWork\\2026-11-24-20-42-06\\truefinace\\.chrome-s',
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

async function shot(name, width, height, scale = 1) {
  const full = await evaluate('Math.min(4000, Math.max(document.body.scrollHeight, document.documentElement.scrollHeight))');
  const { data } = await send('Page.captureScreenshot', {
    format: 'png', captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height: Math.min(height, full), scale }
  });
  await writeFile(`shots/${name}.png`, Buffer.from(data, 'base64'));
  return { name, w: width * scale, h: Math.min(height, full) * scale };
}

const rows = () => evaluate(`(() => {
  const grid = document.querySelector('.bento');
  if (!grid) return null;
  const kids = [...grid.children].map((el) => el.getBoundingClientRect());
  const byTop = {};
  for (const r of kids) (byTop[Math.round(r.top)] ??= []).push(Math.round(r.height));
  return Object.entries(byTop).map(([top, hs]) => ({ top: +top, tinggi: hs, selisih: Math.max(...hs) - Math.min(...hs) }));
})()`);

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });

// ---- keadaan 1: akun ada, transaksi kosong
const inj1 = await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `localStorage.setItem('truefinace.db', ${JSON.stringify(JSON.stringify(makeEmptyish()))});`
});
await send('Page.navigate', { url: URL });
await sleep(1400);
await evaluate(`document.documentElement.dataset.theme = 'dark'; 'ok'`);
await sleep(400);
const emptyRows = await rows();
const emptyShot = await shot('d-kosong', 1440, 1400);

// ---- keadaan 2: data contoh penuh
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj1.identifier });
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `localStorage.setItem('truefinace.db', ${JSON.stringify(JSON.stringify(makeDemo()))});`
});
await send('Page.navigate', { url: URL });
await sleep(1600);
await evaluate(`document.documentElement.dataset.theme = 'dark'; 'ok'`);
await sleep(400);
const demoRows = await rows();
const tourAda = await evaluate(`!!document.querySelector('.tour-card')`);
const demoShot = await shot('d-beranda-final', 1440, 1400);

// ---- keadaan 3: mobile 390
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await sleep(600);
const overflow = await evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth');
const mobileShot = await shot('m-beranda-final', 390, 844, 2);

console.log(JSON.stringify({
  emptyRows, demoRows, tourAda, overflowMobile: overflow,
  emptyShot, demoShot, mobileShot, consoleErrors: errors
}, null, 2));

ws.close();
chrome.kill();
