// Pembaca berita ekonomi dari RSS publik — tanpa API key, tanpa layanan pihak ketiga
// selain situs medianya sendiri. Dipakai hub lewat GET /api/news.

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

function decodeEntities(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&hellip;/g, '…')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”');
}

function stripHtml(text) {
  return decodeEntities(
    String(text)
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function pick(block, tag) {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'));
  return match ? match[1] : '';
}

function parseDate(raw) {
  const text = stripHtml(raw);
  if (!text) return null;
  const time = Date.parse(text);
  if (Number.isNaN(time)) return null;
  return new Date(time).toISOString();
}

function parseFeed(xml, source) {
  const items = [...xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)].map((m) => m[0]);
  const out = [];
  for (const block of items) {
    const title = stripHtml(pick(block, 'title'));
    const url = stripHtml(pick(block, 'link') || pick(block, 'guid'));
    if (!title || !url) continue;
    const summary = stripHtml(pick(block, 'description') || pick(block, 'content:encoded')).slice(0, 240);
    const publishedAt = parseDate(pick(block, 'pubDate') || pick(block, 'dc:date'));
    out.push({
      id: `${source.id}:${url}`,
      title,
      url,
      summary,
      source: source.id,
      sourceName: source.name,
      tag: source.tag,
      publishedAt
    });
  }
  return out;
}

async function fetchSource(source) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'TrueFinace/0.6 (+aplikasi keuangan lokal)',
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.5'
      }
    });
    if (!res.ok) return { ...source, ok: false, count: 0, error: `HTTP ${res.status}`, items: [] };
    const xml = await res.text();
    const items = parseFeed(xml, source);
    return { ...source, ok: items.length > 0, count: items.length, error: items.length ? null : 'tidak ada item', items };
  } catch (err) {
    return { ...source, ok: false, count: 0, error: err?.name === 'AbortError' ? 'waktu habis' : 'gagal dihubungi', items: [] };
  } finally {
    clearTimeout(timer);
  }
}

function dedupe(items) {
  const seenUrl = new Set();
  const seenTitle = new Set();
  const out = [];
  for (const item of items) {
    const key = item.title.toLowerCase().replace(/[^a-z0-9 ]/g, '').slice(0, 80);
    if (seenUrl.has(item.url) || seenTitle.has(key)) continue;
    seenUrl.add(item.url);
    seenTitle.add(key);
    out.push(item);
  }
  return out;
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
    const items = dedupe(
      results
        .flatMap((r) => r.items)
        .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
    ).slice(0, MAX_ITEMS);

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
    const payload = await cache.inflight;
    return shape(payload, { limit, source });
  } finally {
    cache.inflight = null;
  }
}
