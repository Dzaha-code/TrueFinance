import { describe, expect, it } from './assert.ts';
import { fromEncrypted, toCsv, toEncrypted, toBackupJson, parseBackup } from '../src/data/backup.ts';
import { canonicalJson, checksumOf, openBackup, sealBackup, validateDb } from '../src/domain/backupFile.ts';
import { db, tx } from './helpers.ts';
import {
  MAX_SNAPSHOTS, dropOldest, listSnapshots, readSnapshot, takeSnapshot,
  type Store
} from '../src/data/snapshots.ts';

const sample = () => db({ txs: [tx({ amount: 25_000, note: 'Kopi "kenangan"' })] });

/** localStorage tiruan dengan batas ukuran, untuk menguji jalur kuota penuh. */
function fakeStore(limit = Number.POSITIVE_INFINITY): Store & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      if (value.length > limit) {
        const err = new Error('kuota penuh');
        err.name = 'QuotaExceededError';
        throw err;
      }
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    }
  };
}

describe('file backup ber-checksum', () => {
  it('bolak-balik utuh dan checksum cocok', async () => {
    const original = sample();
    const text = await sealBackup(original);
    const opened = await openBackup(text);
    expect(opened.ok).toBe(true);
    if (opened.ok) {
      expect(opened.checksum).toBe('ok');
      expect(opened.legacy).toBe(false);
      expect(opened.counts.txs).toBe(1);
      expect(opened.db.txs[0].amount).toBe(25_000);
      expect(opened.warnings).toHaveLength(0);
    }
  });

  it('menolak isi yang diubah setelah dibuat', async () => {
    const sealed = JSON.parse(await sealBackup(sample()));
    sealed.db.txs[0].amount = 999_000;
    const opened = await openBackup(JSON.stringify(sealed));
    expect(opened.ok).toBe(false);
    if (!opened.ok) expect(opened.error).toContain('checksum');
  });

  it('JSON kanonik tidak peduli urutan kunci', async () => {
    const a = { x: 1, y: { p: 2, q: 3 } };
    const b = { y: { q: 3, p: 2 }, x: 1 };
    expect(canonicalJson(a)).toBe(canonicalJson(b));
    expect(await checksumOf(canonicalJson(a))).toBe(await checksumOf(canonicalJson(b)));
  });

  it('masih membaca file lama kind=truefinace.db', async () => {
    const legacy = JSON.stringify({ kind: 'truefinace.db', exportedAt: '2026-12-01T00:00:00Z', db: sample() });
    const opened = await openBackup(legacy);
    expect(opened.ok).toBe(true);
    if (opened.ok) {
      expect(opened.legacy).toBe(true);
      expect(opened.checksum).toBe('missing');
    }
  });

  it('menolak versi format yang lebih baru', async () => {
    const sealed = JSON.parse(await sealBackup(sample()));
    sealed.version = 99;
    const opened = await openBackup(JSON.stringify(sealed));
    expect(opened.ok).toBe(false);
  });
});

describe('validasi isi backup', () => {
  it('menolak nominal yang bukan bilangan bulat', () => {
    const broken = { ...sample(), txs: [tx({ amount: 12_500.5 })] };
    const result = validateDb(broken);
    expect(result.db).toBeNull();
    expect(result.errors.join(' ')).toContain('bulat');
  });

  it('menolak transfer tanpa akun tujuan', () => {
    const broken = { ...sample(), txs: [tx({ type: 'transfer', toAccountId: null })] };
    expect(validateDb(broken).db).toBeNull();
  });

  it('menolak id ganda', () => {
    const broken = { ...sample(), txs: [tx({ id: 'same' }), tx({ id: 'same' })] };
    expect(validateDb(broken).db).toBeNull();
  });

  it('memperingatkan transaksi yang menunjuk akun hilang, tapi data tetap dipakai', () => {
    const partial = { ...sample(), txs: [tx({ accountId: 'acc_hilang' })] };
    const result = validateDb(partial);
    expect(result.db).not.toBeNull();
    expect(result.warnings.join(' ')).toContain('akun yang tidak ada');
  });

  it('mengisi koleksi yang tidak ada di file dan memberi peringatan', () => {
    const sparse = { accounts: [], categories: [], txs: [], schemaVersion: 2 };
    const result = validateDb(sparse);
    expect(result.db).not.toBeNull();
    expect(result.warnings.length).toBeGreaterThan(0);
    if (result.db) expect(result.db.assets).toHaveLength(0);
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

  it('parseBackup menolak file terenkripsi dan menyuruh memakai passphrase', async () => {
    const encrypted = await toEncrypted(sample(), 'rahasia-sekali');
    const result = await parseBackup(encrypted);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('passphrase');
  });

  it('toBackupJson menghasilkan file yang bisa dibaca parseBackup', async () => {
    const opened = await parseBackup(await toBackupJson(sample()));
    expect(opened.ok).toBe(true);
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

describe('snapshot lokal', () => {
  it('menyimpan dan membaca kembali isi database', () => {
    const store = fakeStore();
    const first = sample();
    const taken = takeSnapshot(first, 'sebelum-reset', { store, force: true });
    expect(taken.ok).toBe(true);
    const list = listSnapshots(store);
    expect(list).toHaveLength(1);
    const read = readSnapshot(list[0].id, store);
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.db.txs[0].amount).toBe(25_000);
  });

  it('melewati isi yang sama persis', () => {
    const store = fakeStore();
    const same = sample();
    takeSnapshot(same, 'harian', { store, force: true });
    const second = takeSnapshot(same, 'harian', { store, force: true });
    expect(second.ok).toBe(false);
    expect(second.reason).toBe('same');
    expect(listSnapshots(store)).toHaveLength(1);
  });

  it('menjaga jumlah snapshot maksimal, terbaru di depan', () => {
    const store = fakeStore();
    for (let i = 0; i < MAX_SNAPSHOTS + 3; i++) {
      takeSnapshot(db({ txs: [tx({ id: `tx_${i}`, amount: 1000 + i })] }), 'harian', { store, force: true });
    }
    const list = listSnapshots(store);
    expect(list).toHaveLength(MAX_SNAPSHOTS);
    expect(list[0].at >= list[list.length - 1].at).toBe(true);
  });

  it('membuang yang paling lama saat penyimpanan sempit, bukan yang terbaru', () => {
    const store = fakeStore(6000);
    for (let i = 0; i < 5; i++) {
      takeSnapshot(db({ txs: [tx({ id: `tx_${i}`, amount: 1000 + i })] }), 'harian', { store, force: true });
    }
    const list = listSnapshots(store);
    expect(list.length).toBeLessThan(5);
    expect(list.length).toBeGreaterThan(0);
  });

  it('melaporkan kuota kalau satu snapshot pun tidak muat', () => {
    const store = fakeStore(50);
    const result = takeSnapshot(sample(), 'harian', { store, force: true });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('quota');
  });

  it('dropOldest menghapus yang paling lama', () => {
    const store = fakeStore();
    takeSnapshot(db({ txs: [tx({ id: 'lama' })] }), 'harian', { store, force: true, now: Date.parse('2026-12-01T00:00:00Z') });
    takeSnapshot(db({ txs: [tx({ id: 'baru' })] }), 'harian', { store, force: true, now: Date.parse('2026-12-19T00:00:00Z') });
    expect(listSnapshots(store)).toHaveLength(2);
    expect(dropOldest(store)).toBe(true);
    const left = listSnapshots(store);
    expect(left).toHaveLength(1);
    const read = readSnapshot(left[0].id, store);
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.db.txs[0].id).toBe('baru');
  });
});
