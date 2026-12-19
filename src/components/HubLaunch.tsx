import { useState } from 'react';
import { Icon, Sheet, useToast } from './ui.tsx';
import { copyText } from '../data/backup.ts';
import { isNative, startHub, type HubStatus } from '../lib/hub.ts';

const COMMAND = 'npm run hub';

/**
 * Tombol "nyalakan hub" untuk orang yang tidak mau membuka terminal.
 * Di shell Tauri, aplikasi menjalankan hub sendiri lalu menampilkan alamat
 * jaringan + kode 6 angka. Di peramban biasa, yang bisa dilakukan hanya
 * menyalin perintahnya — jadi tombolnya berubah jadi "salin perintah".
 */
export function HubLaunch({ label = 'Nyalakan hub', block = false }: { label?: string; block?: boolean }) {
  const toast = useToast();
  const native = isNative();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<HubStatus | null>(null);
  const [error, setError] = useState('');

  async function copy(value: string, message: string) {
    const ok = await copyText(value);
    toast.show(ok ? message : 'Gagal menyalin — salin manual dari kotak di atas');
  }

  async function run() {
    setOpen(true);
    setStatus(null);
    setError('');
    setBusy(true);
    const res = await startHub();
    setBusy(false);
    if (!res.ok) setError(res.error);
    else setStatus(res.status);
  }

  const address = status?.lan ?? status?.url ?? '';
  const code = status?.code ?? '';
  const paired = status?.running && !status.code;

  return (
    <>
      <button
        type="button"
        className={`btn ${block ? 'btn-primary btn-lg' : 'btn-primary btn-sm'}`}
        style={block ? { width: '100%' } : undefined}
        onClick={() => { if (native) void run(); else void copy(COMMAND, 'Perintah hub disalin — tempel di terminal folder proyek'); }}
      >
        <Icon name={native ? 'refresh' : 'download'} size={15} />
        {native ? (busy ? 'Menyalakan hub…' : label) : 'Salin perintah hub'}
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Hub sinkronisasi">
        <div className="stack">
          {busy && (
            <>
              <p className="hint">Menyalakan hub di komputer ini… biasanya 2–5 detik.</p>
              <div className="meter" aria-hidden="true"><i style={{ width: '60%' }} /></div>
            </>
          )}

          {error && (
            <>
              <p className="error-text">{error}</p>
              <p className="hint">
                Cara manual: buka terminal di folder proyek, jalankan perintah ini, biarkan jendelanya terbuka.
              </p>
              <code className="chip chip-static">{COMMAND}</code>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copy(COMMAND, 'Perintah disalin')}>
                Salin perintah
              </button>
            </>
          )}

          {status?.running && (
            <>
              <p className="hint">
                Hub menyala di komputer ini. Buka alamat di bawah dari HP yang tersambung ke Wi-Fi yang sama.
              </p>
              <div className="sync-code">
                <span className="hint">Alamat hub</span>
                <strong style={{ fontSize: '1.2rem' }}>{address}</strong>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copy(address, 'Alamat hub disalin')}>
                <Icon name="download" size={14} /> Salin alamat
              </button>

              {code ? (
                <>
                  <div className="sync-code">
                    <span className="hint">Kode 6 angka — masukkan di HP (berlaku 10 menit)</span>
                    <strong>{code.slice(0, 3)} {code.slice(3)}</strong>
                  </div>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => void copy(code, 'Kode disalin')}>
                    <Icon name="download" size={14} /> Salin kode
                  </button>
                </>
              ) : (
                <p className="hint">
                  {status.note ?? 'Hub sudah dipasangkan. Minta kode perangkat baru dari Pengaturan → Sinkronisasi.'}
                </p>
              )}
            </>
          )}

          {status && !status.running && !error && (
            <p className="hint">{status.note ?? 'Hub belum menyala.'}</p>
          )}
        </div>
      </Sheet>
    </>
  );
}
