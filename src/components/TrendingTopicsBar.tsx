import { Flame } from 'lucide-react';
import type { TaxonomyItem } from '../types';

interface TrendingTopicsBarProps {
  tags: TaxonomyItem[];
  onSelectTag: (slug: string) => void;
}

export function TrendingTopicsBar({ tags, onSelectTag }: TrendingTopicsBarProps) {
  const topTags = tags
    .filter((t) => (t.count || 0) > 0)
    .slice()
    .sort((a, b) => (b.count || 0) - (a.count || 0))
    .slice(0, 10);

  if (topTags.length === 0) return null;

  return (
    <div className="border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E1015]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center gap-3 overflow-x-auto no-scrollbar">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#DC2626] whitespace-nowrap shrink-0">
          <Flame className="w-3.5 h-3.5" />
          <span>Topik Hangat</span>
        </span>
        <span className="text-neutral-200 dark:text-neutral-800 shrink-0" aria-hidden="true">
          |
        </span>
        <div className="flex items-center gap-4 text-xs font-medium text-neutral-600 dark:text-neutral-400">
          {topTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => onSelectTag(tag.slug)}
              className="whitespace-nowrap shrink-0 hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors cursor-pointer"
            >
              #{tag.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
