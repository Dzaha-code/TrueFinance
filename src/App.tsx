import { useEffect, useState } from 'react';
import { StoreProvider, useApp } from './data/store.tsx';
import { QuickAddProvider, useQuickAdd } from './components/QuickAdd.tsx';
import { TourProvider, useAutoTour, useTour } from './components/Tour.tsx';
import { useSyncEngine } from './data/syncEngine.tsx';
import { Icon, Logo, PrivacyProvider, Sheet, ToastProvider, useToast } from './components/ui.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { hashPin } from './lib/crypto.ts';
import { Dashboard } from './views/Dashboard.tsx';
import { Transaksi } from './views/Transaksi.tsx';
import { Akun } from './views/Akun.tsx';
import { Rencana } from './views/Rencana.tsx';
import { Aset } from './views/Aset.tsx';
import { Laporan } from './views/Laporan.tsx';
import { Pengaturan } from './views/Pengaturan.tsx';
import { Design } from './views/Design.tsx';
import { Onboarding } from './views/Onboarding.tsx';
import { Berita } from './views/Berita.tsx';

export type Route = 'beranda' | 'transaksi' | 'akun' | 'rencana' | 'aset' | 'laporan' | 'berita' | 'pengaturan' | 'design';

const NAV = [
  { id: 'beranda' as Route, label: 'Beranda', icon: 'home' },
  { id: 'transaksi' as Route, label: 'Transaksi', icon: 'list' },
  { id: 'akun' as Route, label: 'Akun', icon: 'wallet' },
  { id: 'rencana' as Route, label: 'Rencana', icon: 'target' },
  { id: 'aset' as Route, label: 'Aset', icon: 'chart' },
  { id: 'laporan' as Route, label: 'Laporan', icon: 'sparkle' }
];

const ALL: Route[] = [...NAV.map((n) => n.id), 'berita', 'pengaturan', 'design'];

const TITLES: Record<Route, { title: string; sub: string }> = {
  beranda: { title: 'Beranda', sub: 'Ini ringkasan keuanganmu bulan ini.' },
  transaksi: { title: 'Transaksi', sub: 'Semua catatan, dikelompokkan per hari' },
  akun: { title: 'Akun', sub: 'Dompet, rekening, dan tabungan' },
  rencana: { title: 'Rencana', sub: 'Budget, target, transaksi berulang, utang' },
  aset: { title: 'Aset', sub: 'Nilai sekarang, grafik, dan alokasi' },
  laporan: { title: 'Laporan', sub: 'Tren dan rincian per kategori' },
  berita: { title: 'Berita', sub: 'Ekonomi dan keuangan terkini dari sumber publik' },
  pengaturan: { title: 'Pengaturan', sub: 'Keamanan, data, dan tampilan' },
  design: { title: 'Galeri desain', sub: 'Semua komponen dan keadaan, terang dan gelap' }
};

function greeting(): string {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 19) return 'Selamat sore';
  return 'Selamat malam';
}

function useHashRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(() => {
    const hash = window.location.hash.replace('#/', '') as Route;
    return ALL.includes(hash) ? hash : 'beranda';
  });
  useEffect(() => {
    const onHash = () => {
      const hash = window.location.hash.replace('#/', '') as Route;
      setRoute(ALL.includes(hash) ? hash : 'beranda');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const navigate = (r: Route) => {
    window.location.hash = `#/${r}`;
    setRoute(r);
    window.scrollTo({ top: 0 });
  };
  return [route, navigate];
}

function useTheme() {
  const { db } = useApp();
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const mode = db.settings.theme;
      const dark = mode === 'dark' || (mode === 'system' && media.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.documentElement.lang = db.settings.lang;
      // bilah browser / status bar HP ikut warna kanvas (Web Interface Guidelines)
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? '#0A0E0B' : '#F1F3EF');
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [db.settings.theme, db.settings.lang]);
}

function Shell() {
  const { db, actions, locked, lock, storage } = useApp();
  const [route, navigate] = useHashRoute();
  const quickAdd = useQuickAdd();
  const toast = useToast();
  const tour = useTour();
  const [exitDemo, setExitDemo] = useState(false);
  useTheme();
  useAutoTour();
  useSyncEngine(db, actions.applyRemote);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); quickAdd.open(); }
      if (mod && e.key.toLowerCase() === 'z' && !quickAdd.isOpen) {
        const last = db.txs.find((t) => t.deletedAt);
        if (last) {
          e.preventDefault();
          actions.restoreTx(last.id);
          toast.show('Transaksi dipulihkan');
        }
      }
      const target = e.target as HTMLElement;
      const typing = ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable;
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const idx = Number(e.key);
        if (idx >= 1 && idx <= NAV.length) navigate(NAV[idx - 1].id);
        if (e.key === '7') navigate('pengaturan');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [actions, db.txs, navigate, quickAdd, toast]);

  if (!db.settings.onboarded) return <Onboarding />;
  if (locked) return <LockScreen />;

  const meta = TITLES[route];
  const privacy = db.settings.privacyMode;

  return (
    <div className="app">
      <aside className="rail" aria-label="Navigasi utama">
        <div className="brand" title="TrueFinace"><Logo size={30} /></div>

        {NAV.map((r) => (
          <button
            key={r.id}
            type="button"
            className="navlink"
            title={r.label}
            aria-label={r.label}
            aria-current={route === r.id ? 'page' : undefined}
            onClick={() => navigate(r.id)}
          >
            <Icon name={r.icon} size={20} />
          </button>
        ))}

        <div className="rail-sep" aria-hidden="true" />
        <button
          type="button"
          className="navlink"
          title="Berita ekonomi"
          aria-label="Berita ekonomi"
          aria-current={route === 'berita' ? 'page' : undefined}
          onClick={() => navigate('berita')}
        >
          <Icon name="news" size={20} />
        </button>

        <div className="spacer" />

        <button type="button" className="navlink" title="Panduan" aria-label="Panduan" onClick={() => tour.start()}>
          <Icon name="sparkle" size={20} />
        </button>
        <button
          type="button"
          className="navlink"
          title="Pengaturan"
          aria-label="Pengaturan"
          aria-current={route === 'pengaturan' ? 'page' : undefined}
          onClick={() => navigate('pengaturan')}
        >
          <Icon name="settings" size={20} />
        </button>
        {db.meta.demo && (
          <button type="button" className="navlink" title="Keluar dari data contoh" aria-label="Keluar dari data contoh" onClick={() => setExitDemo(true)}>
            <Icon name="arrowLeft" size={20} />
          </button>
        )}
        <button type="button" className="navlink" title="Kunci aplikasi" aria-label="Kunci aplikasi" onClick={lock}>
          <Icon name="lock" size={20} />
        </button>
      </aside>

      <div className="panel">
        <header className="topnav">
          <div className="row" style={{ gap: 8 }}>
            <Logo size={24} />
            <span className="logo-text">TrueFinace</span>
          </div>

          <nav className="nav-pills" aria-label="Navigasi utama">
            {NAV.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-current={route === r.id ? 'page' : undefined}
                onClick={() => navigate(r.id)}
              >
                {r.label}
              </button>
            ))}
          </nav>

          <div className="actions">
            <button
              type="button"
              className="icon-btn news-btn"
              aria-label="Berita ekonomi"
              aria-current={route === 'berita' ? 'page' : undefined}
              onClick={() => navigate('berita')}
            >
              <Icon name="news" />
            </button>
            <button
              type="button"
              className="icon-btn privacy-btn"
              aria-pressed={privacy}
              title={privacy ? 'Tampilkan angka' : 'Samarkan angka'}
              onClick={() => actions.updateSettings({ privacyMode: !privacy })}
            >
              <Icon name={privacy ? 'eyeOff' : 'eye'} />
            </button>
            <button type="button" className="btn btn-accent btn-sm" data-tour="tambah" onClick={() => quickAdd.open()}>
              <Icon name="plus" /> <span>Catat</span>
            </button>
          </div>
        </header>

        <main className="main">
          {storage.error && (
            <div className="storage-alert" role="alert">
              <Icon name="shield" size={16} />
              <span>{storage.error} Ekspor data sekarang agar tidak hilang.</span>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => navigate('pengaturan')}>
                Buka Data
              </button>
            </div>
          )}
          <div className="page" key={route}>
            {route !== 'beranda' && (
              <div className="greet">
                <h1>{meta.title}</h1>
                <p>{meta.sub}</p>
              </div>
            )}

            {route === 'beranda' && <Dashboard onNavigate={navigate} greeting={`${greeting()}`} />}
            {route === 'transaksi' && <Transaksi />}
            {route === 'akun' && <Akun />}
            {route === 'rencana' && <Rencana />}
            {route === 'aset' && <Aset />}
            {route === 'laporan' && <Laporan />}
            {route === 'berita' && <Berita />}
            {route === 'pengaturan' && <Pengaturan />}
            {route === 'design' && <Design />}
          </div>
        </main>
      </div>

      <nav className="bnav" aria-label="Navigasi bawah">
        <button type="button" aria-current={route === 'beranda' ? 'page' : undefined} onClick={() => navigate('beranda')}>
          <Icon name="home" /> Beranda
        </button>
        <button type="button" aria-current={route === 'transaksi' ? 'page' : undefined} onClick={() => navigate('transaksi')}>
          <Icon name="list" /> Transaksi
        </button>
        <button type="button" className="fab" aria-label="Catat transaksi" onClick={() => quickAdd.open()}>
          <Icon name="plus" />
        </button>
        <button type="button" aria-current={route === 'rencana' ? 'page' : undefined} onClick={() => navigate('rencana')}>
          <Icon name="target" /> Rencana
        </button>
        <button type="button" aria-current={route === 'pengaturan' ? 'page' : undefined} onClick={() => navigate('pengaturan')}>
          <Icon name="settings" /> Atur
        </button>
      </nav>

      <Sheet open={exitDemo} onClose={() => setExitDemo(false)} title="Keluar dari data contoh">
        <div className="stack">
          <p className="hint">
            Data contoh akan dihapus dari perangkat ini, lalu kamu bisa mengisi akun, saldo, dan kategori milikmu sendiri.
            Kalau hanya ingin melihat-lihat sebentar lagi, pilih Batal.
          </p>
          <div className="row-wrap">
            <button className="btn btn-primary btn-lg" style={{ flex: 1 }} onClick={() => { actions.startFresh(); setExitDemo(false); }}>
              Mulai dari nol
            </button>
            <button className="btn btn-quiet" onClick={() => setExitDemo(false)}>Batal</button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

