import { describe, expect, it } from './assert.ts';
import { fingerprint, mergeDb, sameContent } from '../src/domain/merge.ts';
import { account, db, tx } from './helpers.ts';
import type { Db } from '../src/domain/types.ts';

const ids = (list: { id: string }[]) => list.map((x) => x.id).sort();

function withTx(base: Db, over: Parameters<typeof tx>[0] = {}): Db {
  return { ...base, txs: [...base.txs, tx(over)] };
}

describe('gabung database antar perangkat', () => {
  it('menggabungkan tanpa kehilangan satu transaksi pun', () => {
    const a = withTx(db(), { id: 'tx_a', occurredAt: '2026-12-10T08:00:00' });
    const b = withTx(db(), { id: 'tx_b', occurredAt: '2026-12-11T08:00:00' });
    const merged = mergeDb(a, b);

    expect(ids(merged.txs)).toEqual(['tx_a', 'tx_b']);
    expect(merged.txs.length).toBe(a.txs.length + b.txs.length);
  });

  it('idempoten: menggabung salinan yang sama tidak mengubah apa pun', () => {
    const a = withTx(db(), { id: 'tx_a' });
    const merged = mergeDb(a, a);
    expect(sameContent(merged, a)).toBeTruthy();
    expect(fingerprint(merged)).toBe(fingerprint(a));
  });

  it('komutatif: urutan perangkat tidak mengubah hasil', () => {
    const a = withTx(db(), { id: 'tx_a', note: 'dari A' });
    const b = withTx(db(), { id: 'tx_b', note: 'dari B' });
    const ab = mergeDb(a, b);
    const ba = mergeDb(b, a);
    expect(sameContent(ab, ba)).toBeTruthy();
    expect(fingerprint(ab)).toBe(fingerprint(ba));
  });

  it('memilih versi dengan updatedAt terbaru untuk id yang sama', () => {
    const lama = withTx(db(), { id: 'tx_x', amount: 10_000, updatedAt: '2026-12-12T09:00:00' });
    const baru = withTx(db(), { id: 'tx_x', amount: 25_000, updatedAt: '2026-12-13T09:00:00' });

    expect(mergeDb(lama, baru).txs.find((t) => t.id === 'tx_x')?.amount).toBe(25_000);
    expect(mergeDb(baru, lama).txs.find((t) => t.id === 'tx_x')?.amount).toBe(25_000);
  });

  it('menghormati penghapusan (soft delete) dari perangkat lain', () => {
    const hidup = withTx(db(), { id: 'tx_x', deletedAt: null });
    const dihapus = withTx(db(), { id: 'tx_x', deletedAt: '2026-12-14T09:00:00', updatedAt: '2026-12-14T09:00:00' });
    const merged = mergeDb(hidup, dihapus);
    expect(merged.txs.find((t) => t.id === 'tx_x')?.deletedAt).toBe('2026-12-14T09:00:00');
  });

  it('menggabungkan akun & kategori dari kedua sisi', () => {
    const a = db({ accounts: [account({ id: 'acc_a', name: 'BCA' })] });
    const b = db({ accounts: [account({ id: 'acc_b', name: 'DANA', type: 'ewallet' })] });
    const merged = mergeDb(a, b);
    expect(ids(merged.accounts)).toEqual(['acc_a', 'acc_b']);
  });

  it('tidak menyinkronkan preferensi tampilan, tetapi menyinkronkan target', () => {
    const a = db();
    a.settings = { ...a.settings, theme: 'dark', targetSavingsRate: 20 };
    const b = db();
    b.settings = { ...b.settings, theme: 'light', targetSavingsRate: 35 };
    b.meta = { ...b.meta, updatedAt: '2027-01-01T00:00:00' };

    const merged = mergeDb(a, b);
    expect(merged.settings.theme).toBe('dark');
    expect(merged.settings.targetSavingsRate).toBe(35);
  });

  it('menandai hasil gabungan sebagai bukan data contoh bila salah satunya data asli', () => {
    const demo = db();
    demo.meta = { ...demo.meta, demo: true };
    const asli = db();
    expect(mergeDb(demo, asli).meta.demo).toBeFalsy();
    expect(mergeDb(asli, demo).meta.demo).toBeFalsy();
  });
});
