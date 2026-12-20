import { useState } from 'react';
import { Menu, Moon, Search, Sun, X } from 'lucide-react';
import type { AppView } from '../types';

interface HeaderProps {
  currentView: AppView;
  dark?: boolean;
  onToggleDark?: () => void;
  onOpenSearch?: () => void;
  onNavigate: (view: AppView, opts?: { category?: string; pageSlug?: string }) => void;
}

const NAV_ITEMS: Array<{ label: string; view: AppView; category?: string }> = [
  { label: 'Beranda', view: 'home' },
  { label: 'Indeks', view: 'index' },
  { label: 'Editorial', view: 'index', category: 'editorial' },
  { label: 'Kolom Pembaca', view: 'pembaca' },
  { label: 'Iklan', view: 'iklan' },
  { label: 'Redaksi', view: 'redaksi' },
];

export function Header({
  currentView,
  dark = false,
  onToggleDark,
  onOpenSearch,
  onNavigate,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (item: { view: AppView; category?: string }) => {
    setMobileOpen(false);
    onNavigate(item.view, { category: item.category || 'semua' });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/92 dark:bg-[#0E1015]/92 backdrop-blur-xl border-b border-neutral-200/80 dark:border-neutral-800/80 no-print shadow-[0_1px_12px_rgba(0,0,0,0.03)]">
      <div className="h-[3px] w-full bergulir-brand-rule" />
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-[52px] md:h-16 flex items-center justify-between gap-4 md:gap-8">
        <button
          type="button"
          onClick={() => handleNav({ view: 'home' })}
          className="flex items-center shrink-0 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 rounded"
          aria-label="Beranda Bergulir.com"
        >
          <img
            src="/assets/aistudio/cropped-Untitled-design_20260114_220743_0000__1__3a1b2366.png"
            alt="Bergulir.com"
            className="h-[30px] sm:h-9 md:h-10 w-auto object-contain dark:bg-white/95 dark:px-2 dark:py-0.5 dark:rounded"
          />
        </button>

        <nav className="hidden md:flex items-center gap-8 text-[14px] font-medium text-neutral-600 dark:text-neutral-300" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const active =
              (item.view === 'home' && currentView === 'home') ||
              (item.label === 'Indeks' && currentView === 'index') ||
              (item.view === 'pembaca' && currentView === 'pembaca') ||
              (item.view === 'iklan' && currentView === 'iklan') ||
              (item.view === 'redaksi' && currentView === 'redaksi');
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNav(item)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer hover:text-neutral-950 dark:hover:text-white ${
                  active ? 'text-[#111318] dark:text-white font-semibold' : ''
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[20px] h-[2px] bg-[#0284C7] dark:bg-sky-400" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              className="md:hidden w-11 h-11 inline-flex items-center justify-center rounded-full text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 active:scale-95 transition-all cursor-pointer"
              aria-label="Cari berita"
            >
              <Search className="w-[19px] h-[19px]" />
            </button>
          )}

          {onToggleDark && (
            <button
              type="button"
              onClick={onToggleDark}
              className="md:hidden w-11 h-11 inline-flex items-center justify-center rounded-full text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 active:scale-95 transition-all cursor-pointer"
              aria-label={dark ? 'Gunakan mode terang' : 'Gunakan mode gelap'}
            >
              {dark ? <Sun className="w-[19px] h-[19px]" /> : <Moon className="w-[19px] h-[19px]" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden w-11 h-11 inline-flex items-center justify-center rounded-full text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 active:scale-95 transition-all cursor-pointer"
            aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden animate-menu-down border-t border-neutral-200 dark:border-neutral-800 bg-white/98 dark:bg-[#0E1015]/98 backdrop-blur-xl px-4 py-4 space-y-4 shadow-2xl max-h-[80vh] overflow-y-auto">
          <div className="space-y-1.5">
            <p className="px-1 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">
              Menu Utama
            </p>
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const active =
                  (item.view === 'home' && currentView === 'home') ||
                  (item.label === 'Indeks' && currentView === 'index') ||
                  (item.view === 'pembaca' && currentView === 'pembaca') ||
                  (item.view === 'iklan' && currentView === 'iklan') ||
                  (item.view === 'redaksi' && currentView === 'redaksi');
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleNav(item)}
                    className={`min-h-[44px] text-left px-3.5 py-2.5 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0284C7] text-white'
                        : 'bg-neutral-50 dark:bg-[#171A21] text-neutral-800 dark:text-neutral-200 active:bg-neutral-100 dark:active:bg-neutral-800'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleNav({ view: 'saved' })}
                className={`min-h-[44px] text-left px-3.5 py-2.5 text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
                  currentView === 'saved'
                    ? 'bg-[#0284C7] text-white'
                    : 'bg-neutral-50 dark:bg-[#171A21] text-neutral-800 dark:text-neutral-200 active:bg-neutral-100 dark:active:bg-neutral-800'
                }`}
              >
                Tersimpan
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
            <p className="px-1 text-[11px] font-semibold text-neutral-400 dark:text-neutral-500">
              Tentang &amp; Pedoman
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: 'Pedoman Media Siber', pageSlug: 'pedoman-media-siber' },
                { label: 'Kode Etik', pageSlug: 'kode-etik' },
                { label: 'Privacy Policy', pageSlug: 'privacy-policy-2' },
                { label: 'Disclaimer', pageSlug: 'disclaimer' },
              ].map((pg) => (
                <button
                  key={pg.pageSlug}
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigate('page', { pageSlug: pg.pageSlug });
                  }}
                  className="min-h-[40px] text-left px-3 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-400 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  {pg.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
