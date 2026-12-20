import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Eye,
  Feather,
  Heart,
  MapPin,
  PenLine,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ReaderWork, ReaderWorkCategory } from '../types';
import { api } from '../lib/api';
import { formatIndonesianDate, formatNumber } from '../lib/format';
import { ReaderWorkSubmitModal } from './ReaderWorkSubmitModal';

interface ReaderColumnPageProps {
  initialWorkSlug?: string;
  openSubmitOnMount?: boolean;
  onWorkUrlChange?: (slug?: string) => void;
  onBackHome: () => void;
}

const LIKED_WORKS_KEY = 'bergulir_liked_reader_works_v1';

const CATEGORIES: Array<'Semua' | ReaderWorkCategory> = [
  'Semua',
  'Puisi',
  'Cerpen',
  'Esai & Opini',
  'Catatan Perjalanan',
  'Karya Lain',
];

const CATEGORY_BADGE_STYLE: Record<ReaderWorkCategory, string> = {
  Puisi: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/70',
  Cerpen: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70',
  'Esai & Opini': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
  'Catatan Perjalanan': 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/70',
  'Karya Lain': 'bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700',
};

function readLikedIds(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(LIKED_WORKS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function isSafeReaderImageUrl(url?: string): boolean {
  return Boolean(url && url.startsWith('/api/uploads/reader-works/'));
}

export function ReaderColumnPage({
  initialWorkSlug,
  openSubmitOnMount = false,
  onWorkUrlChange,
  onBackHome,
}: ReaderColumnPageProps) {
  const [works, setWorks] = useState<ReaderWork[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState<'Semua' | ReaderWorkCategory>('Semua');
  const [sort, setSort] = useState<'newest' | 'popular'>('newest');
  const [query, setQuery] = useState('');

  const [activeWork, setActiveWork] = useState<ReaderWork | null>(null);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>(() => readLikedIds());
  const [copiedId, setCopiedId] = useState<string>('');

  const [submitOpen, setSubmitOpen] = useState(openSubmitOnMount);
  const [submitSuccess, setSubmitSuccess] = useState('');

  const loadWorks = useCallback(
    async (nextPage: number, append = false) => {
      setLoading(true);
      try {
        const res = await api.getReaderWorks({
          category: category === 'Semua' ? undefined : category,
          q: query.trim() || undefined,
          sort,
          page: nextPage,
          limit: 12,
        });
        setWorks((prev) => (append ? [...prev, ...res.items] : res.items));
        setTotal(res.total);
        setPage(res.page);
        setTotalPages(res.totalPages);
      } catch {
        if (!append) setWorks([]);
      } finally {
        setLoading(false);
      }
    },
    [category, query, sort]
  );

  useEffect(() => {
    loadWorks(1, false).catch(() => undefined);
  }, [loadWorks]);

  useEffect(() => {
    if (!initialWorkSlug) return;
    api
      .getReaderWork(initialWorkSlug)
      .then((work) => {
        setActiveWork(work);
        api
          .recordReaderWorkView(work.id)
          .then((r) => {
            setActiveWork((curr) => (curr && curr.id === work.id ? { ...curr, views: r.views } : curr));
          })
          .catch(() => undefined);
      })
      .catch(() => undefined);
  }, [initialWorkSlug]);

  const openWork = (work: ReaderWork) => {
    setActiveWork(work);
    onWorkUrlChange?.(work.slug);
    api
      .recordReaderWorkView(work.id)
      .then((r) => {
        setWorks((prev) => prev.map((w) => (w.id === work.id ? { ...w, views: r.views } : w)));
        setActiveWork((curr) => (curr && curr.id === work.id ? { ...curr, views: r.views } : curr));
      })
      .catch(() => undefined);
  };

  const closeWork = () => {
    setActiveWork(null);
    onWorkUrlChange?.(undefined);
  };

  const handleLike = async (work: ReaderWork) => {
    if (likedIds[work.id]) return;
    try {
      const res = await api.likeReaderWork(work.id);
      const next = { ...likedIds, [work.id]: true };
      setLikedIds(next);
      localStorage.setItem(LIKED_WORKS_KEY, JSON.stringify(next));
      setWorks((prev) => prev.map((w) => (w.id === work.id ? { ...w, likes: res.likes } : w)));
      setActiveWork((curr) => (curr && curr.id === work.id ? { ...curr, likes: res.likes } : curr));
    } catch {
      // ignore error
    }
  };

  const handleCopyShareLink = async (work: ReaderWork) => {
    const shareUrl = `${window.location.origin}/?view=pembaca&karya=${encodeURIComponent(work.slug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(work.id);
      setTimeout(() => setCopiedId(''), 2200);
    } catch {
      // ignore clipboard fallback failure
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#0284C7] dark:hover:text-sky-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Beranda
        </button>
        <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
          {formatNumber(total)} karya terbit
        </span>
      </div>

      {/* Hero Header */}
      <section className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-gradient-to-br from-[#F6F7F9] via-white to-sky-50/60 dark:from-[#14171D] dark:via-[#11141A] dark:to-sky-950/20 p-6 sm:p-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
              <Feather className="w-4 h-4" />
              <span>Ruang Sastra &amp; Ekspresi Publik</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-[-0.02em] text-[#111318] dark:text-white leading-tight">
              Kolom Pembaca
            </h1>
            <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-300 leading-relaxed">
              Wadah terbuka bagi masyarakat untuk berbagi <strong>puisi</strong>, <strong>cerpen</strong>, <strong>esai</strong>, catatan perjalanan, maupun karya tulis lainnya lengkap dengan foto ilustrasi. Kiriman Anda langsung hadir untuk dibaca bersama.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSubmitOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#111318] dark:bg-sky-500 hover:bg-[#0284C7] dark:hover:bg-sky-400 text-white dark:text-[#0E1015] text-sm font-bold shadow-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <PenLine className="w-4 h-4" />
            <span>Kirim Karya Sekarang</span>
          </button>
        </div>

        {/* Independent Disclaimer */}
        <div className="mt-7 p-4 rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/30 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-[13px] text-amber-950 dark:text-amber-100 leading-relaxed">
            <p className="font-bold mb-0.5">Disclaimer: Bukan Produk Redaksi</p>
            <p className="text-amber-900/90 dark:text-amber-200/90">
              Seluruh naskah puisi, cerpen, esai, foto, dan karya lain di Kolom Pembaca dikirimkan langsung oleh pembaca dan <strong>tidak berkaitan dengan sikap atau produk jurnalistik redaksi Bergulir.com</strong>. Keaslian karya, hak cipta foto, sudut pandang, serta tanggung jawab hukum sepenuhnya berada pada masing-masing penulis.
            </p>
          </div>
        </div>
      </section>

      {submitSuccess && (
        <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-sm text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            {submitSuccess}
          </span>
          <button
            type="button"
            onClick={() => setSubmitSuccess('')}
            className="text-emerald-700 dark:text-emerald-300 hover:opacity-70 cursor-pointer"
            aria-label="Tutup pemberitahuan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0284C7] text-white border-[#0284C7]'
                    : 'bg-white dark:bg-[#13161C] text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-[#0284C7]/60'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul atau penulis…"
              className="w-full pl-8 pr-3 py-1.5 text-xs sm:text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#13161C] text-neutral-900 dark:text-white focus:outline-none focus:border-[#0284C7]"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as 'newest' | 'popular')}
            className="px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#13161C] text-neutral-900 dark:text-white cursor-pointer"
          >
            <option value="newest">Terbaru</option>
            <option value="popular">Terpopuler</option>
          </select>
        </div>
      </div>

      {/* Works Grid */}
      {loading && works.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-60 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100/70 dark:bg-[#14171D] animate-pulse"
            />
          ))}
        </div>
      ) : works.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-[#F6F7F9]/70 dark:bg-[#13161C] py-16 px-6 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-full bg-sky-100 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-400 flex items-center justify-center">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-bold text-[#111318] dark:text-white">
              {query.trim() || category !== 'Semua'
                ? 'Belum ada karya yang cocok'
                : 'Belum ada karya pembaca yang masuk'}
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {query.trim() || category !== 'Semua'
                ? 'Coba ubah kata kunci pencarian atau pilih kategori lain.'
                : 'Jadilah penulis pertama yang mengisi ruang sastra dan ekspresi ini dengan puisi, cerpen, esai, foto ilustrasi, atau karya terbaik Anda.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSubmitOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold cursor-pointer"
          >
            <PenLine className="w-4 h-4" />
            Tulis &amp; Kirim Karya Pertama
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {works.map((work) => {
              const isPoem = work.category === 'Puisi';
              const liked = Boolean(likedIds[work.id]);
              const hasPhoto = isSafeReaderImageUrl(work.imageUrl);
              return (
                <article
                  key={work.id}
                  className="group rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] hover:border-[#0284C7]/60 dark:hover:border-sky-500/60 transition-colors overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    {hasPhoto && (
                      <button
                        type="button"
                        onClick={() => openWork(work)}
                        className="block w-full aspect-[16/10] bg-neutral-100 dark:bg-neutral-900 overflow-hidden border-b border-neutral-200/70 dark:border-neutral-800 cursor-pointer"
                      >
                        <img
                          src={work.imageUrl}
                          alt={work.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </button>
                    )}

                    <div className="p-6 pb-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-bold rounded-full border ${
                            CATEGORY_BADGE_STYLE[work.category] || CATEGORY_BADGE_STYLE['Karya Lain']
                          }`}
                        >
                          {work.category}
                        </span>
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                          {formatIndonesianDate(work.createdAt)}
                        </span>
                      </div>

                      <h2 className="font-serif text-xl font-bold leading-snug text-[#111318] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors">
                        <button
                          type="button"
                          onClick={() => openWork(work)}
                          className="text-left cursor-pointer"
                        >
                          {work.title}
                        </button>
                      </h2>

                      <p
                        className={`text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed ${
                          hasPhoto ? 'line-clamp-3' : 'line-clamp-4'
                        } ${isPoem ? 'font-serif italic whitespace-pre-line' : ''}`}
                      >
                        {work.excerpt}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 py-4 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-neutral-900 dark:text-neutral-100 truncate">
                          {work.authorName}
                        </p>
                        {work.authorCity && (
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 inline-flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span>{work.authorCity}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400 shrink-0 tabular-nums">
                        <span className="inline-flex items-center gap-1" title="Jumlah dibaca">
                          <Eye className="w-3.5 h-3.5" />
                          {formatNumber(work.views)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleLike(work)}
                          disabled={liked}
                          className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            liked
                              ? 'text-rose-600 dark:text-rose-400 font-semibold'
                              : 'hover:text-rose-600 dark:hover:text-rose-400'
                          }`}
                          aria-label="Apresiasi karya"
                        >
                          <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                          {formatNumber(work.likes)}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-neutral-400 dark:text-neutral-500">
                        Tanggung jawab penulis · Bukan redaksi
                      </span>
                      <button
                        type="button"
                        onClick={() => openWork(work)}
                        className="font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Baca penuh
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {page < totalPages && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={() => loadWorks(page + 1, true)}
                disabled={loading}
                className="px-6 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-semibold text-neutral-800 dark:text-neutral-200 hover:border-[#0284C7] cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Memuat…' : 'Muat Lebih Banyak'}
              </button>
            </div>
          )}
        </>
      )}

      {/* Submission Modal */}
      {submitOpen && (
        <ReaderWorkSubmitModal
          initialCategory={category === 'Semua' ? 'Puisi' : category}
          onClose={() => setSubmitOpen(false)}
          onPublished={async (created) => {
            setSubmitOpen(false);
            setSubmitSuccess(`Karya "${created.title}" berhasil ditayangkan di Kolom Pembaca.`);
            setCategory('Semua');
            setSort('newest');
            await loadWorks(1, false);
            openWork(created);
          }}
        />
      )}

      {/* Reader Modal */}
      {activeWork && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="baca-karya-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeWork();
          }}
        >
          <article className="w-full max-w-3xl rounded-t-3xl sm:rounded-2xl animate-sheet-up bg-white dark:bg-[#13161C] border border-neutral-200 dark:border-neutral-800 shadow-2xl mt-auto sm:my-auto max-h-[92vh] overflow-y-auto pb-[max(env(safe-area-inset-bottom,0px),12px)] sm:pb-0">
            <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#13161C]/95 backdrop-blur border-b border-neutral-200 dark:border-neutral-800 px-5 sm:px-8 pt-2 sm:pt-4 pb-3 sm:pb-4">
              <div className="sm:hidden w-10 h-1 bg-neutral-300 dark:bg-neutral-700 rounded-full mx-auto mb-2.5" aria-hidden="true" />
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 min-w-0 text-xs">
                  <span className="font-bold text-[#0284C7] dark:text-sky-400 shrink-0">
                    {activeWork.category}
                  </span>
                  <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">·</span>
                  <span className="text-neutral-500 dark:text-neutral-400 truncate">
                    Kolom Pembaca
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closeWork}
                  className="w-11 h-11 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center justify-center text-neutral-600 dark:text-neutral-300 cursor-pointer shrink-0"
                  aria-label="Tutup bacaan"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="px-6 sm:px-12 py-8 sm:py-10 space-y-8">
              <header className={`space-y-3 ${activeWork.category === 'Puisi' ? 'text-center' : ''}`}>
                <h2
                  id="baca-karya-title"
                  className="font-serif text-2xl sm:text-4xl font-bold leading-tight text-[#111318] dark:text-white"
                >
                  {activeWork.title}
                </h2>
                <div
                  className={`flex flex-wrap items-center gap-2 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 ${
                    activeWork.category === 'Puisi' ? 'justify-center' : ''
                  }`}
                >
                  <span className="font-bold text-[#111318] dark:text-neutral-100">
                    {activeWork.authorName}
                  </span>
                  {activeWork.authorCity && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{activeWork.authorCity}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{formatIndonesianDate(activeWork.createdAt)}</span>
                </div>
              </header>

              {isSafeReaderImageUrl(activeWork.imageUrl) && (
                <figure className="overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900">
                  <img
                    src={activeWork.imageUrl}
                    alt={activeWork.title}
                    className="w-full max-h-[460px] object-cover"
                  />
                </figure>
              )}

              <div
                className={`whitespace-pre-wrap text-neutral-800 dark:text-neutral-200 ${
                  activeWork.category === 'Puisi'
                    ? 'font-serif text-lg sm:text-[1.22rem] leading-[2] text-center max-w-xl mx-auto py-4'
                    : 'text-[15px] sm:text-base leading-[1.9]'
                }`}
              >
                {activeWork.content}
              </div>

              {activeWork.authorBio && (
                <div className="pt-5 border-t border-neutral-200 dark:border-neutral-800 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
                  <span className="font-bold text-[#111318] dark:text-neutral-100">Tentang Penulis: </span>
                  {activeWork.authorBio}
                </div>
              )}

              {/* Actions */}
              <div className="pt-5 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="w-4 h-4" />
                    {formatNumber(activeWork.views)} dibaca
                  </span>
                  <button
                    type="button"
                    onClick={() => handleLike(activeWork)}
                    disabled={Boolean(likedIds[activeWork.id])}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border transition-colors cursor-pointer ${
                      likedIds[activeWork.id]
                        ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-300 font-semibold'
                        : 'border-neutral-300 dark:border-neutral-700 hover:border-rose-400 hover:text-rose-600'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${likedIds[activeWork.id] ? 'fill-current' : ''}`} />
                    <span>{likedIds[activeWork.id] ? 'Diapresiasi' : 'Apresiasi'}</span>
                    <span>({formatNumber(activeWork.likes)})</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyShareLink(activeWork)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-200 hover:border-[#0284C7] cursor-pointer"
                >
                  {copiedId === activeWork.id ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span>Tautan Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Salin Tautan</span>
                    </>
                  )}
                </button>
              </div>

              {/* Mandatory Disclaimer Footer */}
              <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/50 text-xs text-amber-950 dark:text-amber-100 leading-relaxed flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <p>
                  <strong>Catatan Tanggung Jawab:</strong> Karya ini dikirimkan secara mandiri oleh pembaca (<strong>{activeWork.authorName}</strong>) di Kolom Pembaca dan bukan merupakan produk jurnalistik maupun cerminan sikap redaksi Bergulir.com. Seluruh isi, foto, dan dampak hukum sepenuhnya menjadi tanggung jawab penulis.
                </p>
              </div>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
