import { useEffect, useRef, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { AdNetworkSettings, AdSlot } from '../types';
import { api } from '../lib/api';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

export interface AdSlotDefinition {
  slot: string;
  label: string;
  location: string;
  recommendedSize: string;
  defaultHeight: number;
}

export const AD_SLOT_DEFINITIONS: AdSlotDefinition[] = [
  {
    slot: 'header_leaderboard',
    label: 'Header Leaderboard',
    location: 'Atas Beranda (bawah ticker)',
    recommendedSize: '970 × 120 px / 728 × 90 px',
    defaultHeight: 110,
  },
  {
    slot: 'in_feed_banner',
    label: 'Banner Tengah Beranda',
    location: 'Di antara rubrik utama & feed berita',
    recommendedSize: '728 × 90 px / Responsif',
    defaultHeight: 100,
  },
  {
    slot: 'sidebar_mpu',
    label: 'Sidebar MPU',
    location: 'Kolom kanan beranda & artikel',
    recommendedSize: '300 × 250 px',
    defaultHeight: 250,
  },
  {
    slot: 'in_article_top',
    label: 'Atas Isi Artikel',
    location: 'Di bawah foto utama berita',
    recommendedSize: 'Responsif / 728 × 90 px',
    defaultHeight: 100,
  },
  {
    slot: 'in_article_mid',
    label: 'Tengah/Bawah Artikel',
    location: 'Setelah teks berita sebelum Baca Juga',
    recommendedSize: 'Responsif / 336 × 280 px',
    defaultHeight: 250,
  },
  {
    slot: 'footer_banner',
    label: 'Banner Atas Footer',
    location: 'Bagian bawah halaman sebelum footer',
    recommendedSize: '970 × 90 px / Responsif',
    defaultHeight: 100,
  },
  {
    slot: 'sticky_bottom',
    label: 'Melayang Bawah (Anchor)',
    location: 'Menempel di bawah layar (bisa ditutup)',
    recommendedSize: '320 × 50 px / 728 × 90 px',
    defaultHeight: 68,
  },
];

export function getSlotDefinition(slot: string): AdSlotDefinition {
  return (
    AD_SLOT_DEFINITIONS.find((d) => d.slot === slot) || {
      slot,
      label: slot,
      location: 'Penempatan kustom',
      recommendedSize: 'Responsif',
      defaultHeight: 120,
    }
  );
}

const ADSENSE_CLIENT_RE = /^ca-pub-\d{10,20}$/;

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function buildSandboxDoc(code: string, dark: boolean): string {
  const bg = dark ? '#14171D' : '#FFFFFF';
  const fg = dark ? '#E5E7EB' : '#111318';
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  html, body { margin: 0; padding: 0; background: ${bg}; color: ${fg}; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100%; overflow: hidden; }
  img, iframe { max-width: 100%; height: auto; }
</style>
</head>
<body>${code}</body>
</html>`;
}

interface AdPlacementProps {
  slot: string;
  ads: AdSlot[];
  adSettings?: AdNetworkSettings;
  isMember?: boolean;
  className?: string;
  onInternalAction?: (target: 'iklan' | 'redaksi' | 'membership') => void;
}

export function AdPlacement({
  slot,
  ads,
  adSettings,
  isMember = false,
  className = '',
  onInternalAction,
}: AdPlacementProps) {
  const [dismissed, setDismissed] = useState(false);
  const trackedRef = useRef<string | null>(null);
  const adsensePushedRef = useRef<string | null>(null);

  const hideForMember = Boolean(adSettings?.hideForMembers !== false && isMember);
  const activeAd = !hideForMember ? ads.find((a) => a.slot === slot && a.active) : undefined;
  const slotDef = getSlotDefinition(slot);
  const isSticky = slot === 'sticky_bottom';

  useEffect(() => {
    if (!activeAd || trackedRef.current === activeAd.id) return;
    trackedRef.current = activeAd.id;
    api.trackAdEvent(activeAd.id, 'impression').catch(() => undefined);
  }, [activeAd]);

  useEffect(() => {
    if (!activeAd || activeAd.adType !== 'adsense') return;
    const pubId = (activeAd.adClient || adSettings?.adsensePublisherId || '').trim();
    if (!ADSENSE_CLIENT_RE.test(pubId)) return;
    if (adsensePushedRef.current === activeAd.id) return;
    adsensePushedRef.current = activeAd.id;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // ignore adblock or duplicate push errors
    }
  }, [activeAd, adSettings?.adsensePublisherId]);

  if (hideForMember || dismissed) return null;

  // Render subtle placeholder if enabled in Admin so publisher can inspect empty ad zones
  if (!activeAd) {
    if (!adSettings?.showPlaceholders || isSticky) return null;
    return (
      <div
        className={`rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#14171D] px-4 py-5 text-center ${className}`}
      >
        <p className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
          Slot Iklan: {slotDef.label}
        </p>
        <p className="text-xs text-neutral-400 mt-1">
          {slotDef.location} · Rekomendasi {slotDef.recommendedSize}
        </p>
      </div>
    );
  }

  const adType = activeAd.adType || 'direct';
  const dark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  const wrapSticky = (inner: React.ReactNode) => {
    if (!isSticky) return inner;
    return (
      <div className="fixed left-0 right-0 bottom-16 md:bottom-0 z-30 bg-white/95 dark:bg-[#13161C]/95 backdrop-blur-md border-t border-neutral-200 dark:border-neutral-800 shadow-lg">
        <div className="max-w-5xl mx-auto px-3 py-2 relative">
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="absolute -top-3 right-3 w-6 h-6 rounded-full bg-neutral-800 text-white flex items-center justify-center shadow cursor-pointer"
            aria-label="Tutup iklan"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          {inner}
        </div>
      </div>
    );
  };

  // 1. Google AdSense
  if (adType === 'adsense') {
    const client = (activeAd.adClient || adSettings?.adsensePublisherId || '').trim();
    const validClient = ADSENSE_CLIENT_RE.test(client);
    const format = activeAd.adFormat || 'auto';
    const showDemo = !validClient || !activeAd.adSlotId;

    if (showDemo) {
      if (!adSettings?.showPlaceholders) return null;
      return wrapSticky(
        <div
          className={`rounded-xl border border-dashed border-[#0284C7]/50 bg-sky-50/40 dark:bg-sky-950/20 px-4 py-5 text-center ${className}`}
        >
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
            Google AdSense · {slotDef.label}
          </p>
          <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-1">
            Lengkapi Publisher ID (<code>ca-pub-...</code>) dan Ad Slot ID di Admin Redaksi untuk menayangkan iklan aktif.
          </p>
        </div>
      );
    }

    return wrapSticky(
      <div className={`space-y-1 ${className}`}>
        <p className="text-[10px] font-mono uppercase tracking-wider text-neutral-400 text-center">
          Iklan · Google AdSense
        </p>
        <div className="min-h-[60px] flex items-center justify-center overflow-hidden rounded-lg bg-neutral-50/60 dark:bg-[#14171D]/60">
          <ins
            className="adsbygoogle"
            style={{ display: 'block', width: '100%' }}
            data-ad-client={client}
            data-ad-slot={activeAd.adSlotId}
            data-ad-format={format}
            data-full-width-responsive="true"
          />
        </div>
      </div>
    );
  }

  // 2. Third-party Ad Network / Custom HTML & JS (Adsterra, MGID, PropellerAds, Taboola, etc.)
  if (adType === 'network') {
    const rawCode = (activeAd.customCode || '').trim();
    if (!rawCode) {
      if (!adSettings?.showPlaceholders) return null;
      return wrapSticky(
        <div
          className={`rounded-xl border border-dashed border-emerald-500/50 bg-emerald-50/40 dark:bg-emerald-950/20 px-4 py-5 text-center ${className}`}
        >
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#059669] dark:text-emerald-400">
            {activeAd.networkName || 'Jaringan Iklan'} · {slotDef.label}
          </p>
          <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-1">
            Tempel kode embed iklan di menu Admin Redaksi → Iklan &amp; Pesanan.
          </p>
        </div>
      );
    }

    const frameHeight = isSticky ? 60 : slotDef.defaultHeight;

    return wrapSticky(
      <div className={`space-y-1 ${className}`}>
        <p className="text-[10px] font-mono uppercase tracking-wider text-neutral-400 text-center">
          Iklan · {activeAd.networkName || 'Partner'}
        </p>
        <iframe
          title={activeAd.name || `Iklan ${slotDef.label}`}
          srcDoc={buildSandboxDoc(rawCode, dark)}
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
          loading="lazy"
          style={{ height: `${frameHeight}px` }}
          className="w-full border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#14171D]"
        />
      </div>
    );
  }

  // 3. Direct / Self-filled Custom Ad
  const handleDirectClick = () => {
    api.trackAdEvent(activeAd.id, 'click').catch(() => undefined);
    const url = (activeAd.targetUrl || '').trim();
    if (url === '#redaksi') {
      onInternalAction?.('redaksi');
      return;
    }
    if (url === '#membership') {
      onInternalAction?.('membership');
      return;
    }
    if (url === '#iklan' || !url) {
      onInternalAction?.('iklan');
    }
  };

  const externalHref = isSafeExternalUrl(activeAd.targetUrl || '') ? activeAd.targetUrl : undefined;
  const isCompact = slot === 'sidebar_mpu' || slot === 'in_article_mid';

  const cardInner = isCompact ? (
    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171A21] overflow-hidden hover:border-[#0284C7] transition-colors">
      <div className="h-[3px] w-full bergulir-brand-rule" />
      {activeAd.imageUrl && (
        <div className="w-full bg-neutral-100 dark:bg-neutral-900 overflow-hidden">
          <img
            src={activeAd.imageUrl}
            alt={activeAd.title}
            className="w-full max-h-52 object-cover"
          />
        </div>
      )}
      <div className="p-5 space-y-2.5 text-left">
        <p className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
          Iklan · {activeAd.sponsorName || 'Bergulir.com'}
        </p>
        <h3 className="text-base font-bold leading-snug text-[#111318] dark:text-white">
          {activeAd.title}
        </h3>
        {activeAd.subtitle && (
          <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
            {activeAd.subtitle}
          </p>
        )}
        <span className="inline-flex items-center gap-1.5 mt-1 px-4 py-2 text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-md transition-colors">
          <span>{activeAd.ctaText || 'Selengkapnya'}</span>
          {externalHref && <ExternalLink className="w-3 h-3" />}
        </span>
      </div>
    </div>
  ) : (
    <div className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#F6F7F9] dark:bg-[#171A21] overflow-hidden text-left hover:border-[#0284C7] transition-colors">
      <div className="h-[3px] w-full bergulir-brand-rule" />
      <div className={`${isSticky ? 'p-2.5 sm:px-4' : 'p-4 sm:px-6'} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="flex items-center gap-3.5 min-w-0">
          {activeAd.imageUrl && (
            <img
              src={activeAd.imageUrl}
              alt={activeAd.title}
              className={`${isSticky ? 'h-10 w-20' : 'h-14 w-28'} object-cover rounded border border-neutral-200 dark:border-neutral-700 shrink-0`}
            />
          )}
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
              Iklan · {activeAd.sponsorName || 'Bergulir.com'}
            </p>
            <p className="text-sm sm:text-base font-bold text-[#111318] dark:text-white truncate">
              {activeAd.title}
            </p>
            {!isSticky && activeAd.subtitle && (
              <p className="text-xs text-neutral-600 dark:text-neutral-400 truncate">
                {activeAd.subtitle}
              </p>
            )}
          </div>
        </div>
        <span className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#0284C7] text-white text-xs font-semibold whitespace-nowrap shrink-0">
          <span>{activeAd.ctaText || 'Selengkapnya'}</span>
          {externalHref && <ExternalLink className="w-3 h-3" />}
        </span>
      </div>
    </div>
  );

  if (externalHref) {
    return wrapSticky(
      <a
        href={externalHref}
        target="_blank"
        rel="noopener noreferrer sponsored"
        onClick={() => api.trackAdEvent(activeAd.id, 'click').catch(() => undefined)}
        className={`block ${className}`}
      >
        {cardInner}
      </a>
    );
  }

  return wrapSticky(
    <button
      type="button"
      onClick={handleDirectClick}
      className={`block w-full cursor-pointer ${className}`}
    >
      {cardInner}
    </button>
  );
}
