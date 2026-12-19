import { emptyDb } from '../src/data/db.ts';
import type { Account, Category, Db, Tx } from '../src/domain/types.ts';

export const NOW = new Date(2026, 11, 19, 10, 0, 0); // 19 Des 2026

export function account(over: Partial<Account> = {}): Account {
  return {
    id: 'acc_a',
    name: 'BCA',
    type: 'bank',
    openingBalance: 1_000_000,
    color: '#000',
    createdAt: '2026-12-01T08:00:00',
    ...over
  };
}

export function category(over: Partial<Category> = {}): Category {
  return { id: 'cat_a', name: 'Makan', kind: 'expense', bucket: 'need', color: '#000', ...over };
}

export function tx(over: Partial<Tx> = {}): Tx {
  return {
    id: `tx_${Math.random().toString(36).slice(2, 9)}`,
    type: 'expense',
    amount: 10_000,
    accountId: 'acc_a',
    fee: 0,
    categoryId: 'cat_a',
    occurredAt: '2026-12-10T12:00:00',
    createdAt: '2026-12-10T12:00:00',
    updatedAt: '2026-12-10T12:00:00',
    ...over
  };
}

export function db(over: Partial<Db> = {}): Db {
  const base = emptyDb();
  return {
    ...base,
    accounts: [account()],
    categories: [category()],
    ...over,
    settings: { ...base.settings, ...(over.settings ?? {}) }
  };
}
