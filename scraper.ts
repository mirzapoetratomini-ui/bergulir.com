import dns from 'node:dns/promises';
import net from 'node:net';
import { decodeHtmlEntities, htmlToSimpleText, simpleTextToCleanHtml } from './src/lib/articleFormat.ts';

export interface ScraperPreset {
  id: string;
  name: string;
  sourceName: string;
  topic: string;
  topicGroup: 'Nasional' | 'Dunia' | 'Teknologi' | 'Politik & Hukum' | 'Ekonomi';
  defaultCategorySlug: string;
  url: string;
}

export interface ScrapedFeedItem {
  title: string;
  link: string;
  excerpt: string;
  pubDate: string;
  imageUrl: string;
  sourceName: string;
  alreadyImported?: boolean;
}

export interface ScrapedArticleResult {
  title: string;
  excerpt: string;
  plainContent: string;
  htmlContent: string;
  featuredImage: string;
  author: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  wordCount: number;
  extractionNote?: string;
}

export const SCRAPER_PRESETS: ScraperPreset[] = [
  {
    id: 'antara-top',
    name: 'ANTARA — Top News',
    sourceName: 'ANTARA News',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://www.antaranews.com/rss/top-news.xml',
  },
  {
    id: 'antara-terkini',
    name: 'ANTARA — Terkini',
    sourceName: 'ANTARA News',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://www.antaranews.com/rss/terkini.xml',
  },
  {
    id: 'cnn-nasional',
    name: 'CNN Indonesia — Nasional',
    sourceName: 'CNN Indonesia',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://www.cnnindonesia.com/nasional/rss',
  },
  {
    id: 'republika-nasional',
    name: 'Republika — Nasional',
    sourceName: 'Republika',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://www.republika.co.id/rss/nasional',
  },
  {
    id: 'cnbc-news',
    name: 'CNBC Indonesia — News',
    sourceName: 'CNBC Indonesia',
    topic: 'Ekonomi & Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://www.cnbcindonesia.com/news/rss',
  },
  {
    id: 'tempo-nasional',
    name: 'Tempo — Nasional',
    sourceName: 'Tempo.co',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://rss.tempo.co/nasional',
  },
  {
    id: 'sindonews-nasional',
    name: 'Sindonews — Nasional',
    sourceName: 'Sindonews',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://nasional.sindonews.com/rss',
  },
  {
    id: 'okezone-nasional',
    name: 'Okezone — Nasional',
    sourceName: 'Okezone',
    topic: 'Nasional',
    topicGroup: 'Nasional',
    defaultCategorySlug: 'nasional',
    url: 'https://sindikasi.okezone.com/index.php/rss/1/RSS2.0',
  },
  {
    id: 'antara-dunia',
    name: 'ANTARA — Dunia',
    sourceName: 'ANTARA News',
    topic: 'Dunia',
    topicGroup: 'Dunia',
    defaultCategorySlug: 'dunia',
    url: 'https://www.antaranews.com/rss/dunia.xml',
  },
  {
    id: 'cnn-internasional',
    name: 'CNN Indonesia — Internasional',
    sourceName: 'CNN Indonesia',
    topic: 'Dunia',
    topicGroup: 'Dunia',
    defaultCategorySlug: 'dunia',
    url: 'https://www.cnnindonesia.com/internasional/rss',
  },
  {
    id: 'republika-internasional',
    name: 'Republika — Internasional',
    sourceName: 'Republika',
    topic: 'Dunia',
    topicGroup: 'Dunia',
    defaultCategorySlug: 'dunia',
    url: 'https://www.republika.co.id/rss/internasional',
  },
  {
    id: 'sindo-internasional',
    name: 'Sindonews — Internasional',
    sourceName: 'Sindonews',
    topic: 'Dunia',
    topicGroup: 'Dunia',
    defaultCategorySlug: 'dunia',
    url: 'https://international.sindonews.com/rss',
  },
  {
    id: 'antara-tekno',
    name: 'ANTARA — Tekno',
    sourceName: 'ANTARA News',
    topic: 'Teknologi',
    topicGroup: 'Teknologi',
    defaultCategorySlug: 'teknologi',
    url: 'https://www.antaranews.com/rss/tekno.xml',
  },
  {
    id: 'cnn-teknologi',
    name: 'CNN Indonesia — Teknologi',
    sourceName: 'CNN Indonesia',
    topic: 'Teknologi',
    topicGroup: 'Teknologi',
    defaultCategorySlug: 'teknologi',
    url: 'https://www.cnnindonesia.com/teknologi/rss',
  },
  {
    id: 'republika-tekno',
    name: 'Republika — Trendtek',
    sourceName: 'Republika',
    topic: 'Teknologi',
    topicGroup: 'Teknologi',
    defaultCategorySlug: 'teknologi',
    url: 'https://www.republika.co.id/rss/trendtek',
  },
  {
    id: 'cnbc-tech',
    name: 'CNBC Indonesia — Tech',
    sourceName: 'CNBC Indonesia',
    topic: 'Teknologi',
    topicGroup: 'Teknologi',
    defaultCategorySlug: 'teknologi',
    url: 'https://www.cnbcindonesia.com/tech/rss',
  },
  {
    id: 'sindo-tekno',
    name: 'Sindonews — Tekno',
    sourceName: 'Sindonews',
    topic: 'Teknologi',
    topicGroup: 'Teknologi',
    defaultCategorySlug: 'teknologi',
    url: 'https://tekno.sindonews.com/rss',
  },
  {
    id: 'okezone-tekno',
    name: 'Okezone — Techno',
    sourceName: 'Okezone',
    topic: 'Teknologi',
    topicGroup: 'Teknologi',
    defaultCategorySlug: 'teknologi',
    url: 'https://sindikasi.okezone.com/index.php/rss/16/RSS2.0',
  },
  {
    id: 'antara-politik',
    name: 'ANTARA — Politik',
    sourceName: 'ANTARA News',
    topic: 'Politik',
    topicGroup: 'Politik & Hukum',
    defaultCategorySlug: 'pemerintahan',
    url: 'https://www.antaranews.com/rss/politik.xml',
  },
  {
    id: 'antara-hukum',
    name: 'ANTARA — Hukum',
    sourceName: 'ANTARA News',
    topic: 'Hukum',
    topicGroup: 'Politik & Hukum',
    defaultCategorySlug: 'hukum-kriminal',
    url: 'https://www.antaranews.com/rss/hukum.xml',
  },
  {
    id: 'antara-ekonomi',
    name: 'ANTARA — Ekonomi',
    sourceName: 'ANTARA News',
    topic: 'Ekonomi',
    topicGroup: 'Ekonomi',
    defaultCategorySlug: 'ekonomi-wisata',
    url: 'https://www.antaranews.com/rss/ekonomi.xml',
  },
  {
    id: 'cnn-ekonomi',
    name: 'CNN Indonesia — Ekonomi',
    sourceName: 'CNN Indonesia',
    topic: 'Ekonomi',
    topicGroup: 'Ekonomi',
    defaultCategorySlug: 'ekonomi-wisata',
    url: 'https://www.cnnindonesia.com/ekonomi/rss',
  },
];

