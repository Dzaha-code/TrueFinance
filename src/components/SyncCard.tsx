import { useEffect, useState } from 'react';
import { Icon, useToast } from './ui.tsx';
import { HubLaunch } from './HubLaunch.tsx';
import {
  clearSyncConfig, createPairingCode, forgetDevice, hubHealth, listDevices,
  loadSyncConfig, normalizeHubUrl, pairWithHub, useSyncStatus, type SyncConfig
} from '../data/sync.ts';

function defaultDeviceName(): string {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'HP Android';
  if (/iPhone|iPad/i.test(ua)) return 'iPhone';
  if (/Macintosh/i.test(ua)) return 'Mac';
  if (/Windows/i.test(ua)) return 'Komputer Windows';
  return 'Perangkat';
}

function timeLabel(iso: string | null): string {
  if (!iso) return 'belum pernah';
  const d = new Date(iso);
  return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function SyncCard() {
  const toast = useToast();
  const status = useSyncStatus();
  const [cfg, setCfg] = useState<SyncConfig | null>(() => loadSyncConfig());
  const [url, setUrl] = useState(() => loadSyncConfig()?.url ?? '');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [newCode, setNewCode] = useState<string | null>(null);
  const [devices, setDevices] = useState<{ id: string; name: string; lastSeenAt: string }[]>([]);
  const [confirmOff, setConfirmOff] = useState(false);

  useEffect(() => {
    if (!cfg) return;
    let alive = true;
    listDevices(cfg).then((res) => {
      if (alive && res.ok) setDevices(res.devices);
    });
    return () => { alive = false; };
  }, [cfg]);

  async function checkHub() {
    setError(''); setInfo('');
    setBusy(true);
    const res = await hubHealth(url);
    setBusy(false);
    if (!res.ok) { setError(res.error ?? 'Hub tidak ditemukan.'); return; }
    setInfo(res.devices ? `Hub aktif · ${res.devices} perangkat tersambung` : 'Hub aktif · belum ada perangkat');
  }

  async function connect() {
    setError(''); setInfo('');
    setBusy(true);
    const res = await pairWithHub(url, code, defaultDeviceName());
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setCfg(res.cfg);
    setCode('');
    toast.show('Perangkat tersambung ke hub');
    window.dispatchEvent(new Event('truefinace:sync'));
  }

  async function makeCode() {
    if (!cfg) return;
    setError(''); setInfo('');
    setBusy(true);
    const res = await createPairingCode(cfg);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setNewCode(res.code);
  }

  async function drop(id: string) {
    if (!cfg) return;
    const res = await forgetDevice(cfg, id);
    if (!res.ok) { setError(res.error); return; }
    setDevices((prev) => prev.filter((d) => d.id !== id));
    toast.show('Perangkat dilepas');
  }

  function disconnect() {
    clearSyncConfig();
    setCfg(null);
    setDevices([]);
    setConfirmOff(false);
    setNewCode(null);
    setInfo('Sinkronisasi dimatikan. Data tetap ada di perangkat ini.');
    toast.show('Sinkronisasi diputus');
  }

  function syncNow() {
    window.dispatchEvent(new Event('truefinace:sync'));
    toast.show('Menyinkronkan…');
  }

  return (
    <section className="card" data-tour="pengaturan-sync">
      <div className="card-head">
        <h2>Sinkronisasi</h2>
        <span className="right">
          {cfg
            ? <span className={`badge ${status.state === 'error' ? 'over' : status.state === 'ok' ? 'ok' : ''}`}>
                {status.state === 'error' ? 'Bermasalah' : status.state === 'syncing' ? 'Menyinkronkan…' : 'Tersambung'}
              </span>
            : <span className="badge">Belum tersambung</span>}
        </span>
      </div>

      {!cfg ? (
        <div className="stack">
          <p className="hint">
            Hub berjalan di komputermu sendiri. HP dan komputer harus di Wi-Fi yang sama.
            Tidak ada data yang dikirim ke internet — hub hanya ada di jaringan lokalmu.
          </p>
          <div className="row-wrap">
            <HubLaunch label="Nyalakan hub" />
            <span className="hint">Sekali klik: aplikasi menjalankan hub lalu menampilkan alamat dan kodenya.</span>
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="sync-url">Alamat hub</label>
              <input
                id="sync-url" className="input" inputMode="url" autoComplete="off" spellCheck={false}
                placeholder="http://192.168.1.10:5277"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
              <span className="hint">Alamat ini muncul di terminal saat hub dijalankan.</span>
            </div>
            <div className="field">
              <label htmlFor="sync-code">Kode 6 angka</label>
              <input
                id="sync-code" className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={7}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <span className="hint">Lihat terminal hub, atau minta dari perangkat yang sudah tersambung.</span>
            </div>
          </div>
          <div className="row-wrap">
            <button className="btn btn-primary btn-sm" disabled={busy || code.length !== 6 || !url.trim()} onClick={() => void connect()}>
              <Icon name="shield" size={15} /> Pasangkan perangkat
            </button>
            <button className="btn btn-ghost btn-sm" disabled={busy || !url.trim()} onClick={() => void checkHub()}>
              <Icon name="refresh" size={15} /> Cek hub
            </button>
          </div>
        </div>
      ) : (
        <div className="stack">
          <div className="row-wrap">
            <span className="hint" style={{ minWidth: 120 }}>Hub</span>
            <code className="chip chip-static">{cfg.url}</code>
            <span className="hint">Perangkat ini: <b>{cfg.deviceName}</b></span>
          </div>
          <div className="row-wrap">
            <span className="hint" style={{ minWidth: 120 }}>Terakhir</span>
            <span className="hint">{timeLabel(status.at ?? cfg.lastSyncAt)} · revisi {status.rev}</span>
          </div>
          {status.state === 'error' && <p className="error-text">{status.message}</p>}

          <div className="row-wrap">
            <button className="btn btn-ghost btn-sm" onClick={syncNow}>
              <Icon name="refresh" size={15} /> Sinkron sekarang
            </button>
            <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void makeCode()}>
              <Icon name="users" size={15} /> Kode perangkat baru
            </button>
            {confirmOff ? (
              <>
                <span className="hint">Yakin? Data tetap ada, hanya berhenti menyinkron.</span>
                <button className="btn btn-quiet btn-sm" onClick={disconnect}>Ya, putuskan</button>
                <button className="btn btn-quiet btn-sm" onClick={() => setConfirmOff(false)}>Batal</button>
              </>
            ) : (
              <button className="btn btn-quiet btn-sm" onClick={() => setConfirmOff(true)}>Putuskan</button>
            )}
          </div>

          {newCode && (
            <div className="sync-code">
              <span className="hint">Masukkan kode ini di perangkat lain (berlaku 10 menit):</span>
              <strong>{newCode.slice(0, 3)} {newCode.slice(3)}</strong>
            </div>
          )}

          {devices.length > 0 && (
            <div className="stack-sm">
              <span className="hint">Perangkat tersambung</span>
              {devices.map((d) => (
                <div key={d.id} className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: '.86rem' }}>
                    {d.name}
                    {d.id === cfg.deviceId ? ' · ini perangkat ini' : ''}
                    <span className="hint"> · terakhir {timeLabel(d.lastSeenAt)}</span>
                  </span>
                  {d.id !== cfg.deviceId && (
                    <button className="btn btn-quiet btn-sm" onClick={() => void drop(d.id)}>
                      <Icon name="trash" size={14} /> Lepas
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {error && <p className="error-text">{error}</p>}
      {info && <p className="hint" style={{ marginTop: 8 }}>{info}</p>}
      {!cfg && (
        <p className="hint" style={{ marginTop: 10 }}>
          Data di hub memakai berkas <code>server/data/db.json</code>. Semua perangkat yang tersambung membaca berkas yang sama,
          jadi transaksi yang kamu catat di HP langsung tampil di komputer (dan sebaliknya).
        </p>
      )}
    </section>
  );
}
