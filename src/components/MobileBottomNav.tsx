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
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0E1015]/95 backdrop-blur-md border-t border-neutral-200 dark:border-neutral-800 pb-safe no-print"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                item.active
                  ? 'text-[#0284C7] dark:text-sky-400'
                  : 'text-neutral-500 dark:text-neutral-400 active:text-[#111318] dark:active:text-white'
              }`}
            >
              {item.active && (
                <span className="absolute top-0 left-3 right-3 h-[2px] bg-[#0284C7] dark:bg-sky-400 rounded-b" />
              )}
              <span className="relative">
                <Icon className="w-5 h-5" />
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#0284C7] text-white text-[9px] font-mono leading-4 text-center tabular-nums">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