const LOCK_MAX_FAILS = 5;
const LOCK_COOLDOWN_MS = 30_000;
const LOCK_UNTIL_KEY = 'truefinace.lock.until';

function LockScreen() {
  const { db, unlock } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [fails, setFails] = useState(0);
  const [cooldown, setCooldown] = useState(() => {
    const until = Number(sessionStorage.getItem(LOCK_UNTIL_KEY) ?? 0);
    return until > Date.now() ? Math.ceil((until - Date.now()) / 1000) : 0;
  });

  // hitung mundur jeda setelah percobaan gagal berulang
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const locked = cooldown > 0;

  async function tryPin(value: string) {
    if (locked || busy) return;
    if (!db.settings.pinHash || !db.settings.pinSalt) { unlock(); return; }
    setBusy(true);
    const hash = await hashPin(value, db.settings.pinSalt);
    setBusy(false);
    if (hash === db.settings.pinHash) {
      sessionStorage.removeItem(LOCK_UNTIL_KEY);
      unlock();
      return;
    }
    setPin('');
    setError('PIN belum tepat.');
    const next = fails + 1;
    if (next >= LOCK_MAX_FAILS) {
      const until = Date.now() + LOCK_COOLDOWN_MS;
      sessionStorage.setItem(LOCK_UNTIL_KEY, String(until));
      setCooldown(Math.ceil(LOCK_COOLDOWN_MS / 1000));
      setFails(0);
    } else {
      setFails(next);
    }
  }

  function press(d: string) {
    if (busy || locked) return;
    const next = (pin + d).slice(0, 6);
    setPin(next);
    setError('');
    if (next.length === 6) void tryPin(next);
  }

  // Hapus satu digit (bukan seluruh PIN) — sama untuk tombol ⌫ dan Backspace.
  function erase() {
    if (locked) return;
    setPin((value) => value.slice(0, -1));
    setError('');
  }

  // Papan ketik fisik: ketik angka, Backspace untuk hapus, Enter untuk buka.
  // Tanpa ini, pengguna desktop harus mengklik angka satu per satu.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        press(event.key);
        return;
      }
      if (event.key === 'Backspace') { event.preventDefault(); erase(); return; }
      if (event.key === 'Enter') {
        event.preventDefault();
        if (pin.length >= 4) void tryPin(pin);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pin, busy, locked, fails, db.settings.pinHash, db.settings.pinSalt]);

  // Tempel PIN dari papan klip (mis. dari aplikasi kata sandi).
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (locked) return;
      const digits = (event.clipboardData?.getData('text') ?? '').replace(/\D/g, '').slice(0, 6);
      if (!digits) return;
      event.preventDefault();
      setPin(digits);
      setError('');
      if (digits.length === 6) void tryPin(digits);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [pin, busy, locked]);

  return (
    <div className="lock">
      <div className="lock-card">
        <Logo size={40} />
        <h1 style={{ fontSize: '1.6rem' }}>TrueFinace terkunci</h1>
        <p className="hint">Masukkan PIN untuk membuka. Datamu tetap di perangkat ini.</p>
        <div className="pin-dots" aria-label={`${pin.length} digit dimasukkan`}>
          {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className={i < pin.length ? 'on' : ''} />)}
        </div>
        {error && <p className="error-text" role="alert">{error}</p>}
        {locked && (
          <p className="error-text" role="alert">
            Terlalu banyak percobaan. Coba lagi dalam {cooldown} detik.
          </p>
        )}
        <div className="keypad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button key={d} type="button" disabled={locked} onClick={() => press(d)}>{d}</button>
          ))}
          <button type="button" disabled={locked} onClick={erase} aria-label="Hapus">⌫</button>
          <button type="button" disabled={locked} onClick={() => press('0')}>0</button>
          <button type="button" disabled={locked || pin.length < 4} onClick={() => void tryPin(pin)}>Buka</button>
        </div>
        <p className="hint" style={{ marginTop: 12, textAlign: 'center' }}>
          Bisa juga langsung mengetik di keyboard: angka, <kbd>Backspace</kbd> untuk hapus,{' '}
          <kbd>Enter</kbd> untuk membuka.
        </p>
      </div>
    </div>
  );
}

function Root() {
  const { db } = useApp();
  return (
    <PrivacyProvider masked={db.settings.privacyMode}>
      <ToastProvider>
        <QuickAddProvider>
          <TourProvider>
            <Shell />
          </TourProvider>
        </QuickAddProvider>
      </ToastProvider>
    </PrivacyProvider>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <Root />
      </StoreProvider>
    </ErrorBoundary>
  );
}
