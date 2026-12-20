import { Bookmark, Feather, Home, LayoutGrid, Search } from 'lucide-react';
import type { AppView } from '../types';

interface MobileBottomNavProps {
  currentView: AppView;
  bookmarkCount: number;
  onNavigate: (view: AppView, opts?: { category?: string }) => void;
  onOpenSearch: () => void;
}

export function MobileBottomNav({
  currentView,
  bookmarkCount,
  onNavigate,
  onOpenSearch,
}: MobileBottomNavProps) {
  const isHome = currentView === 'home';
  const isIndex = currentView === 'index';
  const isPembaca = currentView === 'pembaca';
  const isSaved = currentView === 'saved';

  const sideBtnClass = (active: boolean) =>
    `group relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
      active
        ? 'text-[#0284C7] dark:text-sky-300'
        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
    }`;

  return (
    <nav
      aria-label="Navigasi seluler"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3.5 pb-[max(env(safe-area-inset-bottom,0px),12px)] pt-3 pointer-events-none no-print"
    >
      <div className="pointer-events-auto relative mx-auto max-w-[400px]">
        <div className="relative h-[62px] rounded-[26px] bg-white/88 dark:bg-[#131720]/88 backdrop-blur-2xl border border-neutral-200/70 dark:border-white/[0.10] shadow-[0_14px_38px_-6px_rgba(15,23,42,0.18),0_4px_12px_-2px_rgba(15,23,42,0.06)] dark:shadow-[0_18px_44px_-6px_rgba(0,0,0,0.72)] grid grid-cols-5 items-center px-1.5">
          {/* 1. Beranda */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-current={isHome ? 'page' : undefined}
            className={sideBtnClass(isHome)}
          >
            <span
              className={`flex items-center justify-center w-9 h-7 rounded-xl transition-all duration-150 ${
                isHome
                  ? 'bg-[#0284C7]/12 dark:bg-sky-400/18 scale-105'
                  : 'bg-transparent group-hover:bg-neutral-100/80 dark:group-hover:bg-white/[0.06]'
              }`}
            >
              <Home
                className="w-[19px] h-[19px]"
                strokeWidth={isHome ? 2.4 : 1.9}
              />
            </span>
            <span className={`text-[10px] leading-none whitespace-nowrap ${isHome ? 'font-bold' : 'font-medium'}`}>
              Beranda
            </span>
            {isHome && (
              <span
                aria-hidden="true"
                className="absolute bottom-1 w-3.5 h-[2.5px] rounded-full bg-[#0284C7] dark:bg-sky-400"
              />
            )}
          </button>

          {/* 2. Indeks */}
          <button
            type="button"
            onClick={() => onNavigate('index', { category: 'semua' })}
            aria-current={isIndex ? 'page' : undefined}
            className={sideBtnClass(isIndex)}
          >
            <span
              className={`flex items-center justify-center w-9 h-7 rounded-xl transition-all duration-150 ${
                isIndex
                  ? 'bg-[#0284C7]/12 dark:bg-sky-400/18 scale-105'
                  : 'bg-transparent group-hover:bg-neutral-100/80 dark:group-hover:bg-white/[0.06]'
              }`}
            >
              <LayoutGrid
                className="w-[19px] h-[19px]"
                strokeWidth={isIndex ? 2.4 : 1.9}
              />
            </span>
            <span className={`text-[10px] leading-none whitespace-nowrap ${isIndex ? 'font-bold' : 'font-medium'}`}>
              Indeks
            </span>
            {isIndex && (
              <span
                aria-hidden="true"
                className="absolute bottom-1 w-3.5 h-[2.5px] rounded-full bg-[#0284C7] dark:bg-sky-400"
              />
            )}
          </button>

          {/* 3. Center Elevated Action: Pembaca (Kolom Pembaca) */}
          <button
            type="button"
            onClick={() => onNavigate('pembaca')}
            aria-current={isPembaca ? 'page' : undefined}
            aria-label="Kolom Pembaca"
            className="group relative flex flex-col items-center justify-end h-full pb-2 rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-90 transition-transform duration-150"
          >
            <span
              className={`absolute -top-5 flex items-center justify-center w-[52px] h-[52px] rounded-2xl ring-[5px] ring-white/95 dark:ring-[#0E1015]/95 shadow-[0_10px_24px_-4px_rgba(2,132,199,0.52)] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-active:scale-95 ${
                isPembaca
                  ? 'bg-gradient-to-br from-[#0369A1] via-[#0284C7] to-[#059669] scale-105'
                  : 'bg-gradient-to-br from-[#0284C7] via-[#0D9488] to-[#059669]'
              }`}
            >
              <Feather className="w-[22px] h-[22px] text-white" strokeWidth={2.2} />
            </span>
            <span
              className={`text-[10px] leading-none whitespace-nowrap transition-colors ${
                isPembaca
                  ? 'font-bold text-[#0284C7] dark:text-sky-300'
                  : 'font-semibold text-neutral-700 dark:text-neutral-200'
              }`}
            >
              Pembaca
            </span>
          </button>

          {/* 4. Simpan */}
          <button
            type="button"
            onClick={() => onNavigate('saved')}
            aria-current={isSaved ? 'page' : undefined}
            className={sideBtnClass(isSaved)}
          >
            <span
              className={`relative flex items-center justify-center w-9 h-7 rounded-xl transition-all duration-150 ${
                isSaved
                  ? 'bg-[#0284C7]/12 dark:bg-sky-400/18 scale-105'
                  : 'bg-transparent group-hover:bg-neutral-100/80 dark:group-hover:bg-white/[0.06]'
              }`}
            >
              <Bookmark
                className={`w-[19px] h-[19px] ${isSaved ? 'fill-current' : ''}`}
                strokeWidth={isSaved ? 2.2 : 1.9}
              />
              {bookmarkCount > 0 && (
                <span className="absolute -top-1 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#DC2626] text-white text-[9px] font-mono font-bold leading-[16px] text-center tabular-nums ring-2 ring-white dark:ring-[#131720]">
                  {bookmarkCount > 9 ? '9+' : bookmarkCount}
                </span>
              )}
            </span>
            <span className={`text-[10px] leading-none whitespace-nowrap ${isSaved ? 'font-bold' : 'font-medium'}`}>
              Simpan
            </span>
            {isSaved && (
              <span
                aria-hidden="true"
                className="absolute bottom-1 w-3.5 h-[2.5px] rounded-full bg-[#0284C7] dark:bg-sky-400"
              />
            )}
          </button>

          {/* 5. Cari */}
          <button
            type="button"
            onClick={onOpenSearch}
            className={sideBtnClass(false)}
            aria-label="Cari berita"
          >
            <span className="flex items-center justify-center w-9 h-7 rounded-xl bg-transparent group-hover:bg-neutral-100/80 dark:group-hover:bg-white/[0.06] transition-all duration-150">
              <Search className="w-[19px] h-[19px]" strokeWidth={1.9} />
            </span>
            <span className="text-[10px] font-medium leading-none whitespace-nowrap">
              Cari
            </span>
          </button>
        </div>
      </div>
    </nav>
  );
}
