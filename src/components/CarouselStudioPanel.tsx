import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { Article, ShareSettings } from '../types';
import { formatIndonesianDate, stripHtml } from '../lib/format';
import { buildBroadcastText, getArticleShareUrl, mergeShareSettings } from '../lib/shareBroadcast';

interface CarouselStudioPanelProps {
  articles: Article[];
  shareSettings?: ShareSettings;
  onNotice?: (msg: string) => void;
}

type CarouselThemeId = 'navy' | 'light' | 'emerald' | 'midnight';
type CarouselAspect = '4:5' | '1:1';
type SlideKind = 'cover' | 'point' | 'cta';

interface CarouselSlide {
  id: string;
  kind: SlideKind;
  eyebrow: string;
  title: string;
  body: string;
}

interface ThemePalette {
  id: CarouselThemeId;
  label: string;
  bgStart: string;
  bgEnd: string;
  swatch: string;
  isDark: boolean;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  ribbonPrimary: string;
  ribbonSecondary: string;
  cardSurface: string;
  cardBorder: string;
  ctaPillBg: string;
  ctaPillText: string;
  coverOverlayTop: string;
  coverOverlayMid: string;
  coverOverlayBottom: string;
}

const THEMES: Record<CarouselThemeId, ThemePalette> = {
  navy: {
    id: 'navy',
    label: 'Navy Editorial',
    bgStart: '#071A2F',
    bgEnd: '#0F2E4F',
    swatch: 'linear-gradient(135deg, #071A2F 0%, #0284C7 70%, #10B981 100%)',
    isDark: true,
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: 'rgba(203, 213, 225, 0.72)',
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    ribbonPrimary: '#0284C7',
    ribbonSecondary: '#10B981',
    cardSurface: 'rgba(255, 255, 255, 0.06)',
    cardBorder: 'rgba(148, 163, 184, 0.22)',
    ctaPillBg: '#38BDF8',
    ctaPillText: '#071A2F',
    coverOverlayTop: 'rgba(7, 26, 47, 0.42)',
    coverOverlayMid: 'rgba(7, 26, 47, 0.65)',
    coverOverlayBottom: 'rgba(7, 26, 47, 0.96)',
  },
  light: {
    id: 'light',
    label: 'Putih Redaksi',
    bgStart: '#FFFFFF',
    bgEnd: '#F1F5F9',
    swatch: 'linear-gradient(135deg, #FFFFFF 0%, #E2E8F0 65%, #0284C7 100%)',
    isDark: false,
    textPrimary: '#0F172A',
    textSecondary: '#334155',
    textMuted: '#64748B',
    accent: '#0284C7',
    accentSoft: 'rgba(2, 132, 199, 0.1)',
    ribbonPrimary: '#0284C7',
    ribbonSecondary: '#059669',
    cardSurface: 'rgba(15, 23, 42, 0.03)',
    cardBorder: 'rgba(15, 23, 42, 0.14)',
    ctaPillBg: '#0F172A',
    ctaPillText: '#FFFFFF',
    coverOverlayTop: 'rgba(15, 23, 42, 0.18)',
    coverOverlayMid: 'rgba(15, 23, 42, 0.45)',
    coverOverlayBottom: 'rgba(255, 255, 255, 0.98)',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald Nusantara',
    bgStart: '#04231B',
    bgEnd: '#065F46',
    swatch: 'linear-gradient(135deg, #04231B 0%, #059669 70%, #FBBF24 100%)',
    isDark: true,
    textPrimary: '#F8FAFC',
    textSecondary: '#D1FAE5',
    textMuted: 'rgba(209, 250, 229, 0.72)',
    accent: '#FBBF24',
    accentSoft: 'rgba(251, 191, 36, 0.16)',
    ribbonPrimary: '#059669',
    ribbonSecondary: '#FBBF24',
    cardSurface: 'rgba(255, 255, 255, 0.07)',
    cardBorder: 'rgba(209, 250, 229, 0.22)',
    ctaPillBg: '#FBBF24',
    ctaPillText: '#04231B',
    coverOverlayTop: 'rgba(4, 35, 27, 0.35)',
    coverOverlayMid: 'rgba(4, 35, 27, 0.65)',
    coverOverlayBottom: 'rgba(4, 35, 27, 0.96)',
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight Breaking',
    bgStart: '#090D16',
    bgEnd: '#0C4A6E',
    swatch: 'linear-gradient(135deg, #090D16 0%, #0284C7 65%, #F43F5E 100%)',
    isDark: true,
    textPrimary: '#FFFFFF',
    textSecondary: '#E2E8F0',
    textMuted: 'rgba(226, 232, 240, 0.7)',
    accent: '#0EA5E9',
    accentSoft: 'rgba(14, 165, 233, 0.2)',
    ribbonPrimary: '#F43F5E',
    ribbonSecondary: '#0EA5E9',
    cardSurface: 'rgba(255, 255, 255, 0.06)',
    cardBorder: 'rgba(255, 255, 255, 0.18)',
    ctaPillBg: '#F43F5E',
    ctaPillText: '#FFFFFF',
    coverOverlayTop: 'rgba(9, 13, 22, 0.4)',
    coverOverlayMid: 'rgba(9, 13, 22, 0.7)',
    coverOverlayBottom: 'rgba(9, 13, 22, 0.97)',
  },
};