export const DEFAULT_AUTO_SCRAPER_PRESET_IDS: string[] = [
  'antara-top',
  'antara-dunia',
  'republika-internasional',
  'antara-tekno',
  'republika-tekno',
  'antara-politik',
  'antara-hukum',
  'cnbc-tech',
];

function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, '').toLowerCase();
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast/reserved
    return false;
  }
  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // unique local
    if (clean.startsWith('fe80') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) return true; // link-local
    if (clean.startsWith('::ffff:')) {
      const mapped = clean.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
      return true;
    }
    return false;
  }
  return true;
}

export function sanitizePublicHttpUrl(raw: unknown): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  try {
    const parsed = new URL(val);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return '';
    }
    if (net.isIP(host.replace(/^\[|\]$/g, ''))) {
      if (isPrivateOrReservedIp(host)) return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

async function assertPublicDestination(rawUrl: string): Promise<URL> {
  const safe = sanitizePublicHttpUrl(rawUrl);
  if (!safe) {
    throw new Error('URL tidak valid atau diarahkan ke alamat jaringan internal.');
  }
  const parsed = new URL(safe);
  const hostLiteral = parsed.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(hostLiteral)) {
    if (isPrivateOrReservedIp(hostLiteral)) {
      throw new Error('Alamat IP tujuan tidak diizinkan.');
    }
    return parsed;
  }
  let records: Array<{ address: string }>;
  try {
    records = await dns.lookup(parsed.hostname, { all: true, verbatim: true });
  } catch {
    throw new Error(`Domain ${parsed.hostname} tidak dapat dijangkau.`);
  }
  if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
    throw new Error('Domain tujuan mengarah ke alamat jaringan internal yang tidak diizinkan.');
  }
  return parsed;
}

