/**
 * Uji performa dengan 50.000 transaksi (target AGENTS.md: tetap mulus).
 * Mengukur fungsi yang dipakai layar: saldo, ringkasan bulan, filter+cari riwayat.
 * Jalankan: node --experimental-strip-types tools/perf.ts
 */
import { seedDemo } from '../src/data/seed.ts';
import { balances, monthTotals, spendByCategory, totalBalance } from '../src/domain/balances.ts';
import { buildInsights } from '../src/domain/insights.ts';
import { monthKey } from '../src/lib/date.ts';
import type { Tx } from '../src/domain/types.ts';

const db = seedDemo();
const base = db.txs;
const target = 50_000;
const extra: Tx[] = [];

let i = 0;
while (base.length + extra.length < target) {
  const src = base[i % base.length];
  const day = 1 + (i % 28);
  const month = 1 + (i % 12);
  extra.push({
    ...src,
    id: `bulk_${i}`,
    amount: 5_000 + ((i * 1_237) % 95_000),
    occurredAt: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T09:00:00`,
    note: `Transaksi massal ${i}`
  });
  i++;
}

db.txs = [...base, ...extra];
console.log(`total transaksi: ${db.txs.length.toLocaleString('id-ID')}`);

function time(label: string, fn: () => unknown, runs = 5): void {
  fn(); // warm-up
  const samples: number[] = [];
  for (let r = 0; r < runs; r++) {
    const t0 = performance.now();
    fn();
    samples.push(performance.now() - t0);
  }
  const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
  const max = Math.max(...samples);
  console.log(`${label.padEnd(38)} rata² ${avg.toFixed(1).padStart(7)} ms   maks ${max.toFixed(1).padStart(7)} ms`);
}

const period = monthKey(new Date());

time('saldo semua akun', () => balances(db.accounts, db.txs));
time('total saldo', () => totalBalance(db.accounts, db.txs));
time('ringkasan bulan ini', () => monthTotals(db.txs, period));
time('pengeluaran per kategori', () => spendByCategory(db.txs, period));
time('insight engine (9 aturan)', () => buildInsights({ db, period }));

// filter + pencarian seperti layar Transaksi
const search = 'massal 4';
time('filter tipe + cari + grup harian', () => {
  const list = db.txs.filter((t) => !t.deletedAt && t.type === 'expense');
  const q = search.toLowerCase();
  const hit = list.filter((t) => `${t.note ?? ''} ${t.merchant ?? ''}`.toLowerCase().includes(q));
  const groups = new Map<string, Tx[]>();
  for (const t of hit) {
    const k = t.occurredAt.slice(0, 10);
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  return groups.size;
});

const budget = 100;
const worst = [() => balances(db.accounts, db.txs), () => monthTotals(db.txs, period), () => spendByCategory(db.txs, period), () => buildInsights({ db, period })]
  .map((fn) => {
    const t0 = performance.now();
    fn();
    return performance.now() - t0;
  })
  .reduce((a, b) => Math.max(a, b), 0);

console.log(
  worst <= budget
    ? `\nPERF OK — semua operasi < ${budget} ms dengan ${db.txs.length.toLocaleString('id-ID')} transaksi`
    : `\nPERF LAMBAT — ada operasi ${worst.toFixed(1)} ms`
);
if (worst > budget) process.exitCode = 1;
