import { Rss, FileCode2 } from 'lucide-react';
import type { AppView, StaticPage, TaxonomyItem } from '../types';
import { SULTENG_REGIONS } from '../lib/sultengRegions';

interface FooterProps {
  categories: TaxonomyItem[];
  pages: StaticPage[];
  onNavigate: (view: AppView, opts?: { category?: string; pageSlug?: string }) => void;
}

export function Footer({ categories, pages, onNavigate }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-neutral-200 dark:border-neutral-800 bg-[#F6F7F9] dark:bg-[#13151B] mt-20 no-print">
      <div className="h-[3px] w-full bergulir-brand-rule" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <img
              src="/assets/aistudio/cropped-Untitled-design_20260114_220743_0000__1__3a1b2366.png"
              alt="Bergulir.com"
              className="h-10 w-auto object-contain dark:bg-white/95 dark:px-2.5 dark:py-1 dark:rounded"
            />
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-sm">
              Portal berita digital independen yang menyajikan fakta secara cepat, akurat, berimbang, dan dapat dipertanggungjawabkan untuk pembaca Indonesia.
            </p>
            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-medium text-neutral-600 dark:text-neutral-400">
              <a
                href="/api/rss.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors"
              >
                <Rss className="w-3.5 h-3.5" />
                RSS Feed
              </a>
              <a
                href="/api/sitemap.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                Sitemap XML
              </a>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white">Rubrik Berita</h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-neutral-600 dark:text-neutral-400">
              {categories
                .filter((c) => c.slug !== 'uncategorized')
                .slice(0, 10)
                .map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate('index', { category: cat.slug })}
                      className="hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors cursor-pointer"
                    >
                      {cat.name}
                    </button>
                  </li>
                ))}
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white">Tentang & Pedoman</h3>
            <ul className="space-y-2 text-sm text-neutral-600 dark:text-neutral-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('pembaca')}
                  className="font-semibold text-[#059669] dark:text-emerald-400 hover:underline transition-colors cursor-pointer"
                >
                  Kolom Pembaca (Kirim Karya)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('iklan')}
                  className="font-semibold text-[#0284C7] dark:text-sky-400 hover:underline transition-colors cursor-pointer"
                >
                  Pasang Iklan &amp; Media Kit
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('saved')}
                  className="hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors cursor-pointer"
                >
                  Artikel Tersimpan
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('index', { category: 'semua' })}
                  className="hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors cursor-pointer"
                >
                  Indeks Berita
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('redaksi')}
                  className="hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors cursor-pointer"
                >
                  Susunan &amp; Kontak Redaksi
                </button>
              </li>
              {pages
                .filter((p) => p.slug !== 'indeks')
                .map((page) => (
                  <li key={page.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate('page', { pageSlug: page.slug })}
                      className="hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors cursor-pointer"
                    >
                      {page.title}
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
          <p className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
            Wilayah Sulawesi Tengah (13 Kabupaten &amp; Kota)
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
            {SULTENG_REGIONS.map((region) => (
              <button
                key={region.slug}
                type="button"
                onClick={() => onNavigate('index', { category: region.slug })}
                className="hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                {region.name}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-neutral-500 dark:text-neutral-400">
          <p>© {year} Bergulir.com. Seluruh hak cipta dilindungi.</p>
          <p>Fakta yang terus bergulir</p>
        </div>
      </div>
    </footer>
  );
}
