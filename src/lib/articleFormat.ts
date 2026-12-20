const SAFE_LINK_PROTOCOLS = new Set(['http:', 'https:']);
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export function isInternalBergulirUrl(rawUrl = ''): boolean {
  const value = rawUrl.trim();
  if (!value) return false;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      const host = parsed.hostname.toLowerCase();
      if (host === 'bergulir.com' || host === 'www.bergulir.com' || host.endsWith('.bergulir.com')) {
        return true;
      }
      if (typeof window !== 'undefined' && host === window.location.hostname.toLowerCase()) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

export function decodeHtmlEntities(str = ''): string {
  return String(str)
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/&hellip;/gi, '…')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&lsquo;/gi, '‘')
    .replace(/&rsquo;/gi, '’')
    .replace(/&ldquo;/gi, '“')
    .replace(/&rdquo;/gi, '”')
    .replace(/&prime;/gi, '′')
    .replace(/&Prime;/gi, '″');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeSafeUrl(raw: string, allowDataImage = false): string {
  const val = raw.trim();
  if (!val) return '';
  if (allowDataImage && SAFE_DATA_IMAGE_RE.test(val)) return val;
  if (val.startsWith('#') || (val.startsWith('/') && !val.startsWith('//'))) return val;
  try {
    const parsed = new URL(val);
    if (SAFE_LINK_PROTOCOLS.has(parsed.protocol)) return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

export function looksLikeRawHtml(input = ''): boolean {
  return (
    /<\/?(?:p|br|div|span|h[1-6]|ul|ol|li|strong|b|em|i|u|blockquote|figure|figcaption|img|a|hr|table|tr|td|th)\b[^>]*>/i.test(
      input
    ) || /&#\d+;|&#x[0-9a-f]+;|&(?:nbsp|ldquo|rdquo|lsquo|rsquo|ndash|mdash|hellip|amp|quot);/i.test(input)
  );
}

/**
 * Converts HTML article content (including WordPress exports with <p>, <br />,
 * &#8220;, &#8221;, etc.) into clean, human-readable plain writing format
 * suitable for a simple editor textarea.
 */
export function htmlToSimpleText(raw = ''): string {
  let text = String(raw || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Remove unsafe blocks completely
  text = text
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '');

  // Convert Baca Juga blockquotes into clean readable line
  text = text.replace(
    /<blockquote[^>]*class\s*=\s*["'][^"']*baca-juga[^"']*["'][^>]*>\s*(?:<p[^>]*>)?\s*(?:<strong>)?\s*Baca\s+Juga\s*:?\s*(?:<\/strong>)?\s*<a[^>]*href\s*=\s*["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>\s*(?:<\/p>)?\s*<\/blockquote>/gi,
    (_m, href, label) => {
      const cleanLabel = decodeHtmlEntities(label.replace(/<[^>]*>/g, '')).trim();
      const safeHref = sanitizeSafeUrl(decodeHtmlEntities(href)) || '#';
      return `\n\n[Baca Juga: ${cleanLabel}](${safeHref})\n\n`;
    }
  );

  // Convert <figure> with <img> and optional <figcaption>
  text = text.replace(
    /<figure[^>]*>[\s\S]*?<img[^>]*src\s*=\s*["']([^"']*)["'][^>]*(?:alt\s*=\s*["']([^"']*)["'])?[^>]*\/?>[\s\S]*?(?:<figcaption[^>]*>([\s\S]*?)<\/figcaption>)?[\s\S]*?<\/figure>/gi,
    (_m, src, alt, caption) => {
      const cleanSrc = decodeHtmlEntities(src).trim();
      const cleanCap = decodeHtmlEntities((caption || alt || '').replace(/<[^>]*>/g, '')).trim();
      return `\n\n[Foto: ${cleanCap}](${cleanSrc})\n\n`;
    }
  );

  // Convert standalone <img>
  text = text.replace(/<img[^>]*>/gi, (tag) => {
    const srcMatch = tag.match(/src\s*=\s*["']([^"']*)["']/i);
    if (!srcMatch) return '';
    const altMatch = tag.match(/alt\s*=\s*["']([^"']*)["']/i);
    const cleanCap = decodeHtmlEntities(altMatch?.[1] || '').trim();
    const cleanSrc = decodeHtmlEntities(srcMatch[1]).trim();
    return `\n\n[Foto: ${cleanCap}](${cleanSrc})\n\n`;
  });

  // Convert headings
  text = text.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_m, inner) => `\n\n## ${inner.trim()}\n\n`);
  text = text.replace(/<h[3-6][^>]*>([\s\S]*?)<\/h[3-6]>/gi, (_m, inner) => `\n\n### ${inner.trim()}\n\n`);

  // Convert horizontal rules
  text = text.replace(/<hr\s*\/?>/gi, '\n\n---\n\n');

  // Convert ordered lists
  text = text.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_m, inner) => {
    let idx = 1;
    const lines = inner
      .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_lm: string, item: string) => {
        const cleanItem = item.replace(/<br\s*\/?>/gi, ' ').replace(/\s*\n\s*/g, ' ').trim();
        return `${idx++}. ${cleanItem}\n`;
      })
      .trim();
    return `\n\n${lines}\n\n`;
  });

  // Convert unordered lists
  text = text.replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, (_m, inner) => {
    const lines = inner
      .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_lm: string, item: string) => {
        const cleanItem = item.replace(/<br\s*\/?>/gi, ' ').replace(/\s*\n\s*/g, ' ').trim();
        return `- ${cleanItem}\n`;
      })
      .trim();
    return `\n\n${lines}\n\n`;
  });

  // Convert blockquotes
  text = text.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, inner) => {
    const cleaned = inner
      .replace(/<\/?p[^>]*>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .split('\n')
      .map((l: string) => l.trim())
      .filter(Boolean)
      .map((l: string) => `> ${l}`)
      .join('\n');
    return `\n\n${cleaned}\n\n`;
  });

  // Convert anchor tags
  text = text.replace(/<a[^>]*href\s*=\s*["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, (_m, href, label) => {
    const cleanHref = decodeHtmlEntities(href).trim();
    const cleanLabel = label.replace(/<[^>]*>/g, '').trim();
    if (!cleanLabel) return '';
    if (!cleanHref || cleanHref === '#') return cleanLabel;
    return `[${cleanLabel}](${cleanHref})`;
  });

  // Convert inline bold & italic (strip noisy underline/span)
  text = text.replace(/<(?:strong|b)(?:\s[^>]*)?>([\s\S]*?)<\/(?:strong|b)>/gi, (_m, inner) => {
    const trimmed = inner.trim();
    return trimmed ? `**${trimmed}**` : '';
  });
  text = text.replace(/<(?:em|i)(?:\s[^>]*)?>([\s\S]*?)<\/(?:em|i)>/gi, (_m, inner) => {
    const trimmed = inner.trim();
    return trimmed ? `*${trimmed}*` : '';
  });

  // Convert line breaks and paragraphs
  text = text.replace(/<br\s*\/?>\s*/gi, '\n');
  text = text.replace(/<\/(?:p|div|section|article)>/gi, '\n\n');
  text = text.replace(/<(?:p|div|section|article)(?:\s[^>]*)?>/gi, '');

  // Strip any remaining HTML tags
  text = text.replace(/<[^>]+>/g, '');

  // Decode HTML entities (&#8220;, &#8221;, &#8211;, &nbsp;, etc.)
  text = decodeHtmlEntities(text);

  // Replace non-breaking spaces with regular spaces
  text = text.replace(/\u00a0/g, ' ');

  // Tidy each line and paragraph spacing
  const lines = text.split('\n').map((line) => line.replace(/[ \t]+/g, ' ').trim());
  const normalized = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

  // Make sure leading dateline doesn't show noisy ** asterisks inside the editor
  return normalized.replace(
    /^\*\*([A-ZÀ-ÿ][A-Za-zÀ-ÿ\s.-]{2,32}(?:,\s*Bergulir\.com)?\s*[—–-])\*\*\s*/,
    '$1 '
  );
}

