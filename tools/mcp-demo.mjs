// Demo MCP yang bisa dibaca manusia: percakapan agen ↔ TrueFinace.
// Jalankan: node --experimental-strip-types tools/mcp-demo.mjs
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { seedDemo } from '../src/data/seed.ts';

const rupiah = (n) => 'Rp ' + Number(n).toLocaleString('id-ID');
const dir = await mkdtemp(join(tmpdir(), 'truefinace-demo-'));
const seed = seedDemo();
seed.meta.demo = false;
await writeFile(join(dir, 'db.json'), JSON.stringify(seed));

const child = spawn(process.execPath, ['--experimental-strip-types', 'tools/mcp-server.mjs'], {
  env: { ...process.env, TRUEFINACE_DATA: dir },
  stdio: ['pipe', 'pipe', 'ignore']
});

const pending = new Map();
let seq = 0;
createInterface({ input: child.stdout }).on('line', (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  const done = pending.get(msg.id);
  if (done) { pending.delete(msg.id); done(msg); }
});

const rpc = (method, params) => {
  const id = ++seq;
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  return new Promise((resolve) => pending.set(id, resolve));
};
const call = async (name, args = {}) => {
  const msg = await rpc('tools/call', { name, arguments: args });
  const text = msg.result?.content?.[0]?.text ?? '';
  try { return JSON.parse(text); } catch { return { teks: text, error: msg.result?.isError }; }
};

const line = (s = '') => console.log(s);

try {
  const init = await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'demo', version: '1' } });
  line(`handshake     : ${init.result.serverInfo.name} v${init.result.serverInfo.version} (protokol ${init.result.protocolVersion})`);

  const tools = await rpc('tools/list', {});
  line(`tool tersedia : ${tools.result.tools.map((t) => t.name).join(', ')}`);
  line('');

  const awal = await call('finance_summary');
  line(`Tanya  : "Gimana kondisi keuanganku bulan ini?"`);
  line(`Jawab  : saldo ${rupiah(awal.totalSaldo)} di ${awal.akun.length} akun · masuk ${rupiah(awal.pemasukanBulanIni)} · keluar ${rupiah(awal.pengeluaranBulanIni)} · ditabung ${awal.persenDitabung}%`);
  for (const a of awal.akun) line(`         ${a.nama.padEnd(14)} ${rupiah(a.saldo)}`);
  line('');

  line('Perintah: "Catat kopi 18 ribu dari BCA, kategori Makan."');
  const tambah = await call('add_transaction', { jenis: 'expense', nominal: '18rb', akun: 'BCA', kategori: 'Makan', keterangan: 'kopi demo' });
  line(`Hasil   : ${tambah.tersimpan ? 'tersimpan' : 'gagal'} · ${tambah.kategori} ${rupiah(tambah.nominal)} · ${tambah.akun} → saldo ${rupiah(tambah.saldoAkunSekarang)}`);
  line('');

  const cari = await call('list_transactions', { cari: 'kopi demo', batas: 5 });
  line(`Cari    : "transaksi kopi demo" → ${cari.transaksi.length} hasil`);
  for (const t of cari.transaksi) line(`         ${t.tanggal} · ${t.keterangan} · ${t.nominalTeks}`);
  line('');

  const akhir = await call('finance_summary');
  const selisih = awal.totalSaldo - akhir.totalSaldo;
  line(`Cek     : saldo turun ${rupiah(selisih)} (harus sama dengan 18.000) → ${selisih === 18000 ? 'cocok' : 'TIDAK COCOK'}`);
  line(`Budget  : ${(await call('list_budgets')).budget.length} kategori punya batas bulan ini`);
} catch (err) {
  console.error('demo gagal:', err.message);
  process.exitCode = 1;
} finally {
  child.kill();
  await rm(dir, { recursive: true, force: true }).catch(() => {});
}
