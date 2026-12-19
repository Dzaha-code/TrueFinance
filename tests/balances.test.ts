import { describe, expect, it } from './assert.ts';
import { accountBalance, active, deltaFor, monthTotals, netWorth, totalBalance } from '../src/domain/balances.ts';
import { seededRandom } from '../src/lib/ids.ts';
import { account, db, tx } from './helpers.ts';
import type { Tx } from '../src/domain/types.ts';

describe('saldo akun', () => {
  it('menghitung pemasukan, pengeluaran, dan saldo awal', () => {
    const a = account({ openingBalance: 100_000 });
    const txs = [
      tx({ type: 'income', amount: 50_000 }),
      tx({ type: 'expense', amount: 20_000 }),
      tx({ type: 'expense', amount: 30_000, deletedAt: '2026-12-11T00:00:00' })
    ];
    expect(accountBalance(a, txs)).toBe(130_000);
  });

  it('transfer memindahkan dana tanpa mengubah total sistem', () => {
    const a = account({ id: 'a', openingBalance: 500_000 });
    const b = account({ id: 'b', openingBalance: 100_000 });
    const transfer = tx({ type: 'transfer', amount: 200_000, accountId: 'a', toAccountId: 'b', fee: 6_500, categoryId: null });

    expect(accountBalance(a, [transfer])).toBe(293_500); // 500.000 - 200.000 - 6.500
    expect(accountBalance(b, [transfer])).toBe(300_000);
    // total turun hanya sebesar biaya admin
    expect(totalBalance([a, b], [transfer])).toBe(593_500);
    expect(deltaFor(transfer, 'a') + deltaFor(transfer, 'b')).toBe(-6_500);
  });

  it('transfer ke akun yang sama tidak menghasilkan delta ganda', () => {
    const t = tx({ type: 'transfer', amount: 10_000, accountId: 'a', toAccountId: 'a', fee: 0 });
    expect(deltaFor(t, 'a')).toBe(-10_000);
  });

  it('transaksi terhapus tidak memengaruhi saldo', () => {
    const t = tx({ amount: 99_000, deletedAt: '2026-12-12T00:00:00' });
    expect(active([t])).toHaveLength(0);
    expect(accountBalance(account(), [t])).toBe(1_000_000);
  });
});

describe('invarian acak (properti)', () => {
  it('total saldo sistem hanya berubah oleh pemasukan, pengeluaran, dan biaya admin', () => {
    const rnd = seededRandom(42);
    for (let run = 0; run < 25; run++) {
      const accounts = [
        account({ id: 'a', openingBalance: 0 }),
        account({ id: 'b', openingBalance: 0 }),
        account({ id: 'c', openingBalance: 0 })
      ];
      const txs: Tx[] = [];
      let expected = 0;

      for (let i = 0; i < 60; i++) {
        const kind = rnd();
        const amount = 1_000 + Math.floor(rnd() * 100_000);
        const from = ['a', 'b', 'c'][Math.floor(rnd() * 3)];
        const to = ['a', 'b', 'c'][Math.floor(rnd() * 3)];

        if (kind < 0.4) {
          txs.push(tx({ type: 'expense', amount, accountId: from, categoryId: 'cat_a' }));
          expected -= amount;
        } else if (kind < 0.7) {
          txs.push(tx({ type: 'income', amount, accountId: from, categoryId: 'cat_a' }));
          expected += amount;
        } else if (from !== to) {
          const fee = rnd() < 0.5 ? 0 : 2_500;
          txs.push(tx({ type: 'transfer', amount, accountId: from, toAccountId: to, fee, categoryId: null }));
          expected -= fee;
        }
      }

      expect(totalBalance(accounts, txs)).toBe(expected);
      // saldo tiap akun = penjumlahan delta (tidak ada uang hilang antar akun)
      const sumDeltas = accounts.reduce((s, acc) => s + accountBalance(acc, txs), 0);
      expect(sumDeltas).toBe(expected);
    }
  });
});

describe('ringkasan bulan', () => {
  it('biaya admin transfer dihitung sebagai pengeluaran, nominal transfer tidak', () => {
    const a = account({ id: 'a' });
    const b = account({ id: 'b' });
    const txs = [
      tx({ type: 'income', amount: 1_000_000, accountId: 'a', occurredAt: '2026-12-01T09:00:00' }),
      tx({ type: 'expense', amount: 250_000, accountId: 'a', occurredAt: '2026-12-02T09:00:00' }),
      tx({ type: 'transfer', amount: 500_000, accountId: 'a', toAccountId: 'b', fee: 6_500, occurredAt: '2026-12-03T09:00:00', categoryId: null })
    ];
    const totals = monthTotals(txs, '2026-12');
    expect(totals.income).toBe(1_000_000);
    expect(totals.expense).toBe(256_500);
    expect(totals.net).toBe(743_500);

    const worth = netWorth([a, b], txs, [], [], [], []);
    expect(worth).toBe(2_000_000 + 743_500);
  });
});
