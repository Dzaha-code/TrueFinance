import { describe, expect, it } from './assert.ts';
import { fromEncrypted, fromPlainJson, summarise, toCsv, toEncrypted, toPlainJson } from '../src/data/backup.ts';
import { db, tx } from './helpers.ts';

const sample = () => db({ txs: [tx({ amount: 25_000, note: 'Kopi "kenangan"' })] });

describe('backup JSON', () => {
  it('bolak-balik tanpa kehilangan data', () => {
    const original = sample();
    const restored = fromPlainJson(toPlainJson(original));
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.db.txs[0].amount).toBe(25_000);
      expect(restored.summary.txs).toBe(1);
    }
  });

  it('menolak file yang bukan backup', () => {
    expect(fromPlainJson('{"foo":1}').ok).toBe(false);
    expect(fromPlainJson('bukan json').ok).toBe(false);
  });

  it('menolak backup dari versi yang jauh lebih baru', () => {
    const future = { ...sample(), schemaVersion: 999 };
    expect(fromPlainJson(JSON.stringify(future)).ok).toBe(false);
  });
});

describe('backup terenkripsi', () => {
  it('bisa didekripsi dengan passphrase yang benar', async () => {
    const encrypted = await toEncrypted(sample(), 'rahasia-sekali');
    expect(encrypted).toContain('truefinace-backup');
    expect(encrypted).not.toContain('25000');

    const restored = await fromEncrypted(encrypted, 'rahasia-sekali');
    expect(restored.ok).toBe(true);
    if (restored.ok) expect(restored.db.txs).toHaveLength(1);
  });

  it('gagal dengan passphrase salah tanpa merusak apa pun', async () => {
    const encrypted = await toEncrypted(sample(), 'rahasia-sekali');
    const result = await fromEncrypted(encrypted, 'passphrase-salah');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('Passphrase salah');
  });
});

describe('ekspor CSV', () => {
  it('meng-escape tanda kutip dan memakai header stabil', () => {
    const csv = toCsv(sample());
    const lines = csv.split('\n');
    expect(lines[0]).toContain('"tanggal"');
    expect(lines[1]).toContain('Kopi ""kenangan""');
    expect(lines[1]).toContain('"25000"');
  });
});

describe('ringkasan', () => {
  it('menghitung transaksi aktif saja', () => {
    const d = db({ txs: [tx(), tx({ deletedAt: '2026-12-12T00:00:00' })] });
    expect(summarise(d).txs).toBe(1);
  });
});
