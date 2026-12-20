import { useEffect, useState } from 'react';
import { ArrowRight, Globe2, Newspaper } from 'lucide-react';
import type { Article } from '../types';
import { api } from '../lib/api';
import { formatRelativeTime, formatShortDate } from '../lib/format';
import { EditorialImage } from './EditorialImage';

interface NationalMediaSectionProps {
  onOpenArticle: (slug: string, article: Article) => void;
  onOpenIndex: (categorySlug: string) => void;
}

const TABS: Array<{ id: string; label: string; categoryParam?: string; curatedOnly?: boolean }> = [
  { id: 'semua', label: 'Semua Kurasi', curatedOnly: true },
  { id: 'nasional', label: 'Nasional', categoryParam: 'nasional' },
  { id: 'olahraga', label: 'Olahraga', categoryParam: 'olahraga' },
  { id: 'otomotif', label: 'Otomotif', categoryParam: 'otomotif' },
  { id: 'pendidikan', label: 'Pendidikan', categoryParam: 'pendidikan' },
  { id: 'ekonomi', label: 'Ekonomi', categoryParam: 'ekonomi-wisata' },
  { id: 'politik-hukum', label: 'Politik & Hukum', categoryParam: 'politik,hukum-kriminal,pemerintahan' },
  { id: 'teknologi', label: 'Teknologi', categoryParam: 'teknologi' },
  { id: 'dunia', label: 'Dunia', categoryParam: 'dunia' },
];

