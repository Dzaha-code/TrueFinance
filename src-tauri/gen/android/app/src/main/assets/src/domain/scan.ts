import { monthKey, parseISO } from '../lib/date.ts';
import type { Tx } from './types.ts';

export interface PeriodAgg {
  income: number;
  expense: number; // termasuk biaya admin transfer
  count: number;
}

export interface TxScan {
  byPeriod: Record<string, PeriodAgg>;
  spend: Record<string, Record<string, number>>;
  income: Record<string, Record<string, number>>;
  need: Record<string, number>;
  weekByCat: Record<string, number>;
  histByCat: Record<string, { amount: number; count: number }>;
}

/**
 * Satu lintasan atas seluruh transaksi untuk semua agregat yang dipakai
 * Beranda, Laporan, dan insight engine. Menggantikan 5–6 pemindaian terpisah
 * supaya tetap di bawah 100 ms pada 50.000 transaksi.
 */
export function scanTransactions(
  txs: Tx[],
  periods: string[],
  needIds: Set<string>,
  now = new Date()
): TxScan {
  const periodSet = new Set(periods);
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0).getTime();
  const histStart = weekStart - 90 * 86_400_000;

  const out: TxScan = { byPeriod: {}, spend: {}, income: {}, need: {}, weekByCat: {}, histByCat: {} };
  for (const p of periods) {
    out.byPeriod[p] = { income: 0, expense: 0, count: 0 };
    out.spend[p] = {};
    out.income[p] = {};
    out.need[p] = 0;
  }

  for (const tx of txs) {
    if (tx.deletedAt) continue;
    const key = monthKey(tx.occurredAt);
    const bucket = periodSet.has(key) ? out.byPeriod[key] : null;
    const cat = tx.categoryId;

    if (bucket) {
      bucket.count++;
      if (tx.type === 'income') {
        bucket.income += tx.amount;
        if (cat) out.income[key][cat] = (out.income[key][cat] ?? 0) + tx.amount;
      }
      else if (tx.type === 'expense') {
        bucket.expense += tx.amount;
        if (cat) {
          out.spend[key][cat] = (out.spend[key][cat] ?? 0) + tx.amount;
          if (needIds.has(cat)) out.need[key] += tx.amount;
        }
      } else {
        bucket.expense += tx.fee;
      }
    }

    // pengeluaran mingguan vs 90 hari sebelumnya, per kategori
    if (tx.type === 'expense' && cat) {
      const t = parseISO(tx.occurredAt).getTime();
      if (t >= weekStart) {
        out.weekByCat[cat] = (out.weekByCat[cat] ?? 0) + tx.amount;
      } else if (t >= histStart) {
        const h = (out.histByCat[cat] ??= { amount: 0, count: 0 });
        h.amount += tx.amount;
        h.count++;
      }
    }
  }

  return out;
}
