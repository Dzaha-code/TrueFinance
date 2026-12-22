#!/usr/bin/env node
/**
 * TrueFinace MCP server (stdio, JSON-RPC 2.0).
 *
 * Membaca & menulis database yang sama dengan TrueFinace Hub
 * (server/data/db.json), jadi agen AI bisa melihat dan mencatat transaksi
 * yang sama dengan yang tampil di aplikasi.
 *
 * Jalankan:  npm run mcp
 * Contoh konfigurasi opencode / Hermes ada di docs/MCP.md.
 */
import { createInterface } from 'node:readline';

import { readDb, writeDb, withLock } from '../server/store.mjs';
import { uid } from '../src/lib/ids.ts';
import { parseAmount, formatRp } from '../src/lib/money.ts';
import { nowISO, monthKey, addMonths, monthLabel, dayLabel } from '../src/lib/date.ts';
import { active, balances, totalBalance } from '../src/domain/balances.ts';
import { scanTransactions } from '../src/domain/scan.ts';
import { buildInsights } from '../src/domain/insights.ts';

// Samakan dengan versi di package.json saat rilis (lihat docs/MAINTENANCE.md).
const VERSION = '0.9.0';
const PROTOCOL = '2024-11-05';

const log = (...args) => console.error('[truefinace-mcp]', ...args);

/* ------------------------------------------------------------------ data */

async function loadStore() {
  const db = await readDb();
  if (!db || !Array.isArray(db.txs)) {
    throw new Error('Belum ada data. Jalankan `npm run hub` sekali, atau ekspor data dari aplikasi ke server/data/db.json.');
  }
  return db;
}

function accountsOf(db) {
  return db.accounts.filter((a) => !a.archivedAt);
}

function findAccount(db, needle) {
  const q = String(needle ?? '').trim().toLowerCase();
  if (!q) return null;
  const list = accountsOf(db);
  return (
    list.find((a) => a.id === needle) ??
    list.find((a) => a.name.toLowerCase() === q) ??
    list.find((a) => a.name.toLowerCase().includes(q)) ??
    null
  );
}

function findCategory(db, needle) {
  const q = String(needle ?? '').trim().toLowerCase();
  if (!q) return null;
  return (
    db.categories.find((c) => c.id === needle) ??
    db.categories.find((c) => c.name.toLowerCase() === q) ??
    db.categories.find((c) => c.name.toLowerCase().includes(q)) ??
    null
  );
}

function summary(db, period) {
  const txs = active(db.txs);
  const key = period ?? monthKey(new Date());
  const needIds = new Set(db.categories.filter((c) => c.bucket === 'need').map((c) => c.id));
  const scan = scanTransactions(txs, [key, addMonths(key, -1)], needIds);
  const totals = scan.byPeriod[key] ?? { income: 0, expense: 0, count: 0 };
  const prev = scan.byPeriod[addMonths(key, -1)] ?? { income: 0, expense: 0, count: 0 };
  const bal = balances(accountsOf(db), txs);
  const accounts = accountsOf(db).map((a) => ({
    id: a.id,
    nama: a.name,
    jenis: a.type,
    saldo: bal[a.id] ?? 0,
    saldoTeks: formatRp(bal[a.id] ?? 0)
  }));
  const savings = totals.income > 0 ? Math.round(((totals.income - totals.expense) / totals.income) * 100) : 0;

  return {
    periode: monthLabel(key),
    totalSaldo: totalBalance(db.accounts, txs),
    totalSaldoTeks: formatRp(totalBalance(db.accounts, txs)),
    pemasukanBulanIni: totals.income,
    pengeluaranBulanIni: totals.expense,
    selisihBulanIni: totals.income - totals.expense,
    persenDitabung: savings,
    jumlahTransaksiBulanIni: totals.count,
    pembandingBulanLalu: { pemasukan: prev.income, pengeluaran: prev.expense },
    akun: accounts,
    catatan: buildInsights({ db, period: key, scan }).slice(0, 3).map((i) => ({
      level: i.level, judul: i.title, alasan: i.message
    }))
  };
}

