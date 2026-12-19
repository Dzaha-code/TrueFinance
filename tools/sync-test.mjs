// Uji ujung-ke-ujung TrueFinace Hub: pemasangan kode, gabung dua perangkat,
// dan pengamanan token. Data diambil dari seed demo supaya realistis.
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { seedDemo } from '../src/data/seed.ts';

const PORT = 5391;
const BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dir = await mkdtemp(join(tmpdir(), 'truefinace-hub-'));
const hub = spawn(process.execPath, ['--experimental-strip-types', 'server/hub.mjs'], {
  env: { ...process.env, PORT: String(PORT), TRUEFINACE_DATA: dir },
  stdio: ['ignore', 'pipe', 'pipe']
});
let hubLog = '';
hub.stdout.on('data', (d) => { hubLog += String(d); });
hub.stderr.on('data', (d) => { hubLog += String(d); });

async function waitReady() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) return await res.json();
    } catch { /* belum siap */ }
    await sleep(200);
  }
  throw new Error(`hub tidak siap. Log:\n${hubLog}`);
}

const post = async (path, body, token) => {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body ?? {})
  });
  return { status: res.status, body: await res.json() };
};

const get = async (path, token) => {
  const res = await fetch(`${BASE}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return { status: res.status, body: await res.json() };
};

const results = {};

try {
  const health = await waitReady();
  results.health = { ok: health.ok, devices: health.devices, rev: health.rev };

  // hub sekaligus menyajikan aplikasi untuk HP
  const page = await fetch(`${BASE}/`);
  const html = await page.text();
  results.sajian = { status: page.status, adaRoot: html.includes('id="root"'), adaAset: /assets\/index-[^"]+\.js/.test(html) };

  // --- perangkat A: minta kode (dari komputer hub) lalu klaim
  const start = await post('/api/pair/start');
  results.kodePertama = { status: start.status, panjang: String(start.body.code ?? '').length };

  const claimA = await post('/api/pair/claim', { code: start.body.code, deviceName: 'Komputer' });
  results.pairA = { status: claimA.status, adaToken: Boolean(claimA.body.token) };
  const tokenA = claimA.body.token;

  // kode bekas tidak boleh dipakai lagi
  const reuse = await post('/api/pair/claim', { code: start.body.code, deviceName: 'Penyusup' });
  results.kodeBekasDitolak = reuse.status === 401;

  // --- push awal dari A
  const dbA = seedDemo();
  dbA.meta.demo = false;
  dbA.settings.tourDone = true;
  const jumlahAwal = dbA.txs.length;

  const pushA = await post('/api/state', { db: dbA }, tokenA);
  results.pushA = { status: pushA.status, rev: pushA.body.rev, changed: pushA.body.changed };

  // push ulang data yang sama: tidak boleh menaikkan revisi
  const pushA2 = await post('/api/state', { db: dbA }, tokenA);
  results.pushUlang = { rev: pushA2.body.rev, changed: pushA2.body.changed, revStabil: pushA2.body.rev === pushA.body.rev };

  // --- perangkat B: minta kode dari A, klaim, lalu tambah satu transaksi
  const codeReq = await post('/api/pair/code', {}, tokenA);
  const claimB = await post('/api/pair/claim', { code: codeReq.body.code, deviceName: 'HP Android' });
  results.pairB = { status: claimB.status, nama: claimB.body.name };
  const tokenB = claimB.body.token;

  const pulled = await get('/api/state', tokenB);
  results.pullB = { rev: pulled.body.rev, transaksi: pulled.body.db.txs.length };

  const dbB = pulled.body.db;
  const accountId = dbB.accounts[0].id;
  const now = new Date().toISOString().slice(0, 19);
  dbB.txs.push({
    id: 'tx_uji_hp',
    type: 'expense',
    amount: 12_500,
    accountId,
    toAccountId: null,
    fee: 0,
    categoryId: dbB.categories[0].id,
    occurredAt: now,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    note: 'dibuat dari HP'
  });
  dbB.meta = { ...dbB.meta, updatedAt: now };
  const pushB = await post('/api/state', { db: dbB }, tokenB);
  results.pushB = { status: pushB.status, rev: pushB.body.rev, changed: pushB.body.changed };

  // --- A tarik: harus melihat transaksi dari B, tanpa kehilangan satu pun
  const pullA = await get('/api/state', tokenA);
  const idsA = new Set(pullA.body.db.txs.map((t) => t.id));
  results.pullA = {
    rev: pullA.body.rev,
    transaksi: pullA.body.db.txs.length,
    punyaTransaksiHP: idsA.has('tx_uji_hp'),
    semuaTransaksiAwalMasihAda: dbA.txs.every((t) => idsA.has(t.id)),
    jumlahAwal
  };

  // --- pengamanan
  const tanpaToken = await get('/api/state');
  const tokenPalsu = await get('/api/state', 'token-palsu');
  const kodeSalah = await post('/api/pair/claim', { code: '000000', deviceName: 'X' });
  results.pengamanan = {
    tanpaToken: tanpaToken.status,
    tokenPalsu: tokenPalsu.status,
    kodeSalah: kodeSalah.status
  };

  // --- perangkat terdaftar
  const devices = await get('/api/devices', tokenA);
  results.perangkat = devices.body.devices?.map((d) => d.name);

  const lulus =
    results.pairA.status === 200 &&
    results.kodeBekasDitolak &&
    results.pushUlang.revStabil &&
    results.pushUlang.changed === false &&
    results.pullA.punyaTransaksiHP &&
    results.pullA.semuaTransaksiAwalMasihAda &&
    results.pullA.transaksi === jumlahAwal + 1 &&
    results.pengamanan.tanpaToken === 401 &&
    results.pengamanan.tokenPalsu === 401 &&
    results.pengamanan.kodeSalah === 401 &&
    results.sajian.status === 200 &&
    results.sajian.adaRoot &&
    results.sajian.adaAset;

  console.log(JSON.stringify({ lulus, ...results }, null, 2));
  if (!lulus) process.exitCode = 1;
} catch (err) {
  console.error('GAGAL:', err.message);
  console.error(hubLog);
  process.exitCode = 1;
} finally {
  hub.kill();
  await sleep(200);
  await rm(dir, { recursive: true, force: true }).catch(() => {});
}

