// Pembaca berita ekonomi dari RSS publik — tanpa API key, tanpa layanan pihak ketiga
// selain situs medianya sendiri. Parsing-nya memakai src/lib/rss.ts yang sama
// dengan yang dipakai halaman Berita saat berjalan tanpa hub.
import { dedupeItems, parseFeed } from '../src/lib/rss.ts';

export const SOURCES = [
  { id: 'cnbc', name: 'CNBC Indonesia', url: 'https://www.cnbcindonesia.com/market/rss', tag: 'Pasar' },
  { id: 'kontan', name: 'Kontan', url: 'https://investasi.kontan.co.id/rss', tag: 'Investasi' },
  { id: 'antara', name: 'Antara', url: 'https://www.antaranews.com/rss/ekonomi.xml', tag: 'Ekonomi' },
  { id: 'katadata', name: 'Katadata', url: 'https://katadata.co.id/rss', tag: 'Bisnis' },
  { id: 'tempo', name: 'Tempo', url: 'https://rss.tempo.co/bisnis', tag: 'Bisnis' }
];

const CACHE_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 9000;
const MAX_ITEMS = 120;

let cache = { at: 0, payload: null, inflight: null };

async function fetchSource(source) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'TrueFinace/0.7 (+aplikasi keuangan lokal)',
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.5'
      }
    });
    if (!res.ok) return { ...source, ok: false, count: 0, error: `HTTP ${res.status}`, items: [] };
    const xml = await res.text();
    const items = parseFeed(xml, source, 80);
    return { ...source, ok: items.length > 0, count: items.length, error: items.length ? null : 'tidak ada item', items };
  } catch (err) {
    return { ...source, ok: false, count: 0, error: err?.name === 'AbortError' ? 'waktu habis' : 'gagal dihubungi', items: [] };
  } finally {
    clearTimeout(timer);
  }
}

/** Terapkan filter & batas pada payload cache — dipakai jalur cache maupun segar. */
function shape(payload, { limit = 60, source = '', cached = false }) {
  const max = Math.max(1, Math.min(MAX_ITEMS, Number(limit) || 60));
  const items = source ? payload.items.filter((i) => i.source === source) : payload.items;
  return { ...payload, items: items.slice(0, max), cached };
}

export async function getNews({ force = false, limit = 60, source = '' } = {}) {
  const now = Date.now();
  if (!force && cache.payload && now - cache.at < CACHE_MS) {
    return shape(cache.payload, { limit, source, cached: true });
  }
  if (cache.inflight) return shape(await cache.inflight, { limit, source });

  cache.inflight = (async () => {
    const results = await Promise.all(SOURCES.map(fetchSource));
    const items = dedupeItems(results.flatMap((r) => r.items)).slice(0, MAX_ITEMS);

    const payload = {
      ok: true,
      updatedAt: new Date().toISOString(),
      items,
      sources: results.map((r) => ({ id: r.id, name: r.name, tag: r.tag, ok: r.ok, count: r.count, error: r.error }))
    };
    cache = { at: Date.now(), payload, inflight: null };
    return { ...payload, cached: false };
  })();

  try {
    return shape(await cache.inflight, { limit, source });
  } finally {
    cache.inflight = null;
  }
}