function listTransactions(db, { limit = 20, query = '', type = '' } = {}) {
  const q = String(query).toLowerCase().trim();
  const rows = active(db.txs)
    .filter((t) => (type ? t.type === type : true))
    .filter((t) => (q
      ? [t.note, t.merchant, t.type, db.categories.find((c) => c.id === t.categoryId)?.name]
        .filter(Boolean).join(' ').toLowerCase().includes(q)
      : true))
    .sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : -1))
    .slice(0, Math.max(1, Math.min(200, Number(limit) || 20)));

  return rows.map((t) => ({
    id: t.id,
    tanggal: dayLabel(t.occurredAt),
    occurredAt: t.occurredAt,
    jenis: t.type,
    nominal: t.amount,
    nominalTeks: formatRp(t.amount),
    akun: db.accounts.find((a) => a.id === t.accountId)?.name ?? null,
    keAkun: t.toAccountId ? db.accounts.find((a) => a.id === t.toAccountId)?.name ?? null : null,
    kategori: db.categories.find((c) => c.id === t.categoryId)?.name ?? null,
    keterangan: t.note ?? null,
    pedagang: t.merchant ?? null
  }));
}

function listBudgets(db, period) {
  const key = period ?? monthKey(new Date());
  const needIds = new Set(db.categories.filter((c) => c.bucket === 'need').map((c) => c.id));
  const scan = scanTransactions(active(db.txs), [key], needIds);
  const spent = scan.spend[key] ?? {};
  return db.budgets.filter((b) => b.period === key).map((b) => {
    const category = db.categories.find((c) => c.id === b.categoryId);
    const used = spent[b.categoryId] ?? 0;
    return {
      kategori: category?.name ?? b.categoryId,
      batas: b.amount,
      terpakai: used,
      sisa: b.amount - used,
      persen: b.amount > 0 ? Math.round((used / b.amount) * 100) : 100
    };
  });
}

