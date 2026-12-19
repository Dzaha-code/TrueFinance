import { useEffect, useMemo, useState } from 'react';
import { Icon, useToast } from '../components/ui.tsx';
import { loadSyncConfig } from '../data/sync.ts';
import { formatDateID } from '../lib/date.ts';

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

async function resolveHub(): Promise<string> {
  const cfg = loadSyncConfig();
  if (cfg?.url) return cfg.url;
  const saved = localStorage.getItem(HUB_KEY);
  if (saved) return saved;
  try {
    const res = await fetch(`${location.origin}/health`, { signal: AbortSignal.timeout(2500) });
    if (res.ok) {
      const data = await res.json();
      if (data?.app === 'truefinace-hub') {
        localStorage.setItem(HUB_KEY, location.origin);
        return location.origin;
      }
    }
  } catch { /* bukan hub */ }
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

  async function load(force = false, hub?: string) {
    setLoading(true);
    setError('');
    const target = hub || base || await resolveHub();
    if (!target) {
      setNeedsHub(true);
      setLoading(false);
      return;
    }
    setNeedsHub(false);
    setBase(target);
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
              Berita diambil lewat hub di komputermu, supaya tidak ada kunci API yang perlu disimpan di HP dan
              tidak ada data yang dikirim ke pihak lain. Jalankan <code>npm run hub</code> di komputer, lalu isi alamatnya.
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
              <button className="btn btn-primary btn-sm" onClick={saveHub} disabled={!manual.trim()}>
                Sambungkan
              </button>
            </div>
          </div>
        ) : (
          <>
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
