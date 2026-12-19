import { describe, expect, it } from './assert.ts';
import { buildInsights } from '../src/domain/insights.ts';
import { account, category, db, NOW, tx } from './helpers.ts';

const PERIOD = '2026-12';

function baseDb() {
  return db({
    accounts: [
      account({ id: 'acc_a', name: 'BCA', type: 'bank', openingBalance: 1_500_000 }),
      account({ id: 'acc_sav', name: 'Tabungan', type: 'savings', openingBalance: 300_000 })
    ],
    categories: [
      category({ id: 'cat_makan', name: 'Makan', bucket: 'need' }),
      category({ id: 'cat_kos', name: 'Kos', bucket: 'need' })
    ],
    budgets: [{ id: 'b1', categoryId: 'cat_makan', period: PERIOD, amount: 100_000, rollover: false }],
    txs: [
      tx({ type: 'income', amount: 1_000_000, categoryId: 'cat_uang', occurredAt: '2026-12-01T09:00:00' }),
      tx({ amount: 90_000, categoryId: 'cat_makan', occurredAt: '2026-12-05T12:00:00' }),
      tx({ amount: 500_000, categoryId: 'cat_kos', occurredAt: '2026-11-02T09:00:00' }),
      tx({ amount: 900_000, categoryId: 'cat_kos', occurredAt: '2026-12-06T09:00:00' })
    ]
  });
}

describe('insight engine', () => {
  it('memberi peringatan saat budget hampir habis', () => {
    const out = buildInsights({ db: baseDb(), period: PERIOD, now: NOW });
    const budget = out.find((i) => i.code === 'budget.pace');
    expect(budget).toBeTruthy();
    expect(budget?.level).toBe('warn');
    expect(budget?.message).toContain('90%');
    expect(budget?.why.toLowerCase()).toContain('pedoman umum');
  });

  it('menyoroti persen menabung di bawah target', () => {
    const out = buildInsights({ db: baseDb(), period: PERIOD, now: NOW });
    const saving = out.find((i) => i.code === 'savings.rate');
    expect(saving).toBeTruthy();
    expect(saving?.params?.rate).toBe(1); // (1.000.000 - 990.000) / 1.000.000
  });

  it('menghitung dana darurat dari pengeluaran wajib', () => {
    const out = buildInsights({ db: baseDb(), period: PERIOD, now: NOW });
    const emergency = out.find((i) => i.code === 'emergency.fund');
    expect(emergency).toBeTruthy();
    expect(emergency?.level).toBe('alert'); // < 1 bulan pengeluaran wajib
  });

  it('mengingatkan transaksi berulang yang menunggu konfirmasi', () => {
    const withRule = baseDb();
    withRule.recurring = [{
      id: 'r1', title: 'Paket data', type: 'expense', amount: 55_000, accountId: 'acc_a', categoryId: 'cat_makan',
      frequency: 'monthly', interval: 1, dayOfMonth: 5, nextDueDate: '2026-12-05', mode: 'confirm', active: true
    }];
    const out = buildInsights({ db: withRule, period: PERIOD, now: NOW });
    expect(out.some((i) => i.code === 'recurring.pending')).toBe(true);
  });

  it('mengurutkan pesan paling penting lebih dulu', () => {
    const out = buildInsights({ db: baseDb(), period: PERIOD, now: NOW });
    const order = out.map((i) => i.level);
    const rank = { alert: 0, warn: 1, info: 2 } as const;
    for (let i = 1; i < order.length; i++) {
      expect(rank[order[i]]).toBeGreaterThanOrEqual(rank[order[i - 1]]);
    }
  });

  it('tidak menghakimi: tidak ada kata-kata menghina', () => {
    const out = buildInsights({ db: baseDb(), period: PERIOD, now: NOW });
    const text = out.map((i) => `${i.title} ${i.message} ${i.why}`).join(' ').toLowerCase();
    for (const word of ['boros', 'gagal', 'malas', 'buruk']) {
      expect(text.includes(word)).toBe(false);
    }
  });

  it('diam saat semuanya sehat', () => {
    const healthy = db({
      accounts: [account({ id: 'acc_a', openingBalance: 10_000_000 })],
      categories: [category({ id: 'cat_a' })],
      budgets: [],
      txs: [tx({ type: 'income', amount: 5_000_000, categoryId: 'cat_a', occurredAt: '2026-12-02T09:00:00' })]
    });
    healthy.settings.targetSavingsRate = 20;
    const out = buildInsights({ db: healthy, period: PERIOD, now: NOW });
    expect(out.some((i) => i.code === 'budget.pace')).toBe(false);
    expect(out.some((i) => i.code === 'savings.rate')).toBe(false);
  });
});