async function addTransaction(db, args) {
  const type = String(args.type ?? args.jenis ?? 'expense').toLowerCase();
  if (!['expense', 'income'].includes(type)) throw new Error('Jenis harus "expense" atau "income".');

  const rawAmount = args.amount ?? args.nominal;
  const parsed = typeof rawAmount === 'number' ? { ok: true, value: Math.round(rawAmount) } : parseAmount(String(rawAmount ?? ''));
  if (!parsed.ok) throw new Error(parsed.error ?? 'Nominal tidak valid.');
  const amount = parsed.value;
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Nominal harus bilangan bulat rupiah lebih dari 0.');

  const account = findAccount(db, args.account ?? args.akun);
  if (!account) {
    const names = accountsOf(db).map((a) => a.name).join(', ');
    throw new Error(`Akun "${args.account ?? args.akun ?? ''}" tidak ditemukan. Akun yang ada: ${names}.`);
  }

  const category = findCategory(db, args.category ?? args.kategori);
  const day = String(args.date ?? args.tanggal ?? '').trim();
  const stamp = nowISO();
  const occurredAt = /^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day}T09:00:00` : stamp;

  const tx = {
    id: uid('tx'),
    type,
    amount,
    accountId: account.id,
    toAccountId: null,
    fee: 0,
    categoryId: category?.id ?? null,
    occurredAt,
    paymentMethod: 'cashless',
    note: String(args.note ?? args.keterangan ?? '').slice(0, 200) || undefined,
    merchant: undefined,
    recurringRuleId: null,
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null
  };

  db.txs = [...db.txs, tx];
  db.meta = { ...db.meta, updatedAt: stamp };
  await writeDb(db);

  const bal = balances(accountsOf(db), active(db.txs));
  return {
    tersimpan: true,
    id: tx.id,
    jenis: type,
    nominal: amount,
    nominalTeks: formatRp(amount),
    akun: account.name,
    kategori: category?.name ?? null,
    tanggal: dayLabel(tx.occurredAt),
    saldoAkunSekarang: bal[account.id] ?? null,
    saldoAkunTeks: formatRp(bal[account.id] ?? 0),
    catatan: 'Perubahan tersimpan di db.json. Aplikasi akan menerimanya saat sinkronisasi berikutnya (≤ 8 detik).'
  };
}

/* ------------------------------------------------------------------ tools */

const TOOLS = [
  {
    name: 'finance_summary',
    description: 'Ringkasan keuangan: total saldo semua akun, pemasukan/pengeluaran bulan ini, persen ditabung, dan catatan otomatis. Panggil ini dulu sebelum menjawab pertanyaan keuangan.',
    inputSchema: { type: 'object', properties: { periode: { type: 'string', description: 'YYYY-MM, default bulan ini' } } }
  },
  {
    name: 'list_accounts',
    description: 'Daftar akun/dompet beserta saldonya (dihitung dari transaksi, bukan angka manual).',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'list_transactions',
    description: 'Cari transaksi terbaru. Bisa difilter kata kunci dan jenis.',
    inputSchema: {
      type: 'object',
      properties: {
        batas: { type: 'number', description: 'jumlah maksimum, default 20' },
        cari: { type: 'string', description: 'kata kunci pada keterangan/kategori' },
        jenis: { type: 'string', enum: ['expense', 'income', 'transfer'] }
      }
    }
  },
  {
    name: 'add_transaction',
    description: 'Catat satu transaksi baru. Nominal boleh "50rb", "1,5jt", atau 250000. Akun dan kategori dicocokkan dari nama.',
    inputSchema: {
      type: 'object',
      properties: {
        jenis: { type: 'string', enum: ['expense', 'income'], description: 'default expense' },
        nominal: { type: ['string', 'number'], description: 'contoh: 25000, "25rb", "1,5jt"' },
        akun: { type: 'string', description: 'nama atau id akun, mis. "BCA"' },
        kategori: { type: 'string', description: 'nama kategori, mis. "Makan"' },
        keterangan: { type: 'string' },
        tanggal: { type: 'string', description: 'YYYY-MM-DD, default sekarang' }
      },
      required: ['nominal', 'akun']
    }
  },
  {
    name: 'list_budgets',
    description: 'Budget bulan berjalan beserta terpakai, sisa, dan persentasenya.',
    inputSchema: { type: 'object', properties: { periode: { type: 'string', description: 'YYYY-MM' } } }
  }
];

async function callTool(name, args = {}) {
  if (name === 'finance_summary') {
    const db = await loadStore();
    return summary(db, args.periode);
  }
  if (name === 'list_accounts') {
    const db = await loadStore();
    return { akun: summary(db).akun };
  }
  if (name === 'list_transactions') {
    const db = await loadStore();
    return { transaksi: listTransactions(db, { limit: args.batas, query: args.cari, type: args.jenis }) };
  }
  if (name === 'list_budgets') {
    const db = await loadStore();
    return { periode: args.periode ?? monthKey(new Date()), budget: listBudgets(db, args.periode) };
  }
  if (name === 'add_transaction') {
    return withLock(async () => addTransaction(await loadStore(), args));
  }
  throw new Error(`Tool "${name}" tidak dikenal.`);
}

/* --------------------------------------------------------------- protokol */

function send(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

async function handle(message) {
  const { id, method, params } = message;
  const isNotification = id === undefined || id === null;

  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: params?.protocolVersion ?? PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'truefinace', version: VERSION }
      }
    });
    return;
  }
  if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    return;
  }
  if (method === 'tools/call') {
    try {
      const result = await callTool(params?.name, params?.arguments ?? {});
      send({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] }
      });
    } catch (err) {
      send({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: `Gagal: ${err.message}` }], isError: true }
      });
    }
    return;
  }
  if (method === 'ping') { send({ jsonrpc: '2.0', id, result: {} }); return; }
  if (method === 'resources/list') { send({ jsonrpc: '2.0', id, result: { resources: [] } }); return; }
  if (method === 'prompts/list') { send({ jsonrpc: '2.0', id, result: { prompts: [] } }); return; }
  if (isNotification) return;

  send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method tidak dikenal: ${method}` } });
}

const rl = createInterface({ input: process.stdin });
rl.on('line', (line) => {
  const text = line.trim();
  if (!text) return;
  let message;
  try {
    message = JSON.parse(text);
  } catch {
    log('baris bukan JSON, diabaikan');
    return;
  }
  void handle(message).catch((err) => log(err?.message ?? err));
});

rl.on('close', () => process.exit(0));
log(`siap · v${VERSION} · data: server/data/db.json`);
