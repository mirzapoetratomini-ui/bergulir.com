import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppView } from '../types';

interface HeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView, opts?: { category?: string; pageSlug?: string }) => void;
}

const NAV_ITEMS: Array<{ label: string; view: AppView; category?: string }> = [
  { label: 'Beranda', view: 'home' },
  { label: 'Indeks', view: 'index' },
  { label: 'Editorial', view: 'index', category: 'editorial' },
  { label: 'Iklan', view: 'iklan' },
  { label: 'Redaksi', view: 'redaksi' },
];

export function Header({ currentView, onNavigate }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (item: { view: AppView; category?: string }) => {
    setMobileOpen(false);
    onNavigate(item.view, { category: item.category || 'semua' });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0E1015]/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800 no-print">
      <div className="h-[3px] w-full bergulir-brand-rule" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => handleNav({ view: 'home' })}
          className="flex items-center shrink-0 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 rounded"
          aria-label="Beranda Bergulir.com"
        >
          <img
            src="/assets/aistudio/cropped-Untitled-design_20260114_220743_0000__1__3a1b2366.png"
            alt="Bergulir.com"
            className="h-9 sm:h-10 w-auto object-contain dark:bg-white/95 dark:px-2.5 dark:py-1 dark:rounded"
          />
        </button>

        <nav className="hidden md:flex items-center gap-8 text-[14px] font-medium text-neutral-600 dark:text-neutral-300" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const active =
              (item.view === 'home' && currentView === 'home') ||
              (item.label === 'Indeks' && currentView === 'index') ||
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

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate('studio');
            }}
            className={`hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'studio'
                ? 'bg-[#0284C7] text-white'
                : 'bg-[#111318] dark:bg-white text-white dark:text-[#111318] hover:bg-[#0284C7] dark:hover:bg-sky-400 dark:hover:text-[#0E1015]'
            }`}
          >
            Admin Redaksi
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden w-10 h-10 inline-flex items-center justify-center rounded-md text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E1015] px-4 py-4 space-y-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item)}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-neutral-800 dark:text-neutral-200 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleNav({ view: 'saved' })}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-neutral-800 dark:text-neutral-200 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            Tersimpan
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate('studio');
            }}
            className="w-full text-left px-3 py-2.5 mt-2 text-sm font-semibold text-white bg-[#111318] dark:bg-sky-500 rounded-md cursor-pointer"
          >
            Admin Redaksi
          </button>
        </div>
      )}
    </header>
  );
}