async function readBodyWithLimit(res: Response, maxBytes: number): Promise<string> {
  const contentLength = Number(res.headers.get('content-length') || 0);
  if (contentLength > maxBytes) {
    throw new Error('Ukuran respons dari situs sumber melebihi batas aman.');
  }
  if (!res.body) {
    const txt = await res.text();
    if (Buffer.byteLength(txt, 'utf8') > maxBytes) {
      throw new Error('Ukuran respons dari situs sumber melebihi batas aman.');
    }
    return txt;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error('Ukuran respons dari situs sumber melebihi batas aman.');
      }
      chunks.push(value);
    }
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

async function safeFetchExternal(
  rawUrl: string,
  opts: { maxBytes: number; accept: string; timeoutMs?: number }
): Promise<{ body: string; contentType: string; finalUrl: string }> {
  let currentUrl = rawUrl;
  const maxRedirects = 3;

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const validated = await assertPublicDestination(currentUrl);
    const res = await fetch(validated.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 BergulirCurator/1.0',
        Accept: opts.accept,
        'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
      },
    });

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const location = res.headers.get('location');
      if (!location || hop === maxRedirects) {
        throw new Error('Terlalu banyak pengalihan URL dari situs sumber.');
      }
      currentUrl = new URL(location, validated.toString()).toString();
      continue;
    }

    if (!res.ok) {
      if (res.status === 403 || res.status === 401) {
        throw new Error(`Situs sumber menolak akses otomatis (HTTP ${res.status}). Anda masih bisa mengambil ringkasan RSS lalu melengkapi isi di editor.`);
      }
      throw new Error(`Situs sumber mengembalikan status HTTP ${res.status}.`);
    }

    const body = await readBodyWithLimit(res, opts.maxBytes);
    return {
      body,
      contentType: (res.headers.get('content-type') || '').toLowerCase(),
      finalUrl: validated.toString(),
    };
  }

  throw new Error('Gagal mengambil konten dari situs sumber.');
}

function extractXmlTag(block: string, tagName: string): string {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cdataRe = new RegExp(`<${escaped}(?:\\s[^>]*)?>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*<\\/${escaped}>`, 'i');
  const cdataMatch = block.match(cdataRe);
  if (cdataMatch) return cdataMatch[1].trim();
  const plainRe = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i');
  const plainMatch = block.match(plainRe);
  return plainMatch ? decodeHtmlEntities(plainMatch[1].trim()) : '';
}

function stripTagsPlain(html = ''): string {
  return decodeHtmlEntities(
    html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferSourceNameFromUrl(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\.|^rss\.|^news\.|^nasional\.|^sindikasi\./i, '');
    const preset = SCRAPER_PRESETS.find((p) => {
      try {
        return new URL(p.url).hostname.includes(host.split('.')[0]);
      } catch {
        return false;
      }
    });
    if (preset) return preset.sourceName;
    const base = host.split('.')[0] || host;
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return 'Media Nasional';
  }
}

