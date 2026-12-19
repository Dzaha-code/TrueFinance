import { DEFAULT_SETTINGS, emptyDb } from './db.ts';
import { seededRandom, uid } from '../lib/ids.ts';
import { toLocalISO } from '../lib/date.ts';
import type { Account, Asset, Budget, Category, Db, Goal, RecurringRule, Tx } from '../domain/types.ts';

interface Merchant {
  name: string;
  categoryId: string;
  min: number;
  max: number;
  weight: number;
  method: 'cash' | 'cashless';
  account: string;
}

const ACCOUNTS: Account[] = [
  { id: 'acc_bca', name: 'BCA Tahapan', type: 'bank', last4: '8821', openingBalance: 3_150_000, color: '#1f6feb', createdAt: '2026-09-01T08:00:00' },
  { id: 'acc_dana', name: 'DANA', type: 'ewallet', last4: '4410', openingBalance: 420_000, color: '#118eea', createdAt: '2026-09-01T08:00:00' },
  { id: 'acc_spay', name: 'ShopeePay', type: 'ewallet', openingBalance: 260_000, color: '#ee4d2d', createdAt: '2026-09-01T08:00:00' },
  { id: 'acc_cash', name: 'Uang tunai', type: 'cash', openingBalance: 500_000, color: '#7d8b84', createdAt: '2026-09-01T08:00:00' },
  { id: 'acc_sav', name: 'Tabungan', type: 'savings', openingBalance: 4_200_000, color: '#0e6b4f', createdAt: '2026-09-01T08:00:00' }
];

const CATEGORIES: Category[] = [
  { id: 'cat_makan', name: 'Makan', kind: 'expense', bucket: 'need', color: '#0e6b4f' },
  { id: 'cat_transport', name: 'Transport', kind: 'expense', bucket: 'need', color: '#2f6fb3' },
  { id: 'cat_kos', name: 'Kos', kind: 'expense', bucket: 'need', color: '#7b5ea7' },
  { id: 'cat_pulsa', name: 'Pulsa & data', kind: 'expense', bucket: 'need', color: '#b4762f' },
  { id: 'cat_belanja', name: 'Belanja harian', kind: 'expense', bucket: 'need', color: '#4f7a6a' },
  { id: 'cat_nongkrong', name: 'Nongkrong', kind: 'expense', bucket: 'want', color: '#c4632f' },
  { id: 'cat_hiburan', name: 'Hiburan', kind: 'expense', bucket: 'want', color: '#a05a7b' },
  { id: 'cat_langganan', name: 'Langganan', kind: 'expense', bucket: 'want', color: '#6a6ab0' },
  { id: 'cat_sehat', name: 'Kesehatan', kind: 'expense', bucket: 'need', color: '#3f7f7a' },
  { id: 'cat_lain', name: 'Lainnya', kind: 'expense', bucket: 'want', color: '#8a8f8c' },
  { id: 'cat_uang_saku', name: 'Uang saku', kind: 'income', bucket: 'need', color: '#0e6b4f' },
  { id: 'cat_gaji', name: 'Gaji', kind: 'income', bucket: 'need', color: '#1f7a4d' },
  { id: 'cat_bonus', name: 'Bonus', kind: 'income', bucket: 'need', color: '#2f8f5b' },
  { id: 'cat_hadiah', name: 'Hadiah', kind: 'income', bucket: 'need', color: '#46a271' }
];