const LOGO_ASSET = '/assets/aistudio/cropped-Untitled-design_20260114_220743_0000__1__3a1b2366.png';

function resolveSafeCanvasImageUrl(rawUrl: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    const host = parsed.hostname.toLowerCase();
    if (host === 'bergulir.com' || host === 'www.bergulir.com') {
      return `/api/image-proxy?url=${encodeURIComponent(parsed.toString())}`;
    }
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
      return parsed.toString();
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const done = (val: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const timer = window.setTimeout(() => done(null), 5000);
    img.onload = () => {
      window.clearTimeout(timer);
      done(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      done(null);
    };
    img.src = url;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.replace(/\r/g, '').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      if (lines.length > 0 && lines.length < maxLines) lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = word;
        if (lines.length >= maxLines) break;
      } else {
        current = candidate;
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
    if (lines.length >= maxLines) break;
  }

  if (lines.length === maxLines && text.length > lines.join(' ').length + 8) {
    const last = lines[maxLines - 1].replace(/[.,;:\s]+$/, '');
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const targetRatio = targetW / Math.max(1, targetH);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) * 0.35;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
}

function buildAutoSlides(article: Article, settings: ShareSettings): CarouselSlide[] {
  const cleanBody = stripHtml(article.content || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const rawSentences = cleanBody
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 28 && !/^baca juga/i.test(s));

  const fallbackExcerpt = stripHtml(article.excerpt || '').replace(/\s+/g, ' ').trim();
  const pointSlides: CarouselSlide[] = [];

  if (rawSentences.length >= 2) {
    const targetCount = Math.min(4, Math.max(2, Math.ceil(rawSentences.length / 2.2)));
    const chunkSize = Math.max(1, Math.ceil(rawSentences.length / targetCount));
    for (let i = 0; i < targetCount; i++) {
      const chunk = rawSentences.slice(i * chunkSize, (i + 1) * chunkSize);
      if (chunk.length === 0) break;
      const first = chunk[0];
      const heading = first.length > 74 ? `${first.slice(0, 72).replace(/\s+\S*$/, '')}…` : first;
      const rest = chunk.slice(1).join(' ');
      const bodyText = rest || first;
      pointSlides.push({
        id: `point-${i + 1}`,
        kind: 'point',
        eyebrow: i === 0 ? 'POIN UTAMA' : i === targetCount - 1 ? 'SOROTAN' : 'FAKTA TERBARU',
        title: heading,
        body: bodyText.length > 260 ? `${bodyText.slice(0, 258).replace(/\s+\S*$/, '')}…` : bodyText,
      });
    }
  } else {
    pointSlides.push({
      id: 'point-1',
      kind: 'point',
      eyebrow: 'RINGKASAN BERITA',
      title: article.title.slice(0, 90),
      body: fallbackExcerpt || cleanBody.slice(0, 240) || 'Simak berita lengkap dan perkembangan terbaru di Bergulir.com.',
    });
  }

  return [
    {
      id: 'cover',
      kind: 'cover',
      eyebrow: article.category.toUpperCase(),
      title: article.title,
      body: fallbackExcerpt ? fallbackExcerpt.slice(0, 120) : '',
    },
    ...pointSlides,
    {
      id: 'cta',
      kind: 'cta',
      eyebrow: 'SELENGKAPNYA DI BERGULIR.COM',
      title: 'Baca liputan lengkap & fakta terbaru lainnya',
      body: 'Kunjungi portal berita Bergulir.com atau bagikan informasi ini agar lebih banyak pembaca mendapatkan kabar terverifikasi.',
    },
  ];
}

function drawBrandRibbon(ctx: CanvasRenderingContext2D, W: number, H: number, palette: ThemePalette) {
  const ribbonH = 26;
  ctx.save();
  // Diagonal lower-left accent
  ctx.fillStyle = palette.ribbonSecondary;
  ctx.beginPath();
  ctx.moveTo(0, H - ribbonH - 12);
  ctx.lineTo(W * 0.62, H - ribbonH + 6);
  ctx.lineTo(W, H - ribbonH - 16);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.ribbonPrimary;
  ctx.beginPath();
  ctx.moveTo(0, H - ribbonH + 4);
  ctx.lineTo(W * 0.56, H - ribbonH - 4);
  ctx.lineTo(W * 0.56, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawEditorialBackground(ctx: CanvasRenderingContext2D, W: number, H: number, palette: ThemePalette) {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle geometric editorial glow
  ctx.save();
  const glow = ctx.createRadialGradient(W * 0.86, H * 0.14, 20, W * 0.86, H * 0.14, W * 0.55);
  glow.addColorStop(0, palette.accentSoft);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Subtle diagonal grid lines
  ctx.strokeStyle = palette.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)';
  ctx.lineWidth = 1.5;
  for (let i = -H; i < W + H; i += 96) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - H * 0.45, H);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBrandFooter(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  palette: ThemePalette,
  slideIndex: number,
  totalSlides: number,
  showProgress: boolean,
  logoImg: HTMLImageElement | null,
  lightOverride?: boolean
) {
  const primary = lightOverride ? '#0F172A' : palette.textPrimary;
  const muted = lightOverride ? '#475569' : palette.textMuted;
  const footerY = H - 72;

  if (showProgress) {
    const barW = W - 160;
    const barX = 80;
    const barY = H - 134;
    ctx.fillStyle = lightOverride
      ? 'rgba(15,23,42,0.12)'
      : palette.isDark
      ? 'rgba(255,255,255,0.14)'
      : 'rgba(15,23,42,0.12)';
    drawRoundedRect(ctx, barX, barY, barW, 5, 3);
    ctx.fill();

    const fillW = Math.max(24, ((slideIndex + 1) / Math.max(1, totalSlides)) * barW);
    ctx.fillStyle = palette.accent;
    drawRoundedRect(ctx, barX, barY, fillW, 5, 3);
    ctx.fill();
  }

  // Left: logo pill or wordmark
  if (logoImg && logoImg.naturalWidth > 0) {
    const boxH = 44;
    const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
    const drawW = Math.min(200, boxH * ratio);
    if (palette.isDark && !lightOverride) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      drawRoundedRect(ctx, 80, footerY - 30, drawW + 18, boxH, 8);
      ctx.fill();
      ctx.drawImage(logoImg, 89, footerY - 26, drawW, boxH - 8);
    } else {
      ctx.drawImage(logoImg, 80, footerY - 28, drawW, boxH - 4);
    }
  } else {
    ctx.fillStyle = primary;
    ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('bergulir.com', 80, footerY - 2);
  }

  // Right: slide dots
  const dotSpacing = 18;
  const startDotsX = W - 80 - (totalSlides - 1) * dotSpacing;
  for (let i = 0; i < totalSlides; i++) {
    const isActive = i === slideIndex;
    ctx.beginPath();
    if (isActive) {
      ctx.fillStyle = palette.accent;
      drawRoundedRect(ctx, startDotsX + i * dotSpacing - 10, footerY - 14, 22, 10, 5);
      ctx.fill();
    } else {
      ctx.fillStyle = muted;
      ctx.arc(startDotsX + i * dotSpacing, footerY - 9, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBrandRibbon(ctx, W, H, palette);
}

interface RenderSlideOptions {
  canvas: HTMLCanvasElement;
  slide: CarouselSlide;
  slideIndex: number;
  totalSlides: number;
  article: Article;
  themeId: CarouselThemeId;
  aspect: CarouselAspect;
  showCoverImage: boolean;
  showSource: boolean;
  showSlideNumbers: boolean;
  hashtags: string;
  coverImg: HTMLImageElement | null;
  logoImg: HTMLImageElement | null;
}

function renderSlideToCanvas(opts: RenderSlideOptions) {
  const {
    canvas,
    slide,
    slideIndex,
    totalSlides,
    article,
    themeId,
    aspect,
    showCoverImage,
    showSource,
    showSlideNumbers,
    hashtags,
    coverImg,
    logoImg,
  } = opts;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = 1080;
  const H = aspect === '4:5' ? 1350 : 1080;
  canvas.width = W;
  canvas.height = H;
  const palette = THEMES[themeId];
  const padX = 80;
  const innerW = W - padX * 2;

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  if (slide.kind === 'cover') {
    const usePhoto = Boolean(showCoverImage && coverImg && coverImg.naturalWidth > 0);
    if (usePhoto && coverImg) {
      drawCoverImage(ctx, coverImg, W, H);
      const overlay = ctx.createLinearGradient(0, 0, 0, H);
      overlay.addColorStop(0, palette.coverOverlayTop);
      overlay.addColorStop(0.42, palette.coverOverlayMid);
      overlay.addColorStop(0.76, palette.coverOverlayBottom);
      overlay.addColorStop(1, palette.coverOverlayBottom);
      ctx.fillStyle = overlay;
      ctx.fillRect(0, 0, W, H);
    } else {
      drawEditorialBackground(ctx, W, H, palette);
      // Decorative ring on photo-less cover
      ctx.save();
      ctx.strokeStyle = palette.accentSoft;
      ctx.lineWidth = 36;
      ctx.beginPath();
      ctx.arc(W - 90, 210, 210, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const coverPrimary = palette.textPrimary;
    const coverSecondary = palette.textSecondary;
    const coverMuted = palette.textMuted;

    // Top kicker pill + breaking dot
    const kickerText = (slide.eyebrow || article.category).toUpperCase().slice(0, 26);
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    const kickerW = ctx.measureText(kickerText).width + 62;
    ctx.fillStyle = themeId === 'midnight' ? '#F43F5E' : palette.accent;
    drawRoundedRect(ctx, padX, 82, kickerW, 50, 999);
    ctx.fill();
    ctx.fillStyle = themeId === 'light' || themeId === 'midnight' ? '#FFFFFF' : '#071A2F';
    ctx.beginPath();
    ctx.arc(padX + 26, 107, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(kickerText, padX + 42, 115);

    // Slide counter badge top-right
    if (showSlideNumbers) {
      const countText = `${slideIndex + 1} / ${totalSlides}`;
      ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
      const cw = ctx.measureText(countText).width + 36;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      drawRoundedRect(ctx, W - padX - cw, 82, cw, 50, 999);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(countText, W - padX - cw + 18, 115);
    }

    // Headline bottom area
    const titleFontSize = aspect === '4:5' ? 66 : 56;
    ctx.font = `700 ${titleFontSize}px "Playfair Display", Georgia, serif`;
    const titleLines = wrapText(ctx, slide.title.trim(), innerW, 4);
    const lineH = Math.round(titleFontSize * 1.18);

    const hasBody = Boolean(slide.body.trim()) && aspect === '4:5';
    ctx.font = '500 27px "Plus Jakarta Sans", sans-serif';
    const bodyLines = hasBody ? wrapText(ctx, slide.body.trim(), innerW, 2) : [];

    const swipePillY = H - 224;
    const metaY = swipePillY - 52;
    const bodyStartY = metaY - 36 - (bodyLines.length > 0 ? bodyLines.length * 38 : 0);
    const titleBottomY = bodyLines.length > 0 ? bodyStartY - 26 : metaY - 40;
    const titleStartY = titleBottomY - (titleLines.length - 1) * lineH;

    // Accent bar above title
    ctx.fillStyle = palette.accent;
    drawRoundedRect(ctx, padX, titleStartY - titleFontSize - 24, 92, 8, 4);
    ctx.fill();

    // Title
    ctx.fillStyle = coverPrimary;
    ctx.font = `700 ${titleFontSize}px "Playfair Display", Georgia, serif`;
    titleLines.forEach((line, i) => {
      ctx.fillText(line, padX, titleStartY + i * lineH);
    });

    // Optional short subtitle
    if (bodyLines.length > 0) {
      ctx.fillStyle = coverSecondary;
      ctx.font = '500 27px "Plus Jakarta Sans", sans-serif';
      bodyLines.forEach((line, i) => {
        ctx.fillText(line, padX, bodyStartY + i * 38);
      });
    }

    // Date & optional source credit
    const dateStr = formatIndonesianDate(article.date);
    const sourcePart =
      showSource && article.sourceName
        ? ` · Sumber: ${article.sourceName}`
        : ` · ${article.author || 'Redaksi Bergulir'}`;
    ctx.fillStyle = coverMuted;
    ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${dateStr}${sourcePart}`.slice(0, 62), padX, metaY);

    // Swipe pill
    const swipeText = 'Geser untuk baca →';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    const sw = ctx.measureText(swipeText).width + 44;
    ctx.fillStyle = palette.ctaPillBg;
    drawRoundedRect(ctx, padX, swipePillY - 12, sw, 52, 999);
    ctx.fill();
    ctx.fillStyle = palette.ctaPillText;
    ctx.fillText(swipeText, padX + 22, swipePillY + 22);

    drawBrandFooter(
      ctx,
      W,
      H,
      palette,
      slideIndex,
      totalSlides,
      showSlideNumbers,
      logoImg,
      themeId === 'light'
    );
    return;
  }

  if (slide.kind === 'point') {
    drawEditorialBackground(ctx, W, H, palette);

    // Subtle framed editorial card
    ctx.fillStyle = palette.cardSurface;
    ctx.strokeStyle = palette.cardBorder;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 56, 56, W - 112, H - 220, 28);
    ctx.fill();
    ctx.stroke();

    // Giant translucent background slide number
    if (showSlideNumbers) {
      ctx.save();
      ctx.textAlign = 'right';
      ctx.font = '800 180px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = palette.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(2,132,199,0.08)';
      ctx.fillText(String(slideIndex + 1).padStart(2, '0'), W - 92, 230);
      ctx.restore();
    }

    // Eyebrow
    ctx.fillStyle = palette.accent;
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((slide.eyebrow || 'POIN UTAMA').toUpperCase(), padX + 16, 152);

    // Accent bar
    ctx.fillStyle = palette.accent;
    drawRoundedRect(ctx, padX + 16, 174, 84, 7, 4);
    ctx.fill();

    // Slide heading
    const headingSize = aspect === '4:5' ? 50 : 44;
    ctx.font = `700 ${headingSize}px "Playfair Display", Georgia, serif`;
    const headingLines = wrapText(ctx, slide.title.trim(), innerW - 32, 4);
    const headingLH = Math.round(headingSize * 1.24);
    let y = aspect === '4:5' ? 278 : 254;
    ctx.fillStyle = palette.textPrimary;
    for (const line of headingLines) {
      ctx.fillText(line, padX + 16, y);
      y += headingLH;
    }

    // Subtle divider
    y += 18;
    ctx.strokeStyle = palette.cardBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX + 16, y);
    ctx.lineTo(W - padX - 16, y);
    ctx.stroke();
    y += 60;

    // Body copy
    const bodySize = aspect === '4:5' ? 34 : 30;
    ctx.font = `400 ${bodySize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = palette.textSecondary;
    const bodyLines = wrapText(ctx, slide.body.trim(), innerW - 32, aspect === '4:5' ? 10 : 7);
    const bodyLH = Math.round(bodySize * 1.54);
    for (const line of bodyLines) {
      ctx.fillText(line, padX + 16, y);
      y += bodyLH;
    }

    // Source / category tag at bottom of card
    ctx.fillStyle = palette.textMuted;
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    const cardMeta =
      showSource && article.sourceName
        ? `${article.category} · Sumber: ${article.sourceName}`
        : `${article.category} · Bergulir.com`;
    ctx.fillText(cardMeta.slice(0, 56), padX + 16, H - 208);

    if (showSlideNumbers) {
      ctx.save();
      ctx.textAlign = 'right';
      ctx.fillStyle = palette.accent;
      ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${slideIndex + 1} / ${totalSlides}`, W - padX - 16, H - 208);
      ctx.restore();
    }

    drawBrandFooter(ctx, W, H, palette, slideIndex, totalSlides, showSlideNumbers, logoImg);
    return;
  }

  // CTA slide
  drawEditorialBackground(ctx, W, H, palette);
  ctx.save();
  ctx.fillStyle = palette.cardSurface;
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 56, 56, W - 112, H - 220, 32);
  ctx.fill();
  ctx.stroke();

  // Centered editorial CTA layout
  ctx.textAlign = 'center';
  const centerX = W / 2;

  ctx.fillStyle = palette.accent;
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((slide.eyebrow || 'SELENGKAPNYA DI BERGULIR.COM').toUpperCase(), centerX, aspect === '4:5' ? 320 : 250);

  ctx.fillStyle = palette.accent;
  drawRoundedRect(ctx, centerX - 50, aspect === '4:5' ? 348 : 276, 100, 7, 4);
  ctx.fill();

  const ctaTitleSize = aspect === '4:5' ? 58 : 50;
  ctx.fillStyle = palette.textPrimary;
  ctx.font = `700 ${ctaTitleSize}px "Playfair Display", Georgia, serif`;
  const ctaTitleLines = wrapText(ctx, slide.title.trim(), innerW - 96, 3);
  let cy = aspect === '4:5' ? 452 : 368;
  for (const line of ctaTitleLines) {
    ctx.fillText(line, centerX, cy);
    cy += Math.round(ctaTitleSize * 1.2);
  }

  cy += 24;
  ctx.fillStyle = palette.textSecondary;
  ctx.font = '400 30px "Plus Jakarta Sans", sans-serif';
  const ctaBodyLines = wrapText(ctx, slide.body.trim(), innerW - 120, 4);
  for (const line of ctaBodyLines) {
    ctx.fillText(line, centerX, cy);
    cy += 46;
  }

  // Prominent domain pill
  const pillY = cy + 44;
  const domainText = 'bergulir.com';
  ctx.font = '800 36px "Plus Jakarta Sans", sans-serif';
  const pillW = ctx.measureText(domainText).width + 92;
  ctx.fillStyle = palette.ctaPillBg;
  drawRoundedRect(ctx, centerX - pillW / 2, pillY, pillW, 86, 999);
  ctx.fill();
  ctx.fillStyle = palette.ctaPillText;
  ctx.fillText(domainText, centerX, pillY + 56);

  // Slogan & hashtags
  ctx.fillStyle = palette.textMuted;
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Fakta yang Terus Bergulir', centerX, pillY + 136);

  if (hashtags.trim()) {
    ctx.fillStyle = palette.accent;
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(hashtags.trim().slice(0, 64), centerX, pillY + 186);
  }
  ctx.restore();

  drawBrandFooter(ctx, W, H, palette, slideIndex, totalSlides, showSlideNumbers, logoImg);
}

export function CarouselStudioPanel({
  articles,
  shareSettings,
  onNotice,
}: CarouselStudioPanelProps) {
  const cfg = useMemo(() => mergeShareSettings(shareSettings), [shareSettings]);
  const [articleSearch, setArticleSearch] = useState('');

  const defaultArticleId = useMemo(() => {
    const withPhoto = articles.find((a) => a.featuredImage);
    return withPhoto?.id || articles[0]?.id || '';
  }, [articles]);

  const [selectedArticleId, setSelectedArticleId] = useState(defaultArticleId);
  const [themeId, setThemeId] = useState<CarouselThemeId>('navy');
  const [aspect, setAspect] = useState<CarouselAspect>('4:5');
  const [showCoverImage, setShowCoverImage] = useState(true);
  const [showSource, setShowSource] = useState(true);
  const [showSlideNumbers, setShowSlideNumbers] = useState(true);
  const [slides, setSlides] = useState<CarouselSlide[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coverImgRef = useRef<{ url: string; img: HTMLImageElement | null }>({ url: '', img: null });
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const [assetsTick, setAssetsTick] = useState(0);

  useEffect(() => {
    if (!selectedArticleId && defaultArticleId) {
      setSelectedArticleId(defaultArticleId);
    }
  }, [defaultArticleId, selectedArticleId]);

  const selectedArticle = useMemo(
    () => articles.find((a) => a.id === selectedArticleId) || articles[0] || null,
    [articles, selectedArticleId]
  );

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    const list = articles.slice(0, 120);
    if (!q) return list;
    return list.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.sourceName || '').toLowerCase().includes(q)
    );
  }, [articles, articleSearch]);

  useEffect(() => {
    if (!selectedArticle) {
      setSlides([]);
      return;
    }
    setSlides(buildAutoSlides(selectedArticle, cfg));
    setActiveIndex(0);
  }, [selectedArticle?.id]);

  // Preload logo once
  useEffect(() => {
    let active = true;
    loadImage(LOGO_ASSET).then((img) => {
      if (!active) return;
      logoImgRef.current = img;
      setAssetsTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  // Preload article cover image
  useEffect(() => {
    let active = true;
    const raw = selectedArticle?.featuredImage || '';
    const safeUrl = resolveSafeCanvasImageUrl(raw);
    if (!safeUrl) {
      coverImgRef.current = { url: '', img: null };
      setAssetsTick((t) => t + 1);
      return;
    }
    if (coverImgRef.current.url === safeUrl && coverImgRef.current.img) {
      return;
    }
    loadImage(safeUrl).then((img) => {
      if (!active) return;
      coverImgRef.current = { url: safeUrl, img };
      setAssetsTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, [selectedArticle?.featuredImage]);

  const activeSlide = slides[activeIndex] || slides[0] || null;

  const paintPreview = useCallback(() => {
    if (!canvasRef.current || !selectedArticle || !activeSlide) return;
    renderSlideToCanvas({
      canvas: canvasRef.current,
      slide: activeSlide,
      slideIndex: activeIndex,
      totalSlides: slides.length,
      article: selectedArticle,
      themeId,
      aspect,
      showCoverImage,
      showSource,
      showSlideNumbers,
      hashtags: cfg.defaultHashtags,
      coverImg: coverImgRef.current.img,
      logoImg: logoImgRef.current,
    });
  }, [
    selectedArticle,
    activeSlide,
    activeIndex,
    slides.length,
    themeId,
    aspect,
    showCoverImage,
    showSource,
    showSlideNumbers,
    cfg.defaultHashtags,
  ]);

  useEffect(() => {
    paintPreview();
  }, [paintPreview, assetsTick]);

  const updateActiveSlide = (patch: Partial<CarouselSlide>) => {
    setSlides((prev) =>
      prev.map((s, i) => (i === activeIndex ? { ...s, ...patch } : s))
    );
  };

  const handleAddSlide = () => {
    const pointCount = slides.filter((s) => s.kind === 'point').length;
    if (pointCount >= 6) {
      onNotice?.('Maksimal 6 slide isi per carousel.');
      return;
    }
    const newSlide: CarouselSlide = {
      id: `point-${Date.now()}`,
      kind: 'point',
      eyebrow: 'POIN TAMBAHAN',
      title: 'Tulis poin penting berikutnya',
      body: 'Lengkapi penjelasan singkat, fakta, atau kutipan penting agar carousel lebih informatif.',
    };
    setSlides((prev) => {
      const ctaIndex = prev.findIndex((s) => s.kind === 'cta');
      if (ctaIndex === -1) return [...prev, newSlide];
      const next = [...prev.slice(0, ctaIndex), newSlide, ...prev.slice(ctaIndex)];
      setActiveIndex(ctaIndex);
      return next;
    });
  };

  const handleRemoveActiveSlide = () => {
    if (!activeSlide || activeSlide.kind !== 'point') return;
    const pointCount = slides.filter((s) => s.kind === 'point').length;
    if (pointCount <= 1) {
      onNotice?.('Sisakan minimal 1 slide isi.');
      return;
    }
    setSlides((prev) => prev.filter((_, i) => i !== activeIndex));
    setActiveIndex((prev) => Math.max(0, prev - 1));
  };

  const exportSlidePng = (slideIndex: number): { ok: boolean; fellBack: boolean } => {
    if (!selectedArticle || !slides[slideIndex]) return { ok: false, fellBack: false };
    const offscreen = document.createElement('canvas');
    const tryRender = (usePhoto: boolean) => {
      renderSlideToCanvas({
        canvas: offscreen,
        slide: slides[slideIndex],
        slideIndex,
        totalSlides: slides.length,
        article: selectedArticle,
        themeId,
        aspect,
        showCoverImage: usePhoto,
        showSource,
        showSlideNumbers,
        hashtags: cfg.defaultHashtags,
        coverImg: usePhoto ? coverImgRef.current.img : null,
        logoImg: logoImgRef.current,
      });
      return offscreen.toDataURL('image/png');
    };

    let dataUrl = '';
    let fellBack = false;
    try {
      dataUrl = tryRender(showCoverImage);
    } catch {
      fellBack = true;
      dataUrl = tryRender(false);
    }

    const link = document.createElement('a');
    link.download = `carousel-${selectedArticle.slug.slice(0, 32)}-slide-${slideIndex + 1}.png`;
    link.href = dataUrl;
    link.click();
    return { ok: true, fellBack };
  };

  const handleDownloadCurrent = () => {
    const res = exportSlidePng(activeIndex);
    if (res.ok) {
      onNotice?.(
        res.fellBack
          ? `Slide ${activeIndex + 1} diunduh (latar editorial otomatis karena foto sumber membatasi ekspor).`
          : `Slide ${activeIndex + 1} berhasil diunduh sebagai PNG.`
      );
    }
  };

  const handleDownloadAll = async () => {
    if (!selectedArticle || slides.length === 0) return;
    setExporting(true);
    let anyFallback = false;
    try {
      for (let i = 0; i < slides.length; i++) {
        const res = exportSlidePng(i);
        if (res.fellBack) anyFallback = true;
        await new Promise((r) => window.setTimeout(r, 220));
      }
      onNotice?.(
        anyFallback
          ? `Semua ${slides.length} slide berhasil diunduh (sampul memakai latar editorial otomatis).`
          : `Semua ${slides.length} slide carousel berhasil diunduh.`
      );
    } finally {
      setExporting(false);
    }
  };

  const handleCopyCaption = () => {
    if (!selectedArticle) return;
    const url = getArticleShareUrl(selectedArticle);
    const caption = buildBroadcastText(selectedArticle, url, cfg);
    navigator.clipboard?.writeText(caption).catch(() => undefined);
    setCopiedCaption(true);
    onNotice?.('Caption broadcast berhasil disalin untuk Instagram / LinkedIn / WhatsApp.');
    window.setTimeout(() => setCopiedCaption(false), 2200);
  };

  if (!selectedArticle) {
    return (
      <div className="p-10 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#13161C] text-center space-y-2">
        <Layers className="w-8 h-8 mx-auto text-[#0284C7]" />
        <h3 className="text-base font-bold text-[#111318] dark:text-white">
          Belum Ada Artikel untuk Dibuat Carousel
        </h3>
        <p className="text-xs text-neutral-500">
          Tambahkan atau terbitkan artikel terlebih dahulu di menu Kelola Artikel.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold tracking-[-0.02em] text-[#111318] dark:text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#0284C7]" />
            Desain Carousel Media Sosial
          </h2>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-2xl leading-relaxed">
            Susun berita menjadi slide carousel siap unggah untuk Instagram, Facebook, TikTok Photo, atau LinkedIn lengkap dengan bingkai Bergulir.com dan caption broadcast.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyCaption}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-[#111318] dark:text-white hover:border-[#0284C7] cursor-pointer"
          >
            {copiedCaption ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCaption ? 'Caption Disalin' : 'Salin Caption'}
          </button>
          <button
            type="button"
            onClick={handleDownloadCurrent}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#0284C7] text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Slide {activeIndex + 1}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Mengunduh…' : `Unduh Semua (${slides.length} PNG)`}
          </button>
        </div>
      </div>

      {/* Article Picker & Style Controls */}
      <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-5 space-y-1.5">
            <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" />
              Cari Artikel
            </label>
            <input
              type="text"
              value={articleSearch}
              onChange={(e) => setArticleSearch(e.target.value)}
              placeholder="Ketik judul, rubrik, atau sumber…"
              className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
            />
          </div>
          <div className="lg:col-span-5 space-y-1.5">
            <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400">
              Pilih Berita Sumber ({filteredArticles.length})
            </label>
            <select
              value={selectedArticle.id}
              onChange={(e) => setSelectedArticleId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
            >
              {filteredArticles.map((art) => (
                <option key={art.id} value={art.id}>
                  [{art.category}] {art.title.slice(0, 72)}
                  {art.sourceName ? ` (${art.sourceName})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={() => {
                setSlides(buildAutoSlides(selectedArticle, cfg));
                setActiveIndex(0);
                onNotice?.('Slide carousel disusun ulang otomatis dari artikel.');
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 hover:border-[#0284C7] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Susun Ulang
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-neutral-100 dark:border-neutral-800 items-center">
          {/* Theme selector */}
          <div className="md:col-span-6 space-y-1.5">
            <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
              Tema Warna Editorial
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(Object.values(THEMES) as ThemePalette[]).map((t) => {
                const active = themeId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#0284C7] ring-2 ring-[#0284C7]/20 bg-sky-50/70 dark:bg-sky-950/30'
                        : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-400'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full shrink-0 border border-black/10"
                      style={{ background: t.swatch }}
                    />
                    <span className="text-[11px] font-semibold text-[#111318] dark:text-white leading-tight truncate">
                      {t.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Aspect ratio */}
          <div className="md:col-span-3 space-y-1.5">
            <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
              Rasio Gambar
            </span>
            <div className="flex bg-neutral-100 dark:bg-neutral-800 rounded-lg p-1 gap-1">
              {(
                [
                  { id: '4:5', label: '4:5 Feed' },
                  { id: '1:1', label: '1:1 Kotak' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setAspect(r.id)}
                  className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                    aspect === r.id
                      ? 'bg-white dark:bg-[#0E1015] text-[#111318] dark:text-white shadow-sm'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Display toggles */}
          <div className="md:col-span-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-neutral-700 dark:text-neutral-300">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showCoverImage}
                onChange={(e) => setShowCoverImage(e.target.checked)}
                className="accent-[#0284C7]"
              />
              <span>Foto Sampul</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showSource}
                onChange={(e) => setShowSource(e.target.checked)}
                className="accent-[#0284C7]"
              />
              <span>Sumber</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showSlideNumbers}
                onChange={(e) => setShowSlideNumbers(e.target.checked)}
                className="accent-[#0284C7]"
              />
              <span>Nomor Slide</span>
            </label>
          </div>
        </div>
      </div>

      {/* Preview + Active Slide Editor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Live Canvas Preview */}
        <div className="xl:col-span-7 p-4 sm:p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
              <ImageIcon className="w-4 h-4 text-[#0284C7]" />
              <span>
                Pratinjau Slide {activeIndex + 1} dari {slides.length} ·{' '}
                {aspect === '4:5' ? '1080×1350' : '1080×1080'} px
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                disabled={activeIndex === 0}
                className="w-8 h-8 rounded-md border border-neutral-200 dark:border-neutral-700 inline-flex items-center justify-center disabled:opacity-40 cursor-pointer hover:border-[#0284C7]"
                aria-label="Slide sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((i) => Math.min(slides.length - 1, i + 1))}
                disabled={activeIndex >= slides.length - 1}
                className="w-8 h-8 rounded-md border border-neutral-200 dark:border-neutral-700 inline-flex items-center justify-center disabled:opacity-40 cursor-pointer hover:border-[#0284C7]"
                aria-label="Slide berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="mx-auto max-w-[440px] rounded-xl overflow-hidden shadow-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-[#0E1015]">
            <canvas ref={canvasRef} className="w-full h-auto block" />
          </div>

          {/* Slide strip */}
          <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
            {slides.map((s, idx) => {
              const active = idx === activeIndex;
              const label = s.kind === 'cover' ? 'Sampul' : s.kind === 'cta' ? 'Penutup' : `Poin ${idx}`;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`min-w-[116px] shrink-0 p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#0284C7] bg-sky-50 dark:bg-sky-950/40 ring-2 ring-[#0284C7]/20'
                      : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0E1015] hover:border-neutral-400'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
                    <span>{label}</span>
                    <span className="font-mono">{idx + 1}</span>
                  </div>
                  <p className="text-[11px] font-medium text-[#111318] dark:text-neutral-200 line-clamp-2 mt-1 leading-snug">
                    {s.title}
                  </p>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleAddSlide}
              className="min-w-[92px] shrink-0 p-2.5 rounded-lg border border-dashed border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:border-[#0284C7] hover:text-[#0284C7] inline-flex flex-col items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Slide</span>
            </button>
          </div>
        </div>

        {/* Inline Slide Text Editor */}
        <div className="xl:col-span-5 p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-neutral-100 dark:border-neutral-800">
            <div>
              <h3 className="text-sm font-bold text-[#111318] dark:text-white">
                Sunting Slide {activeIndex + 1}{' '}
                <span className="text-[#0284C7]">
                  ({activeSlide?.kind === 'cover' ? 'Sampul' : activeSlide?.kind === 'cta' ? 'Penutup' : 'Isi'})
                </span>
              </h3>
              <p className="text-[11px] text-neutral-500">
                Perubahan langsung tampil di pratinjau sebelah kiri.
              </p>
            </div>
            {activeSlide?.kind === 'point' && (
              <button
                type="button"
                onClick={handleRemoveActiveSlide}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                title="Hapus slide isi ini"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus
              </button>
            )}
          </div>

          {activeSlide && (
            <div className="space-y-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Label Atas (Kicker)
                </label>
                <input
                  type="text"
                  value={activeSlide.eyebrow}
                  maxLength={34}
                  onChange={(e) => updateActiveSlide({ eyebrow: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {activeSlide.kind === 'cover' ? 'Judul Berita' : 'Judul Slide'}
                </label>
                <textarea
                  rows={3}
                  value={activeSlide.title}
                  maxLength={140}
                  onChange={(e) => updateActiveSlide({ title: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
                <p className="text-[11px] text-neutral-400 tabular-nums text-right">
                  {activeSlide.title.length}/140
                </p>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {activeSlide.kind === 'cover' ? 'Subjudul Singkat (opsional)' : 'Isi Ringkas Slide'}
                </label>
                <textarea
                  rows={5}
                  value={activeSlide.body}
                  maxLength={320}
                  onChange={(e) => updateActiveSlide({ body: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white leading-relaxed"
                />
                <p className="text-[11px] text-neutral-400 tabular-nums text-right">
                  {activeSlide.body.length}/320
                </p>
              </div>

              {selectedArticle.sourceName && (
                <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 px-3 py-2 text-[11px] text-emerald-900 dark:text-emerald-200">
                  Artikel ini berasal dari kurasi <strong>{selectedArticle.sourceName}</strong>. Pastikan opsi <strong>Sumber</strong> aktif agar atribusi tetap tercantum di carousel.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
