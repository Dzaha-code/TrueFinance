// Cek apakah headless Chrome melaporkan prefers-reduced-motion, dan apakah
// latar WebGL benar-benar dipasang di layar sambutan.
import { spawn } from 'node:child_process';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP = 9365;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
  '--remote-debugging-port=' + CDP,
  '--user-data-dir=C:\\Users\\Dzaha\\AccioWork\\2026-11-24-20-42-06\\truefinace\\.chrome-motion',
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
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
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

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 820, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:5274/index.html' });
await sleep(2500);

await sleep(2200);
const shot = await send('Page.captureScreenshot', { format: 'png' });
await (await import('node:fs/promises')).writeFile('shots/welcome-check.png', Buffer.from(shot.data, 'base64'));

console.log(await ev(`JSON.stringify({
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  stage: document.querySelector('.welcome')?.dataset.stage ?? null,
  still: document.querySelector('.welcome')?.dataset.still ?? null,
  canvasAda: !!document.querySelector('.welcome-bg canvas'),
  canvasSize: (() => { const c = document.querySelector('.welcome-bg canvas'); return c ? c.width + 'x' + c.height : null; })()
}, null, 2)`));

ws.close();
chrome.kill();
