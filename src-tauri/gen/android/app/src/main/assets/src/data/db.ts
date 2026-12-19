import type { Db, Settings } from '../domain/types.ts';
import { nowISO } from '../lib/date.ts';

export const CURRENT_SCHEMA_VERSION = 2;
const STORAGE_KEY = 'truefinace.db';
const QUARANTINE_KEY = 'truefinace.db.rusak';

export const DEFAULT_SETTINGS: Settings = {
  lang: 'id',
  theme: 'system',
  privacyMode: false,
  lockEnabled: false,
  pinHash: null,
  pinSalt: null,
  targetSavingsRate: 20,
  emergencyMonths: 3,
  evaluationPeriod: 'monthly',
  lastBackupAt: null,
  onboarded: false,
  tourDone: false
};

export function emptyDb(): Db {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    accounts: [],
    categories: [],
    txs: [],
    budgets: [],
    recurring: [],
    goals: [],
    contributions: [],
    assets: [],
    assetTxs: [],
    valuations: [],
    debts: [],
    debtPayments: [],
    settings: { ...DEFAULT_SETTINGS },
    meta: { createdAt: nowISO(), updatedAt: nowISO(), demo: false }
  };
}

/**
 * Migrasi DB selalu maju (forward-only).
 * Versi 1 → 2: menambah `fee` pada transaksi dan `settings.targetSavingsRate`.
 */
const MIGRATIONS: Record<number, (db: Db) => Db> = {
  1: (db) => ({
    ...db,
    schemaVersion: 2,
    txs: db.txs.map((t) => ({ ...t, fee: t.fee ?? 0 })),
    settings: { ...DEFAULT_SETTINGS, ...db.settings }
  })
};

export function migrate(input: Db): Db {
  let db = input;
  let guard = 0;
  while (db.schemaVersion < CURRENT_SCHEMA_VERSION && guard < 50) {
    const step = MIGRATIONS[db.schemaVersion];
    if (!step) break;
    db = step(db);
    guard++;
  }
  return db;
}

/** Alasan database tidak bisa dibaca pada pembukaan terakhir (null = normal). */
let lastProblem: string | null = null;

export function loadProblem(): string | null {
  return lastProblem;
}

/** Isi mentah yang gagal dibaca, disimpan supaya masih bisa diunduh pengguna. */
export function readQuarantine(): string | null {
  try {
    return localStorage.getItem(QUARANTINE_KEY);
  } catch {
    return null;
  }
}

export function clearQuarantine(): void {
  try {
    localStorage.removeItem(QUARANTINE_KEY);
  } catch {
    /* tidak apa-apa */
  }
}

/**
 * Baca database. Kalau isinya rusak, data mentah **dipindahkan** ke kunci
 * karantina sebelum aplikasi mulai dengan database kosong — jadi bug atau file
 * setengah tertulis tidak langsung menghapus riwayat pengguna.
 */
export function loadDb(): Db | null {
  lastProblem = null;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    lastProblem = 'Penyimpanan peramban tidak bisa dibaca.';
    return null;
  }
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Db;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.txs)) {
      throw new Error('bentuk data tidak dikenal');
    }
    return migrate(parsed);
  } catch {
    try {
      localStorage.setItem(QUARANTINE_KEY, raw);
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* kalau karantina pun gagal, jangan hapus apa pun */
    }
    lastProblem = 'Data tersimpan tidak bisa dibaca dan sudah dipindahkan ke karantina.';
    return null;
  }
}

export type SaveResult =
  | { ok: true }
  | { ok: false; error: 'quota' | 'unknown'; message: string };

function isQuota(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22;
}

/**
 * Satu kunci penyimpanan = satu penulisan atomik.
 * Kegagalan **tidak** dilempar: pemanggil harus tahu bahwa data belum tersimpan.
 */
export function saveDb(db: Db): SaveResult {
  const payload: Db = { ...db, meta: { ...db.meta, updatedAt: nowISO() } };
  const text = JSON.stringify(payload);
  try {
    localStorage.setItem(STORAGE_KEY, text);
    return { ok: true };
  } catch (err) {
    return isQuota(err)
      ? { ok: false, error: 'quota', message: 'Penyimpanan perangkat penuh. Data terakhir belum tersimpan.' }
      : { ok: false, error: 'unknown', message: 'Data terakhir gagal disimpan di perangkat ini.' };
  }
}

export function clearDb(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function storageKey(): string {
  return STORAGE_KEY;
}

/** Ukuran database yang tersimpan, dalam byte. */
export function storageBytes(): number {
  try {
    return (localStorage.getItem(STORAGE_KEY) ?? '').length;
  } catch {
    return 0;
  }
}
