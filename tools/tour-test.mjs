// Uji tour berpemandu: auto-start, navigasi langkah, dan penutup "atur akun".
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9339;
const URL = 'http://localhost:5274/index-demo.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--force-color-profile=srgb', '--enable-unsafe-swiftshader',
  '--use-gl=angle', '--use-angle=swiftshader',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=C:\\Users\\Dzaha\\AccioWork\\2026-11-24-20-42-06\\truefinace\\.chrome-t',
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
  await writeFile(`shots/${name}.png`, Buffer.from(data, 'base64'));
};

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL });
await sleep(700);
await evaluate(`localStorage.removeItem('truefinace.db'); location.href='${URL}'; 'ok'`);
await sleep(2600); // biarkan auto-start tour

const first = await evaluate(`document.querySelector('.tour-card h3')?.textContent ?? ''`);
const hasHole = await evaluate(`!!document.querySelector('.tour-hole')`);
await shot('tour-1');

await evaluate(`document.querySelector('.tour-card [data-primary]')?.click(); 'ok'`);
await sleep(900);
const second = await evaluate(`document.querySelector('.tour-card h3')?.textContent ?? ''`);
await shot('tour-2');

// maju sampai langkah terakhir
const titles = [];
for (let i = 0; i < 14; i++) {
  const title = await evaluate(`document.querySelector('.tour-card h3')?.textContent ?? ''`);
  titles.push(title);
  if (title === 'Saatnya atur akunmu') break;
  await evaluate(`document.querySelector('.tour-card [data-primary]')?.click(); 'ok'`);
  await sleep(750);
}
await shot('tour-final');

const cta = await evaluate(`document.querySelector('.tour-card [data-primary]')?.textContent ?? ''`);

// klik pertama hanya membuka konfirmasi, belum menghapus apa pun
await evaluate(`document.querySelector('.tour-card [data-primary]')?.click(); 'ok'`);
await sleep(400);
const confirmStep = await evaluate(`({
  teks: [...document.querySelectorAll('.tour-card button')].map((b) => b.textContent.trim()),
  masihAdaData: (() => { const d = JSON.parse(localStorage.getItem('truefinace.db')); return d.txs.length; })()
})`);
await evaluate(`[...document.querySelectorAll('.tour-card button')].find((b) => b.textContent.trim() === 'Batal')?.click(); 'ok'`);
await sleep(300);
const afterCancel = await evaluate(`({
  tombol: [...document.querySelectorAll('.tour-card button')].map((b) => b.textContent.trim()),
  transaksi: (() => { const d = JSON.parse(localStorage.getItem('truefinace.db')); return d.txs.length; })()
})`);

// konfirmasi lalu benar-benar mulai dari nol
await evaluate(`document.querySelector('.tour-card [data-primary]')?.click(); 'ok'`);
await sleep(300);
await evaluate(`document.querySelector('.tour-card [data-primary]')?.click(); 'ok'`);
await sleep(1200);
const afterSetup = await evaluate(`({
  onboarding: !!document.querySelector('.onb-card'),
  welcome: !!document.querySelector('.welcome'),
  steps: document.querySelector('.onb-steps') ? 'ya' : 'tidak',
  bodyText: document.body.innerText.slice(0, 120)
})`);
await shot('tour-after');

// uji tombol Kembali pada langkah akun
await evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Mulai')?.click(); 'ok'`);
await sleep(500);
const step1 = await evaluate(`({
  heading: document.querySelector('.onb-card h1')?.textContent ?? '',
  hasBack: [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Kembali')
})`);
await evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Kembali')?.click(); 'ok'`);
await sleep(500);
const backToWelcome = await evaluate(`!!document.querySelector('.welcome')`);

console.log(JSON.stringify({
  autoStartTitle: first,
  holeVisible: hasHole,
  secondTitle: second,
  visited: titles.length,
  lastTitle: titles[titles.length - 1],
  finalCta: cta.trim(),
  confirmStep,
  afterCancel,
  afterSetup,
  backButton: { ...step1, kembaliKeWelcome: backToWelcome },
  consoleErrors: errors
}, null, 2));

ws.close();
chrome.kill();
