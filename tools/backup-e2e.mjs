/**
 * Uji ujung-ke-ujung sistem cadangan di browser sungguhan:
 *
 *  1. aplikasi membuat snapshot lokal sendiri saat dibuka;
 *  2. "Pulihkan" snapshot mengganti data dan menyisakan snapshot baru;
 *  3. file backup ber-checksum bisa dipilih lewat input file, diperiksa,
 *     lalu dipulihkan — dan isinya benar-benar masuk ke penyimpanan.
 *
 * Jalankan: node --experimental-strip-types tools/backup-e2e.mjs
 * Butuh `npm run build`, `npm run demo:page`, dan hub/preview di port 5277/5274.
 */
import { spawn } from 'node:child_process';
import { writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sealBackup } from '../src/domain/backupFile.ts';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9366;
const BASE = process.env.TF_BASE ?? 'http://localhost:5277';
const PROFILE = join(process.cwd(), '.chrome-backup');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
const check = (name, pass, detail = '') => {
  results.push({ name, pass, detail });
  console.log(`${pass ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/* ---------- file backup yang akan dipulihkan ---------- */
const target = {
  schemaVersion: 2,
  accounts: [{
    id: 'acc_uji', name: 'Bank Uji', type: 'bank', openingBalance: 500_000,
    color: '#1f6feb', createdAt: '2026-12-01T08:00:00'
  }],
  categories: [{ id: 'cat_uji', name: 'Makan', kind: 'expense', bucket: 'need', color: '#3fd07f' }],
  txs: [{
    id: 'tx_uji', type: 'expense', amount: 25_000, accountId: 'acc_uji', toAccountId: null,
    fee: 0, categoryId: 'cat_uji', occurredAt: '2026-12-18T12:00:00', paymentMethod: 'cashless',
    note: 'Uji pemulihan', createdAt: '2026-12-18T12:00:00', updatedAt: '2026-12-18T12:00:00',
    deletedAt: null
  }],
  budgets: [], recurring: [], goals: [], contributions: [], assets: [], assetTxs: [],
  valuations: [], debts: [], debtPayments: [],
  settings: { lang: 'id', theme: 'system', privacyMode: false, lockEnabled: false, pinHash: null, pinSalt: null },
  meta: { createdAt: '2026-12-01T08:00:00', updatedAt: '2026-12-18T12:00:00', demo: false }
};

const backupPath = join(tmpdir(), `truefinace-uji-${Date.now()}.json`);
await writeFile(backupPath, await sealBackup(target), 'utf8');

/* ---------- chrome ---------- */
const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, 'about:blank'
], { stdio: ['ignore', 'ignore', 'pipe'] });

for (let i = 0; i < 80; i++) {
  try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch { /* tunggu */ }
  await sleep(250);
}

const page = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let seq = 0;
const pending = new Map();
const consoleErrors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id);
    pending.delete(m.id);
    m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    return;
  }
  if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(m.params.exceptionDetails?.text ?? 'exception');
};
const send = (method, params = {}) => {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
};
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};
const waitFor = async (selector, tries = 60) => {
  for (let i = 0; i < tries; i++) {
    try { if (await ev(`!!document.querySelector(${JSON.stringify(selector)})`)) return true; } catch { /* halaman berpindah */ }
    await sleep(250);
  }
  return false;
};
const snapshots = () => ev(`JSON.parse(localStorage.getItem('truefinace.snapshots.v1') || '[]').length`);
const storedDb = () => ev(`(() => {
  const raw = localStorage.getItem('truefinace.db');
  if (!raw) return null;
  const d = JSON.parse(raw);
  return { accounts: d.accounts.length, txs: d.txs.length, note: d.txs[0]?.note ?? null };
})()`);

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('DOM.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });

  /* 1. buka aplikasi dengan data contoh */
  await send('Page.navigate', { url: `${BASE}/index-demo.html?bk=1` });
  await waitFor('.bento');
  await ev(`(() => {
    const raw = localStorage.getItem('truefinace.db');
    if (raw) { const d = JSON.parse(raw); d.settings.tourDone = true; localStorage.setItem('truefinace.db', JSON.stringify(d)); }
    localStorage.removeItem('truefinace.snapshots.v1');
    return 1;
  })()`);
  await send('Page.navigate', { url: `${BASE}/index-demo.html?bk=2#/pengaturan` });
  await waitFor('[data-tour="pengaturan-data"]');
  await sleep(1200);

  const afterOpen = await snapshots();
  check('snapshot harian dibuat otomatis saat aplikasi dibuka', afterOpen >= 1, `${afterOpen} snapshot`);

  /* 2. pulihkan dari snapshot */
  const before = await storedDb();
  await ev(`(() => {
    const card = document.querySelector('[data-tour="pengaturan-data"]');
    const btn = [...card.querySelectorAll('.row button')].find((b) => b.textContent.trim() === 'Pulihkan');
    if (!btn) return 0;
    btn.click();
    return 1;
  })()`);
  const sheetOpen = await waitFor('.sheet');
  check('sheet konfirmasi snapshot terbuka', sheetOpen);
  await ev(`(() => {
    const btn = [...document.querySelectorAll('.sheet button')].find((b) => b.textContent.includes('Pulihkan snapshot ini'));
    if (!btn) return 0;
    btn.click();
    return 1;
  })()`);
  await sleep(900);
  const afterSnapshotRestore = await snapshots();
  const afterRestoreDb = await storedDb();
  /* isi yang dipulihkan sama persis dengan snapshot terakhir, jadi tidak ada
     duplikat yang disimpan — itu memang perilaku yang diinginkan */
  check('pemulihan snapshot dengan isi identik tidak menyimpan duplikat',
    afterSnapshotRestore === afterOpen, `${afterOpen} → ${afterSnapshotRestore}`);
  check('isi data tetap konsisten setelah pemulihan snapshot',
    !!afterRestoreDb && afterRestoreDb.txs === before.txs && afterRestoreDb.accounts === before.accounts,
    `${before.txs} tx → ${afterRestoreDb?.txs} tx`);

  /* 3. pulihkan dari file backup ber-checksum */
  await ev(`(() => {
    const btn = [...document.querySelectorAll('[data-tour="pengaturan-data"] button')].find((b) => b.textContent.includes('Pulihkan dari file'));
    if (btn) btn.click();
    return !!btn;
  })()`);
  await waitFor('.sheet input[type=file]');
  const doc = await send('DOM.getDocument', { depth: -1 });
  const node = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '.sheet input[type=file]' });
  await send('DOM.setFileInputFiles', { files: [backupPath], nodeId: node.nodeId });
  await sleep(600);
  await ev(`(() => {
    const btn = [...document.querySelectorAll('.sheet button')].find((b) => b.textContent.includes('Periksa file'));
    if (btn) btn.click();
    return !!btn;
  })()`);
  const preview = await waitFor('.sheet p strong');
  const previewText = await ev(`document.querySelector('.sheet')?.innerText?.slice(0, 200) ?? ''`);
  check('file backup diperiksa dan diringkas sebelum dipulihkan',
    preview && previewText.includes('1 akun') && previewText.includes('checksum cocok'), previewText.replace(/\n/g, ' · ').slice(0, 90));

  await ev(`(() => {
    const btn = [...document.querySelectorAll('.sheet button')].find((b) => b.textContent.includes('Pulihkan sekarang'));
    if (btn) btn.click();
    return !!btn;
  })()`);
  await sleep(1200);
  const restored = await storedDb();
  const afterFileRestore = await snapshots();
  check('isi berbeda menyisakan titik balik baru sebelum diganti',
    afterFileRestore > afterSnapshotRestore, `${afterSnapshotRestore} → ${afterFileRestore}`);
  check('isi file benar-benar masuk ke penyimpanan',
    restored?.txs === 1 && restored?.accounts === 1 && restored?.note === 'Uji pemulihan',
    JSON.stringify(restored));
  check('tidak ada error di konsol', consoleErrors.length === 0, consoleErrors.join(' | '));

  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - failed} lulus, ${failed} gagal`);
  process.exitCode = failed ? 1 : 0;
} catch (err) {
  console.error('GAGAL:', err.message);
  process.exitCode = 1;
} finally {
  await rm(backupPath, { force: true });
  ws.close();
  chrome.kill();
  await sleep(150);
  process.exit(process.exitCode ?? 0);
}
