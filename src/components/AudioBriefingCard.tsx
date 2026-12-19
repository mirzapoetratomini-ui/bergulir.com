import { useEffect, useRef, useState } from 'react';
import { Headphones, Pause, Play, SkipBack, SkipForward, Square } from 'lucide-react';
import type { Article } from '../types';

interface AudioBriefingCardProps {
  articles: Article[];
  onOpenArticle: (slug: string, article: Article) => void;
}

export function AudioBriefingCard({ articles, onOpenArticle }: AudioBriefingCardProps) {
  const [supported] = useState(() => typeof window !== 'undefined' && 'speechSynthesis' in window);
  const [playing, setPlaying] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const cancelledRef = useRef(false);

  const items = articles.slice(0, 5);
  const current = items[activeIndex];

  const stopAll = () => {
    cancelledRef.current = true;
    if (supported) window.speechSynthesis.cancel();
    setPlaying(false);
  };

  const speakIndex = (idx: number) => {
    if (!supported || idx < 0 || idx >= items.length) {
      stopAll();
      return;
    }
    cancelledRef.current = false;
    window.speechSynthesis.cancel();
    setActiveIndex(idx);
    setPlaying(true);

    const art = items[idx];
    const text = `Berita ${idx + 1} dari ${items.length}. Kategori ${art.category}. ${art.title}. ${art.excerpt}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'id-ID';
    utter.rate = 1.02;
    const voices = window.speechSynthesis.getVoices();
    const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
    if (idVoice) utter.voice = idVoice;

    utter.onend = () => {
      if (!cancelledRef.current) {
        if (idx + 1 < items.length) {
          speakIndex(idx + 1);
        } else {
          stopAll();
          setActiveIndex(0);
        }
      }
    };
    utter.onerror = () => {
      if (!cancelledRef.current) stopAll();
    };
    window.speechSynthesis.speak(utter);
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (supported) window.speechSynthesis.cancel();
    };
  }, [supported]);

  if (!items.length || !supported) return null;

  const progressPct = Math.round(((activeIndex + (playing ? 1 : 0)) / items.length) * 100);

  return (
    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171A21] overflow-hidden">
      <div className="h-[3px] w-full bergulir-brand-rule" />
      <div className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#0284C7] dark:text-sky-400">
              <Headphones className="w-3.5 h-3.5" />
              <span>Buletin Audio Sulteng</span>
            </div>
            <h3 className="text-[15px] font-bold text-[#111318] dark:text-white mt-0.5">
              Ringkasan 5 Berita Terkini
            </h3>
          </div>
          <span className="font-mono text-xs text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
            {activeIndex + 1}/{items.length}
          </span>
        </div>

        {current && (
          <button
            type="button"
            onClick={() => onOpenArticle(current.slug, current)}
            className="text-left block w-full group cursor-pointer"
          >
            <p className="text-[11px] font-semibold text-[#059669] dark:text-emerald-400 mb-1">
              {current.category}
            </p>
            <p className="text-sm font-semibold leading-snug text-[#111318] dark:text-neutral-100 group-hover:text-[#0284C7] dark:group-hover:text-sky-400 line-clamp-2 transition-colors">
              {current.title}
            </p>
          </button>
        )}

        <div className="h-1.5 w-full bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
          <div
            className="h-full bergulir-brand-rule transition-all duration-300"
            style={{ width: `${playing ? progressPct : 20}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => speakIndex(Math.max(0, activeIndex - 1))}
              className="w-8 h-8 rounded-full border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              aria-label="Berita sebelumnya"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => (playing ? stopAll() : speakIndex(activeIndex))}
              className="inline-flex items-center gap-1.5 px-4 h-8 rounded-full bg-[#111318] dark:bg-white text-white dark:text-[#111318] hover:bg-[#0284C7] dark:hover:bg-sky-400 text-xs font-semibold transition-colors cursor-pointer"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? 'Jeda' : 'Putar'}</span>
            </button>
            <button
              type="button"
              onClick={() => speakIndex((activeIndex + 1) % items.length)}
              className="w-8 h-8 rounded-full border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              aria-label="Berita berikutnya"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          {playing && (
            <button
              type="button"
              onClick={stopAll}
              className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-500 hover:text-rose-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              aria-label="Hentikan buletin"
            >
              <Square className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
