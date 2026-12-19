import { useRef, useState } from 'react';
import { useApp } from '../data/store.tsx';
import { Icon, Sheet, Tabs, useToast } from '../components/ui.tsx';
import { SyncCard } from '../components/SyncCard.tsx';
import {
  backupFilename, copyText, fromEncrypted, humanBytes, humanDate, humanDateTime, looksEncrypted,
  parseBackup, saveFile, summarise, toBackupJson, toCsv, toEncrypted,
  type OpenResult
} from '../data/backup.ts';
import { hashPin, randomBytes } from '../lib/crypto.ts';
import { clearQuarantine, loadProblem, readQuarantine, storageKey } from '../data/db.ts';
import {
  dropSnapshot, listSnapshots, readSnapshot,
  type SnapshotMeta, type SnapshotReason
} from '../data/snapshots.ts';
import type { Db } from '../domain/types.ts';

const REASON_LABEL: Record<SnapshotReason, string> = {
  harian: 'Harian',
  'sebelum-pulihkan': 'Sebelum pemulihan',
  'sebelum-impor': 'Sebelum impor',
  'sebelum-reset': 'Sebelum data dihapus',
  sinkronisasi: 'Sebelum sinkronisasi'
};

export function Pengaturan() {
  const { db, actions, lock, storage } = useApp();
  const toast = useToast();
  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [pinError, setPinError] = useState('');
  const [backupOpen, setBackupOpen] = useState(false);
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [backupError, setBackupError] = useState('');
  const [busy, setBusy] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreText, setRestoreText] = useState('');
  const [restorePass, setRestorePass] = useState('');
  const [pending, setPending] = useState<Extract<OpenResult, { ok: true }> | null>(null);
  const [restoreError, setRestoreError] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetWord, setResetWord] = useState('');
  const [snapshots, setSnapshots] = useState<SnapshotMeta[]>(() => listSnapshots());
  const [snapshotId, setSnapshotId] = useState<string | null>(null);
  const [sandbox, setSandbox] = useState(() => ({
    problem: loadProblem(),
    raw: readQuarantine()
  }));
  const fileRef = useRef<HTMLInputElement>(null);

  const bytes = storage.bytes;
  const refreshSnapshots = () => setSnapshots(listSnapshots());

  async function savePin() {
    if (pin.length < 4) { setPinError('PIN minimal 4 angka.'); return; }
    if (pin !== pin2) { setPinError('PIN belum sama.'); return; }
    setBusy(true);
    const salt = btoa(String.fromCharCode(...randomBytes(12)));
    const pinHash = await hashPin(pin, salt);
    setBusy(false);
    actions.updateSettings({ lockEnabled: true, pinHash, pinSalt: salt });
    setPinOpen(false); setPin(''); setPin2(''); setPinError('');
    toast.show('PIN aktif. Aplikasi akan terkunci saat dibuka.');
  }

  async function makeBackup() {
    if (pass.length < 8) { setBackupError('Passphrase minimal 8 karakter.'); return; }
    if (pass !== pass2) { setBackupError('Passphrase belum sama.'); return; }
    setBusy(true);
    try {
      const content = await toEncrypted(db, pass);
      const saved = await saveFile(backupFilename('truefinace-backup'), content);
      if (!saved.ok) {
        setBackupError('Perangkat menolak menyimpan file. Coba tombol "Salin" di layar Data, lalu simpan sendiri.');
        return;
      }
      actions.updateSettings({ lastBackupAt: new Date().toISOString() });
      setBackupOpen(false); setPass(''); setPass2(''); setBackupError('');
      toast.show(saved.method === 'share' ? 'Backup dibagikan' : 'File backup dibuat — cek folder Unduhan');
    } catch {
      setBackupError('Gagal membuat backup.');
    } finally {
      setBusy(false);
    }
  }

  async function exportPlain() {
    const json = await toBackupJson(db);
    const saved = await saveFile(backupFilename(), json);
    toast.show(saved.ok ? 'File JSON dibuat — cek folder Unduhan' : 'Gagal menyimpan file. Pakai "Salin JSON".');
  }

  async function exportCsv() {
    const saved = await saveFile(backupFilename().replace('.json', '.csv'), toCsv(db), 'text/csv');
    toast.show(saved.ok ? 'File CSV dibuat — cek folder Unduhan' : 'Gagal menyimpan file.');
  }

  async function copyJson() {
    const ok = await copyText(await toBackupJson(db));
    toast.show(ok ? 'JSON disalin — tempel ke catatan atau Drive' : 'Tidak bisa menyalin di peramban ini');
  }

  async function pickFile(file: File) {
    setRestoreError('');
    setPending(null);
    const text = await file.text();
    setRestoreText(text);
    if (looksEncrypted(text)) setRestoreError('File terenkripsi — isi passphrase lalu tekan Periksa file.');
  }

  async function decryptPending() {
    setRestoreError('');
    const text = restoreText.trim();
    if (!text) { setRestoreError('Pilih file backup dulu.'); return; }
    setBusy(true);
    try {
      const result = looksEncrypted(text)
        ? (restorePass
            ? await fromEncrypted(text, restorePass)
            : { ok: false as const, error: 'File terenkripsi — isi passphrase dulu.' })
        : await parseBackup(text);
      if (!result.ok) { setRestoreError(result.error); return; }
      setPending(result);
    } finally {
      setBusy(false);
    }
  }

  /** Pengaturan milik perangkat ini tidak ikut diganti oleh isi backup. */
  function keepDeviceSettings(next: Db): Db {
    return {
      ...next,
      settings: {
        ...next.settings,
        pinHash: db.settings.pinHash,
        pinSalt: db.settings.pinSalt,
        lockEnabled: db.settings.lockEnabled,
        theme: db.settings.theme,
        privacyMode: db.settings.privacyMode,
        lang: db.settings.lang
      }
    };
  }

  function applyRestore(next: Db, message: string) {
    const ok = actions.replaceDb(keepDeviceSettings(next));
    refreshSnapshots();
    if (!ok) {
      setRestoreError(storage.error ?? 'Penyimpanan menolak. Data lama tidak diubah.');
      return false;
    }
    setRestoreOpen(false);
    setSnapshotId(null);
    setPending(null);
    setRestoreText('');
    setRestorePass('');
    toast.show(message);
    return true;
  }

  function confirmRestore() {
    if (!pending) return;
    applyRestore(pending.db, 'Data dipulihkan. Salinan sebelumnya ada di Pulihan cepat.');
  }

  function restoreFromSnapshot(id: string) {
    const found = readSnapshot(id);
    if (!found.ok) { setRestoreError(found.error); return; }
    applyRestore(found.db, 'Snapshot dipulihkan. Salinan sebelum pemulihan tetap tersimpan.');
  }

  function dropSnapshotById(id: string) {
    dropSnapshot(id);
    refreshSnapshots();
    toast.show('Snapshot dihapus');
  }

  function rescueCorrupt() {
    if (!sandbox.raw) return;
    void saveFile(`truefinace-rusak-${Date.now()}.txt`, sandbox.raw, 'text/plain');
    toast.show('File karantina dibuat — simpan untuk diperiksa');
  }

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head"><h2>Tampilan</h2></div>
        <div className="stack">
          <div className="row-wrap">
            <span className="hint" style={{ minWidth: 120 }}>Tema</span>
            <Tabs
              label="Tema"
              value={db.settings.theme}
              onChange={(v) => actions.updateSettings({ theme: v })}
              options={[
                { value: 'light', label: 'Terang' },
                { value: 'dark', label: 'Gelap' },
                { value: 'system', label: 'Ikuti sistem' }
              ]}
            />
          </div>
          <div className="row-wrap">
            <span className="hint" style={{ minWidth: 120 }}>Mode privasi</span>
            <button
              className="chip"
              aria-pressed={db.settings.privacyMode}
              onClick={() => actions.updateSettings({ privacyMode: !db.settings.privacyMode })}
            >
              {db.settings.privacyMode ? 'Aktif — angka disamarkan' : 'Nonaktif'}
            </button>
            <span className="hint">Menyamarkan semua nominal, berguna saat layar terlihat orang lain.</span>
          </div>
          <div className="row-wrap">
            <span className="hint" style={{ minWidth: 120 }}>Bahasa</span>
            <span className="chip chip-static">Bahasa Indonesia</span>
            <span className="chip chip-static" style={{ opacity: .55 }}>English (menyusul)</span>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>Target pribadi</h2><span className="right">bisa diubah kapan saja</span></div>
        <div className="grid-3">
          <div className="field">
            <label htmlFor="set-savings">Target menabung (%)</label>
            <input
              id="set-savings" className="input" inputMode="numeric"
              value={db.settings.targetSavingsRate}
              onChange={(e) => actions.updateSettings({ targetSavingsRate: Math.max(0, Math.min(90, Number(e.target.value.replace(/\D/g, '')) || 0)) })}
            />
          </div>
          <div className="field">
            <label htmlFor="set-emergency">Dana darurat (bulan)</label>
            <input
              id="set-emergency" className="input" inputMode="numeric"
              value={db.settings.emergencyMonths}
              onChange={(e) => actions.updateSettings({ emergencyMonths: Math.max(1, Math.min(24, Number(e.target.value.replace(/\D/g, '')) || 1)) })}
            />
          </div>
          <div className="field">
            <label>Evaluasi aset</label>
            <Tabs
              label="Periode evaluasi"
              value={db.settings.evaluationPeriod}
              onChange={(v) => actions.updateSettings({ evaluationPeriod: v })}
              options={[{ value: 'monthly', label: 'Bulanan' }, { value: 'yearly', label: 'Tahunan' }]}
            />
          </div>
        </div>
        <p className="hint" style={{ marginTop: 8 }}>
          Angka 20% dan 3 bulan hanyalah pedoman umum. Sesuaikan dengan kondisimu.
        </p>
      </section>

      <section className="card">
        <div className="card-head"><h2>Keamanan</h2></div>
        <div className="row-wrap">
          {db.settings.lockEnabled ? (
            <>
              <span className="badge ok"><Icon name="shield" size={13} /> PIN aktif</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setPinOpen(true)}>Ganti PIN</button>
              <button className="btn btn-quiet btn-sm" onClick={lock}>Kunci sekarang</button>
              <button
                className="btn btn-quiet btn-sm"
                onClick={() => { actions.updateSettings({ lockEnabled: false, pinHash: null, pinSalt: null }); toast.show('Kunci aplikasi dimatikan'); }}
              >
                Matikan kunci
              </button>
            </>
          ) : (
            <>
              <span className="badge">Belum aktif</span>
              <button className="btn btn-primary btn-sm" onClick={() => setPinOpen(true)}>Aktifkan PIN</button>
            </>
          )}
        </div>
        <p className="hint" style={{ marginTop: 10 }}>
          Tidak ada password, PIN, atau OTP bank yang disimpan di aplikasi ini — hanya nama akun, jenis, dan 4 digit terakhir.
          Biometrik tersedia di versi HP (Tauri).
        </p>
      </section>

      <SyncCard />

      <section className="card" data-tour="pengaturan-data">
        <div className="card-head">
          <h2>Data &amp; cadangan</h2>
          <span className="right">{humanBytes(bytes)}</span>
        </div>

        {storage.error && (
          <p className="error-text" role="alert">{storage.error} Ekspor sekarang supaya tidak ada yang hilang.</p>
        )}

        {sandbox.problem && (
          <div className="news-gap" style={{ paddingTop: 0 }}>
            <p><strong>Data lama tidak terbaca.</strong> {sandbox.problem}</p>
            <p className="hint">
              Isinya disimpan terpisah, tidak dihapus. Unduh dulu sebelum mengisi data baru.
            </p>
            <div className="row-wrap">
              {sandbox.raw && <button className="btn btn-ghost btn-sm" onClick={rescueCorrupt}>Unduh data karantina</button>}
              <button className="btn btn-quiet btn-sm" onClick={() => { clearQuarantine(); setSandbox({ problem: null, raw: null }); toast.show('Karantina dibuang'); }}>
                Buang karantina
              </button>
            </div>
          </div>
        )}

        <div className="row-wrap">
          <button className="btn btn-primary btn-sm" onClick={() => setBackupOpen(true)}>
            <Icon name="lock" size={15} /> Backup terenkripsi
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => void exportPlain()}>
            <Icon name="download" size={15} /> Ekspor JSON
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => void exportCsv()}>
            <Icon name="download" size={15} /> Ekspor CSV
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setRestoreOpen(true)}>
            <Icon name="upload" size={15} /> Pulihkan dari file
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => void copyJson()}>Salin JSON</button>
        </div>

        <p className="hint" style={{ marginTop: 10 }}>
          Terakhir tersimpan {storage.savedAt ? humanDateTime(storage.savedAt) : 'baru sekali ini'} ·
          backup terakhir {humanDateTime(db.settings.lastBackupAt)} · penyimpanan perangkat ini ({storageKey()}).
          File hasil ekspor masuk ke folder Unduhan — aplikasi tidak bisa memastikan berkas sudah kamu simpan,
          jadi simpan juga salinan di Drive atau kirim ke diri sendiri.
        </p>

        <div style={{ marginTop: 16 }}>
          <div className="row" style={{ marginBottom: 6 }}>
            <span className="stat-label">Pulihan cepat</span>
            <span className="hint right">{snapshots.length} tersimpan</span>
          </div>
          {snapshots.length === 0 ? (
            <p className="hint">
              Belum ada snapshot. Aplikasi membuatnya otomatis sekali sehari dan sebelum pemulihan,
              impor, sinkronisasi, atau penghapusan data.
            </p>
          ) : (
            <div className="stack-sm">
              {snapshots.map((snap) => (
                <div className="row" key={snap.id} style={{ alignItems: 'center' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, color: 'var(--ink)' }}>{REASON_LABEL[snap.reason] ?? snap.reason}</div>
                    <div className="hint">
                      {humanDateTime(snap.at)} · {snap.counts.txs} transaksi · {snap.counts.accounts} akun · {humanBytes(snap.bytes)}
                    </div>
                  </div>
                  <div className="row-wrap" style={{ gap: 6, marginLeft: 'auto' }}>
                    <button className="btn btn-quiet btn-sm" onClick={() => dropSnapshotById(snap.id)}>Hapus</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setSnapshotId(snap.id)}>Pulihkan</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="row-wrap" style={{ marginTop: 14 }}>
          <button className="btn btn-quiet btn-sm" onClick={() => { actions.loadDemo(); toast.show('Data contoh dimuat'); }}>
            Muat data contoh
          </button>
          <button className="btn btn-quiet btn-sm btn-danger" onClick={() => setResetOpen(true)}>Hapus semua data</button>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>Tentang</h2></div>
        <p className="hint" style={{ marginBottom: 6 }}>
          TrueFinace {__APP_VERSION__} · local-first · dibangun dengan React + TypeScript, siap dibungkus Tauri 2.
        </p>
        <p className="hint">
          Tanpa telemetri, tanpa analytics, tanpa akun cloud. Sinkronisasi memakai hub di komputermu sendiri
          (jaringan lokal), jadi data tetap tidak keluar rumah. Semua perhitungan uang memakai integer rupiah.
        </p>
        <p className="hint">
          Saat ini tersimpan {summarise(db).txs} transaksi aktif di perangkat ini.
        </p>
        <button className="btn btn-ghost btn-sm" style={{ marginTop: 10 }} onClick={() => { window.location.hash = '#/design'; }}>
          Buka galeri desain
        </button>
      </section>

      {/* PIN */}
      <Sheet open={pinOpen} onClose={() => setPinOpen(false)} title={db.settings.lockEnabled ? 'Ganti PIN' : 'Aktifkan PIN'}>
        <div className="stack">
          <div className="grid-2">
            <div className="field">
              <label htmlFor="new-pin">PIN baru</label>
              <input id="new-pin" className="input" type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
            </div>
            <div className="field">
              <label htmlFor="new-pin2">Ulangi</label>
              <input id="new-pin2" className="input" type="password" inputMode="numeric" maxLength={6} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} />
            </div>
          </div>
          {pinError && <p className="error-text">{pinError}</p>}
          <button className="btn btn-primary btn-block btn-lg" disabled={busy} onClick={() => void savePin()}>
            {busy ? 'Menyimpan…' : 'Simpan PIN'}
          </button>
        </div>
      </Sheet>

      {/* Backup */}
      <Sheet open={backupOpen} onClose={() => setBackupOpen(false)} title="Backup terenkripsi">
        <div className="stack">
          <p className="hint">
            File backup dienkripsi AES-GCM dengan kunci dari passphrase (PBKDF2). <strong>Kalau passphrase lupa, data tidak bisa dipulihkan.</strong>
          </p>
          <div className="field">
            <label htmlFor="bk-pass">Passphrase</label>
            <input id="bk-pass" className="input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="bk-pass2">Ulangi passphrase</label>
            <input id="bk-pass2" className="input" type="password" value={pass2} onChange={(e) => setPass2(e.target.value)} />
          </div>
          {backupError && <p className="error-text">{backupError}</p>}
          <button className="btn btn-primary btn-block btn-lg" disabled={busy} onClick={() => void makeBackup()}>
            {busy ? 'Membuat…' : 'Buat backup'}
          </button>
        </div>
      </Sheet>

      {/* Restore */}
      <Sheet open={restoreOpen} onClose={() => setRestoreOpen(false)} title="Pulihkan dari backup">
        <div className="stack">
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="input"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void pickFile(f); }}
          />
          {restoreText && (
            <div className="field">
              <label htmlFor="rs-pass">Passphrase (kosongkan untuk JSON biasa)</label>
              <input id="rs-pass" className="input" type="password" value={restorePass} onChange={(e) => setRestorePass(e.target.value)} />
            </div>
          )}
          {pending && (
            <div className="stack-sm">
              <p>
                <strong>Isi backup:</strong> {pending.counts.accounts} akun · {pending.counts.txs} transaksi ·{' '}
                {pending.counts.assets} aset · {pending.counts.categories} kategori
              </p>
              <p className="hint">
                Dibuat {humanDateTime(pending.exportedAt)} · format {pending.legacy ? 'lama' : 'baru'} ·{' '}
                {pending.checksum === 'ok' ? 'checksum cocok' : 'tanpa checksum'}
              </p>
              {pending.warnings.map((warning) => (
                <p className="hint" key={warning}>Catatan: {warning}</p>
              ))}
              <p className="hint">
                Data saat ini diganti, tetapi pengaturan perangkat (PIN, tema, mode privasi, bahasa) tetap dipakai.
                Sebelum mengganti, aplikasi menyimpan snapshot lokal.
              </p>
            </div>
          )}
          {restoreError && <p className="error-text">{restoreError}</p>}
          <div className="row-wrap">
            <button className="btn btn-ghost" onClick={() => void decryptPending()}>Periksa file</button>
            <button className="btn btn-primary" disabled={!pending} onClick={confirmRestore}>Pulihkan sekarang</button>
          </div>
        </div>
      </Sheet>

      {/* Pulihkan snapshot lokal */}
      <Sheet open={!!snapshotId} onClose={() => setSnapshotId(null)} title="Pulihkan snapshot">
        {snapshotId && (() => {
          const snap = snapshots.find((s) => s.id === snapshotId);
          if (!snap) return <p className="hint">Snapshot tidak ditemukan.</p>;
          return (
            <div className="stack">
              <p>
                <strong>{REASON_LABEL[snap.reason] ?? snap.reason}</strong> · {humanDateTime(snap.at)}
              </p>
              <p className="hint">
                {snap.counts.txs} transaksi · {snap.counts.accounts} akun · {snap.counts.assets} aset · {humanBytes(snap.bytes)}
              </p>
              <p className="hint">
                Data saat ini akan diganti isi snapshot ini. Pengaturan perangkat tidak berubah, dan
                snapshot baru dibuat dulu — jadi pemulihan ini masih bisa dibatalkan.
              </p>
              {restoreError && <p className="error-text">{restoreError}</p>}
              <div className="row-wrap">
                <button className="btn btn-ghost" onClick={() => setSnapshotId(null)}>Batal</button>
                <button className="btn btn-primary" onClick={() => restoreFromSnapshot(snap.id)}>
                  Pulihkan snapshot ini
                </button>
              </div>
            </div>
          );
        })()}
      </Sheet>

      {/* Reset */}
      <Sheet open={resetOpen} onClose={() => setResetOpen(false)} title="Hapus semua data">
        <div className="stack">
          <p className="hint">
            Semua akun, transaksi, aset, dan pengaturan di perangkat ini akan dihapus. Tindakan ini tidak bisa dibatalkan
            kecuali kamu punya backup. Ketik <strong>HAPUS</strong> untuk melanjutkan.
          </p>
          <input className="input" value={resetWord} onChange={(e) => setResetWord(e.target.value.toUpperCase())} placeholder="HAPUS" />
          <button
            className="btn btn-primary btn-block"
            style={{ background: 'var(--danger)', color: '#fff' }}
            disabled={resetWord !== 'HAPUS'}
            onClick={() => { actions.resetAll(); setResetOpen(false); toast.show('Semua data dihapus'); }}
          >
            Hapus permanen
          </button>
        </div>
      </Sheet>
    </div>
  );
}