export function NationalMediaSection({
  onOpenArticle,
  onOpenIndex,
}: NationalMediaSectionProps) {
  const [activeTab, setActiveTab] = useState<string>('semua');
  const [items, setItems] = useState<Article[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const tab = TABS.find((t) => t.id === activeTab) || TABS[0];
    let cancelled = false;
    setLoading(true);
    api
      .getPosts({
        status: 'published',
        sort: 'newest',
        limit: 9,
        page: 1,
        curated: tab.curatedOnly ? 'true' : undefined,
        category: tab.categoryParam,
      })
      .then((res) => {
        if (cancelled) return;
        if (tab.curatedOnly && res.items.length === 0) {
          // Fallback politely to Nasional/Dunia/Teknologi if auto-scan hasn't finished its very first run
          return api
            .getPosts({
              status: 'published',
              sort: 'newest',
              limit: 9,
              page: 1,
              category: 'nasional,dunia,teknologi',
            })
            .then((fallbackRes) => {
              if (!cancelled) setItems(fallbackRes.items);
            });
        }
        setItems(res.items);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const lead = items[0];
  const subCards = items.slice(1, 3);
  const sideList = items.slice(3, 9);
  const currentTabObj = TABS.find((t) => t.id === activeTab) || TABS[0];

  const handleOpenSeeAll = () => {
    if (currentTabObj.categoryParam && !currentTabObj.categoryParam.includes(',')) {
      onOpenIndex(currentTabObj.categoryParam);
    } else if (currentTabObj.id === 'politik-hukum') {
      onOpenIndex('pemerintahan');
    } else {
      onOpenIndex('nasional');
    }
  };

  return (
    <section
      aria-label="Kolom Media Nasional & Dunia"
      className="bg-white dark:bg-[#0E1015] border-b border-neutral-200 dark:border-neutral-800 py-12"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b-2 border-[#0B2545] dark:border-sky-400 pb-3.5">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-[#0284C7] dark:text-sky-400">
              <Globe2 className="w-3.5 h-3.5" />
              Kurasi Media Nasional &amp; Dunia
            </p>
            <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#111318] dark:text-white mt-0.5">
              Lintas Nasional, Dunia, Teknologi &amp; Hukum
            </h2>
          </div>

          <button
            type="button"
            onClick={handleOpenSeeAll}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer shrink-0 self-start md:self-auto"
          >
            Indeks {currentTabObj.id === 'semua' ? 'Nasional' : currentTabObj.label}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0B2545] dark:bg-[#0284C7] text-white border-[#0B2545] dark:border-[#0284C7]'
                    : 'bg-[#F8FAFC] dark:bg-[#161A22] text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-[#0284C7]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse">
            <div className="lg:col-span-7 space-y-4">
              <div className="aspect-[16/9] rounded-xl bg-neutral-200 dark:bg-neutral-800" />
              <div className="h-6 w-3/4 rounded bg-neutral-200 dark:bg-neutral-800" />
              <div className="h-4 w-full rounded bg-neutral-200 dark:bg-neutral-800" />
            </div>
            <div className="lg:col-span-5 space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-20 rounded-lg bg-neutral-200 dark:bg-neutral-800" />
              ))}
            </div>
          </div>
        ) : !lead ? (
          <div className="p-8 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 text-center space-y-2">
            <Newspaper className="w-6 h-6 text-neutral-400 mx-auto" />
            <p className="text-sm font-semibold text-[#111318] dark:text-white">
              Belum ada artikel kurasi pada topik {currentTabObj.label}
            </p>
            <p className="text-xs text-neutral-500">
              Pemindaian otomatis sedang menyiapkan berita terbaru dari media nasional.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Main Column (Lead + 2 sub-cards) */}
            <div className="lg:col-span-7 space-y-6">
              <article className="group">
                <button
                  type="button"
                  onClick={() => onOpenArticle(lead.slug, lead)}
                  className="block w-full text-left cursor-pointer mb-3.5 rounded-xl overflow-hidden border border-neutral-200/80 dark:border-neutral-800"
                >
                  <EditorialImage
                    src={lead.featuredImage}
                    alt={lead.title}
                    category={lead.category}
                    showFrame={Boolean(lead.imageFrame)}
                    frameSize="md"
                    className="aspect-[16/9] w-full"
                    imgClassName="group-hover:scale-[1.03]"
                  />
                </button>
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2">
                  <span className="font-bold text-[#0284C7] dark:text-sky-400">
                    {lead.category}
                  </span>
                  {lead.sourceName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#059669] dark:text-emerald-400">
                        {lead.sourceName}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <time dateTime={lead.date}>{formatRelativeTime(lead.date)}</time>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold leading-snug tracking-[-0.02em] text-[#111318] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors mb-2">
                  <button
                    type="button"
                    onClick={() => onOpenArticle(lead.slug, lead)}
                    className="text-left cursor-pointer"
                  >
                    {lead.title}
                  </button>
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed line-clamp-2">
                  {lead.excerpt}
                </p>
              </article>

              {subCards.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-neutral-200 dark:border-neutral-800">
                  {subCards.map((art) => (
                    <article key={art.id} className="group flex flex-col">
                      <button
                        type="button"
                        onClick={() => onOpenArticle(art.slug, art)}
                        className="block w-full text-left cursor-pointer mb-2.5 rounded-lg overflow-hidden border border-neutral-200/70 dark:border-neutral-800"
                      >
                        <EditorialImage
                          src={art.featuredImage}
                          alt={art.title}
                          category={art.category}
                          showFrame={Boolean(art.imageFrame)}
                          frameSize="sm"
                          className="aspect-[16/9] w-full"
                          imgClassName="group-hover:scale-105"
                        />
                      </button>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mb-1 flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#0284C7] dark:text-sky-400">
                          {art.category}
                        </span>
                        {art.sourceName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#059669] dark:text-emerald-400">
                              {art.sourceName}
                            </span>
                          </>
                        )}
                      </p>
                      <h4 className="text-[15px] font-bold leading-snug text-[#111318] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors line-clamp-2">
                        <button
                          type="button"
                          onClick={() => onOpenArticle(art.slug, art)}
                          className="text-left cursor-pointer"
                        >
                          {art.title}
                        </button>
                      </h4>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: Dedicated Curated Feed List */}
            <div className="lg:col-span-5 lg:border-l lg:border-neutral-200 dark:lg:border-neutral-800 lg:pl-8">
              <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-neutral-300 dark:border-neutral-700">
                <h3 className="text-sm font-bold text-[#111318] dark:text-white">
                  Terbaru dari Media Nasional
                </h3>
                <span className="text-[11px] text-neutral-500 tabular-nums">
                  {sideList.length} berita
                </span>
              </div>

              {sideList.length === 0 ? (
                <p className="py-6 text-xs text-neutral-500">
                  Artikel tambahan akan muncul di sini seiring pembaruan feed media nasional.
                </p>
              ) : (
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {sideList.map((art) => (
                    <article key={art.id} className="py-3.5 first:pt-2 group">
                      <div className="grid grid-cols-12 gap-3.5 items-start">
                        <button
                          type="button"
                          onClick={() => onOpenArticle(art.slug, art)}
                          className="col-span-4 block cursor-pointer rounded-md overflow-hidden border border-neutral-200/70 dark:border-neutral-800"
                        >
                          <EditorialImage
                            src={art.featuredImage}
                            alt={art.title}
                            category={art.category}
                            showFrame={Boolean(art.imageFrame)}
                            frameSize="sm"
                            className="aspect-[16/10] w-full"
                            imgClassName="group-hover:scale-105"
                          />
                        </button>
                        <div className="col-span-8 min-w-0 space-y-1">
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 flex flex-wrap items-center gap-1">
                            <span className="font-semibold text-[#0284C7] dark:text-sky-400">
                              {art.category}
                            </span>
                            {art.sourceName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-[#059669] dark:text-emerald-400">
                                  {art.sourceName}
                                </span>
                              </>
                            )}
                          </p>
                          <h4 className="text-[13.5px] sm:text-sm font-bold leading-snug text-[#111318] dark:text-neutral-100 group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors line-clamp-2">
                            <button
                              type="button"
                              onClick={() => onOpenArticle(art.slug, art)}
                              className="text-left cursor-pointer"
                            >
                              {art.title}
                            </button>
                          </h4>
                          <p className="text-[11px] text-neutral-400">
                            {formatShortDate(art.date)}
                          </p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
