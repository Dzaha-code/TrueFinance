import { monthKey, parseISO } from '../lib/date.ts';
import { active, assetCost, assetValue, latestValuation, netWorth, openDebtTotal } from './balances.ts';
import type { Asset, AssetClass, AssetTx, Db, Debt, Valuation } from './types.ts';

export const CLASS_LABEL: Record<AssetClass, string> = {
  mutual_fund: 'Reksa dana',
  deposit: 'Deposito',
  gold: 'Emas',
  stock: 'Saham',
  bond: 'Obligasi',
  crypto: 'Kripto',
  property: 'Properti',
  other: 'Lainnya'
};

export interface AssetStat {
  asset: Asset;
  cost: number;
  value: number;
  gain: number;
  gainPct: number;
  hasValuation: boolean;
  valuedAt: string | null;
}

export function assetStat(asset: Asset, assetTxs: AssetTx[], valuations: Valuation[]): AssetStat {
  const cost = assetCost(asset.id, assetTxs);
  const latest = latestValuation(asset.id, valuations);
  const value = latest ? latest.value : cost;
  const gain = value - cost;
  return {
    asset,
    cost,
    value,
    gain,
    gainPct: cost > 0 ? (gain / cost) * 100 : 0,
    hasValuation: !!latest,
    valuedAt: latest ? latest.valuedAt : null
  };
}

export function allocation(stats: AssetStat[]): { name: string; value: number; pct: number }[] {
  const total = stats.reduce((s, x) => s + x.value, 0);
  return stats
    .map((s) => ({ name: s.asset.name, value: s.value, pct: total > 0 ? (s.value / total) * 100 : 0 }))
    .sort((a, b) => b.value - a.value);
}

/** Return sederhana: (nilai akhir - modal) / modal */
export function simpleReturn(value: number, cost: number): number {
  if (cost <= 0) return 0;
  return ((value - cost) / cost) * 100;
}

/** Return riil = (1 + nominal) / (1 + inflasi) - 1 */
export function realReturn(nominalPct: number, inflationPct: number): number {
  return (((1 + nominalPct / 100) / (1 + inflationPct / 100)) - 1) * 100;
}

/** Proyeksi tabungan sederhana (bunga majemuk bulanan). */
export function projection(monthly: number, months: number, annualPct: number): number {
  const r = annualPct / 100 / 12;
  if (months <= 0) return 0;
  if (Math.abs(r) < 1e-9) return monthly * months;
  return Math.round(monthly * ((Math.pow(1 + r, months) - 1) / r));
}

/** Deret kekayaan bersih per akhir bulan (dihitung ulang dari transaksi, bukan disimpan). */
export function netWorthSeries(db: Db, months: string[]): { period: string; value: number }[] {
  return months.map((period) => {
    const [y, m] = period.split('-').map(Number);
    const cutoff = new Date(y, m, 1, 0, 0, 0).getTime(); // akhir bulan
    const txs = active(db.txs).filter((t) => parseISO(t.occurredAt).getTime() < cutoff);
    const balances = db.accounts
      .filter((a) => !a.archivedAt)
      .reduce((sum, a) => sum + a.openingBalance + txs.reduce((s, t) => {
        if (t.type === 'transfer') {
          if (t.accountId === a.id) return s - (t.amount + t.fee);
          if (t.toAccountId === a.id) return s + t.amount;
          return s;
        }
        if (t.accountId !== a.id) return s;
        return t.type === 'income' ? s + t.amount : s - t.amount;
      }, 0), 0);

    const assetsAt = db.assets
      .filter((a) => !a.archivedAt && parseISO(a.createdAt).getTime() < cutoff)
      .reduce((sum, a) => {
        const vals = db.valuations
          .filter((v) => v.assetId === a.id && parseISO(`${v.valuedAt}T23:59:59`).getTime() < cutoff)
          .sort((x, y2) => (x.valuedAt < y2.valuedAt ? 1 : -1));
        if (vals[0]) return sum + vals[0].value;
        return sum + assetCost(a.id, db.assetTxs);
      }, 0);

    const debt = db.debts
      .filter((d) => d.status === 'open' && d.direction === 'owe' && parseISO(d.createdAt).getTime() < cutoff)
      .reduce((s, d) => s + d.principal, 0);

    return { period, value: balances + assetsAt - debt };
  });
}

/** Kekayaan bersih saat ini dengan komposisi. */
export function netWorthBreakdown(db: Db) {
  const assets = db.assets
    .filter((a) => !a.archivedAt)
    .reduce((s, a) => s + assetValue(a, db.assetTxs, db.valuations), 0);
  const cash = netWorth(db.accounts, db.txs, [], [], [], []) ;
  const owed = openDebtTotal(db.debts, 'owed');
  const owe = openDebtTotal(db.debts, 'owe');
  return {
    cash,
    assets,
    debts: owe,
    receivables: owed,
    total: netWorth(db.accounts, db.txs, db.assets, db.assetTxs, db.valuations, db.debts)
  };
}

export function currentPeriodValue(db: Db, period: string): number {
  const series = netWorthSeries(db, [period]);
  return series[0]?.value ?? 0;
}

export function debtStatusLabel(debt: Debt): string {
  if (debt.status === 'paid') return 'Lunas';
  return debt.direction === 'owe' ? 'Kamu berutang' : 'Orang berutang';
}

export function monthsOfCoverage(savings: number, essential: number): number {
  if (essential <= 0) return 0;
  return savings / essential;
}

export function periodOf(iso: string): string {
  return monthKey(iso);
}
