import type { Db } from '../domain/types.ts';
import { validateDb, type BackupCounts } from '../domain/backupFile.ts';

/**
 * Snapshot lokal: jaring pengaman sebelum operasi yang bisa merusak data
 * (pulihkan dari file, impor, reset, gabung sinkronisasi) dan sekali sehari
 * sebagai titik balik kalau ada bug penyimpanan.
 *
 * Disimpan di localStorage yang sama dengan database, jadi ukurannya dijaga:
 * maksimal 6 snapshot dan total ±1,5 MB. Kalau kuota penuh, yang paling lama
 * dibuang lebih dulu — bukan snapshot terbaru.
 */

const KEY = 'truefinace.snapshots.v1';

export const MAX_SNAPSHOTS = 6;
export const MAX_TOTAL_BYTES = 1_500_000;
export const MAX_ONE_BYTES = 650_000;
export const DAILY_MS = 24 * 60 * 60 * 1000;
export const SYNC_COOLDOWN_MS = 10 * 60 * 1000;

export type SnapshotReason = 'harian' | 'sebelum-pulihkan' | 'sebelum-impor' | 'sebelum-reset' | 'sinkronisasi';

export interface SnapshotMeta {
  id: string;
  at: string;
  reason: SnapshotReason;
  bytes: number;
  counts: BackupCounts;
  fingerprint: string;
}

interface SnapshotRecord extends SnapshotMeta {
  payload: string;
}

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function resolveStore(store?: Store): Store | null {
  if (store) return store;
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** FNV-1a 32-bit: cukup untuk mendeteksi isi yang sama, tanpa perlu kripto. */
export function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function readAll(store?: Store): SnapshotRecord[] {
  const target = resolveStore(store);
  if (!target) return [];
  try {
    const raw = target.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SnapshotRecord =>
        !!item && typeof item.id === 'string' && typeof item.payload === 'string' && typeof item.at === 'string'
    );
  } catch {
    return [];
  }
}

function writeAll(list: SnapshotRecord[], store?: Store): { ok: boolean; error?: 'quota' | 'unknown' } {
  const target = resolveStore(store);
  if (!target) return { ok: false, error: 'unknown' };
  try {
    target.setItem(KEY, JSON.stringify(list));
    return { ok: true };
  } catch {
    return { ok: false, error: 'quota' };
  }
}

/** Buang yang paling lama sampai muat (jumlah dan ukuran). */
function fit(list: SnapshotRecord[]): SnapshotRecord[] {
  const sorted = [...list].sort((a, b) => (a.at < b.at ? 1 : -1));
  let total = sorted.reduce((sum, item) => sum + item.bytes, 0);
  const kept: SnapshotRecord[] = [];
  for (const item of sorted) {
    if (kept.length >= MAX_SNAPSHOTS) break;
    if (kept.length > 0 && total > MAX_TOTAL_BYTES) {
      total -= item.bytes;
      continue;
    }
    kept.push(item);
  }
  return kept;
}

export function listSnapshots(store?: Store): SnapshotMeta[] {
  return readAll(store)
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .map(({ payload, ...meta }) => ({ ...meta, bytes: payload.length }));
}

export interface TakeResult {
  ok: boolean;
  id?: string;
  reason?: 'same' | 'too-big' | 'cooldown' | 'unavailable' | 'quota' | 'unknown';
}

/**
 * Simpan snapshot. Mengembalikan alasan kalau dilewati, supaya pemanggil bisa
 * membedakan "tidak perlu" dari "gagal".
 */
export function takeSnapshot(
  db: Db,
  reason: SnapshotReason,
  options: { store?: Store; force?: boolean; now?: number } = {}
): TakeResult {
  const now = options.now ?? Date.now();
  const payload = JSON.stringify(db);
  const bytes = payload.length;
  if (bytes > MAX_ONE_BYTES) return { ok: false, reason: 'too-big' };

  const existing = readAll(options.store);
  const newest = existing.sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  const mark = fingerprint(payload);

  /* isi yang sama tidak pernah disimpan dua kali, walau dipaksa */
  if (newest && newest.fingerprint === mark) return { ok: false, reason: 'same' };

  if (!options.force && newest) {
    const age = now - Date.parse(newest.at);
    if (reason === 'harian' && Number.isFinite(age) && age < DAILY_MS) return { ok: false, reason: 'cooldown' };
    if (reason === 'sinkronisasi' && Number.isFinite(age) && age < SYNC_COOLDOWN_MS) return { ok: false, reason: 'cooldown' };
  }

  const record: SnapshotRecord = {
    id: `snap_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    at: new Date(now).toISOString(),
    reason,
    bytes,
    counts: {
      accounts: db.accounts.length,
      txs: db.txs.length,
      categories: db.categories.length,
      budgets: db.budgets.length,
      recurring: db.recurring.length,
      goals: db.goals.length,
      assets: db.assets.length,
      valuations: db.valuations.length,
      debts: db.debts.length
    },
    fingerprint: mark,
    payload
  };

  let list = fit([record, ...existing]);
  let result = writeAll(list, options.store);
  while (!result.ok && result.error === 'quota' && list.length > 1) {
    list = list.slice(0, list.length - 1);
    result = writeAll(list, options.store);
  }
  if (!result.ok) return { ok: false, reason: result.error ?? 'unknown' };
  return { ok: true, id: record.id };
}

export function readSnapshot(id: string, store?: Store): { ok: true; db: Db; meta: SnapshotMeta } | { ok: false; error: string } {
  const found = readAll(store).find((item) => item.id === id);
  if (!found) return { ok: false, error: 'Snapshot tidak ditemukan.' };
  try {
    const parsed = JSON.parse(found.payload);
    const { db, errors } = validateDb(parsed);
    if (!db) return { ok: false, error: errors[0] ?? 'Snapshot rusak.' };
    const { payload, ...meta } = found;
    return { ok: true, db, meta: { ...meta, bytes: payload.length } };
  } catch {
    return { ok: false, error: 'Snapshot tidak bisa dibaca.' };
  }
}

export function dropSnapshot(id: string, store?: Store): boolean {
  const list = readAll(store);
  const next = list.filter((item) => item.id !== id);
  if (next.length === list.length) return false;
  return writeAll(next, store).ok;
}

/** Buang snapshot paling lama. Dipakai saat penyimpanan penuh dan database perlu ditulis. */
export function dropOldest(store?: Store): boolean {
  const list = readAll(store).sort((a, b) => (a.at < b.at ? 1 : -1));
  if (!list.length) return false;
  return writeAll(list.slice(0, -1), store).ok;
}

export function clearSnapshots(store?: Store): void {
  const target = resolveStore(store);
  try {
    target?.removeItem(KEY);
  } catch {
    /* tidak apa-apa: snapshot memang sekunder */
  }
}

/** Total byte yang dipakai snapshot (untuk ditampilkan di Pengaturan). */
export function snapshotBytes(store?: Store): number {
  return readAll(store).reduce((sum, item) => sum + item.bytes, 0);
}
