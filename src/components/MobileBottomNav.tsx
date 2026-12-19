import { Bookmark, Home, LayoutGrid, Megaphone, Search } from 'lucide-react';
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
  const items: Array<{
    id: string;
    label: string;
    icon: typeof Home;
    active: boolean;
    onClick: () => void;
    badge?: number;
  }> = [
    {
      id: 'home',
      label: 'Beranda',
      icon: Home,
      active: currentView === 'home',
      onClick: () => onNavigate('home'),
    },
    {
      id: 'index',
      label: 'Indeks',
      icon: LayoutGrid,
      active: currentView === 'index',
      onClick: () => onNavigate('index', { category: 'semua' }),
    },
    {
      id: 'search',
      label: 'Cari',
      icon: Search,
      active: false,
      onClick: onOpenSearch,
    },
    {
      id: 'saved',
      label: 'Simpan',
      icon: Bookmark,
      active: currentView === 'saved',
      onClick: () => onNavigate('saved'),
      badge: bookmarkCount > 0 ? bookmarkCount : undefined,
    },
    {
      id: 'iklan',
      label: 'Iklan',
      icon: Megaphone,
      active: currentView === 'iklan',
      onClick: () => onNavigate('iklan'),
    },
  ];

  return (
    <nav
      aria-label="Navigasi seluler"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 px-2.5 pb-[max(env(safe-area-inset-bottom,0px),8px)] pt-1 pointer-events-none no-print"
    >
      <div className="pointer-events-auto mx-auto max-w-md rounded-2xl bg-white/92 dark:bg-[#13161C]/92 backdrop-blur-xl border border-neutral-200/80 dark:border-neutral-700/70 shadow-[0_8px_30px_rgba(15,23,42,0.12)] grid grid-cols-5 h-[62px] px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-all active:scale-95 cursor-pointer ${
                item.active
                  ? 'text-[#0284C7] dark:text-sky-400'
                  : 'text-neutral-500 dark:text-neutral-400'
              }`}
            >
              <span
                className={`relative flex items-center justify-center w-11 h-7 rounded-full transition-colors ${
                  item.active
                    ? 'bg-[#0284C7]/12 dark:bg-sky-400/15'
                    : 'bg-transparent'
                }`}
              >
                <Icon className="w-[19px] h-[19px]" strokeWidth={item.active ? 2.4 : 2} />
                {item.badge !== undefined && (
                  <span className="absolute -top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#0284C7] text-white text-[9px] font-mono leading-4 text-center tabular-nums shadow-sm">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </span>
              <span className={item.active ? 'font-bold' : 'font-medium'}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
