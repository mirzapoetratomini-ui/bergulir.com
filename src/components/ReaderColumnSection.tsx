import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  Eye,
  Feather,
  Heart,
  MapPin,
  PenLine,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ReaderWork, ReaderWorkCategory } from '../types';
import { api } from '../lib/api';
import { formatNumber, formatShortDate } from '../lib/format';
import { ReaderWorkSubmitModal } from './ReaderWorkSubmitModal';

interface ReaderColumnSectionProps {
  onOpenColumn: (opts?: { workSlug?: string; openSubmit?: boolean }) => void;
}

const QUICK_CATEGORIES: ReaderWorkCategory[] = [
  'Puisi',
  'Cerpen',
  'Esai & Opini',
  'Catatan Perjalanan',
  'Karya Lain',
];

function isSafeReaderImageUrl(url?: string): boolean {
  return Boolean(url && url.startsWith('/api/uploads/reader-works/'));
}

export function ReaderColumnSection({ onOpenColumn }: ReaderColumnSectionProps) {
  const [works, setWorks] = useState<ReaderWork[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitCategory, setSubmitCategory] = useState<ReaderWorkCategory>('Puisi');
  const [publishedBanner, setPublishedBanner] = useState<ReaderWork | null>(null);

  const loadLatestWorks = useCallback(() => {
    setLoading(true);
    api
      .getReaderWorks({ sort: 'newest', limit: 4, page: 1 })
      .then((res) => {
        setWorks(res.items || []);
        setTotal(res.total || 0);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadLatestWorks();
  }, [loadLatestWorks]);

  const openSubmit = (cat: ReaderWorkCategory = 'Puisi') => {
    setSubmitCategory(cat);
    setSubmitOpen(true);
  };

  return (
    <section
      id="kolom-pembaca-beranda"
      aria-label="Ruang Publish Karya Pembaca"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12"
    >
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-gradient-to-br from-[#F6F7F9] via-white to-sky-50/50 dark:from-[#13161C] dark:via-[#11141A] dark:to-sky-950/20 overflow-hidden">
        {/* Section Header */}
        <div className="px-5 sm:px-8 py-5 sm:py-6 border-b border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
              <Feather className="w-3.5 h-3.5" />
              <span>Kolom Pembaca · Ruang Terbuka di Beranda</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-[-0.015em] text-[#111318] dark:text-white leading-tight">
              Panggung Karya Pembaca
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl">
              Tempat khusus di beranda untuk mempublikasikan puisi, cerpen, esai, catatan perjalanan, lengkap dengan foto ilustrasi Anda.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenColumn()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:border-[#0284C7] bg-white dark:bg-[#171A21] text-xs sm:text-sm font-semibold text-neutral-800 dark:text-neutral-200 transition-colors cursor-pointer shrink-0 self-start sm:self-auto whitespace-nowrap"
          >
            <span>{total > 0 ? `Semua Karya (${total})` : 'Buka Kolom'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Success Toast after direct publish from Homepage */}
        {publishedBanner && (
          <div className="mx-5 sm:mx-8 mt-5 p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs sm:text-sm text-emerald-900 dark:text-emerald-100 flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 min-w-0">
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">
                Karya <strong>&ldquo;{publishedBanner.title}&rdquo;</strong> berhasil ditayangkan di beranda!
              </span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenColumn({ workSlug: publishedBanner.slug })}
                className="px-3 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Baca Penuh
              </button>
              <button
                type="button"
                onClick={() => setPublishedBanner(null)}
                className="p-1 text-emerald-700 dark:text-emerald-300 hover:opacity-70 cursor-pointer"
                aria-label="Tutup pemberitahuan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Dual-Zone Layout: Dedicated Publish Slot + Live Showcase */}
        <div className="p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-stretch">
          {/* Dedicated Publish Panel */}
          <div className="lg:col-span-4 rounded-xl bg-[#111318] dark:bg-[#0D1117] border border-neutral-800 p-5 sm:p-6 text-white flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-400">
                <PenLine className="w-3.5 h-3.5" />
                <span>Publish Langsung dari Beranda</span>
              </span>
              <h3 className="font-serif text-xl sm:text-2xl font-bold leading-snug text-white">
                Punya naskah &amp; foto? Tayangkan sekarang.
              </h3>
              <p className="text-xs sm:text-[13px] text-neutral-300 leading-relaxed">
                Pilih jenis karya di bawah untuk langsung membuka meja tulis, unggah foto pendukung, lalu publikasikan ke Kolom Pembaca.
              </p>

              <div className="pt-1 flex flex-wrap gap-1.5">
                {QUICK_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => openSubmit(cat)}
                    className="min-h-[34px] px-3 py-1 rounded-full bg-white/10 hover:bg-sky-500 border border-white/15 hover:border-sky-400 text-[11px] font-semibold text-neutral-100 hover:text-[#0E1015] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    + {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-white/10">
              <div className="flex items-center gap-2 text-[11px] text-neutral-300">
                <Camera className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Mendukung upload foto ilustrasi (JPG, PNG, WebP)</span>
              </div>

              <button
                type="button"
                onClick={() => openSubmit('Puisi')}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#0E1015] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <PenLine className="w-4 h-4" />
                <span>Tulis &amp; Publish Karya</span>
              </button>

              <p className="text-[10.5px] leading-relaxed text-neutral-400">
                Independen dari redaksi. Isi karya dan foto sepenuhnya tanggung jawab penulis.
              </p>
            </div>
          </div>

          {/* Showcase Area */}
          <div className="lg:col-span-8 flex flex-col justify-between">
            {loading && works.length === 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-full">
                <div className="h-56 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100/70 dark:bg-[#171A21] animate-pulse" />
                <div className="h-56 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100/70 dark:bg-[#171A21] animate-pulse" />
              </div>
            ) : works.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-full">
                {works.map((work) => {
                  const hasPhoto = isSafeReaderImageUrl(work.imageUrl);
                  return (
                    <button
                      key={work.id}
                      type="button"
                      onClick={() => onOpenColumn({ workSlug: work.slug })}
                      className="text-left rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-[#181C24] hover:border-[#0284C7]/60 dark:hover:border-sky-500/60 overflow-hidden flex flex-col justify-between transition-colors cursor-pointer group"
                    >
                      <div>
                        {hasPhoto && (
                          <div className="aspect-[16/9] w-full bg-neutral-100 dark:bg-neutral-900 overflow-hidden border-b border-neutral-200/70 dark:border-neutral-800">
                            <img
                              src={work.imageUrl}
                              alt={work.title}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </div>
                        )}
                        <div className="p-4 sm:p-5 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-[#0284C7] dark:text-sky-400">
                              {work.category}
                            </span>
                            <span className="text-neutral-400">
                              {formatShortDate(work.createdAt)}
                            </span>
                          </div>
                          <h3 className="font-serif text-lg font-bold leading-snug text-[#111318] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors line-clamp-2">
                            {work.title}
                          </h3>
                          <p
                            className={`text-xs sm:text-[13px] text-neutral-600 dark:text-neutral-400 leading-relaxed ${
                              hasPhoto ? 'line-clamp-2' : 'line-clamp-4'
                            } ${work.category === 'Puisi' ? 'font-serif italic whitespace-pre-line' : ''}`}
                          >
                            {work.excerpt}
                          </p>
                        </div>
                      </div>

                      <div className="px-4 sm:px-5 py-3 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-neutral-700 dark:text-neutral-300 truncate inline-flex items-center gap-1 min-w-0">
                          <span className="truncate">{work.authorName}</span>
                          {work.authorCity && (
                            <span className="text-neutral-400 font-normal inline-flex items-center gap-0.5 shrink-0">
                              <MapPin className="w-3 h-3" />
                              {work.authorCity}
                            </span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-2.5 text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
                          <span className="inline-flex items-center gap-0.5">
                            <Eye className="w-3 h-3" />
                            {formatNumber(work.views)}
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <Heart className="w-3 h-3" />
                            {formatNumber(work.likes)}
                          </span>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="h-full min-h-[260px] rounded-xl border-2 border-dashed border-neutral-300 dark:border-neutral-700 bg-white/70 dark:bg-[#171A21]/60 p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-400 flex items-center justify-center">
                  <Feather className="w-6 h-6" />
                </div>
                <div className="space-y-1.5 max-w-md">
                  <h3 className="font-serif text-xl font-bold text-[#111318] dark:text-white">
                    Slot Karya Pembaca Menunggu Karya Pertama
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    Karya puisi, cerpen, esai, maupun foto ilustrasi yang Anda kirimkan akan langsung tampil di ruang ini agar bisa dibaca dan diapresiasi seluruh pengunjung.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openSubmit('Puisi')}
                  className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Camera className="w-4 h-4" />
                  <span>Unggah Foto &amp; Tulis Karya</span>
                </button>
                <div className="max-w-lg flex items-start gap-2 text-left text-[11px] text-amber-900 dark:text-amber-200 bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 rounded-lg px-3.5 py-2.5">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                  <p className="leading-relaxed">
                    Seluruh karya tidak berkaitan dengan sikap atau produk redaksi Bergulir.com dan tanggung jawab penuh berada pada penulis.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {submitOpen && (
        <ReaderWorkSubmitModal
          initialCategory={submitCategory}
          onClose={() => setSubmitOpen(false)}
          onPublished={(created) => {
            setSubmitOpen(false);
            setPublishedBanner(created);
            loadLatestWorks();
          }}
        />
      )}
    </section>
  );
}
