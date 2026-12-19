/**
 * Smoke test data demo: memastikan seeder + perhitungan + insight jalan
 * dengan data nyata (bukan hanya unit test kecil).
 * Jalankan: node --experimental-strip-types tools/smoke.ts
 */
import { seedDemo } from '../src/data/seed.ts';
import { active, balances, monthTotals, totalBalance } from '../src/domain/balances.ts';
import { netWorthBreakdown, assetStat } from '../src/domain/assets.ts';
import { buildInsights } from '../src/domain/insights.ts';
import { budgetStatus } from '../src/domain/budgets.ts';
import { monthKey, monthLabel } from '../src/lib/date.ts';
import { formatRp } from '../src/lib/money.ts';

const db = seedDemo();
const period = monthKey(new Date());
const txs = active(db.txs);

console.log('== Data demo ==');
console.log('akun          :', db.accounts.length);
console.log('kategori      :', db.categories.length);
console.log('transaksi     :', txs.length, `(dari ${db.txs.length} total)`);
console.log('aset          :', db.assets.length, '| valuasi:', db.valuations.length);
console.log('budget/berulang/target/utang:', db.budgets.length, db.recurring.length, db.goals.length, db.debts.length);

const bal = balances(db.accounts, txs);
console.log('\n== Saldo per akun ==');
for (const a of db.accounts) console.log(String(a.name).padEnd(14), formatRp(bal[a.id] ?? 0).padStart(14));

const totals = monthTotals(txs, period);
console.log(`\n== ${monthLabel(period)} ==`);
console.log('masuk   :', formatRp(totals.income));
console.log('keluar  :', formatRp(totals.expense));
console.log('selisih :', formatRp(totals.net));
console.log('total saldo semua akun:', formatRp(totalBalance(db.accounts, txs)));

const nw = netWorthBreakdown(db);
console.log('\n== Kekayaan bersih ==');
console.log('saldo :', formatRp(nw.cash));
console.log('aset  :', formatRp(nw.assets));
console.log('utang :', formatRp(nw.debts));
console.log('total :', formatRp(nw.total));

console.log('\n== Aset ==');
for (const a of db.assets) {
  const s = assetStat(a, db.assetTxs, db.valuations);
  console.log(String(a.name).padEnd(28), formatRp(s.value).padStart(14), `${s.gainPct >= 0 ? '+' : ''}${s.gainPct.toFixed(1)}%`);
}

console.log('\n== Budget ==');
for (const b of db.budgets) {
  const cat = db.categories.find((c) => c.id === b.categoryId);
  const spent = txs
    .filter((t) => t.categoryId === b.categoryId && monthKey(t.occurredAt) === period)
    .reduce((s, t) => s + t.amount, 0);
  const st = budgetStatus(b.amount, spent);
  console.log(String(cat?.name).padEnd(16), `${st.pct}%`.padStart(5), st.label);
}

const insights = buildInsights({ db, period });
console.log('\n== Insight ==');
for (const i of insights) console.log(`[${i.level}] ${i.code}: ${i.title} — ${i.message}`);

const problems: string[] = [];
if (txs.length < 200) problems.push(`transaksi demo terlalu sedikit (${txs.length})`);
if (Object.values(bal).some((v) => !Number.isInteger(v))) problems.push('ada saldo non-integer');
if (!Number.isInteger(nw.total)) problems.push('kekayaan bersih bukan integer');
if (insights.length === 0) problems.push('tidak ada insight yang muncul pada data demo');
if (insights.some((i) => !i.why)) problems.push('ada insight tanpa penjelasan alasan');

console.log('\n' + (problems.length ? `MASALAH: ${problems.join('; ')}` : 'SMOKE OK'));
if (problems.length) process.exitCode = 1;