export async function fetchRssFeed(
  feedUrl: string,
  limit = 20
): Promise<{ sourceName: string; feedTitle: string; feedUrl: string; items: ScrapedFeedItem[] }> {
  const safeLimit = Math.min(40, Math.max(1, Number(limit) || 20));
  const { body, finalUrl } = await safeFetchExternal(feedUrl, {
    maxBytes: 2_500_000,
    accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.2',
  });

  if (!/<(?:rss|feed|channel)\b/i.test(body)) {
    throw new Error('URL tersebut bukan feed RSS/Atom yang valid.');
  }

  const channelTitleRaw = extractXmlTag(body.split(/<(?:item|entry)\b/i)[0] || '', 'title');
  const feedTitle = stripTagsPlain(channelTitleRaw).slice(0, 120);
  const sourceName = inferSourceNameFromUrl(finalUrl);

  const itemBlocks = body.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  const entryBlocks = itemBlocks.length ? [] : body.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  const blocks = itemBlocks.length ? itemBlocks : entryBlocks;

  const items: ScrapedFeedItem[] = [];
  for (const block of blocks) {
    if (items.length >= safeLimit) break;

    const title = stripTagsPlain(extractXmlTag(block, 'title')).slice(0, 220);
    let rawLink = extractXmlTag(block, 'link');
    if (!rawLink) {
      const atomLink = block.match(/<link[^>]*href\s*=\s*["']([^"']+)["'][^>]*\/?>/i);
      if (atomLink) rawLink = decodeHtmlEntities(atomLink[1]);
    }
    const link = sanitizePublicHttpUrl(rawLink);
    if (!title || !link) continue;

    const rawDesc =
      extractXmlTag(block, 'description') ||
      extractXmlTag(block, 'summary') ||
      extractXmlTag(block, 'content:encoded') ||
      extractXmlTag(block, 'content');
    const excerpt = stripTagsPlain(rawDesc).slice(0, 280);

    let rawImage = '';
    const enclosure = block.match(/<enclosure[^>]*url\s*=\s*["']([^"']+)["'][^>]*>/i);
    if (enclosure) rawImage = decodeHtmlEntities(enclosure[1]);
    if (!rawImage) {
      const mediaContent = block.match(/<media:(?:content|thumbnail)[^>]*url\s*=\s*["']([^"']+)["'][^>]*>/i);
      if (mediaContent) rawImage = decodeHtmlEntities(mediaContent[1]);
    }
    if (!rawImage) {
      const imgInDesc = rawDesc.match(/<img[^>]*src\s*=\s*["']([^"']+)["']/i);
      if (imgInDesc) rawImage = decodeHtmlEntities(imgInDesc[1]);
    }
    const imageUrl = sanitizePublicHttpUrl(rawImage);

    const rawDate =
      extractXmlTag(block, 'pubDate') ||
      extractXmlTag(block, 'published') ||
      extractXmlTag(block, 'updated') ||
      extractXmlTag(block, 'dc:date');
    const parsedDate = rawDate ? new Date(rawDate) : null;
    const pubDate =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString()
        : new Date().toISOString();

    items.push({
      title,
      link,
      excerpt,
      pubDate,
      imageUrl,
      sourceName,
    });
  }

  return {
    sourceName,
    feedTitle: feedTitle || sourceName,
    feedUrl: finalUrl,
    items,
  };
}

function extractMetaContent(html: string, attrValue: string): string {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(`<meta[^>]+(?:property|name)\\s*=\\s*["']${escaped}["'][^>]+content\\s*=\\s*["']([^"']*)["'][^>]*>`, 'i');
  const m1 = html.match(re1);
  if (m1) return decodeHtmlEntities(m1[1]).trim();
  const re2 = new RegExp(`<meta[^>]+content\\s*=\\s*["']([^"']*)["'][^>]+(?:property|name)\\s*=\\s*["']${escaped}["'][^>]*>`, 'i');
  const m2 = html.match(re2);
  if (m2) return decodeHtmlEntities(m2[1]).trim();
  return '';
}

function extractBalancedElementByClass(html: string, classRegex: RegExp): string {
  const openTagRe = /<div\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = openTagRe.exec(html)) !== null) {
    const tag = match[0];
    if (!classRegex.test(tag)) continue;

    const startIdx = match.index + tag.length;
    let depth = 1;
    const tagRe = /<\/?div\b[^>]*>/gi;
    tagRe.lastIndex = startIdx;
    let innerMatch: RegExpExecArray | null;
    while ((innerMatch = tagRe.exec(html)) !== null) {
      const isClose = innerMatch[0].startsWith('</');
      const isSelfClose = innerMatch[0].endsWith('/>');
      if (!isSelfClose) {
        depth += isClose ? -1 : 1;
      }
      if (depth === 0) {
        return html.slice(startIdx, innerMatch.index);
      }
    }
  }
  return '';
}

