// Uji server MCP TrueFinace lewat stdio: handshake, daftar tool, baca ringkasan,
// dan catat transaksi. Memastikan tidak ada transaksi lama yang hilang.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { seedDemo } from '../src/data/seed.ts';

const dir = await mkdtemp(join(tmpdir(), 'truefinace-mcp-'));
const seed = seedDemo();
seed.meta.demo = false;
await writeFile(join(dir, 'db.json'), JSON.stringify(seed));

const child = spawn(process.execPath, ['--experimental-strip-types', 'tools/mcp-server.mjs'], {
  env: { ...process.env, TRUEFINACE_DATA: dir },
  stdio: ['pipe', 'pipe', 'pipe']
});

let stderr = '';
child.stderr.on('data', (d) => { stderr += String(d); });

const pending = new Map();
let seq = 0;
createInterface({ input: child.stdout }).on('line', (line) => {
  const text = line.trim();
  if (!text) return;
  let msg;
  try { msg = JSON.parse(text); } catch { return; }
  const resolver = pending.get(msg.id);
  if (resolver) { pending.delete(msg.id); resolver(msg); }
});

function rpc(method, params) {
  const id = ++seq;
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout menunggu ${method}`)), 15000);
    pending.set(id, (msg) => { clearTimeout(timer); resolve(msg); });
  });
}

const readTool = (msg) => {
  const text = msg.result?.content?.[0]?.text ?? '';
  try { return JSON.parse(text); } catch { return { teks: text }; }
};

const hasil = {};
try {
  const init = await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'uji', version: '1' } });
  hasil.initialize = {
    protokol: init.result?.protocolVersion,
    server: init.result?.serverInfo?.name,
    adaTools: Boolean(init.result?.capabilities?.tools)
  };
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);

  const list = await rpc('tools/list', {});
  hasil.tools = list.result?.tools?.map((t) => t.name);

  const ringkasan = readTool(await rpc('tools/call', { name: 'finance_summary', arguments: {} }));
  hasil.ringkasan = {
    totalSaldo: ringkasan.totalSaldo,
    akun: ringkasan.akun?.length,
    pemasukan: ringkasan.pemasukanBulanIni,
    pengeluaran: ringkasan.pengeluaranBulanIni
  };

  const before = JSON.parse(await readFile(join(dir, 'db.json'), 'utf8'));
  const jumlahAwal = before.txs.length;

  const tambah = readTool(await rpc('tools/call', {
    name: 'add_transaction',
    arguments: { jenis: 'expense', nominal: '25rb', akun: 'BCA', kategori: 'Makan', keterangan: 'uji mcp' }
  }));
  hasil.tambah = { tersimpan: tambah.tersimpan, nominal: tambah.nominal, akun: tambah.akun, kategori: tambah.kategori };

  const after = JSON.parse(await readFile(join(dir, 'db.json'), 'utf8'));
  const idsNow = new Set(after.txs.map((t) => t.id));
  hasil.penyimpanan = {
    jumlahAwal,
    jumlahSekarang: after.txs.length,
    semuaLamaMasihAda: before.txs.every((t) => idsNow.has(t.id)),
    nominalBaru: after.txs.find((t) => t.id === tambah.id)?.amount
  };

  const cari = readTool(await rpc('tools/call', { name: 'list_transactions', arguments: { cari: 'uji mcp', batas: 5 } }));
  hasil.cari = cari.transaksi?.length ?? 0;

  const budget = readTool(await rpc('tools/call', { name: 'list_budgets', arguments: {} }));
  hasil.budget = Array.isArray(budget.budget) ? budget.budget.length : 0;

  const salah = await rpc('tools/call', { name: 'tidak_ada', arguments: {} });
  hasil.toolTidakAda = salah.result?.isError === true;

  hasil.lulus =
    hasil.initialize.server === 'truefinace' &&
    hasil.tools?.length === 5 &&
    hasil.ringkasan.totalSaldo > 0 &&
    hasil.tambah.tersimpan === true &&
    hasil.tambah.nominal === 25000 &&
    hasil.penyimpanan.jumlahSekarang === jumlahAwal + 1 &&
    hasil.penyimpanan.semuaLamaMasihAda &&
    hasil.penyimpanan.nominalBaru === 25000 &&
    hasil.cari === 1 &&
    hasil.toolTidakAda;

  console.log(JSON.stringify(hasil, null, 2));
  if (!hasil.lulus) process.exitCode = 1;
} catch (err) {
  console.error('GAGAL:', err.message);
  console.error(stderr);
  process.exitCode = 1;
} finally {
  child.kill();
  await rm(dir, { recursive: true, force: true }).catch(() => {});
}
