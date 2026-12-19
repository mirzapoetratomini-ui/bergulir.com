import type { Article, ShareSettings } from '../types';
import { formatShortDate, stripHtml } from './format';

export const DEFAULT_SHARE_SETTINGS: ShareSettings = {
  headerText: '🔴 *BERITA TERKINI | BERGULIR.COM*',
  template:
    '{header}\n\n*{title}*\n\n{excerpt}\n\n🏷️ Rubrik: {category}{source_line}\n{cta}\n{url}\n\n{hashtags}\n_{footer}_',
  ctaText: '👉 Baca selengkapnya di:',
  footerText: 'Bergulir.com — Fakta yang Terus Bergulir',
  defaultHashtags: '#BergulirCom #SulawesiTengah #BeritaTerkini',
  includeExcerpt: true,
  includeSource: true,
  includeHashtags: true,
  excerptMaxLength: 160,
};

export interface SharePresetTemplate {
  id: string;
  label: string;
  description: string;
  values: Pick<ShareSettings, 'headerText' | 'template' | 'ctaText' | 'defaultHashtags'>;
}

export const SHARE_PRESET_TEMPLATES: SharePresetTemplate[] = [
  {
    id: 'editorial',
    label: 'Redaksi Lengkap',
    description: 'Cocok untuk grup WhatsApp & saluran Telegram resmi.',
    values: {
      headerText: '🔴 *BERITA TERKINI | BERGULIR.COM*',
      template:
        '{header}\n\n*{title}*\n\n{excerpt}\n\n🏷️ Rubrik: {category}{source_line}\n{cta}\n{url}\n\n{hashtags}\n_{footer}_',
      ctaText: '👉 Baca selengkapnya di:',
      defaultHashtags: '#BergulirCom #SulawesiTengah #BeritaTerkini',
    },
  },
  {
    id: 'compact',
    label: 'Ringkas Cepat',
    description: 'Singkat, padat, langsung judul dan tautan berita.',
    values: {
      headerText: '📰 *Bergulir.com*',
      template: '{header} · {category}\n\n*{title}*\n\n{cta} {url}\n\n{hashtags}',
      ctaText: 'Selengkapnya:',
      defaultHashtags: '#BergulirCom #Sulteng',
    },
  },
  {
    id: 'broadcast',
    label: 'Broadcast Grup',
    description: 'Format ajakan baca yang menonjol untuk komunitas & relasi.',
    values: {
      headerText: '📢 *INFO PENTING HARI INI*',
      template:
        '{header}\n\n*{title}*\n\n"{excerpt}"\n\n📅 {date} · 📂 {category}{source_line}\n\n{cta}\n{url}\n\nMari berbagi informasi terverifikasi.\n{hashtags}\n_{footer}_',
      ctaText: '🔗 Buka berita lengkap:',
      defaultHashtags: '#InfoSulteng #BergulirCom #FaktaTerbaru',
    },
  },
];

export function mergeShareSettings(partial?: Partial<ShareSettings>): ShareSettings {
  return {
    ...DEFAULT_SHARE_SETTINGS,
    ...(partial || {}),
    excerptMaxLength: Math.min(
      320,
      Math.max(60, Number(partial?.excerptMaxLength ?? DEFAULT_SHARE_SETTINGS.excerptMaxLength) || 160)
    ),
  };
}

export function getArticleShareUrl(article: Pick<Article, 'slug'>): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://bergulir.com';
  return `${origin}/?artikel=${encodeURIComponent(article.slug)}`;
}

export function buildBroadcastText(
  article: Partial<Article> & { title: string; slug?: string },
  shareUrl: string,
  settings?: Partial<ShareSettings>
): string {
  const cfg = mergeShareSettings(settings);
  const rawExcerpt = stripHtml(article.excerpt || article.content || '').replace(/\s+/g, ' ').trim();
  const maxLen = cfg.excerptMaxLength;
  const trimmedExcerpt =
    cfg.includeExcerpt && rawExcerpt
      ? rawExcerpt.length > maxLen
        ? `${rawExcerpt.slice(0, maxLen).trim()}…`
        : rawExcerpt
      : '';

  const category = (article.category || 'Berita').trim();
  const sourceName = (article.sourceName || '').trim();
  const sourceLine = cfg.includeSource && sourceName ? `\n📰 Sumber: ${sourceName}` : '';
  const dateText = article.date ? formatShortDate(article.date) : '';
  const tagSlugPart = category
    .replace(/[^a-zA-Z0-9]+/g, '')
    .trim();
  const dynamicHashtag = tagSlugPart ? `#${tagSlugPart}` : '';
  const hashtags = cfg.includeHashtags
    ? [cfg.defaultHashtags.trim(), dynamicHashtag && !cfg.defaultHashtags.toLowerCase().includes(dynamicHashtag.toLowerCase()) ? dynamicHashtag : '']
        .filter(Boolean)
        .join(' ')
    : '';

  const template = (cfg.template || DEFAULT_SHARE_SETTINGS.template).trim();

  const replaced = template
    .replace(/\{header\}/g, cfg.headerText.trim())
    .replace(/\{title\}/g, article.title.trim())
    .replace(/\{excerpt\}/g, trimmedExcerpt)
    .replace(/\{category\}/g, category)
    .replace(/\{source\}/g, sourceName || 'Redaksi Bergulir')
    .replace(/\{source_line\}/g, sourceLine)
    .replace(/\{date\}/g, dateText)
    .replace(/\{url\}/g, shareUrl)
    .replace(/\{cta\}/g, cfg.ctaText.trim())
    .replace(/\{hashtags\}/g, hashtags)
    .replace(/\{footer\}/g, cfg.footerText.trim())
    .replace(/\{siteName\}/g, 'Bergulir.com');

  // Remove accidental blank quote lines and excess empty lines
  return replaced
    .replace(/^""\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function buildSocialShareUrls(
  article: Partial<Article> & { title: string; slug?: string },
  shareUrl: string,
  settings?: Partial<ShareSettings>
) {
  const broadcast = buildBroadcastText(article, shareUrl, settings);
  const shortLine = `${article.title.trim()}${article.category ? ` — ${article.category}` : ''}`;

  return {
    broadcast,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(broadcast)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(broadcast.replace(shareUrl, '').trim())}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shortLine)}&url=${encodeURIComponent(shareUrl)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shortLine)}`,
  };
}
