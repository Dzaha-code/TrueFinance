// Pembaca berita ekonomi dari RSS publik — tanpa API key, tanpa layanan pihak ketiga
// selain situs medianya sendiri. Parsing-nya memakai src/lib/rss.ts yang sama
// dengan yang dipakai halaman Berita saat berjalan tanpa hub.
import { dedupeItems, parseFeed } from '../src/lib/rss.ts';

/**
 * Setiap sumber punya cakupan (lokal/internasional) dan bahasa (id/en) supaya
 * halaman Berita bisa disaring dua tingkat. Semua RSS publik, tanpa API key.
 * Sumber yang mati (Jakarta Post 404, Jakarta Globe 410, Antara English tanpa
 * feed, Bisnis.com 403) sengaja tidak dimasukkan — lihat docs/NEWS.md.
 */
export const SOURCES = [
  // bahasa Indonesia · berita dalam negeri
  { id: 'cnbc', name: 'CNBC Indonesia', url: 'https://www.cnbcindonesia.com/market/rss', tag: 'Pasar', scope: 'lokal', lang: 'id' },
  { id: 'kontan', name: 'Kontan', url: 'https://investasi.kontan.co.id/rss', tag: 'Investasi', scope: 'lokal', lang: 'id' },
  { id: 'antara', name: 'Antara', url: 'https://www.antaranews.com/rss/ekonomi.xml', tag: 'Ekonomi', scope: 'lokal', lang: 'id' },
  { id: 'katadata', name: 'Katadata', url: 'https://katadata.co.id/rss', tag: 'Bisnis', scope: 'lokal', lang: 'id' },
  { id: 'tempo', name: 'Tempo', url: 'https://rss.tempo.co/bisnis', tag: 'Bisnis', scope: 'lokal', lang: 'id' },
  // bahasa Indonesia · berita dunia
  { id: 'antara-dunia', name: 'Antara Dunia', url: 'https://www.antaranews.com/rss/dunia.xml', tag: 'Dunia', scope: 'internasional', lang: 'id' },
  { id: 'kontan-global', name: 'Kontan Global', url: 'https://internasional.kontan.co.id/rss', tag: 'Dunia', scope: 'internasional', lang: 'id' },
  // English · world business
  { id: 'bbc', name: 'BBC Business', url: 'https://feeds.bbci.co.uk/news/business/rss.xml', tag: 'Business', scope: 'internasional', lang: 'en' },
  { id: 'guardian', name: 'The Guardian', url: 'https://www.theguardian.com/uk/business/rss', tag: 'Business', scope: 'internasional', lang: 'en' },
  { id: 'cnbc-world', name: 'CNBC World', url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html', tag: 'Markets', scope: 'internasional', lang: 'en' },
  { id: 'nyt', name: 'NYT Business', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml', tag: 'Business', scope: 'internasional', lang: 'en' },
  { id: 'marketwatch', name: 'MarketWatch', url: 'https://feeds.content.dowjones.io/public/rss/mw_topstories', tag: 'Markets', scope: 'internasional', lang: 'en' }
];

const CACHE_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 9000;
const MAX_ITEMS = 400;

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
      sources: results.map((r) => ({ id: r.id, name: r.name, tag: r.tag, scope: r.scope, lang: r.lang, ok: r.ok, count: r.count, error: r.error }))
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