function formatInlineMarkdown(rawLine: string): string {
  // Temporarily protect markdown links [text](url)
  const tokens: string[] = [];
  let line = rawLine.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_m, label, url) => {
    const safeHref = sanitizeSafeUrl(url);
    const safeLabel = escapeHtml(label.trim());
    if (!safeHref) return safeLabel;
    const isExternal = /^https?:\/\//i.test(safeHref);
    const html = isExternal
      ? `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${safeLabel}</a>`
      : `<a href="${escapeHtml(safeHref)}">${safeLabel}</a>`;
    const idx = tokens.length;
    tokens.push(html);
    return `\u0000LINK${idx}\u0000`;
  });

  // Escape remaining text for safety
  line = escapeHtml(line);

  // Bold **text**
  line = line.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');

  // Italic *text* (avoid touching spaces right after/before asterisks)
  line = line.replace(/(^|[\s(“"'‘—–-])\*(?!\s)([^*\n]+?)(?<!\s)\*(?=$|[\s.,!?;:)"'”’—–-])/g, '$1<em>$2</em>');

  // Restore protected links
  line = line.replace(/\u0000LINK(\d+)\u0000/g, (_m, idx) => tokens[Number(idx)] || '');

  return line;
}

function autoBoldDateline(htmlParagraph: string): string {
  // Skip if already starts with strong/em/a tag
  if (/^<(?:strong|em|a)\b/i.test(htmlParagraph)) return htmlParagraph;
  // Matches e.g. "Tojo Una-Una – ..." or "AMPANA, Bergulir.com — ..." or "Palu - ..."
  return htmlParagraph.replace(
    /^([A-ZÀ-ÿ][A-Za-zÀ-ÿ.-]+(?:\s+[A-ZÀ-ÿ][A-Za-zÀ-ÿ.-]+){0,2}(?:,\s*Bergulir\.com)?\s+(?:—|–|-)|[A-ZÀ-ÿ][A-Za-zÀ-ÿ.-]+(?:\s+[A-ZÀ-ÿ][A-Za-zÀ-ÿ.-]+){0,2},\s*Bergulir\.com\s*(?:—|–|-))\s+/,
    '<strong>$1</strong> '
  );
}

/**
 * Automatically converts simple plain text (or messy pasted HTML) into clean,
 * semantic news article HTML (<p>, <h2>, <h3>, <ol>, <ul>, <blockquote>, <figure>, <hr />).
 */
export function simpleTextToCleanHtml(raw = ''): string {
  const source = looksLikeRawHtml(raw) ? htmlToSimpleText(raw) : String(raw || '');
  const lines = source
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .split('\n');

  const blocks: string[] = [];
  let paraLines: string[] = [];
  let olItems: string[] = [];
  let ulItems: string[] = [];
  let quoteLines: string[] = [];
  let firstParagraphEmitted = false;

  const flushParagraph = () => {
    if (paraLines.length === 0) return;
    const joined = paraLines.map((l) => formatInlineMarkdown(l)).join('<br />\n');
    const finalInner = firstParagraphEmitted ? joined : autoBoldDateline(joined);
    blocks.push(`<p>${finalInner}</p>`);
    firstParagraphEmitted = true;
    paraLines = [];
  };

  const flushOl = () => {
    if (olItems.length === 0) return;
    const body = olItems.map((item) => `  <li>${formatInlineMarkdown(item)}</li>`).join('\n');
    blocks.push(`<ol>\n${body}\n</ol>`);
    olItems = [];
  };

  const flushUl = () => {
    if (ulItems.length === 0) return;
    const body = ulItems.map((item) => `  <li>${formatInlineMarkdown(item)}</li>`).join('\n');
    blocks.push(`<ul>\n${body}\n</ul>`);
    ulItems = [];
  };

  const flushQuote = () => {
    if (quoteLines.length === 0) return;
    const inner = quoteLines.map((l) => formatInlineMarkdown(l)).join('<br />\n');
    blocks.push(`<blockquote><p>${inner}</p></blockquote>`);
    quoteLines = [];
  };

  const flushAll = () => {
    flushParagraph();
    flushOl();
    flushUl();
    flushQuote();
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/[ \t]+/g, ' ').trim();

    if (!line) {
      flushAll();
      continue;
    }

    // Horizontal rule
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(line)) {
      flushAll();
      blocks.push('<hr />');
      continue;
    }

    // Baca Juga box: [Baca Juga: Title](url) — strictly internal Bergulir.com links only
    const relatedMatch = line.match(/^\[Baca\s+Juga:\s*([^\]]+)\]\(([^)\s]+)\)$/i);
    if (relatedMatch) {
      flushAll();
      const title = escapeHtml(relatedMatch[1].trim());
      const rawHref = relatedMatch[2].trim();
      const safeHref = sanitizeSafeUrl(rawHref);
      if (safeHref && isInternalBergulirUrl(safeHref)) {
        blocks.push(
          `<blockquote class="baca-juga"><p><strong>Baca Juga:</strong> <a href="${escapeHtml(safeHref)}">${title}</a></p></blockquote>`
        );
      }
      continue;
    }

    // Inline photo: [Foto: Caption](url)
    const fotoMatch = line.match(/^\[Foto:\s*([^\]]*)\]\(([^)\s]+)\)$/i);
    if (fotoMatch) {
      flushAll();
      const caption = escapeHtml(fotoMatch[1].trim());
      const src = sanitizeSafeUrl(fotoMatch[2].trim(), true);
      if (src) {
        blocks.push(
          caption
            ? `<figure><img src="${escapeHtml(src)}" alt="${caption}" /><figcaption>${caption}</figcaption></figure>`
            : `<figure><img src="${escapeHtml(src)}" alt="Foto berita" /></figure>`
        );
      }
      continue;
    }

    // Heading ### / ##
    const h3Match = line.match(/^###\s+(.+)$/);
    if (h3Match) {
      flushAll();
      blocks.push(`<h3>${formatInlineMarkdown(h3Match[1].trim())}</h3>`);
      continue;
    }
    const h2Match = line.match(/^##\s+(.+)$/);
    if (h2Match) {
      flushAll();
      blocks.push(`<h2>${formatInlineMarkdown(h2Match[1].trim())}</h2>`);
      continue;
    }

    // Blockquote
    const quoteMatch = line.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      flushParagraph();
      flushOl();
      flushUl();
      quoteLines.push(quoteMatch[1].trim());
      continue;
    }

    // Ordered list: 1. item  or  1) item
    const olMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      flushUl();
      flushQuote();
      olItems.push(olMatch[1].trim());
      continue;
    }

    // Unordered list: - item  /  * item  /  • item
    const ulMatch = line.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      flushOl();
      flushQuote();
      ulItems.push(ulMatch[1].trim());
      continue;
    }

    // Regular paragraph line
    flushOl();
    flushUl();
    flushQuote();
    paraLines.push(line);
  }

  flushAll();
  return blocks.join('\n');
}

/**
 * Extracts a clean plain-text lead excerpt from the first body paragraph.
 */
export function extractFirstParagraphExcerpt(raw = '', maxLength = 200): string {
  const simple = looksLikeRawHtml(raw) ? htmlToSimpleText(raw) : String(raw || '');
  const blocks = simple.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const firstBody = blocks.find(
    (b) =>
      !/^(?:#{2,3}\s|>|\[Foto:|\[Baca\s+Juga:|---|\d+[.)]\s|[-*•]\s)/.test(b)
  );
  if (!firstBody) return '';
  const cleaned = firstBody
    .replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, '$1')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/^[A-ZÀ-ÿ][A-Za-zÀ-ÿ\s.-]{2,32},\s*Bergulir\.com\s*[—–-]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 3).trim()}…` : cleaned;
}
