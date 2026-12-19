import { describe, expect, it } from './assert.ts';
import { averageSpendByCategory, budgetStatus, projectedRunOutDate, splitAmount, TEMPLATES } from '../src/domain/budgets.ts';
import { tx } from './helpers.ts';

describe('status budget', () => {
  it('memberi label sesuai pemakaian', () => {
    expect(budgetStatus(1_000_000, 0).level).toBe('aman');
    expect(budgetStatus(1_000_000, 500_000).pct).toBe(50);
    expect(budgetStatus(1_000_000, 800_000).level).toBe('hampir');
    expect(budgetStatus(1_000_000, 1_000_000).level).toBe('lewat');
    expect(budgetStatus(1_000_000, 1_200_000).remaining).toBe(-200_000);
    expect(budgetStatus(0, 0).pct).toBe(0);
    expect(budgetStatus(0, 50_000).level).toBe('lewat');
  });

  it('menghitung proyeksi tanggal budget habis', () => {
    const now = new Date(2026, 11, 15, 10, 0, 0); // 15 Des, 31 hari
    const runOut = projectedRunOutDate(1_240_000, 600_000, now);
    expect(runOut).not.toBeNull();
    expect(runOut?.getDate()).toBe(31); // 40.000/hari → 31 hari
    expect(projectedRunOutDate(1_000_000, 0, now)).toBeNull();
  });
});

describe('template dan saran', () => {
  it('membagi pemasukan sesuai template', () => {
    const tpl = TEMPLATES[0];
    expect(splitAmount(1_000_000, tpl)).toEqual({ need: 500_000, want: 300_000, saving: 200_000 });
  });

  it('menghitung rata-rata pengeluaran per kategori', () => {
    const txs = [
      tx({ amount: 300_000, categoryId: 'cat_a', occurredAt: '2026-12-05T10:00:00' }),
      tx({ amount: 300_000, categoryId: 'cat_a', occurredAt: '2026-11-05T10:00:00' }),
      tx({ amount: 600_000, categoryId: 'cat_a', occurredAt: '2026-10-05T10:00:00' }),
      tx({ amount: 999_000, categoryId: 'cat_b', occurredAt: '2026-09-05T10:00:00' })
    ];
    const avg = averageSpendByCategory(txs, ['2026-12', '2026-11', '2026-10']);
    expect(avg.cat_a).toBe(400_000);
    expect(avg.cat_b).toBeUndefined();
  });
});
