import type { Db } from './types.ts';

/**
 * Format file backup yang tahan diperiksa.
 *
 * Kenapa tidak sekadar `JSON.stringify(db)`:
 *  - file bisa terpotong saat diunduh/dipindah, dan tanpa checksum hal itu tidak
 *    terdeteksi sampai datanya sudah dipulihkan;
 *  - isi file dari versi lain harus divalidasi sebelum menyentuh penyimpanan;
 *  - backup lama (0.7/0.8) tetap harus bisa dibaca.
 *
 * Semua fungsi di sini murni (tanpa React, tanpa storage) supaya bisa diuji di Node.
 */

export const FILE_FORMAT = 'truefinace-db';
export const FILE_VERSION = 2;
/** Versi skema tertinggi yang masih boleh dibuka; di atas ini ditolak. */
export const SCHEMA_MAX = 99;

export interface BackupCounts {
  accounts: number;
  txs: number;
  categories: number;
  budgets: number;
  recurring: number;
  goals: number;
  assets: number;
  valuations: number;
  debts: number;
}

export interface BackupEnvelope {
  format: typeof FILE_FORMAT;
  version: number;
  exportedAt: string;
  schemaVersion: number;
  counts: BackupCounts;
  checksum: string;
  db: Db;
}

export type CheckState = 'ok' | 'missing' | 'mismatch';

export interface OpenOk {
  ok: true;
  db: Db;
  counts: BackupCounts;
  checksum: CheckState;
  legacy: boolean;
  warnings: string[];
  exportedAt: string | null;
}

export interface OpenFail {
  ok: false;
  error: string;
}

export type OpenResult = OpenOk | OpenFail;

/** JSON dengan urutan kunci tetap, supaya checksum tidak berubah hanya karena urutan properti. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

/** SHA-256 hex. Mengembalikan '' kalau lingkungan tidak punya WebCrypto. */
export async function checksumOf(text: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return '';
  const bytes = new TextEncoder().encode(text);
  const digest = await subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function countsOf(db: Db): BackupCounts {
  return {
    accounts: db.accounts.length,
    txs: db.txs.length,
    categories: db.categories.length,
    budgets: db.budgets.length,
    recurring: db.recurring.length,
    goals: db.goals.length,
    assets: db.assets.length,
    valuations: db.valuations.length,
    debts: db.debts.length
  };
}

const TX_TYPES = new Set(['income', 'expense', 'transfer']);
const COLLECTIONS = [
  'accounts', 'categories', 'txs', 'budgets', 'recurring', 'goals',
  'contributions', 'assets', 'assetTxs', 'valuations', 'debts', 'debtPayments'
] as const;

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value);
}

/**
 * Periksa isi database sebelum dipakai. Mengembalikan daftar kesalahan keras
 * (batal dipulihkan) dan peringatan (tetap dipulihkan, tapi perlu dilihat).
 */