const MERCHANTS: Merchant[] = [
  { name: 'Kantin kampus', categoryId: 'cat_makan', min: 12_000, max: 25_000, weight: 5, method: 'cash', account: 'acc_cash' },
  { name: 'GoFood', categoryId: 'cat_makan', min: 25_000, max: 55_000, weight: 4, method: 'cashless', account: 'acc_dana' },
  { name: 'Warung Bu Tini', categoryId: 'cat_makan', min: 15_000, max: 30_000, weight: 5, method: 'cash', account: 'acc_cash' },
  { name: 'Kopi Kenangan', categoryId: 'cat_nongkrong', min: 18_000, max: 32_000, weight: 3, method: 'cashless', account: 'acc_dana' },
  { name: 'KRL', categoryId: 'cat_transport', min: 3_000, max: 12_000, weight: 4, method: 'cashless', account: 'acc_dana' },
  { name: 'Gojek', categoryId: 'cat_transport', min: 12_000, max: 35_000, weight: 3, method: 'cashless', account: 'acc_dana' },
  { name: 'Indomaret', categoryId: 'cat_belanja', min: 18_000, max: 75_000, weight: 3, method: 'cashless', account: 'acc_spay' },
  { name: 'Alfamart', categoryId: 'cat_belanja', min: 15_000, max: 60_000, weight: 3, method: 'cash', account: 'acc_cash' },
  { name: 'Shopee', categoryId: 'cat_belanja', min: 35_000, max: 180_000, weight: 1, method: 'cashless', account: 'acc_spay' },
  { name: 'Apotek', categoryId: 'cat_sehat', min: 20_000, max: 90_000, weight: 1, method: 'cash', account: 'acc_cash' },
  { name: 'Bioskop', categoryId: 'cat_hiburan', min: 40_000, max: 90_000, weight: 1, method: 'cashless', account: 'acc_bca' }
];

const MONTHLY_INCOME: { day: number; amount: number; categoryId: string; title: string; account: string; recurring: boolean }[] = [
  { day: 1, amount: 2_500_000, categoryId: 'cat_uang_saku', title: 'Uang saku bulanan', account: 'acc_bca', recurring: true },
  { day: 12, amount: 700_000, categoryId: 'cat_gaji', title: 'Gaji part-time', account: 'acc_bca', recurring: true }
];

function pick(rnd: () => number, list: Merchant[]): Merchant {
  const total = list.reduce((s, m) => s + m.weight, 0);
  let r = rnd() * total;
  for (const m of list) {
    r -= m.weight;
    if (r <= 0) return m;
  }
  return list[list.length - 1];
}