function extractJsonLdArticle(html: string): {
  headline?: string;
  description?: string;
  articleBody?: string;
  author?: string;
  datePublished?: string;
  image?: string;
} {
  const scripts = html.match(/<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  const result: {
    headline?: string;
    description?: string;
    articleBody?: string;
    author?: string;
    datePublished?: string;
    image?: string;
  } = {};

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const obj = node as Record<string, unknown>;
    if (Array.isArray(obj['@graph'])) walk(obj['@graph']);
    const typeVal = String(obj['@type'] || '');
    if (/NewsArticle|Article|ReportageNewsArticle/i.test(typeVal)) {
      if (!result.headline && typeof obj.headline === 'string') result.headline = decodeHtmlEntities(obj.headline).trim();
      if (!result.description && typeof obj.description === 'string') result.description = decodeHtmlEntities(obj.description).trim();
      if (!result.articleBody && typeof obj.articleBody === 'string') result.articleBody = decodeHtmlEntities(obj.articleBody).trim();
      if (!result.datePublished && typeof obj.datePublished === 'string') result.datePublished = obj.datePublished;
      if (!result.author) {
        const auth = obj.author;
        if (typeof auth === 'string') result.author = auth.trim();
        else if (Array.isArray(auth) && auth[0] && typeof (auth[0] as Record<string, unknown>).name === 'string') {
          result.author = String((auth[0] as Record<string, unknown>).name).trim();
        } else if (auth && typeof auth === 'object' && typeof (auth as Record<string, unknown>).name === 'string') {
          result.author = String((auth as Record<string, unknown>).name).trim();
        }
      }
      if (!result.image) {
        const img = obj.image;
        if (typeof img === 'string') result.image = img;
        else if (Array.isArray(img) && typeof img[0] === 'string') result.image = img[0];
        else if (img && typeof img === 'object' && typeof (img as Record<string, unknown>).url === 'string') {
          result.image = String((img as Record<string, unknown>).url);
        }
      }
    }
  };

  for (const script of scripts) {
    const inner = script.replace(/^<script[^>]*>/i, '').replace(/<\/script>$/i, '').trim();
    if (!inner) continue;
    try {
      walk(JSON.parse(inner));
    } catch {
      // ignore malformed JSON-LD blocks
    }
  }
  return result;
}

const NOISE_LINE_RE =
  /^(?:ADVERTISEMENT|SCROLL\s+TO\s+CONTINUE(?:\s+WITH\s+CONTENT)?|SCROLL\s+TO\s+RESUME\s+CONTENT|BACA\s+JUGA\s*:?|Simak\s+(?:Juga\s+)?Video|Lihat\s+Juga\s*:?|Pewarta\s*:|Editor\s*:|Dilarang\s+keras\s+mengambil\s+konten|COPYRIGHT\s+©|Foto\s*:|Sumber\s*:?\s*$|\([a-z0-9/]{2,12}\)$)/i;

