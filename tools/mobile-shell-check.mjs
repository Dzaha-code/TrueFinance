/**
 * Memeriksa tata letak shell di ukuran HP: bar atas harus memberi ruang untuk
 * status bar (jam, baterai, sinyal) dan bottom-nav memberi ruang untuk gesture bar.
 *
 * Chrome desktop tidak punya inset sistem, jadi nilai `--safe-top` / `--safe-bottom`
 * disuntikkan lewat inline style untuk meniru HP. Yang diuji adalah reaksi tata
 * letak terhadap inset itu, bukan angka inset perangkat.
 *
 * Jalankan: node tools/mobile-shell-check.mjs  (butuh server di TF_BASE)
 */
import { spawn } from 'node:child_process';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9337;
const BASE = process.env.TF_BASE ?? 'http://localhost:5275';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=' + process.cwd() + '/.chrome-mobile',
  'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe'] });

async function waitForDevtools() {
  for (let i = 0; i < 40; i++) {
    try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) return; } catch { /* belum */ }
    await sleep(250);
  }
  throw new Error('DevTools tidak merespons');
}

await waitForDevtools();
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

async function setViewport(width, height) {
  await send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 2, mobile: true,
    screenWidth: width, screenHeight: height
  });
}

await send('Page.enable');
await send('Runtime.enable');

const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ---------- 390 x 844 (HP umum) ----------
await setViewport(390, 844);
await send('Page.navigate', { url: `${BASE}/index-demo.html` });
await sleep(1800);

// tiru status bar 32px + gesture bar 20px
await evaluate(`(() => {
  const r = document.documentElement;
  r.style.setProperty('--safe-top', '32px');
  r.style.setProperty('--safe-bottom', '20px');
  return true;
})()`);
await sleep(400);

const metrics = await evaluate(`(() => {
  const nav = getComputedStyle(document.querySelector('.topnav'));
  const main = getComputedStyle(document.querySelector('.main'));
  const bnav = document.querySelector('.bnav');
  const bs = getComputedStyle(bnav);
  const topbar = document.querySelector('.topnav').getBoundingClientRect();
  return {
    navPadTop: parseFloat(nav.paddingTop),
    mainPadBottom: parseFloat(main.paddingBottom),
    mainPadLeft: parseFloat(main.paddingLeft),
    bnavPadBottom: parseFloat(bs.paddingBottom),
    bnavVisible: bs.display !== 'none',
    topbarHeight: Math.round(topbar.height),
    overflowX: document.documentElement.scrollWidth - window.innerWidth,
    safeTop: getComputedStyle(document.documentElement).getPropertyValue('--safe-top').trim()
  };
})()`);

check('bar atas memberi ruang status bar', metrics.navPadTop >= 44, `padding-top ${metrics.navPadTop}px (12 + 32)`);
check('bar atas cukup tinggi', metrics.topbarHeight >= 66, `tinggi ${metrics.topbarHeight}px`);
check('bottom-nav memberi ruang gesture bar', metrics.bnavPadBottom >= 26, `padding-bottom ${metrics.bnavPadBottom}px`);
check('bottom-nav tampil di lebar HP', metrics.bnavVisible);
check('isi halaman tidak tertutup bottom-nav', metrics.mainPadBottom >= 112, `padding-bottom ${metrics.mainPadBottom}px`);
check('tidak ada luapan horizontal', metrics.overflowX <= 0, `selisih ${metrics.overflowX}px`);

const shot = await send('Page.captureScreenshot', { format: 'png' });
const { writeFile } = await import('node:fs/promises');
await writeFile('shots/mobile-shell-390.png', Buffer.from(shot.data, 'base64'));

// bar tiruan supaya gambar memperlihatkan area status bar
await evaluate(`(() => {
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;left:0;right:0;top:0;height:32px;z-index:9999;display:flex;align-items:center;justify-content:space-between;padding:0 12px;font:600 12px system-ui;color:#dfe6df;background:transparent';
  bar.textContent = '14:30            ▂▄▆  ▮24%';
  document.body.appendChild(bar);
  return true;
})()`);
await sleep(200);
const shot2 = await send('Page.captureScreenshot', { format: 'png' });
await writeFile('shots/mobile-shell-390-bars.png', Buffer.from(shot2.data, 'base64'));

// ---------- 880 x 700 (celah 861–900px yang dulu tanpa navigasi) ----------
await setViewport(880, 700);
await sleep(500);
const mid = await evaluate(`(() => {
  const bnav = getComputedStyle(document.querySelector('.bnav'));
  const rail = getComputedStyle(document.querySelector('.rail'));
  const pills = getComputedStyle(document.querySelector('.topnav .nav-pills'));
  return { bnav: bnav.display, rail: rail.display, pills: pills.display };
})()`);
check('lebar 880px punya navigasi', mid.bnav === 'grid' || mid.pills === 'flex', `bottom-nav ${mid.bnav}, rail ${mid.rail}, pill ${mid.pills}`);

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} lulus, ${failed} gagal`);
ws.close();
chrome.kill();
process.exit(failed ? 1 : 0);
