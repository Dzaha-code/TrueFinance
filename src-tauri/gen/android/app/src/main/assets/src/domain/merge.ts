import type { Db, Settings } from './types.ts';

/**
 * Penggabungan dua salinan database dari perangkat berbeda.
 *
 * Aturan (docs/DECISIONS.md ADR-016):
 * - Tiap koleksi digabung per `id`, bukan per dokumen: tidak ada data yang hilang
 *   hanya karena perangkat lain belum melihatnya.
 * - Bila id yang sama ada di dua sisi, yang menang adalah stempel waktu terbaru
 *   (`updatedAt`, lalu `createdAt`/`occurredAt`/`paidAt`/`valuedAt`).
 * - Bila stempelnya sama, dipilih yang JSON-nya lebih besar secara leksikografis.
 *   Ini membuat hasilnya deterministik: gabung(a,b) == gabung(b,a).
 * - Penghapusan transaksi & arsip akun adalah soft delete, jadi ikut tersinkron.
 * - Preferensi tampilan (tema, mode privasi, PIN) TIDAK disinkronkan: itu milik
 *   masing-masing perangkat. Yang dibagi hanya target & bahasa.
 */

export const COLLECTIONS = [
  'accounts', 'categories', 'txs', 'budgets', 'recurring', 'goals',
  'contributions', 'assets', 'assetTxs', 'valuations', 'debts', 'debtPayments'
] as const;

export type CollectionName = (typeof COLLECTIONS)[number];

/** Preferensi yang ikut dibagi antar perangkat. */
export const SHARED_SETTINGS = ['lang', 'targetSavingsRate', 'emergencyMonths', 'evaluationPeriod'] as const;

type Stamped = {
  id: string;
  updatedAt?: string | null;
  createdAt?: string | null;
  occurredAt?: string | null;
  paidAt?: string | null;
  contributedAt?: string | null;
  valuedAt?: string | null;
};

export function stampOf(record: Stamped): string {
  return (
    record.updatedAt ??
    record.createdAt ??
    record.occurredAt ??
    record.paidAt ??
    record.contributedAt ??
    record.valuedAt ??
    ''
  );
}

function mergeList<T extends Stamped>(base: T[], incoming: T[]): T[] {
  if (!incoming?.length) return base;
  const map = new Map<string, T>();
  for (const record of base) map.set(record.id, record);

  for (const record of incoming) {
    const current = map.get(record.id);
    if (!current) { map.set(record.id, record); continue; }
    const a = stampOf(current);
    const b = stampOf(record);
    if (b > a) map.set(record.id, record);
    else if (b === a && JSON.stringify(record) > JSON.stringify(current)) map.set(record.id, record);
  }

  return [...map.values()];
}

/** true bila dua salinan isinya sama (mengabaikan urutan & meta/setelan lokal). */
export function sameContent(a: Db, b: Db): boolean {
  for (const name of COLLECTIONS) {
    const left = a[name] as unknown as Stamped[];
    const right = b[name] as unknown as Stamped[];
    if (left.length !== right.length) return false;
    const byId = new Map(left.map((r) => [r.id, JSON.stringify(r)]));
    for (const r of right) {
      if (byId.get(r.id) !== JSON.stringify(r)) return false;
    }
  }
  for (const key of SHARED_SETTINGS) {
    if (a.settings[key] !== b.settings[key]) return false;
  }
  return true;
}

/** Sidik jari isi database — dipakai untuk memutuskan perlu push atau tidak. */
export function fingerprint(db: Db): string {
  const parts: string[] = [];
  for (const name of COLLECTIONS) {
    const list = [...(db[name] as unknown as Stamped[])].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    parts.push(`${name}:${list.map((r) => JSON.stringify(r)).join('|')}`);
  }
  for (const key of SHARED_SETTINGS) parts.push(`${key}:${String(db.settings[key])}`);
  return parts.join('\n');
}

export function mergeDb(base: Db, incoming: Db): Db {
  const out = { ...base } as Db;

  for (const name of COLLECTIONS) {
    (out as unknown as Record<string, unknown>)[name] = mergeList(
      (base[name] ?? []) as unknown as Stamped[],
      (incoming[name] ?? []) as unknown as Stamped[]
    );
  }

  const baseStamp = base.meta?.updatedAt ?? '';
  const inStamp = incoming.meta?.updatedAt ?? '';
  const settings = { ...base.settings } as Settings;
  if (inStamp > baseStamp) {
    for (const key of SHARED_SETTINGS) {
      (settings as unknown as Record<string, unknown>)[key] = incoming.settings[key];
    }
  }
  out.settings = settings;
  out.schemaVersion = Math.max(base.schemaVersion ?? 1, incoming.schemaVersion ?? 1);
  out.meta = {
    ...base.meta,
    updatedAt: inStamp > baseStamp ? inStamp : baseStamp,
    demo: Boolean(base.meta?.demo) && Boolean(incoming.meta?.demo)
  };

  return out;
}
