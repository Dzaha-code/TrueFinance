import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode
} from 'react';
import { useApp } from '../data/store.tsx';
import type { Route } from '../App.tsx';

export interface TourStep {
  id: string;
  route: Route;
  selector?: string;
  title: string;
  body: string;
  final?: boolean;
}

const STEPS: TourStep[] = [
  {
    id: 'saldo',
    route: 'beranda',
    selector: '[data-tour="saldo"]',
    title: 'Total saldo',
    body: 'Dijumlahkan dari seluruh akun dan seluruh transaksi. Tidak ada saldo yang diketik manual — kalau kamu mengubah transaksi lama, angka ini ikut menyesuaikan.'
  },
  {
    id: 'ringkasan',
    route: 'beranda',
    selector: '[data-tour="ringkasan"]',
    title: 'Ringkasan bulan ini',
    body: 'Masuk, keluar, dan selisih bulan berjalan. Angka "keluar" sudah termasuk biaya admin transfer, jadi tidak ada uang yang hilang dari laporan.'
  },
  {
    id: 'budget',
    route: 'beranda',
    selector: '[data-tour="budget"]',
    title: 'Budget sekilas',
    body: 'Persentase terpakai dan sisa hari. Kalau sudah 80% padahal bulan belum habis, aplikasi akan memberi tahu lebih awal — bukan setelah kenyataan pahit.'
  },
  {
    id: 'insight',
    route: 'beranda',
    selector: '[data-tour="insight"]',
    title: 'Catatan yang menjelaskan',
    body: 'Setiap catatan menyebut alasannya, bukan hanya angka merah. Semua ini pedoman umum dari kebiasaanmu sendiri, bukan nasihat keuangan profesional.'
  },
  {
    id: 'tambah',
    route: 'beranda',
    selector: '[data-tour="tambah"]',
    title: 'Tambah cepat',
    body: 'Satu layar: nominal, kategori, akun. Bisa mengetik 50rb, 1,5jt, atau 2jt500. Setelah tersimpan kamu tetap di layar ini, dan ada tombol Urungkan.'
  },
  {
    id: 'transaksi',
    route: 'transaksi',
    selector: '[data-tour="tx-filter"]',
    title: 'Cari & filter riwayat',
    body: 'Ketik kata kunci (misal "kopi"), pilih tipe, atau ubah rentang ke semua waktu. Tiap hari punya subtotal, dan transaksi yang dihapus bisa dipulihkan 7 detik.'
  },
  {
    id: 'akun',
    route: 'akun',
    selector: '[data-tour="akun-list"]',
    title: 'Akun & dompet',
    body: 'Setiap kartu menampilkan saldo yang dihitung dari transaksi, ikon bank atau e-wallet, email/username, dan 4 digit terakhir supaya tidak lupa.'
  },
  {
    id: 'rencana-tabs',
    route: 'rencana',
    selector: '[data-tour="rencana-tabs"]',
    title: 'Empat bagian rencana',
    body: 'Budget untuk batas belanja, Berulang untuk kos dan langganan, Target untuk menabung, Utang untuk pinjaman dua arah. Pindah tab tanpa kehilangan konteks.'
  },
  {
    id: 'rencana-budget',
    route: 'rencana',
    selector: '[data-tour="rencana-budget"]',
    title: 'Budget per kategori',
    body: 'Klik "Ubah" untuk mengatur batas. Tombol "Isi dari riwayat" mengisi otomatis dari rata-rata 3 bulan terakhirmu, jadi tidak perlu menebak.'
  },
  {
    id: 'aset',
    route: 'aset',
    selector: '[data-tour="aset-chart"]',
    title: 'Aset & grafiknya',
    body: 'Tiap instrumen punya grafik nilainya sendiri dari riwayat valuasi. Perbarui sebulan sekali lewat "Update nilai" — grafiknya langsung bertambah titik.'
  },
  {
    id: 'laporan',
    route: 'laporan',
    selector: '[data-tour="laporan-tren"]',
    title: 'Laporan',
    body: 'Tren 6 bulan, rincian kategori, dan persen yang berhasil ditabung. Ekspor CSV ada di kanan atas kalau kamu mau mengolahnya di spreadsheet.'
  },
  {
    id: 'pengaturan',
    route: 'pengaturan',
    selector: '[data-tour="pengaturan-data"]',
    title: 'Data sepenuhnya milikmu',
    body: 'Backup terenkripsi, ekspor CSV/JSON, dan pulihkan. Tidak ada data yang dikirim ke server — semuanya di perangkat ini.'
  },
  {
    id: 'selesai',
    route: 'beranda',
    title: 'Saatnya atur akunmu',
    body: 'Tour selesai. Data contoh ini hanya untuk mencoba. Kami bisa mengosongkannya sekarang dan membuka langkah pengaturan akun milikmu sendiri.',
    final: true
  }
];

interface TourApi {
  start: () => void;
  stop: () => void;
  active: boolean;
  stepIndex: number;
}

const TourContext = createContext<TourApi>({ start: () => undefined, stop: () => undefined, active: false, stepIndex: 0 });

export function useTour(): TourApi {
  return useContext(TourContext);
}

const CARD_W = 360;

