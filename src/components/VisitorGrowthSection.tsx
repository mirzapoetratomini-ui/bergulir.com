import { MessageCircle, Send, Share2, Sparkles } from 'lucide-react';
import type { Article } from '../types';
import { formatShortDate } from '../lib/format';
import { EditorialImage } from './EditorialImage';

interface SwipeStoriesProps {
  articles: Article[];
  onOpenArticle: (slug: string, article: Article) => void;
}

export function MobileSwipeStories({ articles, onOpenArticle }: SwipeStoriesProps) {
  const items = articles.slice(0, 6);
  if (items.length === 0) return null;

  return (
    <section aria-label="Sorotan Cepat Seluler" className="md:hidden pt-1 pb-7">
      <div className="px-4 flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-4 rounded-full bergulir-brand-rule" aria-hidden="true" />
          <h2 className="text-sm font-bold text-[#111318] dark:text-white">
            Geser Berita Pilihan
          </h2>
        </div>
        <span className="text-[11px] font-semibold text-[#0284C7] dark:text-sky-400">Geser →</span>
      </div>
      <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory px-4 pb-2 no-scrollbar scroll-px-4">
        {items.map((art) => (
          <button
            key={art.id}
            type="button"
            onClick={() => onOpenArticle(art.slug, art)}
            className="snap-start shrink-0 w-[80vw] max-w-[304px] text-left rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-[#171A21] shadow-sm active:scale-[0.99] transition-transform overflow-hidden cursor-pointer flex flex-col"
          >
            <EditorialImage
              src={art.featuredImage}
              alt={art.title}
              category={art.category}
              showFrame={Boolean(art.imageFrame)}
              frameSize="sm"
              className="aspect-[16/9] w-full"
            />
            <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
              <div className="space-y-1.5">
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 flex flex-wrap items-center gap-x-1.5">
                  <span className="font-semibold text-[#0284C7] dark:text-sky-400">{art.category}</span>
                  {art.sourceName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#059669] dark:text-emerald-400">{art.sourceName}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{formatShortDate(art.date)}</span>
                </p>
                <h3 className="text-[14px] font-bold leading-snug text-[#111318] dark:text-white line-clamp-2">
                  {art.title}
                </h3>
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

interface CommunityGrowthBannerProps {
  totalArticles: number;
  readTodayCount: number;
  onOpenRedaksi: () => void;
  onOpenIklan: () => void;
}

export function CommunityGrowthBanner({
  totalArticles,
  readTodayCount,
  onOpenRedaksi,
  onOpenIklan,
}: CommunityGrowthBannerProps) {
  const waUrl = `https://wa.me/?text=${encodeURIComponent(
    `Baca berita terbaru Sulawesi Tengah & nasional secara cepat dan berimbang di Bergulir.com: ${typeof window !== 'undefined' ? window.location.origin : 'https://bergulir.com'}`
  )}`;

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: 'Bergulir.com — Fakta yang Terus Bergulir',
        text: 'Baca berita terbaru Sulawesi Tengah & nasional secara cepat dan berimbang di Bergulir.com.',
        url: window.location.origin,
      });
    } catch {
      // user cancelled
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-[#F6F7F9] dark:bg-[#14171D] overflow-hidden">
        <div className="h-[3px] w-full bergulir-brand-rule" />
        <div className="p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Komunitas Pembaca Bergulir.com</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#111318] dark:text-white leading-tight">
              Ikut Mengabarkan Fakta dari Sekitar Anda
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-xl">
              Punya informasi penting, kegiatan warga, rilis instansi, atau laporan peristiwa di Sulawesi Tengah? Kirimkan langsung ke meja redaksi kami, atau bagikan portal ini ke grup Anda agar lebih banyak pembaca mendapat berita terpercaya.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
              <span>{totalArticles} arsip berita aktif</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#059669] dark:text-emerald-400">
                {readTodayCount > 0 ? `${readTodayCount} berita Anda baca di sesi ini` : 'Mulai baca berita hari ini'}
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3">
            {canNativeShare ? (
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Bagikan ke WhatsApp &amp; Sosial</span>
              </button>
            ) : (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Bagikan ke WhatsApp</span>
                <Share2 className="w-3.5 h-3.5 opacity-80" />
              </a>
            )}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onOpenRedaksi}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#111318] dark:bg-white text-white dark:text-[#111318] hover:bg-[#0284C7] dark:hover:bg-sky-400 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim Berita</span>
              </button>
              <button
                type="button"
                onClick={onOpenIklan}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#171A21] text-[#111318] dark:text-white hover:border-[#0284C7] text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>Pasang Iklan</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
