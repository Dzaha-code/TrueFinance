// Memotret layar sambutan pada beberapa waktu untuk memeriksa animasi & glow.
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9337;
const URL = 'http://localhost:5274/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--force-color-profile=srgb', '--enable-unsafe-swiftshader',
  '--use-gl=angle', '--use-angle=swiftshader',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=C:\\Users\\Dzaha\\AccioWork\\2026-11-24-20-42-06\\truefinace\\.chrome-w',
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
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 820, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL });
await sleep(600);
await evaluate(`localStorage.removeItem('truefinace.db'); location.reload(); 'ok'`);
await sleep(700);
await evaluate(`document.documentElement.dataset.theme='dark'; 'ok'`);

const shots = [
  ['welcome-08', 800],
  ['welcome-18', 1000],
  ['welcome-30', 1200],
  ['welcome-60', 3000]
];

let elapsed = 0;
for (const [name, wait] of shots) {
  await sleep(wait);
  elapsed += wait;
  const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 900, height: 820, scale: 1 } });
  await writeFile(`shots/${name}.png`, Buffer.from(data, 'base64'));
  console.log(name, 'at', elapsed, 'ms');
}

// mobile
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await sleep(800);
const { data: mob } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 390, height: 844, scale: 1 } });
await writeFile('shots/welcome-mobile.png', Buffer.from(mob, 'base64'));

const gl = await evaluate(`(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2'); return g ? 'webgl2 ok' : 'no webgl2'; })()`);
console.log('webgl:', gl);

ws.close();
chrome.kill();
