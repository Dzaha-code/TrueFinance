import type { Db, Settings } from '../domain/types.ts';
import { nowISO } from '../lib/date.ts';

export const CURRENT_SCHEMA_VERSION = 2;
const STORAGE_KEY = 'truefinace.db';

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

export function loadDb(): Db | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Db;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.txs)) return null;
    return migrate(parsed);
  } catch {
    return null;
  }
}

/** Satu kunci penyimpanan = satu penulisan atomik (tidak ada data setengah tersimpan). */
export function saveDb(db: Db): void {
  const payload: Db = { ...db, meta: { ...db.meta, updatedAt: nowISO() } };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

export function clearDb(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function storageKey(): string {
  return STORAGE_KEY;
}