export function validateDb(raw: unknown): { errors: string[]; warnings: string[]; db: Db | null } {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { errors: ['Isi backup bukan objek database.'], warnings, db: null };
  }

  const input = raw as Record<string, unknown>;
  const source = (input.db ?? input) as Record<string, unknown>;
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return { errors: ['Isi backup tidak berisi database.'], warnings, db: null };
  }

  if (!Array.isArray(source.txs) || !Array.isArray(source.accounts)) {
    return { errors: ['Backup tidak memuat daftar akun dan transaksi.'], warnings, db: null };
  }

  for (const key of COLLECTIONS) {
    if (!Array.isArray(source[key])) {
      warnings.push(`Bagian "${key}" tidak ada di file, diisi kosong.`);
      (source as Record<string, unknown>)[key] = [];
    }
  }

  const schemaVersion = Number(source.schemaVersion ?? 1);
  if (!Number.isFinite(schemaVersion) || schemaVersion < 0) errors.push('Versi skema tidak dikenali.');
  else if (schemaVersion > SCHEMA_MAX) errors.push('Backup dibuat oleh aplikasi yang lebih baru. Perbarui aplikasi dulu.');

  /* id unik per koleksi */
  for (const key of COLLECTIONS) {
    const list = source[key] as Array<Record<string, unknown>>;
    const seen = new Set<string>();
    for (const item of list) {
      const id = item?.id;
      if (typeof id !== 'string' || !id) { errors.push(`Ada entri tanpa id di "${key}".`); break; }
      if (seen.has(id)) { errors.push(`Id ganda "${id}" di "${key}".`); break; }
      seen.add(id);
    }
    if (errors.length) break;
  }

  const accountIds = new Set((source.accounts as Array<Record<string, unknown>>).map((a) => a.id as string));
  const categoryIds = new Set((source.categories as Array<Record<string, unknown>>).map((c) => c.id as string));
  let orphanAccount = 0;
  let orphanCategory = 0;

  for (const account of source.accounts as Array<Record<string, unknown>>) {
    if (typeof account.name !== 'string' || !account.name.trim()) errors.push('Ada akun tanpa nama.');
    if (typeof account.type !== 'string') errors.push(`Akun "${String(account.name)}" tanpa jenis.`);
  }

  for (const tx of source.txs as Array<Record<string, unknown>>) {
    if (!TX_TYPES.has(String(tx.type))) { errors.push(`Jenis transaksi tidak dikenal: ${String(tx.type)}.`); continue; }
    if (!isInt(tx.amount) || (tx.amount as number) < 0) { errors.push('Ada nominal yang bukan bilangan bulat positif.'); continue; }
    if (!isInt(tx.fee ?? 0) || ((tx.fee ?? 0) as number) < 0) { errors.push('Ada biaya transaksi yang tidak valid.'); continue; }
    if (typeof tx.occurredAt !== 'string' || Number.isNaN(Date.parse(tx.occurredAt))) { errors.push('Ada transaksi tanpa tanggal yang valid.'); continue; }
    if (typeof tx.accountId !== 'string' || !accountIds.has(tx.accountId)) orphanAccount++;
    if (tx.type === 'transfer') {
      if (typeof tx.toAccountId !== 'string' || !tx.toAccountId) errors.push('Ada transfer tanpa akun tujuan.');
      else if (!accountIds.has(tx.toAccountId)) orphanAccount++;
      if (tx.toAccountId && tx.accountId && tx.toAccountId === tx.accountId) errors.push('Ada transfer ke akun yang sama.');
    }
    if (tx.categoryId && !categoryIds.has(String(tx.categoryId))) orphanCategory++;
  }

  if (orphanAccount) warnings.push(`${orphanAccount} transaksi menunjuk akun yang tidak ada di file.`);
  if (orphanCategory) warnings.push(`${orphanCategory} transaksi menunjuk kategori yang tidak ada di file.`);

  const db = { ...(source as unknown as Db), schemaVersion: Number.isFinite(schemaVersion) ? schemaVersion : 1 };
  if (errors.length) return { errors, warnings, db: null };
  return { errors, warnings, db };
}

/** Bungkus database menjadi file backup ber-checksum. */
export async function sealBackup(db: Db, exportedAt = new Date().toISOString()): Promise<string> {
  const checksum = await checksumOf(canonicalJson(db));
  const envelope: BackupEnvelope = {
    format: FILE_FORMAT,
    version: FILE_VERSION,
    exportedAt,
    schemaVersion: db.schemaVersion,
    counts: countsOf(db),
    checksum,
    db
  };
  return JSON.stringify(envelope, null, 2);
}

/**
 * Baca file backup: format baru (ber-checksum) atau format lama 0.7/0.8.
 * Tidak mendekripsi apa pun — file terenkripsi ditangani `fromEncrypted`.
 */
export async function openBackup(text: string): Promise<OpenResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'File tidak bisa dibaca sebagai JSON. Mungkin terpotong.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (!obj || typeof obj !== 'object') return { ok: false, error: 'File ini bukan backup TrueFinace.' };

  /* file terenkripsi: jangan diperlakukan sebagai JSON biasa */
  if (obj.format === 'truefinace-backup' && typeof obj.data === 'string') {
    return { ok: false, error: 'File ini terenkripsi. Masukkan passphrase untuk membukanya.' };
  }

  const isNew = obj.format === FILE_FORMAT;
  const isLegacy = obj.kind === 'truefinace.db' || (!isNew && Array.isArray(obj.txs));
  if (!isNew && !isLegacy) return { ok: false, error: 'File ini bukan backup TrueFinace.' };

  if (isNew && Number(obj.version ?? 0) > FILE_VERSION) {
    return { ok: false, error: 'File backup memakai format yang lebih baru dari aplikasi ini.' };
  }

  const rawDb = isNew ? obj.db : (obj.db ?? obj);
  let checksum: CheckState = 'missing';

  if (isNew) {
    const stated = typeof obj.checksum === 'string' ? obj.checksum : '';
    if (!stated) {
      checksum = 'missing';
    } else {
      const actual = await checksumOf(canonicalJson(rawDb));
      if (!actual) checksum = 'missing';
      else checksum = actual === stated ? 'ok' : 'mismatch';
      if (checksum === 'mismatch') {
        return { ok: false, error: 'Isi file berubah setelah dibuat (checksum tidak cocok). Backup tidak dipulihkan.' };
      }
    }
  }

  const { errors, warnings, db } = validateDb(rawDb);
  if (!db) return { ok: false, error: errors[0] ?? 'Isi backup tidak valid.' };

  return {
    ok: true,
    db,
    counts: countsOf(db),
    checksum,
    legacy: !isNew,
    warnings,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : null
  };
}
