import { migrate } from './db.ts';
import type { Db } from '../domain/types.ts';
import { decryptText, encryptText, type EncryptedEnvelope } from '../lib/crypto.ts';
import { dateKey, formatDateID } from '../lib/date.ts';
import { countsOf, openBackup, sealBackup, type BackupCounts, type OpenResult } from '../domain/backupFile.ts';

export type { BackupCounts, OpenResult };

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

/** File backup polos: berisi versi format, jumlah isi, dan checksum SHA-256. */
export async function toBackupJson(db: Db): Promise<string> {
  return sealBackup(db);
}

/**
 * Baca backup polos. Menerima format baru (ber-checksum) **dan** file lama
 * `{ kind: 'truefinace.db', db }` dari versi 0.7/0.8.
 */
export async function parseBackup(text: string): Promise<OpenResult> {
  const result = await openBackup(text);
  if (!result.ok) return result;
  return { ...result, db: migrate(result.db) };
}

export async function toEncrypted(db: Db, passphrase: string): Promise<string> {
  const envelope = await encryptText(await toBackupJson(db), passphrase);
  return JSON.stringify(envelope, null, 2);
}

export async function fromEncrypted(text: string, passphrase: string): Promise<OpenResult> {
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
    return await parseBackup(plain);
  } catch {
    return { ok: false, error: 'File tidak bisa dibaca.' };
  }
}

/** Apakah file ini tampak terenkripsi (butuh passphrase). */
export function looksEncrypted(text: string): boolean {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    return parsed?.format === 'truefinace-backup' && typeof parsed?.data === 'string';
  } catch {
    return false;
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

export function backupFilename(prefix = 'truefinace'): string {
  return `${prefix}-${dateKey(new Date())}.json`;
}

export function humanDate(iso: string | null | undefined): string {
  return iso ? formatDateID(iso) : 'belum pernah';
}

/** Tanggal + jam — dipakai untuk snapshot, supaya dua snapshot di hari yang sama bisa dibedakan. */
export function humanDateTime(iso: string | null | undefined): string {
  if (!iso) return 'belum pernah';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'belum pernah';
  const time = date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');
  return `${formatDateID(date)} · ${time}`;
}

export type SaveMethod = 'share' | 'download' | 'copy';

/**
 * Simpan berkas ke perangkat.
 *
 * Urutannya: Web Share (Android/Tauri bisa menawarkan "Simpan ke Drive"), lalu
 * unduhan biasa. Tidak ada jalur yang bisa memastikan berkas benar-benar mendarat,
 * jadi pemanggil **tidak boleh** mengklaim "tersimpan" — cukup "file dibuat".
 */
export async function saveFile(
  filename: string,
  content: string,
  type = 'application/json'
): Promise<{ ok: boolean; method: SaveMethod | null }> {
  const file = new File([content], filename, { type });
  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };

  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: filename });
      return { ok: true, method: 'share' };
    } catch (err) {
      /* pengguna membatalkan share: jangan lanjut ke unduhan */
      if ((err as Error)?.name === 'AbortError') return { ok: false, method: null };
    }
  }

  try {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { ok: true, method: 'download' };
  } catch {
    return { ok: false, method: null };
  }
}

/** Salin ke papan klip — jalur yang selalu bisa dipastikan berhasil. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* peramban tanpa izin clipboard: pakai textarea sementara */
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Ukuran file dalam bentuk pendek. */
export function humanBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export { countsOf };