/** Data demo deterministik: 3 bulan terakhir, ±300 transaksi. */
export function seedDemo(now = new Date()): Db {
  const db = emptyDb();
  db.accounts = ACCOUNTS.map((a) => ({ ...a }));
  db.categories = CATEGORIES.map((c) => ({ ...c }));
  db.settings = { ...DEFAULT_SETTINGS, onboarded: true };
  db.meta.demo = true;

  const rnd = seededRandom(20261219);
  const txs: Tx[] = [];
  const push = (partial: Omit<Tx, 'id' | 'createdAt' | 'updatedAt' | 'fee'> & { fee?: number }) => {
    const stamp = partial.occurredAt;
    txs.push({
      fee: 0,
      ...partial,
      id: uid('tx'),
      createdAt: stamp,
      updatedAt: stamp
    });
  };

  const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  const cursor = new Date(start);
  let guard = 0;

  while (cursor <= now && guard < 400) {
    const day = new Date(cursor);
    day.setHours(8, 0, 0, 0);
    const dayOfMonth = day.getDate();

    // pemasukan bulanan
    for (const inc of MONTHLY_INCOME) {
      if (dayOfMonth === inc.day) {
        const at = new Date(day);
        at.setHours(9, 5, 0, 0);
        push({
          type: 'income',
          amount: inc.amount,
          accountId: inc.account,
          categoryId: inc.categoryId,
          occurredAt: toLocalISO(at),
          note: inc.title,
          isRecurringIncome: inc.recurring
        });
      }
    }

    // kos + pulsa + langganan + setor tabungan
    if (dayOfMonth === 2) {
      push({ type: 'expense', amount: 900_000, accountId: 'acc_bca', categoryId: 'cat_kos', occurredAt: toLocalISO(new Date(day.getFullYear(), day.getMonth(), 2, 10, 0)), note: 'Bayar kos bulanan', paymentMethod: 'cashless' });
      push({ type: 'transfer', amount: 300_000, accountId: 'acc_bca', toAccountId: 'acc_sav', fee: 0, occurredAt: toLocalISO(new Date(day.getFullYear(), day.getMonth(), 2, 10, 15)), note: 'Setor ke tabungan' });
    }
    if (dayOfMonth === 5) {
      push({ type: 'expense', amount: 55_000, accountId: 'acc_dana', categoryId: 'cat_pulsa', occurredAt: toLocalISO(new Date(day.getFullYear(), day.getMonth(), 5, 19, 30)), note: 'Paket data 10 GB', paymentMethod: 'cashless' });
    }
    if (dayOfMonth === 10) {
      push({ type: 'expense', amount: 54_000, accountId: 'acc_bca', categoryId: 'cat_langganan', occurredAt: toLocalISO(new Date(day.getFullYear(), day.getMonth(), 10, 7, 0)), note: 'Spotify Premium', paymentMethod: 'cashless' });
    }

    // 2–4 pengeluaran harian
    const count = 2 + Math.floor(rnd() * 2); // 2–3 pengeluaran per hari
    for (let i = 0; i < count; i++) {
      const m = pick(rnd, MERCHANTS);
      const amount = Math.round((m.min + rnd() * (m.max - m.min)) / 500) * 500;
      const at = new Date(day);
      at.setHours(11 + i * 3, Math.floor(rnd() * 59), 0, 0);
      if (at > now) continue;
      push({
        type: 'expense',
        amount,
        accountId: m.account,
        categoryId: m.categoryId,
        occurredAt: toLocalISO(at),
        merchant: m.name,
        note: m.name,
        paymentMethod: m.method
      });
    }

    cursor.setDate(cursor.getDate() + 1);
    guard++;
  }

  db.txs = txs.sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : -1));

  // Saldo awal dihitung mundur dari saldo akhir yang wajar, supaya tidak ada
  // akun bersaldo negatif hanya karena undian data contoh.
  const TARGET_FINAL: Record<string, number> = {
    acc_bca: 2_450_000,
    acc_dana: 385_000,
    acc_spay: 210_000,
    acc_cash: 265_000,
    acc_sav: 3_400_000
  };
  for (const acc of db.accounts) {
    const flow = db.txs.reduce((sum, t) => {
      if (t.type === 'transfer') {
        if (t.accountId === acc.id) return sum - (t.amount + t.fee);
        if (t.toAccountId === acc.id) return sum + t.amount;
        return sum;
      }
      if (t.accountId !== acc.id) return sum;
      return t.type === 'income' ? sum + t.amount : sum - t.amount;
    }, 0);
    acc.openingBalance = Math.max(0, (TARGET_FINAL[acc.id] ?? 0) - flow);
  }

  const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const budgets: Budget[] = [
    { id: uid('bdg'), categoryId: 'cat_makan', period, amount: 1_200_000, rollover: false },
    { id: uid('bdg'), categoryId: 'cat_transport', period, amount: 400_000, rollover: false },
    { id: uid('bdg'), categoryId: 'cat_belanja', period, amount: 600_000, rollover: true },
    { id: uid('bdg'), categoryId: 'cat_nongkrong', period, amount: 300_000, rollover: false },
    { id: uid('bdg'), categoryId: 'cat_kos', period, amount: 900_000, rollover: false }
  ];
  db.budgets = budgets;

  const goals: Goal[] = [
    { id: 'goal_darurat', name: 'Dana darurat', targetAmount: 7_500_000, targetDate: null, accountId: 'acc_sav', priority: 1, createdAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 2, 3)) },
    { id: 'goal_laptop', name: 'Laptop baru', targetAmount: 9_000_000, targetDate: null, accountId: null, priority: 2, createdAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 1, 8)) }
  ];
  db.goals = goals;
  db.contributions = [
    { id: uid('con'), goalId: 'goal_darurat', amount: 400_000, contributedAt: toLocalISO(new Date(now.getFullYear(), now.getMonth(), 2, 10, 15)) },
    { id: uid('con'), goalId: 'goal_laptop', amount: 250_000, contributedAt: toLocalISO(new Date(now.getFullYear(), now.getMonth(), 12, 9, 0)) }
  ];

  const assets: Asset[] = [
    { id: 'asset_rdpu', name: 'Reksa dana pasar uang', assetClass: 'mutual_fund', platform: 'Bibit', riskLevel: 1, currency: 'IDR', createdAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 5, 4)) },
    { id: 'asset_emas', name: 'Emas Antam 5 gram', assetClass: 'gold', platform: 'Pegadaian', riskLevel: 2, currency: 'IDR', createdAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 8, 12)) },
    { id: 'asset_depo', name: 'Deposito 3 bulan', assetClass: 'deposit', platform: 'BCA', riskLevel: 1, currency: 'IDR', createdAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 3, 6)) },
    { id: 'asset_saham', name: 'Saham BBCA', assetClass: 'stock', platform: 'Ajaib', riskLevel: 4, currency: 'IDR', createdAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 2, 18)) }
  ];
  db.assets = assets;
  db.assetTxs = [
    { id: uid('atx'), assetId: 'asset_rdpu', kind: 'buy', amount: 3_000_000, units: 2900, occurredAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 5, 4)), fromAccountId: 'acc_bca' },
    { id: uid('atx'), assetId: 'asset_emas', kind: 'buy', amount: 6_100_000, units: 5, occurredAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 8, 12)), fromAccountId: 'acc_bca' },
    { id: uid('atx'), assetId: 'asset_depo', kind: 'buy', amount: 5_000_000, occurredAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 3, 6)), fromAccountId: 'acc_bca' },
    { id: uid('atx'), assetId: 'asset_saham', kind: 'buy', amount: 2_000_000, units: 20, occurredAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 2, 18)), fromAccountId: 'acc_bca' }
  ];
  db.valuations = [
    { id: uid('val'), assetId: 'asset_rdpu', value: 3_120_000, valuedAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 1, 28)).slice(0, 10) },
    { id: uid('val'), assetId: 'asset_emas', value: 6_650_000, valuedAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 1, 28)).slice(0, 10) },
    { id: uid('val'), assetId: 'asset_depo', value: 5_045_000, valuedAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 1, 28)).slice(0, 10) },
    { id: uid('val'), assetId: 'asset_saham', value: 2_180_000, valuedAt: toLocalISO(new Date(now.getFullYear(), now.getMonth() - 1, 28)).slice(0, 10) }
  ];

  db.debts = [
    { id: uid('debt'), direction: 'owe', counterparty: 'Paylater', principal: 480_000, interestRate: 0, dueDate: toLocalISO(new Date(now.getFullYear(), now.getMonth(), Math.min(28, now.getDate() + 5))).slice(0, 10), status: 'open', note: 'Beli sepatu', createdAt: toLocalISO(new Date(now.getFullYear(), now.getMonth(), 8)) },
    { id: uid('debt'), direction: 'owed', counterparty: 'Dinda', principal: 150_000, interestRate: null, dueDate: null, status: 'open', note: 'Patungan makan', createdAt: toLocalISO(new Date(now.getFullYear(), now.getMonth(), 14)) }
  ];

  const recurring: RecurringRule[] = [
    { id: uid('rec'), title: 'Bayar kos', type: 'expense', amount: 1_200_000, accountId: 'acc_bca', categoryId: 'cat_kos', frequency: 'monthly', interval: 1, dayOfMonth: 2, nextDueDate: toLocalISO(new Date(now.getFullYear(), now.getMonth() + 1, 2)).slice(0, 10), mode: 'auto', active: true },
    { id: uid('rec'), title: 'Paket data', type: 'expense', amount: 55_000, accountId: 'acc_dana', categoryId: 'cat_pulsa', frequency: 'monthly', interval: 1, dayOfMonth: 5, nextDueDate: toLocalISO(new Date(now.getFullYear(), now.getMonth() + 1, 5)).slice(0, 10), mode: 'confirm', active: true },
    { id: uid('rec'), title: 'Spotify Premium', type: 'expense', amount: 54_000, accountId: 'acc_bca', categoryId: 'cat_langganan', frequency: 'monthly', interval: 1, dayOfMonth: 10, nextDueDate: toLocalISO(new Date(now.getFullYear(), now.getMonth() + 1, 10)).slice(0, 10), mode: 'auto', active: true }
  ];
  db.recurring = recurring;

  return db;
}
