/**
 * Pembaca RSS/Atom sederhana — dipakai hub (Node) dan halaman Berita (browser),
 * supaya keduanya menghasilkan bentuk item yang sama.
 */

/** Cakupan berita: dalam negeri atau mancanegara. */
export type NewsScope = 'lokal' | 'internasional';
/** Bahasa artikel: Indonesia atau Inggris. */
export type NewsLang = 'id' | 'en';

export interface RssSource {
  id: string;
  name: string;
  tag: string;
  url: string;
  scope?: NewsScope;
  lang?: NewsLang;
}

export interface RssItem {
  id: string;
  title: string;
  url: string;
  summary: string;
  source: string;
  sourceName: string;
  tag: string;
  scope: NewsScope;
  lang: NewsLang;
  publishedAt: string | null;
}

export function decodeEntities(text: string): string {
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

export function stripHtml(text: string): string {
  // Entitas di-decode LEBIH DULU: beberapa umpan (mis. The Guardian) mengirim HTML
  // yang di-escape, sehingga <p>…</p> baru muncul setelah &lt;p&gt; di-decode.
  // Kalau urutannya dibalik, tag mentah itu lolos ke ringkasan berita.
  const decoded = decodeEntities(
    decodeEntities(String(text).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))
  );
  return decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pick(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'));
  return match ? match[1] : '';
}

function parseDate(raw: string): string | null {
  const text = stripHtml(raw);
  if (!text) return null;
  const time = Date.parse(text);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

export function parseFeed(xml: string, source: RssSource, max = 60): RssItem[] {
  const blocks = [
    ...xml.matchAll(/<item\b[\s\S]*?<\/item>/gi),
    ...xml.matchAll(/<entry\b[\s\S]*?<\/entry>/gi)
  ].map((m) => m[0]);

  const out: RssItem[] = [];
  for (const block of blocks) {
    const title = stripHtml(pick(block, 'title'));
    const linkTag = pick(block, 'link');
    const href = /href="([^"]+)"/i.exec(linkTag)?.[1] ?? '';
    const url = stripHtml(href || linkTag || pick(block, 'guid'));
    if (!title || !url) continue;

    out.push({
      id: `${source.id}:${url}`,
      title,
      url,
      summary: stripHtml(pick(block, 'description') || pick(block, 'summary') || pick(block, 'content:encoded')).slice(0, 240),
      source: source.id,
      sourceName: source.name,
      tag: source.tag,
      scope: source.scope ?? 'lokal',
      lang: source.lang ?? 'id',
      publishedAt: parseDate(pick(block, 'pubDate') || pick(block, 'published') || pick(block, 'updated') || pick(block, 'dc:date'))
    });
    if (out.length >= max) break;
  }
  return out;
}

/** Buang duplikat berdasarkan URL & judul yang dinormalkan, lalu urutkan terbaru dulu. */
export function dedupeItems(items: RssItem[]): RssItem[] {
  const seenUrl = new Set<string>();
  const seenTitle = new Set<string>();
  const out: RssItem[] = [];
  for (const item of items) {
    const key = item.title.toLowerCase().replace(/[^a-z0-9 ]/g, '').slice(0, 80);
    if (seenUrl.has(item.url) || seenTitle.has(key)) continue;
    seenUrl.add(item.url);
    seenTitle.add(key);
    out.push(item);
  }
  return out.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
}
