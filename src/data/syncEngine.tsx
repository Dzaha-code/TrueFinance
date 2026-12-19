import { useCallback, useEffect, useRef } from 'react';
import type { Db } from '../domain/types.ts';
import { fingerprint, mergeDb, sameContent } from '../domain/merge.ts';
import {
  loadSyncConfig, pullState, pushState, saveSyncConfig, setSyncStatus
} from './sync.ts';

const PULL_MS = 8000;
const PUSH_DELAY = 1200;

/**
 * Mesin sinkronisasi: tarik perubahan dari hub, gabungkan, lalu dorong balik
 * kalau isi lokal berubah. Aman untuk dipanggil berkali-kali (idempoten).
 */
export function useSyncEngine(db: Db, applyRemote: (next: Db) => void) {
  const dbRef = useRef(db);
  dbRef.current = db;
  const lastPushed = useRef('');
  const busy = useRef(false);

  const run = useCallback(async () => {
    const cfg = loadSyncConfig();
    if (!cfg || busy.current) return false;
    busy.current = true;
    setSyncStatus({ state: 'syncing', message: 'Menyinkronkan…' });
    try {
      const remote = await pullState(cfg);
      if (!remote.ok) {
        setSyncStatus({ state: 'error', message: remote.error });
        return false;
      }

      let local = dbRef.current;
      if (remote.rev !== cfg.lastRev) {
        const merged = mergeDb(local, remote.db);
        if (!sameContent(merged, local)) {
          local = merged;
          applyRemote(merged);
        }
        cfg.lastRev = remote.rev;
        lastPushed.current = fingerprint(local);
      }

      if (fingerprint(local) !== lastPushed.current) {
        const pushed = await pushState(cfg, local);
        if (!pushed.ok) {
          setSyncStatus({ state: 'error', message: pushed.error });
          return false;
        }
        cfg.lastRev = pushed.rev;
        if (pushed.changed) {
          const merged = mergeDb(local, pushed.db);
          if (!sameContent(merged, local)) applyRemote(merged);
          lastPushed.current = fingerprint(merged);
        } else {
          lastPushed.current = fingerprint(local);
        }
      }

      cfg.lastSyncAt = new Date().toISOString();
      saveSyncConfig(cfg);
      setSyncStatus({
        paired: true,
        state: 'ok',
        message: 'Tersinkron',
        at: cfg.lastSyncAt,
        rev: cfg.lastRev
      });
      return true;
    } finally {
      busy.current = false;
    }
  }, [applyRemote]);

  // tarik berkala + saat tab kembali aktif
  useEffect(() => {
    const cfg = loadSyncConfig();
    if (cfg) {
      lastPushed.current = fingerprint(dbRef.current);
      setSyncStatus({ paired: true, state: 'idle', message: `Tersambung ke ${cfg.url}`, rev: cfg.lastRev });
      void run();
    } else {
      setSyncStatus({ paired: false, state: 'off', message: 'Belum tersambung', at: null, rev: 0 });
    }

    // pendengar dipasang selalu supaya tombol "Pasangkan" bisa memicu sync
    // tanpa menunggu interval berikutnya
    const timer = cfg
      ? window.setInterval(() => {
          if (document.visibilityState === 'visible') void run();
        }, PULL_MS)
      : 0;
    const onVisible = () => { if (document.visibilityState === 'visible') void run(); };
    const onDemand = () => { void run(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    window.addEventListener('truefinace:sync', onDemand);
    return () => {
      if (timer) window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.removeEventListener('truefinace:sync', onDemand);
    };
  }, [run]);

  // dorong setelah ada perubahan lokal
  useEffect(() => {
    if (!loadSyncConfig()) return;
    if (fingerprint(db) === lastPushed.current) return;
    const timer = window.setTimeout(() => { void run(); }, PUSH_DELAY);
    return () => window.clearTimeout(timer);
  }, [db, run]);

  return { syncNow: run };
}
