import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import type { Article } from '../types';
import { api } from '../lib/api';
import { formatShortDate } from '../lib/format';
import { EditorialImage } from './EditorialImage';

interface SearchModalProps {
  onClose: () => void;
  onSelectArticle: (slug: string) => void;
}

export function SearchModal({ onClose, onSelectArticle }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Article[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .getPosts({ q: query.trim(), limit: query.trim() ? 12 : 6, sort: query.trim() ? 'newest' : 'popular' })
        .then((res) => {
          if (active) setResults(res.items);
        })
        .catch(() => {
          if (active) setResults([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-start justify-center p-4 pt-16 sm:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label="Cari berita Bergulir.com"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#121C24] border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari berita, tokoh, daerah, atau topik…"
            className="flex-1 bg-transparent text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Tutup pencarian"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-3">
          <p className="px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            {loading
              ? 'Mencari di arsip Bergulir.com…'
              : query.trim()
              ? `Ditemukan ${results.length} berita teratas`
              : 'Berita Paling Banyak Dibaca'}
          </p>

          {!loading && results.length === 0 && (
            <p className="px-3 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Tidak ada artikel yang cocok dengan kata kunci &ldquo;{query}&rdquo;.
            </p>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectArticle(item.slug);
                  onClose();
                }}
                className="w-full p-3 text-left flex items-center gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-md transition-colors group cursor-pointer"
              >
                <EditorialImage
                  src={item.featuredImage}
                  alt={item.title}
                  category={item.category}
                  className="w-20 h-14 rounded shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-medium text-[#0E7490] dark:text-cyan-400">
                    {item.category} · {formatShortDate(item.date)}
                  </p>
                  <p className="font-serif text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#0E7490] dark:group-hover:text-cyan-400 line-clamp-2 leading-snug mt-0.5">
                    {item.title}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0E7490] shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
