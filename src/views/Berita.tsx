import { useEffect, useMemo, useState } from 'react';
import { Icon, useToast } from '../components/ui.tsx';
import { loadSyncConfig } from '../data/sync.ts';
import { formatDateID } from '../lib/date.ts';
import { dedupeItems, parseFeed } from '../lib/rss.ts';

interface NewsItem {
  id: string;
  title: string;
  url: string;
  summary: string;
  source: string;
  sourceName: string;
  tag: string;
  publishedAt: string | null;
}

interface SourceInfo {
  id: string;
  name: string;
  tag: string;
  ok?: boolean;
  count?: number;
  error?: string | null;
}

const HUB_KEY = 'truefinace.hub';

function timeAgo(iso: string | null): string {
  if (!iso) return 'tanpa tanggal';
  const diff = Date.now() - Date.parse(iso);
  if (Number.isNaN(diff)) return 'tanpa tanggal';
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return formatDateID(new Date(iso));
}

async function probeHub(url: string): Promise<string> {
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(1600) });
    if (!res.ok) return '';
    const data = await res.json();
    return data?.app === 'truefinace-hub' ? url.replace(/\/+$/, '') : '';
  } catch {
    return '';
  }
}

/**
 * Cari hub tanpa menyuruh pengguna mengisi apa pun:
 * konfigurasi sinkronisasi → alamat tersimpan → origin sendiri → host yang sama
 * di port 5277 → localhost:5277. Port 5277 adalah tempat `npm run hub` biasanya jalan,
 * dan server preview biasanya 5274, jadi origin sendiri saja tidak cukup.
 */
async function resolveHub(): Promise<string> {
  const cfg = loadSyncConfig();
  if (cfg?.url) return cfg.url;

  const saved = localStorage.getItem(HUB_KEY);
  if (saved && await probeHub(saved)) return saved;

  const host = location.hostname || 'localhost';
  const candidates = [
    location.origin,
    `http://${host}:5277`,
    'http://localhost:5277',
    `http://${host}:5390`
  ].filter((value, index, all) => all.indexOf(value) === index);

  for (const candidate of candidates) {
    const found = await probeHub(candidate);
    if (found) {
      localStorage.setItem(HUB_KEY, found);
      return found;
    }
  }
  return '';
}

