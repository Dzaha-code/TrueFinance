import { describe, expect, it } from './assert.ts';
import { allocation, assetStat, netWorthSeries, projection, realReturn, simpleReturn } from '../src/domain/assets.ts';
import type { Asset } from '../src/domain/types.ts';
import { db } from './helpers.ts';

const asset: Asset = {
  id: 'asset_1',
  name: 'Reksa dana',
  assetClass: 'mutual_fund',
  platform: 'Bibit',
  riskLevel: 1,
  currency: 'IDR',
  createdAt: '2026-09-01T08:00:00'
};

describe('aset', () => {
  it('menghitung modal, nilai, dan untung', () => {
    const stat = assetStat(
      asset,
      [{ id: 't1', assetId: 'asset_1', kind: 'buy', amount: 1_000_000, occurredAt: '2026-09-01T08:00:00' }],
      [{ id: 'v1', assetId: 'asset_1', value: 1_100_000, valuedAt: '2026-12-01' }]
    );
    expect(stat.cost).toBe(1_000_000);
    expect(stat.value).toBe(1_100_000);
    expect(stat.gain).toBe(100_000);
    expect(stat.gainPct).toBeCloseTo(10, 5);
    expect(stat.hasValuation).toBe(true);
  });

  it('memakai valuasi terakhir walau ada beberapa snapshot', () => {
    const stat = assetStat(asset, [], [
      { id: 'v1', assetId: 'asset_1', value: 900_000, valuedAt: '2026-10-01' },
      { id: 'v2', assetId: 'asset_1', value: 1_250_000, valuedAt: '2026-12-01' }
    ]);
    expect(stat.value).toBe(1_250_000);
  });

  it('aset tanpa valuasi memakai modal', () => {
    const stat = assetStat(asset, [{ id: 't1', assetId: 'asset_1', kind: 'buy', amount: 500_000, occurredAt: '2026-09-01T08:00:00' }], []);
    expect(stat.value).toBe(500_000);
    expect(stat.gain).toBe(0);
    expect(stat.hasValuation).toBe(false);
  });

  it('alokasi berjumlah 100%', () => {
    const stats = [
      assetStat({ ...asset, id: 'a1', name: 'A' }, [{ id: 't1', assetId: 'a1', kind: 'buy', amount: 1_000_000, occurredAt: '2026-09-01T08:00:00' }], []),
      assetStat({ ...asset, id: 'a2', name: 'B' }, [{ id: 't2', assetId: 'a2', kind: 'buy', amount: 3_000_000, occurredAt: '2026-09-01T08:00:00' }], [])
    ];
    const alloc = allocation(stats);
    expect(alloc[0].name).toBe('B');
    expect(alloc.reduce((s, x) => s + x.pct, 0)).toBeCloseTo(100, 6);
  });

  it('return riil memperhitungkan inflasi', () => {
    expect(realReturn(10, 3)).toBeCloseTo(6.796, 2);
    expect(realReturn(3, 3)).toBeCloseTo(0, 6);
    expect(simpleReturn(1_100, 1_000)).toBeCloseTo(10, 6);
  });

  it('proyeksi tabungan memakai bunga majemuk bulanan', () => {
    expect(projection(1_000_000, 12, 0)).toBe(12_000_000);
    const withInterest = projection(1_000_000, 12, 12);
    expect(withInterest).toBeGreaterThan(12_000_000);
    expect(withInterest).toBeLessThan(13_000_000);
  });
});

describe('deret kekayaan bersih', () => {
  it('menghitung ulang dari transaksi, bukan angka tersimpan', () => {
    const base = db({
      accounts: [{ id: 'acc_a', name: 'BCA', type: 'bank', openingBalance: 1_000_000, color: '#000', createdAt: '2026-09-01T08:00:00' }],
      txs: [
        {
          id: 't1', type: 'income', amount: 2_000_000, accountId: 'acc_a', fee: 0, categoryId: 'cat_a',
          occurredAt: '2026-11-10T09:00:00', createdAt: '2026-11-10T09:00:00', updatedAt: '2026-11-10T09:00:00'
        }
      ]
    });
    const series = netWorthSeries(base, ['2026-10', '2026-11', '2026-12']);
    expect(series[0].value).toBe(1_000_000);
    expect(series[1].value).toBe(3_000_000);
    expect(series[2].value).toBe(3_000_000);
  });
});