export function TourProvider({ children }: { children: ReactNode }) {
  const { db, actions } = useApp();
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const step = STEPS[index];
  // Hanya data contoh yang boleh ditawari "mulai dari nol".
  // Kalau pengguna sudah punya akun sendiri, panduan tidak menyentuh data apa pun.
  const isDemo = db.meta.demo;

  useEffect(() => { setConfirmWipe(false); }, [index]);

  const stop = useCallback(() => {
    setActive(false);
    setRect(null);
    actions.updateSettings({ tourDone: true });
  }, [actions]);

  const start = useCallback(() => {
    setIndex(0);
    setRect(null);
    setActive(true);
  }, []);

  // pindah rute lalu ukur target
  useEffect(() => {
    if (!active || !step) return;
    let cancelled = false;
    const target = `#/${step.route}`;
    if (window.location.hash !== target) window.location.hash = target;

    const measure = () => {
      if (cancelled) return;
      if (!step.selector) { setRect(null); return; }
      const el = document.querySelector(step.selector);
      if (!el) { setRect(null); return; }
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      window.setTimeout(() => {
        if (cancelled) return;
        const r = el.getBoundingClientRect();
        setRect(r.width && r.height ? r : null);
      }, 220);
    };

    // tunggu animasi perpindahan halaman selesai dulu supaya sorotan tepat
    const t = window.setTimeout(measure, 400);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [active, index, step]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') stop();
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(STEPS.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    const remeasure = () => {
      if (!step?.selector) return;
      const el = document.querySelector(step.selector);
      if (el) setRect(el.getBoundingClientRect());
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', remeasure);
    window.addEventListener('scroll', remeasure, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', remeasure);
      window.removeEventListener('scroll', remeasure, true);
    };
  }, [active, step, stop]);

  useEffect(() => {
    if (!active) return;
    (cardRef.current?.querySelector('button[data-primary]') as HTMLButtonElement | null)?.focus();
  }, [active, index]);

  const api = useMemo<TourApi>(() => ({ start, stop, active, stepIndex: index }), [start, stop, active, index]);

  // posisi kartu: di bawah target kalau cukup, kalau tidak di atas, kalau tidak di tengah
  const cardStyle = useMemo(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(CARD_W, vw - 24);
    if (!rect) {
      return { width: w, left: (vw - w) / 2, top: Math.max(24, vh / 2 - 150) };
    }
    const below = rect.bottom + 14;
    const estH = 210;
    const top = below + estH < vh - 12 ? below : Math.max(12, rect.top - estH - 14);
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - w / 2), vw - w - 12);
    return { width: w, left, top };
  }, [rect, index]);

  function finishSetup() {
    // pengaman ganda: jangan pernah mengosongkan data yang bukan data contoh
    if (!isDemo) { stop(); return; }
    actions.startFresh();
    setActive(false);
    setConfirmWipe(false);
  }

  const finalTitle = isDemo ? 'Saatnya atur akunmu' : 'Panduan selesai';
  const finalBody = isDemo
    ? 'Tour selesai. Data contoh ini hanya untuk mencoba. Kami bisa mengosongkannya sekarang dan membuka langkah pengaturan akun milikmu sendiri.'
    : 'Semua bagian sudah kamu kenal. Akun dan catatanmu tetap seperti sekarang — panduan tidak mengubah data apa pun. Kamu bisa membuka panduan ini lagi kapan saja dari ikon bintang di kiri.';

  return (
    <TourContext.Provider value={api}>
      {children}
      {active && step && (
        <div className="tour-layer" role="dialog" aria-modal="true" aria-label="Panduan aplikasi">
          {rect ? (
            <div
              className="tour-hole"
              style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }}
            />
          ) : (
            <div className="tour-dim" />
          )}
          <div className="tour-card" style={cardStyle} ref={cardRef}>
            <div className="tour-progress">
              <span>Langkah {index + 1} dari {STEPS.length}</span>
              <button type="button" className="btn btn-quiet btn-sm" onClick={stop}>Lewati</button>
            </div>
            <h2>{step.final ? finalTitle : step.title}</h2>
            <p>{step.final ? finalBody : step.body}</p>

            {step.final ? (
              !isDemo ? (
                <div className="tour-actions">
                  <button type="button" className="btn btn-primary" data-primary onClick={stop}>
                    Selesai
                  </button>
                </div>
              ) : confirmWipe ? (
                <div className="stack-sm">
                  <p className="hint">
                    Akun, transaksi, dan catatan di data contoh akan dihapus dari perangkat ini, lalu kamu mengisi akunmu sendiri.
                  </p>
                  <div className="tour-actions">
                    <button type="button" className="btn btn-primary" data-primary onClick={finishSetup}>
                      Ya, kosongkan &amp; mulai
                    </button>
                    <button type="button" className="btn btn-quiet" onClick={() => setConfirmWipe(false)}>Batal</button>
                  </div>
                </div>
              ) : (
                <div className="tour-actions">
                  <button type="button" className="btn btn-primary" data-primary onClick={() => setConfirmWipe(true)}>
                    Atur akunku sekarang
                  </button>
                  <button type="button" className="btn btn-quiet" onClick={stop}>Nanti saja</button>
                </div>
              )
            ) : (
              <div className="tour-actions">
                <button
                  type="button"
                  className="btn btn-quiet"
                  disabled={index === 0}
                  onClick={() => setIndex((i) => Math.max(0, i - 1))}
                >
                  Kembali
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  data-primary
                  onClick={() => setIndex((i) => Math.min(STEPS.length - 1, i + 1))}
                >
                  {index === STEPS.length - 2 ? 'Selesai' : 'Lanjut'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </TourContext.Provider>
  );
}

/** Dipakai Shell: mulai otomatis sekali setelah memuat data contoh. */
export function useAutoTour() {
  const { db } = useApp();
  const { start, active } = useTour();
  const started = useRef(false);
  useEffect(() => {
    if (started.current || active) return;
    if (!db.settings.onboarded) return;
    if (!db.meta.demo) return;
    if (db.settings.tourDone) return;
    started.current = true;
    const t = window.setTimeout(() => start(), 900);
    return () => window.clearTimeout(t);
  }, [db.settings.onboarded, db.meta.demo, db.settings.tourDone, start, active]);
}
