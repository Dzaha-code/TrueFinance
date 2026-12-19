import { useState } from 'react';
import { Icon, Money, Progress, useToast } from '../components/ui.tsx';

const COLORS = [
  ['canvas', '#f1f3ef', '#0a0e0b'],
  ['panel', '#fafbf9', '#0f1511'],
  ['surface', '#ffffff', '#151c17'],
  ['surface-2', '#f5f6f3', '#1c241e'],
  ['border', '#e4e7e1', '#26312a'],
  ['text', '#121712', '#eef3ee'],
  ['text-muted', '#5f675f', '#a0aba3'],
  ['ink', '#121712', '#eef3ee'],
  ['accent', '#3fd07f', '#3fd07f'],
  ['accent-strong', '#0c7a48', '#5ee79a'],
  ['accent-soft', '#e3f6eb', '#16301f'],
  ['expense', '#b4441a', '#ff9466'],
  ['warning', '#8f5f00', '#f2c45a'],
  ['danger', '#b3261e', '#ff8a80']
] as const;

const CATEGORY_COLORS = ['#3FD07F', '#2F7BF5', '#F5A524', '#F26B3A', '#8B5CF6', '#14B8C4', '#E5568C', '#7C8A3C', '#64748B', '#A16207'];

export function Design() {
  const toast = useToast();
  const [theme, setTheme] = useState<'light' | 'dark'>(
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  );

  function apply(next: 'light' | 'dark') {
    setTheme(next);
    document.documentElement.dataset.theme = next;
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="card">
        <div className="card-head">
          <span className="card-title">Galeri komponen</span>
          <div className="right row">
            <button className="chip" aria-pressed={theme === 'light'} onClick={() => apply('light')}>Terang</button>
            <button className="chip" aria-pressed={theme === 'dark'} onClick={() => apply('dark')}>Gelap</button>
          </div>
        </div>
        <p className="hint">
          Semua nilai di bawah diambil dari token DESIGN.md. Tidak ada warna atau ukuran “ajaib” di komponen.
          Halaman ini hanya untuk pengembangan; kembali ke aplikasi lewat navigasi di atas.
        </p>
      </div>

      <section className="card">
        <div className="card-head"><span className="card-title">Warna</span><span className="right">terang / gelap</span></div>
        <div className="swatches">
          {COLORS.map(([name, light, dark]) => (
            <div className="swatch" key={name}>
              <div className="box" style={{ background: theme === 'light' ? light : dark }} />
              <div className="meta">
                <b>--{name}</b>
                <span>{theme === 'light' ? light : dark}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-head"><span className="card-title">Warna kategori &amp; grafik</span></div>
        <div className="row-wrap">
          {CATEGORY_COLORS.map((c) => (
            <span key={c} className="chip chip-static">
              <span style={{ width: 10, height: 10, borderRadius: 99, background: c, display: 'inline-block' }} /> {c}
            </span>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-head"><span className="card-title">Tipografi</span><span className="right">tabular-nums</span></div>
        <div className="stack">
          <div>
            <span className="stat-label">Display saldo</span>
            <div className="balance"><span className="cur">Rp</span>12.480.000</div>
          </div>
          <div>
            <span className="stat-label">H1</span>
            <h1 style={{ fontFamily: 'var(--font-sans)', fontSize: '1.75rem', fontWeight: 700, letterSpacing: '-.03em' }}>Selamat pagi</h1>
          </div>
          <div>
            <span className="stat-label">H2 / H3</span>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 650 }}>Judul kartu besar</h2>
            <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Judul kartu</h3>
          </div>
          <div>
            <span className="stat-label">Body &amp; label</span>
            <p style={{ fontSize: '.9rem' }}>Teks isi memakai 14/22 di desktop dan 15/22 di HP.</p>
            <p className="hint">Label 12/16 dengan --text-muted.</p>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><span className="card-title">Tombol</span></div>
        <div className="row-wrap">
          <button className="btn btn-primary">Simpan</button>
          <button className="btn btn-accent">Catat</button>
          <button className="btn btn-ghost">Transfer</button>
          <button className="btn btn-quiet">Batal</button>
          <button className="btn btn-quiet btn-danger">Hapus</button>
          <button className="btn btn-primary" disabled>Nonaktif</button>
        </div>
        <p className="hint" style={{ marginTop: 8 }}>
          Primer = ink (hitam), aksen = hijau dan hanya satu per layar, sekunder = surface-2.
        </p>
      </section>

      <section className="card">
        <div className="card-head"><span className="card-title">Chip, badge, progress</span></div>
        <div className="row-wrap" style={{ marginBottom: 12 }}>
          <button className="chip" aria-pressed>Makan</button>
          <button className="chip">Transport</button>
          <button className="chip"><Icon name="plus" size={13} /> Tambah</button>
          <span className="badge ok">Aman</span>
          <span className="badge warn">Hampir habis</span>
          <span className="badge over">Lewat</span>
          <span className="badge">Netral</span>
        </div>
        <div className="stack-sm">
          <Progress pct={45} />
          <Progress pct={86} level="warn" />
          <Progress pct={100} level="over" />
        </div>
      </section>

      <section className="card">
        <div className="card-head"><span className="card-title">Input &amp; nominal</span></div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="d-amount">Nominal</label>
            <div className="amount-wrap">
              <span className="prefix">Rp</span>
              <input id="d-amount" className="input input-amount" defaultValue="1.500.000" />
            </div>
            <span className="hint">Tersimpan sebagai Rp 1.500.000</span>
          </div>
          <div className="field">
            <label htmlFor="d-select">Kategori</label>
            <select id="d-select" className="select" defaultValue="makan">
              <option value="makan">Makan</option>
              <option value="transport">Transport</option>
            </select>
            <span className="hint">Semua input memakai token radius 16.</span>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><span className="card-title">Kartu</span></div>
        <div className="grid-2">
          <div className="card card-flat">
            <span className="stat-label">Default</span>
            <div className="stat-val sm"><Money value={1630000} /></div>
            <p className="hint">Kartu putih, radius 24, border 1px.</p>
          </div>
          <div className="card hl">
            <span className="stat-label">Sorotan (satu per layar)</span>
            <div className="stat-val sm">46%</div>
            <p className="hint">Latar --accent, teks --on-accent.</p>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><span className="card-title">Baris transaksi</span></div>
        <div className="txlist">
          <div className="txrow">
            <span className="ic">M</span>
            <span>
              <div className="t">Kopi Kenangan</div>
              <div className="s">Makan · BCA · 14:32</div>
            </span>
            <span className="a" style={{ color: 'var(--expense)' }}>−Rp 28.000</span>
          </div>
          <div className="txrow">
            <span className="ic">+</span>
            <span>
              <div className="t">Uang saku</div>
              <div className="s">Pemasukan · BCA · 09:00</div>
            </span>
            <span className="a pos">+Rp 500.000</span>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><span className="card-title">Umpan balik</span></div>
        <div className="row-wrap">
          <button className="btn btn-ghost" onClick={() => toast.show('Contoh toast dengan aksi', { label: 'Urungkan', run: () => toast.show('Diurungkan') })}>
            Tampilkan toast
          </button>
        </div>
        <div className="empty" style={{ marginTop: 12 }}>
          <span className="ico"><Icon name="wallet" size={20} /></span>
          <b>Keadaan kosong</b>
          <p>Ikon lembut, satu kalimat, satu tombol aksi.</p>
          <button className="btn btn-primary">Catat sekarang</button>
        </div>
      </section>
    </div>
  );
}
