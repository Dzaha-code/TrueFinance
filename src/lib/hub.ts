import { invoke } from '@tauri-apps/api/core';

export type HubStatus = {
  running: boolean;
  port: number;
  url: string;
  lan: string | null;
  code: string | null;
  expires_at: string | null;
  note: string | null;
};

/**
 * Apakah aplikasi berjalan di dalam shell Tauri (desktop/Android) atau hanya
 * sebagai halaman web. Hanya shell Tauri yang boleh menyalakan proses hub.
 */
export function isNative(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function startHub(): Promise<{ ok: true; status: HubStatus } | { ok: false; error: string }> {
  try {
    return { ok: true, status: await invoke<HubStatus>('hub_start') };
  } catch (err) {
    return { ok: false, error: typeof err === 'string' ? err : 'Hub gagal dinyalakan.' };
  }
}

export async function hubState(): Promise<HubStatus | null> {
  try {
    return await invoke<HubStatus>('hub_status');
  } catch {
    return null;
  }
}
