/**
 * Uji end-to-end fitur "Nyalakan hub" di aplikasi desktop hasil build.
 * Aplikasi dijalankan dengan profil WebView2 terpisah (tidak menyentuh data
 * pengguna), lalu dikendalikan lewat remote debugging WebView2.
 *
 * Jalankan:
 *   node --experimental-strip-types tools/desktop-hub-check.mjs <path-exe>
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { seedDemo } from '../src/data/seed.ts';

const EXE = process.argv[2] ?? 'src-tauri/target/release/truefinace.exe';
const PORT = 9223;
const HUB_PORT = 5277;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

mkdirSync('.toolchain/webview-test', { recursive: true });
const db = seedDemo();

// HUB_CHECK_CWD memaksa folder kerja lain, supaya yang terpakai benar-benar
// berkas di folder resources (meniru aplikasi hasil pemasangan), bukan folder proyek.
const RUN_CWD = process.env.HUB_CHECK_CWD || process.cwd();

const app = spawn(EXE, [], {
  cwd: RUN_CWD,
  env: {
    ...process.env,
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}`,
    WEBVIEW2_USER_DATA_FOLDER: process.cwd() + '\\.toolchain\\webview-test'
  },
  stdio: ['ignore', 'ignore', 'pipe']
});

const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

async function findTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page;
    } catch { /* belum siap */ }
    await sleep(500);
  }
  return null;
}

const target = await findTarget();
if (!target) {
  console.log('GAGAL  WebView2 tidak membuka port debugging');
  app.kill();
  process.exit(1);
}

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

await send('Page.enable');
await send('Runtime.enable');
await sleep(1200);

// profil baru = belum ada data; tanam data contoh lewat localStorage lalu muat ulang
await evaluate(`localStorage.setItem('truefinace.db', ${JSON.stringify(JSON.stringify(db))}); true`);
await send('Page.reload');
await sleep(2500);

// lewati panduan
await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Lewati');
  if (b) b.click();
  return !!b;
})()`);
await sleep(600);

check('aplikasi desktop tampil', await evaluate("!!document.querySelector('.rail')"));

// buka Pengaturan dan tekan tombol hub
await evaluate("location.hash = '#/pengaturan'; true");
await sleep(1200);
const clicked = await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /nyalakan hub/i.test(x.textContent));
  if (b) b.click();
  return !!b;
})()`);
check('tombol "Nyalakan hub" ada', clicked);

let sheetText = '';
for (let i = 0; i < 30; i++) {
  await sleep(1000);
  sheetText = await evaluate("document.querySelector('.overlay .sheet')?.innerText ?? ''");
  if (/Kode 6 angka|sudah dipasangkan|npm run hub/i.test(sheetText)) break;
}
writeFileSync('.toolchain/hub-sheet.txt', sheetText, 'utf8');

const address = sheetText.match(/http:\/\/[\d.]+:5277/)?.[0] ?? '';
const code = sheetText.match(/\b(\d{3})\s(\d{3})\b/)?.[0] ?? '';
check('hub menyala dan alamat LAN tampil', Boolean(address), address || 'tidak ada alamat');
check('kode 6 angka tampil tanpa terminal', Boolean(code), code || 'tidak ada kode');

// hub benar-benar melayani permintaan
try {
  const health = await (await fetch(`http://127.0.0.1:${HUB_PORT}/health`)).json();
  check('hub menjawab /health', health?.ok === true, `rev ${health?.rev} · ${health?.devices} perangkat`);
} catch (err) {
  check('hub menjawab /health', false, String(err));
}

// tombol "Sambungkan komputer ini" harus benar-benar memasangkan perangkat
const pairClicked = await evaluate(`(() => {
  const b = [...document.querySelectorAll('.overlay button')].find((x) => /sambungkan komputer ini/i.test(x.textContent));
  if (b) b.click();
  return !!b;
})()`);
check('tombol sambungkan tersedia', pairClicked);
await sleep(3500);
const syncCfg = await evaluate("localStorage.getItem('truefinace.sync')");
let parsed = null;
try { parsed = syncCfg ? JSON.parse(syncCfg) : null; } catch { /* rusak */ }
check('komputer tersimpan sebagai perangkat hub', Boolean(parsed?.deviceId), parsed ? `device ${parsed.deviceId}` : 'tidak ada konfigurasi');

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} lulus, ${failed} gagal`);
ws.close();
app.kill();

// hentikan hub yang tadi dinyalakan aplikasi (hanya proses yang memakai port 5277)
try {
  const { execSync } = await import('node:child_process');
  const out = execSync(`netstat -ano -p tcp | findstr :${HUB_PORT}`, { encoding: 'utf8' });
  const pid = out.split(/\r?\n/).map((l) => l.trim().split(/\s+/).pop()).filter((p) => /^\d+$/.test(p))[0];
  if (pid) execSync(`taskkill /PID ${pid} /T /F`);
} catch { /* hub mungkin sudah berhenti */ }

process.exit(failed ? 1 : 0);
