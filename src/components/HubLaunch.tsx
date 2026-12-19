import { useState } from 'react';
import { Icon, Sheet, useToast } from './ui.tsx';
import { copyText } from '../data/backup.ts';
import { isNative, startHub, type HubStatus } from '../lib/hub.ts';
import { loadSyncConfig, pairWithHub } from '../data/sync.ts';

const COMMAND = 'npm run hub';

function deviceName(): string {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'HP Android';
  if (/iPhone|iPad/i.test(ua)) return 'iPhone';
  if (/Macintosh/i.test(ua)) return 'Mac';
  if (/Windows/i.test(ua)) return 'Komputer Windows';
  return 'Perangkat';
}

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
  const [paired, setPaired] = useState(false);
  const [pairing, setPairing] = useState(false);

  const alreadyPaired = Boolean(loadSyncConfig());

  /** Pasangkan komputer ini ke hub yang baru dinyalakan — satu klik, tanpa pindah layar. */
  async function pairSelf(code: string) {
    setPairing(true);
    const res = await pairWithHub('http://localhost:5277', code, deviceName());
    setPairing(false);
    if (!res.ok) { setError(res.error); return; }
    setPaired(true);
    toast.show('Komputer ini tersambung ke hub');
    window.dispatchEvent(new Event('truefinace:sync'));
  }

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
  const connected = paired || alreadyPaired;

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
              <p className="error-text" style={{ whiteSpace: 'pre-wrap' }}>{error}</p>
              <p className="hint">
                Cara manual: buka PowerShell atau Terminal di <b>folder proyek TrueFinace</b> —
                folder yang berisi <code>package.json</code> dan folder <code>server</code> —
                lalu jalankan perintah ini dan biarkan jendelanya terbuka.
                Di mesin ini foldernya <code>C:\laragon\www\TrueFinace</code>.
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
                  <div className="row-wrap">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copy(code, 'Kode disalin')}>
                      <Icon name="download" size={14} /> Salin kode
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={pairing || connected}
                      onClick={() => void pairSelf(code)}
                    >
                      <Icon name="shield" size={14} />
                      {connected ? 'Komputer ini sudah tersambung' : pairing ? 'Menyambungkan…' : 'Sambungkan komputer ini'}
                    </button>
                  </div>
                  <p className="hint">
                    Tombol sambungkan membuat komputer ini langsung memakai hub — tidak perlu mengetik ulang alamat dan kode.
                  </p>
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
