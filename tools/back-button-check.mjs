/**
 * Menguji perilaku tombol back (Android memanggil popstate yang sama):
 * 1. Sheet terbuka + back → sheet tertutup, halaman tidak berpindah.
 * 2. Sheet ditutup lewat tombol → tidak ada entri riwayat tersisa (back berikutnya
 *    tidak membuka/menutup apa pun).
 *
 * Jalankan: node tools/back-button-check.mjs  (butuh vite preview di port 5274)
 */
import { spawn } from 'node:child_process';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9336;
const BASE = process.env.TF_BASE ?? 'http://localhost:5274';
const DEMO = `${BASE}/index-demo.html`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--hide-scrollbars',
  '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=' + process.cwd() + '/.chrome-back',
  'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe'] });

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
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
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

await send('Page.enable');
await send('Runtime.enable');
await send('Page.navigate', { url: DEMO });
await sleep(1600);

const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const hasSheet = '!!document.querySelector(".sheet")';
const openSheet = `(() => { const b = document.querySelector('[data-tour="tambah"]'); if (!b) return false; b.click(); return true; })()`;

// --- 1. back menutup sheet ---
const opened = await evaluate(openSheet);
await sleep(350);
check('sheet terbuka setelah tombol Catat', opened && (await evaluate(hasSheet)), await evaluate('location.hash || "(kosong)"'));

const hashBefore = await evaluate('location.hash');
await evaluate('history.back()');
await sleep(450);
const sheetAfterBack = await evaluate(hasSheet);
const hashAfterBack = await evaluate('location.hash');
check('back menutup sheet', !sheetAfterBack, sheetAfterBack ? 'sheet masih terbuka' : 'sheet tertutup');
check('back tidak memindahkan halaman', hashBefore === hashAfterBack, `${hashBefore} → ${hashAfterBack}`);

// --- 2. tutup lewat tombol: tidak menyisakan entri riwayat ---
await evaluate(openSheet);
await sleep(350);
await evaluate('document.querySelector(".sheet-head .icon-btn.close")?.click()');
await sleep(450);
const sheetAfterClose = await evaluate(hasSheet);
const stateAfterClose = await evaluate('JSON.stringify(history.state)');
check('tombol tutup menutup sheet', !sheetAfterClose);
check('entri riwayat sheet dibersihkan', !String(stateAfterClose).includes('tfSheet'), `history.state = ${stateAfterClose}`);

// back berikutnya tidak boleh membuka apa pun
await evaluate('history.back()');
await sleep(400);
check('back setelah tutup tidak memunculkan sheet', !(await evaluate(hasSheet)));

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} lulus, ${failed} gagal`);
ws.close();
chrome.kill();
process.exit(failed ? 1 : 0);