function cleanScrapedParagraphs(containerHtml: string): string {
  const stripped = containerHtml
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<form\b[^>]*>[\s\S]*?<\/form>/gi, '')
    .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, '')
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, '')
    .replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi, '')
    .replace(/<div[^>]*class\s*=\s*["'][^"']*(?:baca-juga|related|lihat-juga|share|ads|advertisement|banner|tag|copyright|social|embed|video-embed|pic-caption)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, '');

  const rawBlocks = stripped.match(/<(?:p|h2|h3|blockquote|ul|ol)\b[^>]*>[\s\S]*?<\/(?:p|h2|h3|blockquote|ul|ol)>/gi) || [];
  const kept: string[] = [];

  for (const blk of rawBlocks) {
    const plain = stripTagsPlain(blk);
    if (!plain || plain.length < 18) continue;
    if (NOISE_LINE_RE.test(plain)) continue;
    if (/^baca\s+juga\b/i.test(plain) && plain.length < 140) continue;
    if (/^\[Gambas:/i.test(plain)) continue;
    kept.push(blk);
  }

  return htmlToSimpleText(kept.join('\n\n'));
}

export async function scrapeArticleUrl(
  rawUrl: string,
  fallback?: { sourceName?: string; title?: string; excerpt?: string; imageUrl?: string; pubDate?: string }
): Promise<ScrapedArticleResult> {
  const { body: html, finalUrl } = await safeFetchExternal(rawUrl, {
    maxBytes: 3_500_000,
    accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.2',
  });

  const ld = extractJsonLdArticle(html);

  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = (
    extractMetaContent(html, 'og:title') ||
    ld.headline ||
    (h1Match ? stripTagsPlain(h1Match[1]) : '') ||
    extractMetaContent(html, 'twitter:title') ||
    (titleTagMatch ? stripTagsPlain(titleTagMatch[1]).split('|')[0].split(' - ')[0].trim() : '') ||
    fallback?.title ||
    ''
  )
    .replace(/\s+/g, ' ')
    .replace(/\s*\|\s*(?:Republika\s*Online|ANTARA\s*News|CNN\s*Indonesia|CNBC\s*Indonesia|Tempo\.co|SINDOnews(?:\.com)?|Okezone(?:\.com)?|Kompas\.com|Detik\.com|Tribunnews\.com)\s*$/i, '')
    .replace(/\s*[-–—]\s*(?:ANTARA\s*News|CNN\s*Indonesia|CNBC\s*Indonesia|Republika\s*Online|Tempo\.co)\s*$/i, '')
    .trim();
  const title = rawTitle.slice(0, 220);

  const excerpt = (
    extractMetaContent(html, 'og:description') ||
    extractMetaContent(html, 'description') ||
    ld.description ||
    fallback?.excerpt ||
    ''
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 280);

  const rawImage =
    extractMetaContent(html, 'og:image') ||
    ld.image ||
    extractMetaContent(html, 'twitter:image') ||
    fallback?.imageUrl ||
    '';
  const featuredImage = sanitizePublicHttpUrl(rawImage);

  const author = (
    ld.author ||
    extractMetaContent(html, 'author') ||
    extractMetaContent(html, 'article:author') ||
    'Tim Redaksi'
  ).slice(0, 80);

  const sourceName = (
    fallback?.sourceName ||
    extractMetaContent(html, 'og:site_name') ||
    inferSourceNameFromUrl(finalUrl)
  ).slice(0, 80);

  const rawPublished =
    extractMetaContent(html, 'article:published_time') ||
    ld.datePublished ||
    fallback?.pubDate ||
    '';
  const parsedPub = rawPublished ? new Date(rawPublished) : null;
  const publishedAt =
    parsedPub && !Number.isNaN(parsedPub.getTime())
      ? parsedPub.toISOString()
      : new Date().toISOString();

  // Try well-known Indonesian news content containers first
  const candidates: string[] = [
    extractBalancedElementByClass(html, /class\s*=\s*["'][^"']*(?:wrap__article-detail-content|post-content)[^"']*["']/i),
    extractBalancedElementByClass(html, /class\s*=\s*["'][^"']*detail-text[^"']*["']/i),
    extractBalancedElementByClass(html, /class\s*=\s*["'][^"']*article-content[^"']*["']/i),
    extractBalancedElementByClass(html, /class\s*=\s*["'][^"']*read__content[^"']*["']/i),
    extractBalancedElementByClass(html, /class\s*=\s*["'][^"']*(?:detail_text|content_detail|entry-content|news-content|detail__body-text)[^"']*["']/i),
    extractBalancedElementByClass(html, /itemprop\s*=\s*["']articleBody["']/i),
    (html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] || ''),
  ];

  let plainContent = '';
  let extractionNote = '';

  for (const candidate of candidates) {
    if (!candidate) continue;
    const cleaned = cleanScrapedParagraphs(candidate);
    if (cleaned.split(/\s+/).filter(Boolean).length >= 35) {
      plainContent = cleaned;
      break;
    }
  }

  if (!plainContent && ld.articleBody) {
    plainContent = htmlToSimpleText(ld.articleBody);
  }

  if (!plainContent) {
    plainContent = excerpt;
    extractionNote =
      'Isi penuh artikel tidak dapat diekstrak otomatis dari halaman sumber (kemungkinan berupa galeri foto/video atau halaman diproteksi). Ringkasan telah diambil untuk Anda lengkapi di editor.';
  }

  const htmlContent = simpleTextToCleanHtml(plainContent);
  const wordCount = stripTagsPlain(htmlContent).split(/\s+/).filter(Boolean).length;

  return {
    title: title || 'Berita Nasional',
    excerpt: excerpt || stripTagsPlain(htmlContent).slice(0, 200),
    plainContent,
    htmlContent,
    featuredImage,
    author,
    sourceName,
    sourceUrl: finalUrl,
    publishedAt,
    wordCount,
    extractionNote,
  };
}
