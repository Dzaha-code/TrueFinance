import { monthKey, daysInMonth, parseISO } from '../lib/date.ts';
import { active } from './balances.ts';
import type { Budget, Bucket, Tx } from './types.ts';

export type BudgetLevel = 'aman' | 'hampir' | 'lewat';

export interface BudgetStatus {
  spent: number;
  amount: number;
  remaining: number;
  pct: number;
  level: BudgetLevel;
  label: string;
}

export function budgetStatus(amount: number, spent: number): BudgetStatus {
  const safeAmount = Math.max(0, amount);
  const pct = safeAmount === 0 ? (spent > 0 ? 100 : 0) : Math.round((spent / safeAmount) * 100);
  const remaining = safeAmount - spent;
  const level: BudgetLevel = pct >= 100 ? 'lewat' : pct >= 80 ? 'hampir' : 'aman';
  const label = remaining < 0
    ? 'Lewat budget'
    : remaining === 0
      ? 'Budget habis'
      : level === 'hampir'
        ? 'Hampir habis'
        : 'Aman';
  return { spent, amount: safeAmount, remaining, pct, level, label };
}

/** Proyeksi: kalau kecepatan belanja tetap, budget habis tanggal berapa? */
export function projectedRunOutDate(amount: number, spent: number, now = new Date()): Date | null {
  const dayOfMonth = now.getDate();
  if (spent <= 0 || dayOfMonth <= 0) return null;
  const perDay = spent / dayOfMonth;
  if (perDay <= 0) return null;
  const daysNeeded = Math.ceil(amount / perDay);
  const total = daysInMonth(now.getFullYear(), now.getMonth() + 1);
  if (daysNeeded > total) return null;
  return new Date(now.getFullYear(), now.getMonth(), daysNeeded);
}

export interface SplitTemplate {
  id: string;
  name: string;
  needs: number;
  wants: number;
  savings: number;
}

export const TEMPLATES: SplitTemplate[] = [
  { id: '50-30-20', name: '50 / 30 / 20', needs: 50, wants: 30, savings: 20 },
  { id: 'student', name: 'Pelajar hemat', needs: 45, wants: 25, savings: 30 },
  { id: 'conservative', name: 'Konservatif', needs: 60, wants: 20, savings: 20 }
];

export function splitAmount(income: number, tpl: SplitTemplate): Record<Bucket, number> {
  return {
    need: Math.round((income * tpl.needs) / 100),
    want: Math.round((income * tpl.wants) / 100),
    saving: Math.round((income * tpl.savings) / 100)
  };
}

/** Rata-rata pengeluaran per kategori selama N bulan terakhir, untuk saran budget. */
export function averageSpendByCategory(txs: Tx[], periods: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const tx of active(txs)) {
    if (tx.type !== 'expense' || !tx.categoryId) continue;
    if (!periods.includes(monthKey(tx.occurredAt))) continue;
    out[tx.categoryId] = (out[tx.categoryId] ?? 0) + tx.amount;
  }
  for (const key of Object.keys(out)) {
    out[key] = Math.round(out[key] / Math.max(1, periods.length) / 1000) * 1000;
  }
  return out;
}

/** Rollover: sisa bulan lalu ditambahkan ke budget bulan ini (sekali per bulan). */
export function rolloverAmount(budget: Budget, txs: Tx[]): number {
  if (!budget.rollover) return 0;
  const [y, m] = budget.period.split('-').map(Number);
  const prev = new Date(y, m - 2, 1);
  const prevPeriod = monthKey(prev);
  const spent = active(txs)
    .filter((t) => t.type === 'expense' && t.categoryId === budget.categoryId && monthKey(t.occurredAt) === prevPeriod)
    .reduce((s, t) => s + t.amount, 0);
  return Math.max(0, budget.amount - spent);
}

export function elapsedDaysInMonth(now = new Date()): { day: number; total: number } {
  return { day: now.getDate(), total: daysInMonth(now.getFullYear(), now.getMonth() + 1) };
}

export function isOverdue(dateISO: string | null | undefined, now = new Date()): boolean {
  if (!dateISO) return false;
  return parseISO(dateISO).getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}
