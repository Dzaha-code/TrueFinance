import { useSyncExternalStore } from 'react';
import type { Db } from '../domain/types.ts';

/**
 * Klien sinkronisasi ke TrueFinace Hub (server lokal di komputer sendiri).
 * Tidak ada data yang dikirim ke internet: hub berjalan di jaringan rumah/LAN.
 * Lihat docs/SYNC.md.
 */

const KEY = 'truefinace.sync';

export interface SyncConfig {
  url: string;
  token: string;
  deviceId: string;
  deviceName: string;
  lastRev: number;
  lastSyncAt: string | null;
}

export type SyncState = 'off' | 'idle' | 'syncing' | 'ok' | 'error';

export interface SyncStatus {
  paired: boolean;
  state: SyncState;
  message: string;
  at: string | null;
  rev: number;
}

let status: SyncStatus = { paired: false, state: 'off', message: 'Belum tersambung', at: null, rev: 0 };
const listeners = new Set<() => void>();

export function getSyncStatus(): SyncStatus {
  return status;
}

export function setSyncStatus(patch: Partial<SyncStatus>): void {
  status = { ...status, ...patch };
  for (const listener of listeners) listener();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribe, getSyncStatus, getSyncStatus);
}

export function loadSyncConfig(): SyncConfig | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const cfg = JSON.parse(raw) as SyncConfig;
    if (!cfg?.url || !cfg?.token) return null;
    return cfg;
  } catch {
    return null;
  }
}

export function saveSyncConfig(cfg: SyncConfig): void {
  localStorage.setItem(KEY, JSON.stringify(cfg));
  setSyncStatus({ paired: true });
}

export function clearSyncConfig(): void {
  localStorage.removeItem(KEY);
  setSyncStatus({ paired: false, state: 'off', message: 'Belum tersambung', at: null, rev: 0 });
}

export function normalizeHubUrl(raw: string): string {
  let url = raw.trim();
  if (!url) return '';
  if (!/^https?:\/\//i.test(url)) url = `http://${url}`;
  return url.replace(/\/+$/, '');
}

interface HubError { ok: false; error: string }

async function call<T>(
  cfg: Pick<SyncConfig, 'url' | 'token'>,
  path: string,
  init: { method?: string; body?: unknown; timeoutMs?: number } = {}
): Promise<T | HubError> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 12000);
  try {
    const res = await fetch(`${cfg.url}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {})
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: controller.signal
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : {};
    if (!res.ok) {
      const map: Record<number, string> = {
        401: 'Kode perangkat tidak dikenali. Pasangkan ulang.',
        403: 'Hub menolak permintaan ini.',
        404: 'Alamat hub tidak menemukan endpoint yang dimaksud.',
        429: 'Terlalu banyak percobaan. Tunggu sebentar.'
      };
      return { ok: false, error: data?.error ?? map[res.status] ?? `Hub membalas ${res.status}.` };
    }
    return data as T;
  } catch (err) {
    const aborted = (err as Error)?.name === 'AbortError';
    return {
      ok: false,
      error: aborted
        ? 'Hub tidak membalas. Pastikan `npm run hub` menyala dan HP serta komputer ada di Wi-Fi yang sama.'
        : 'Tidak bisa menghubungi hub. Cek alamatnya, lalu pastikan servernya menyala.'
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function hubHealth(url: string): Promise<{ ok: boolean; devices?: number; error?: string }> {
  const base = normalizeHubUrl(url);
  if (!base) return { ok: false, error: 'Alamat hub masih kosong.' };
  const res = await call<{ ok: boolean; devices: number }>({ url: base, token: '' }, '/health');
  if ('ok' in res && res.ok === false) return { ok: false, error: (res as HubError).error };
  return { ok: true, devices: (res as { devices: number }).devices };
}

export async function requestPairingCode(url: string): Promise<{ ok: true; code: string; expiresAt: string } | HubError> {
  const base = normalizeHubUrl(url);
  if (!base) return { ok: false, error: 'Alamat hub masih kosong.' };
  return call<{ ok: true; code: string; expiresAt: string }>({ url: base, token: '' }, '/api/pair/start', { method: 'POST', body: {} });
}

export async function pairWithHub(
  url: string,
  code: string,
  deviceName: string
): Promise<{ ok: true; cfg: SyncConfig } | HubError> {
  const base = normalizeHubUrl(url);
  if (!base) return { ok: false, error: 'Alamat hub masih kosong.' };
  const clean = code.replace(/\D/g, '');
  if (clean.length !== 6) return { ok: false, error: 'Kode terdiri dari 6 angka.' };
  const res = await call<{ ok: true; deviceId: string; token: string; name: string; rev: number }>(
    { url: base, token: '' },
    '/api/pair/claim',
    { method: 'POST', body: { code: clean, deviceName } }
  );
  if ('ok' in res && res.ok === false) return res as HubError;
  const data = res as { deviceId: string; token: string; name: string; rev: number };
  const cfg: SyncConfig = {
    url: base,
    token: data.token,
    deviceId: data.deviceId,
    deviceName: data.name,
    lastRev: data.rev ?? 0,
    lastSyncAt: null
  };
  saveSyncConfig(cfg);
  return { ok: true, cfg };
}

export async function createPairingCode(cfg: SyncConfig): Promise<{ ok: true; code: string; expiresAt: string } | HubError> {
  return call<{ ok: true; code: string; expiresAt: string }>(cfg, '/api/pair/code', { method: 'POST', body: {} });
}

export async function pullState(cfg: SyncConfig): Promise<{ ok: true; rev: number; db: Db } | HubError> {
  return call<{ ok: true; rev: number; db: Db }>(cfg, '/api/state');
}

export async function pushState(cfg: SyncConfig, db: Db): Promise<{ ok: true; rev: number; changed: boolean; db: Db } | HubError> {
  return call<{ ok: true; rev: number; changed: boolean; db: Db }>(cfg, '/api/state', {
    method: 'POST',
    body: { db },
    timeoutMs: 30000
  });
}

export async function listDevices(cfg: SyncConfig): Promise<{ ok: true; devices: { id: string; name: string; lastSeenAt: string }[] } | HubError> {
  return call(cfg, '/api/devices');
}

export async function forgetDevice(cfg: SyncConfig, id: string): Promise<{ ok: true } | HubError> {
  return call(cfg, `/api/devices/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