export function Berita() {
  const toast = useToast();
  const [base, setBase] = useState('');
  const [items, setItems] = useState<NewsItem[]>([]);
  const [sources, setSources] = useState<SourceInfo[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [limit, setLimit] = useState(25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [manual, setManual] = useState('');
  const [needsHub, setNeedsHub] = useState(false);
  const [mode, setMode] = useState<'hub' | 'langsung' | ''>('');

  /** Tanpa hub: hanya Antara yang mengizinkan browser mengambil RSS-nya langsung. */
  async function loadDirect() {
    const source = { id: 'antara', name: 'Antara', tag: 'Ekonomi', url: 'https://www.antaranews.com/rss/ekonomi.xml' };
    try {
      const res = await fetch(source.url, { signal: AbortSignal.timeout(12000) });
      if (!res.ok) throw new Error(String(res.status));
      const xml = await res.text();
      const parsed = dedupeItems(parseFeed(xml, source, 60));
      if (!parsed.length) throw new Error('kosong');
      setItems(parsed);
      setSources([{ ...source, ok: true, count: parsed.length, error: null }]);
      setUpdatedAt(new Date().toISOString());
      setMode('langsung');
      setNeedsHub(false);
      return true;
    } catch {
      return false;
    }
  }

  async function load(force = false, hub?: string) {
    setLoading(true);
    setError('');
    const target = hub || base || await resolveHub();
    if (!target) {
      const ok = await loadDirect();
      if (!ok) setNeedsHub(true);
      setLoading(false);
      return;
    }
    setNeedsHub(false);
    setBase(target);
    setMode('hub');
    try {
      const res = await fetch(`${target}/api/news?limit=120${force ? '&paksa=1' : ''}`, {
        signal: AbortSignal.timeout(20000)
      });
      if (!res.ok) throw new Error(`Hub membalas ${res.status}.`);
      const data = await res.json();
      setItems(data.items ?? []);
      setSources(data.sources ?? []);
      setUpdatedAt(data.updatedAt ?? null);
      if (!data.items?.length) setError('Tidak ada berita yang bisa dibaca. Coba muat ulang.');
    } catch (err) {
      setError(
        (err as Error)?.name === 'TimeoutError'
          ? 'Hub terlalu lama membalas. Coba lagi.'
          : 'Tidak bisa mengambil berita. Pastikan hub menyala (npm run hub).'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const pool = useMemo(() => (filter ? items.filter((i) => i.source === filter) : items), [items, filter]);
  const shown = useMemo(() => pool.slice(0, limit), [pool, limit]);

  const alive = sources.filter((s) => s.ok);

  function saveHub() {
    const value = manual.trim().replace(/\/+$/, '');
    if (!value) return;
    const url = /^https?:\/\//i.test(value) ? value : `http://${value}`;
    localStorage.setItem(HUB_KEY, url);
    setManual('');
    setBase(url);
    void load(false, url);
    toast.show('Alamat hub disimpan');
  }

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head">
          <span className="card-title">Ekonomi &amp; keuangan</span>
          <span className="right">
            {updatedAt ? `diperbarui ${timeAgo(updatedAt)}` : 'belum dimuat'}
          </span>
          <button className="btn btn-quiet btn-sm" onClick={() => void load(true)} disabled={loading}>
            <Icon name="refresh" size={14} /> {loading ? 'Memuat…' : 'Muat ulang'}
          </button>
        </div>

        {needsHub ? (
          <div className="news-setup">
            <p className="hint">
              Berita tidak bisa diambil langsung oleh browser: hanya Antara yang mengizinkan, dan itu pun
              sedang gagal. Situs lain memblokir permintaan lintas-origin, jadi hub di komputermu yang mengambilnya.
            </p>
            <div className="row-wrap">
              <button className="btn btn-primary btn-sm" onClick={() => void load(true)} disabled={loading}>
                <Icon name="refresh" size={15} /> Cari hub lagi
              </button>
              <button className="btn btn-quiet btn-sm" onClick={() => location.reload()}>Muat ulang halaman</button>
            </div>
            <p className="hint">
              Jalankan <code>npm run hub</code> di komputer (satu terminal, biarkan menyala), lalu klik cari hub lagi.
              Kalau hub ada di komputer lain, isi alamatnya:
            </p>
            <div className="row-wrap">
              <input
                className="input"
                style={{ maxWidth: 320 }}
                placeholder="http://192.168.1.10:5277"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                aria-label="Alamat hub"
              />
              <button className="btn btn-ghost btn-sm" onClick={saveHub} disabled={!manual.trim()}>
                Sambungkan
              </button>
            </div>
          </div>
        ) : (
          <>
            {mode === 'langsung' && (
              <p className="news-mode">
                Tanpa hub, hanya <b>Antara</b> yang bisa dibaca langsung — media lain memblokir browser.
                Jalankan <code>npm run hub</code> untuk lima sumber sekaligus.
              </p>
            )}

            <div className="row-wrap news-filters">
              <button
                className="chip"
                aria-pressed={filter === ''}
                onClick={() => { setFilter(''); setLimit(25); }}
              >
                Semua
              </button>
              {sources.map((s) => (
                <button
                  key={s.id}
                  className="chip"
                  aria-pressed={filter === s.id}
                  disabled={!s.ok}
                  title={s.ok ? `${s.count} berita` : s.error ?? 'tidak tersedia'}
                  onClick={() => { setFilter(s.id); setLimit(25); }}
                >
                  {s.name}
                  {s.ok ? <span className="news-count">{s.count}</span> : <span className="news-off">off</span>}
                </button>
              ))}
            </div>

            {error && <p className="error-text" style={{ marginTop: 10 }}>{error}</p>}

            <div className="news-list">
              {loading && items.length === 0 && Array.from({ length: 4 }).map((_, i) => (
                <div className="news-item is-skeleton" key={i}>
                  <div className="sk sk-line" />
                  <div className="sk sk-line short" />
                </div>
              ))}

              {!loading && shown.length === 0 && !error && (
                <p className="hint">Belum ada berita dari sumber ini.</p>
              )}

              {shown.map((item) => (
                <article className="news-item" key={item.id}>
                  <div className="news-meta">
                    <span className="news-source">{item.sourceName}</span>
                    <span className="news-tag">{item.tag}</span>
                    <span className="news-time">{timeAgo(item.publishedAt)}</span>
                  </div>
                  <h3 className="news-title">
                    <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>
                  </h3>
                  {item.summary && <p className="news-summary">{item.summary}</p>}
                </article>
              ))}

              {pool.length > shown.length && (
                <button
                  className="btn btn-quiet btn-sm news-more"
                  onClick={() => setLimit((n) => n + 25)}
                >
                  Muat {Math.min(25, pool.length - shown.length)} berita lagi
                </button>
              )}
            </div>
          </>
        )}
      </section>

      <p className="hint">
        Sumber: {alive.length ? alive.map((s) => s.name).join(', ') : 'CNBC Indonesia, Kontan, Antara, Katadata, Tempo'} —
        diambil dari RSS publik masing-masing media. Ini ringkasan berita, bukan nasihat investasi.
      </p>
    </div>
  );
}
