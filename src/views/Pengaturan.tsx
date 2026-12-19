import { useRef, useState } from 'react';
import { useApp } from '../data/store.tsx';
import { Icon, Sheet, Tabs, useToast } from '../components/ui.tsx';
import { SyncCard } from '../components/SyncCard.tsx';
import { backupFilename, download, fromEncrypted, fromPlainJson, humanDate, summarise, toCsv, toEncrypted, toPlainJson, type BackupSummary } from '../data/backup.ts';
import { hashPin, randomBytes } from '../lib/crypto.ts';
import { storageKey } from '../data/db.ts';
import type { Db } from '../domain/types.ts';

export function Pengaturan() {
  const { db, actions, lock } = useApp();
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
  const [pending, setPending] = useState<{ payload: Db; summary: BackupSummary } | null>(null);
  const [restoreError, setRestoreError] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetWord, setResetWord] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const bytes = new Blob([JSON.stringify(db)]).size;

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
      download(backupFilename('truefinace-backup'), content);
      actions.updateSettings({ lastBackupAt: new Date().toISOString() });
      setBackupOpen(false); setPass(''); setPass2(''); setBackupError('');
      toast.show('Backup terenkripsi diunduh');
    } catch {
      setBackupError('Gagal membuat backup.');
    } finally {
      setBusy(false);
    }
  }

  async function pickFile(file: File) {
    setRestoreError('');
    setPending(null);
    const text = await file.text();
    setRestoreText(text);
  }

  async function decryptPending() {
    setRestoreError('');
    if (!restoreText) { setRestoreError('Pilih file backup dulu.'); return; }
    let parsed = restoreText.trim().startsWith('{') && restoreText.includes('truefinace-backup')
      ? await fromEncrypted(restoreText, restorePass)
      : fromPlainJson(restoreText);
    if (!parsed.ok) {
      // mungkin terenkripsi tapi passphrase belum diisi
      if (restoreText.includes('truefinace-backup')) {
        parsed = await fromEncrypted(restoreText, restorePass);
      }
      if (!parsed.ok) { setRestoreError(parsed.error); return; }
    }
    setPending({ payload: parsed.db, summary: parsed.summary });
  }

  function confirmRestore() {
    if (!pending) return;
    const safety = JSON.stringify(db);
    actions.replaceDb(pending.payload);
    download(backupFilename('truefinace-sebelum-pulihkan'), safety);
    setRestoreOpen(false); setPending(null); setRestoreText(''); setRestorePass('');
    toast.show('Data dipulihkan. Salinan data lama otomatis diunduh.');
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
        <div className="card-head"><h2>Data</h2><span className="right">{(bytes / 1024).toFixed(0)} KB</span></div>
        <div className="row-wrap">
          <button className="btn btn-ghost btn-sm" onClick={() => { download(backupFilename(), toPlainJson(db)); toast.show('JSON diunduh (tanpa enkripsi)'); }}>
            <Icon name="download" size={15} /> Ekspor JSON
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => { download(backupFilename().replace('.json', '.csv'), toCsv(db), 'text/csv'); toast.show('CSV diunduh'); }}>
            <Icon name="download" size={15} /> Ekspor CSV
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => setBackupOpen(true)}>
            <Icon name="lock" size={15} /> Backup terenkripsi
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setRestoreOpen(true)}>
            <Icon name="upload" size={15} /> Pulihkan
          </button>
        </div>
        <p className="hint" style={{ marginTop: 10 }}>
          Backup terakhir: {humanDate(db.settings.lastBackupAt)} · Penyimpanan: perangkat ini ({storageKey()}).
          Data tidak pernah dikirim ke server orang lain — hanya ke hub milikmu sendiri bila sinkronisasi dinyalakan.
        </p>
        <div className="row-wrap" style={{ marginTop: 12 }}>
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
            <div className="card card-tight" style={{ background: 'var(--surface-2)' }}>
              <strong style={{ color: 'var(--ink)' }}>Isi backup</strong>
              <p className="hint">
                {pending.summary.accounts} akun · {pending.summary.txs} transaksi · {pending.summary.assets} aset · dibuat {humanDate(pending.summary.createdAt)}
              </p>
              <p className="hint">Data saat ini akan diganti. Salinan otomatis diunduh sebelum penggantian.</p>
            </div>
          )}
          {restoreError && <p className="error-text">{restoreError}</p>}
          <div className="row-wrap">
            <button className="btn btn-ghost" onClick={() => void decryptPending()}>Periksa file</button>
            <button className="btn btn-primary" disabled={!pending} onClick={confirmRestore}>Pulihkan sekarang</button>
          </div>
        </div>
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
