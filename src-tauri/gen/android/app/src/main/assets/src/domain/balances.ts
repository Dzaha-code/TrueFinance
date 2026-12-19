import { monthKey, parseISO } from '../lib/date.ts';
import type { Account, Tx, Valuation, Asset, Debt } from './types.ts';

/** Transaksi aktif (belum dihapus) */
export function active(txs: Tx[]): Tx[] {
  return txs.filter((t) => !t.deletedAt);
}

/**
 * Perubahan saldo satu akun yang disebabkan satu transaksi.
 * Transfer: keluar dari akun asal sebesar amount + fee, masuk ke akun tujuan sebesar amount.
 */
export function deltaFor(tx: Tx, accountId: string): number {
  if (tx.deletedAt) return 0;
  if (tx.type === 'transfer') {
    if (tx.accountId === accountId) return -(tx.amount + tx.fee);
    if (tx.toAccountId === accountId) return tx.amount;
    return 0;
  }
  if (tx.accountId !== accountId) return 0;
  return tx.type === 'income' ? tx.amount : -tx.amount;
}

export function accountBalance(account: Account, txs: Tx[]): number {
  return txs.reduce((total, tx) => total + deltaFor(tx, account.id), account.openingBalance);
}

export function balances(accounts: Account[], txs: Tx[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of accounts) {
    out[a.id] = accountBalance(a, txs);
  }
  return out;
}

export function totalBalance(accounts: Account[], txs: Tx[]): number {
  return accounts
    .filter((a) => !a.archivedAt)
    .reduce((sum, a) => sum + accountBalance(a, txs), 0);
}

export interface MonthTotals {
  income: number;
  expense: number; // termasuk biaya admin transfer
  net: number;
  count: number;
}

export function monthTotals(txs: Tx[], period: string): MonthTotals {
  let income = 0;
  let expense = 0;
  let count = 0;
  for (const tx of active(txs)) {
    if (monthKey(tx.occurredAt) !== period) continue;
    count++;
    if (tx.type === 'income') income += tx.amount;
    if (tx.type === 'expense') expense += tx.amount;
    if (tx.type === 'transfer') expense += tx.fee; // biaya admin tetap dihitung pengeluaran
  }
  return { income, expense, net: income - expense, count };
}

export function spendByCategory(txs: Tx[], period: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const tx of active(txs)) {
    if (tx.type !== 'expense' || !tx.categoryId) continue;
    if (monthKey(tx.occurredAt) !== period) continue;
    out[tx.categoryId] = (out[tx.categoryId] ?? 0) + tx.amount;
  }
  return out;
}

export function incomeByCategory(txs: Tx[], period: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const tx of active(txs)) {
    if (tx.type !== 'income' || !tx.categoryId) continue;
    if (monthKey(tx.occurredAt) !== period) continue;
    out[tx.categoryId] = (out[tx.categoryId] ?? 0) + tx.amount;
  }
  return out;
}

/** Nilai aset = valuasi terakhir; jika belum ada, pakai modal */
export function assetCost(assetId: string, assetTxs: { assetId: string; kind: string; amount: number }[]): number {
  return assetTxs
    .filter((t) => t.assetId === assetId)
    .reduce((sum, t) => {
      if (t.kind === 'buy') return sum + t.amount;
      if (t.kind === 'sell') return sum - t.amount;
      if (t.kind === 'fee') return sum + t.amount;
      return sum;
    }, 0);
}

export function latestValuation(assetId: string, valuations: Valuation[]): Valuation | null {
  const list = valuations.filter((v) => v.assetId === assetId).sort((a, b) => (a.valuedAt < b.valuedAt ? 1 : -1));
  return list[0] ?? null;
}

export function assetValue(asset: Asset, assetTxs: { assetId: string; kind: string; amount: number }[], valuations: Valuation[]): number {
  const v = latestValuation(asset.id, valuations);
  return v ? v.value : assetCost(asset.id, assetTxs);
}

export function assetsTotal(assets: Asset[], assetTxs: { assetId: string; kind: string; amount: number }[], valuations: Valuation[]): number {
  return assets.filter((a) => !a.archivedAt).reduce((sum, a) => sum + assetValue(a, assetTxs, valuations), 0);
}

export function openDebtTotal(debts: Debt[], direction: 'owe' | 'owed'): number {
  return debts.filter((d) => d.status === 'open' && d.direction === direction).reduce((s, d) => s + d.principal, 0);
}

/** Kekayaan bersih = saldo akun + nilai aset - utang */
export function netWorth(
  accounts: Account[],
  txs: Tx[],
  assets: Asset[],
  assetTxs: { assetId: string; kind: string; amount: number }[],
  valuations: Valuation[],
  debts: Debt[]
): number {
  return totalBalance(accounts, txs) + assetsTotal(assets, assetTxs, valuations) - openDebtTotal(debts, 'owe');
}

/** Pengeluaran wajib bulanan (bucket "need") untuk target dana darurat */
export function essentialMonthly(txs: Tx[], categories: { id: string; bucket: string }[], periods: string[]): number {
  const needIds = new Set(categories.filter((c) => c.bucket === 'need').map((c) => c.id));
  let total = 0;
  for (const tx of active(txs)) {
    if (tx.type !== 'expense' || !tx.categoryId || !needIds.has(tx.categoryId)) continue;
    if (!periods.includes(monthKey(tx.occurredAt))) continue;
    total += tx.amount;
  }
  return periods.length ? Math.round(total / periods.length) : 0;
}

export function daysAgo(iso: string): number {
  return Math.floor((Date.now() - parseISO(iso).getTime()) / 86_400_000);
}
