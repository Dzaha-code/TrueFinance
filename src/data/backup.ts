import { migrate } from './db.ts';
import type { Db } from '../domain/types.ts';
import { decryptText, encryptText, type EncryptedEnvelope } from '../lib/crypto.ts';
import { dateKey, formatDateID } from '../lib/date.ts';

export interface BackupSummary {
  accounts: number;
  txs: number;
  assets: number;
  createdAt: string;
}

export function summarise(db: Db): BackupSummary {
  return {
    accounts: db.accounts.length,
    txs: db.txs.filter((t) => !t.deletedAt).length,
    assets: db.assets.length,
    createdAt: db.meta.createdAt
  };
}

export function toPlainJson(db: Db): string {
  return JSON.stringify({ kind: 'truefinace.db', exportedAt: new Date().toISOString(), db }, null, 2);
}

export function fromPlainJson(text: string): { ok: true; db: Db; summary: BackupSummary } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(text);
    const raw: Db = parsed?.db ?? parsed;
    if (!raw || !Array.isArray(raw.txs) || !Array.isArray(raw.accounts)) {
      return { ok: false, error: 'File ini bukan backup TrueFinace.' };
    }
    if (typeof raw.schemaVersion === 'number' && raw.schemaVersion > 99) {
      return { ok: false, error: 'Backup dibuat oleh versi aplikasi yang lebih baru.' };
    }
    const db = migrate(raw);
    return { ok: true, db, summary: summarise(db) };
  } catch {
    return { ok: false, error: 'File tidak bisa dibaca. Pastikan file tidak rusak.' };
  }
}

export async function toEncrypted(db: Db, passphrase: string): Promise<string> {
  const envelope = await encryptText(toPlainJson(db), passphrase);
  return JSON.stringify(envelope, null, 2);
}

export async function fromEncrypted(
  text: string,
  passphrase: string
): Promise<{ ok: true; db: Db; summary: BackupSummary } | { ok: false; error: string }> {
  try {
    const envelope = JSON.parse(text) as EncryptedEnvelope;
    if (envelope?.format !== 'truefinace-backup') {
      return { ok: false, error: 'File ini bukan backup terenkripsi TrueFinace.' };
    }
    let plain: string;
    try {
      plain = await decryptText(envelope, passphrase);
    } catch {
      return { ok: false, error: 'Passphrase salah, atau file rusak. Data lama tidak diubah.' };
    }
    return fromPlainJson(plain);
  } catch {
    return { ok: false, error: 'File tidak bisa dibaca.' };
  }
}

/** CSV ekspor transaksi (satu baris per transaksi, kolom stabil). */
export function toCsv(db: Db): string {
  const acc = new Map(db.accounts.map((a) => [a.id, a.name]));
  const cat = new Map(db.categories.map((c) => [c.id, c.name]));
  const head = ['tanggal', 'tipe', 'nominal', 'biaya', 'akun', 'akun_tujuan', 'kategori', 'metode', 'catatan'];
  const rows = db.txs
    .filter((t) => !t.deletedAt)
    .sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : -1))
    .map((t) => [
      t.occurredAt.slice(0, 10),
      t.type,
      String(t.amount),
      String(t.fee),
      acc.get(t.accountId) ?? '',
      t.toAccountId ? acc.get(t.toAccountId) ?? '' : '',
      t.categoryId ? cat.get(t.categoryId) ?? '' : '',
      t.paymentMethod ?? '',
      (t.note ?? '').replace(/"/g, '""')
    ]);
  return [head, ...rows].map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
}

export function download(filename: string, content: string, type = 'application/json'): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function backupFilename(prefix = 'truefinace'): string {
  return `${prefix}-${dateKey(new Date())}.json`;
}

export function humanDate(iso: string | null | undefined): string {
  return iso ? formatDateID(iso) : 'belum pernah';
}
