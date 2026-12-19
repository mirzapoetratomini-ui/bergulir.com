import { useEffect, useMemo, useRef, useState } from 'react';
import { Headphones, Pause, Play, Square, VolumeX } from 'lucide-react';
import { stripHtml } from '../lib/format';

interface AudioReaderBarProps {
  title: string;
  contentHtml: string;
  autoStart?: boolean;
}

export function AudioReaderBar({ title, contentHtml, autoStart = false }: AudioReaderBarProps) {
  const [supported] = useState(() => typeof window !== 'undefined' && 'speechSynthesis' in window);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(1);
  const [chunkIndex, setChunkIndex] = useState(0);
  const stoppedRef = useRef(false);

  const chunks = useMemo(() => {
    const clean = `${title}. ${stripHtml(contentHtml)}`;
    const sentences = clean.match(/[^.!?]+[.!?]*/g) || [clean];
    const grouped: string[] = [];
    let current = '';
    for (const s of sentences) {
      if ((current + ' ' + s).length > 260 && current) {
        grouped.push(current.trim());
        current = s;
      } else {
        current = `${current} ${s}`;
      }
    }
    if (current.trim()) grouped.push(current.trim());
    return grouped;
  }, [title, contentHtml]);

  const stopSpeech = () => {
    stoppedRef.current = true;
    if (supported) window.speechSynthesis.cancel();
    setPlaying(false);
    setPaused(false);
    setChunkIndex(0);
  };

  const speakFrom = (index: number, speechRate: number) => {
    if (!supported || index >= chunks.length) {
      stopSpeech();
      return;
    }
    stoppedRef.current = false;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    utterance.lang = 'id-ID';
    utterance.rate = speechRate;
    const voices = window.speechSynthesis.getVoices();
    const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
    if (idVoice) utterance.voice = idVoice;

    utterance.onstart = () => {
      setPlaying(true);
      setPaused(false);
      setChunkIndex(index);
    };
    utterance.onend = () => {
      if (!stoppedRef.current) {
        if (index + 1 < chunks.length) {
          speakFrom(index + 1, speechRate);
        } else {
          stopSpeech();
        }
      }
    };
    utterance.onerror = () => {
      if (!stoppedRef.current) stopSpeech();
    };
    window.speechSynthesis.speak(utterance);
  };

  const handleTogglePlay = () => {
    if (!supported) return;
    if (!playing) {
      speakFrom(chunkIndex, rate);
    } else if (paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    } else {
      window.speechSynthesis.pause();
      setPaused(true);
    }
  };

  const handleRateChange = (nextRate: number) => {
    setRate(nextRate);
    if (playing && !paused) {
      speakFrom(chunkIndex, nextRate);
    }
  };

  useEffect(() => {
    if (autoStart && supported) {
      speakFrom(0, rate);
    }
    return () => {
      stoppedRef.current = true;
      if (supported) window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title]);

  const progress = chunks.length > 0 ? Math.round(((chunkIndex + (playing ? 1 : 0)) / chunks.length) * 100) : 0;

  if (!supported) {
    return (
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-2">
        <VolumeX className="w-4 h-4 shrink-0" />
        <span>Fitur audio baca tidak didukung oleh peramban ini.</span>
      </div>
    );
  }

  return (
    <div className="border-y border-slate-200 dark:border-slate-800 py-3.5 my-6 no-print">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="w-10 h-10 rounded-full bg-[#1D3849] dark:bg-cyan-600 text-white flex items-center justify-center hover:bg-[#0E7490] dark:hover:bg-cyan-500 transition-colors shrink-0 cursor-pointer"
            aria-label={playing && !paused ? 'Jeda audio berita' : 'Putar audio berita'}
          >
            {playing && !paused ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
          {playing && (
            <button
              type="button"
              onClick={stopSpeech}
              className="w-9 h-9 rounded-full border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
              aria-label="Hentikan audio berita"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Headphones className="w-4 h-4 text-[#0E7490] dark:text-cyan-400 shrink-0" />
              <span className="truncate">
                {playing ? (paused ? 'Audio Dijeda' : 'Membacakan Artikel') : 'Dengarkan Berita'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Bahasa Indonesia · Bagian {Math.min(chunkIndex + 1, chunks.length)}/{chunks.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-md shrink-0">
          {[0.9, 1, 1.25, 1.5].map((speed) => (
            <button
              key={speed}
              type="button"
              onClick={() => handleRateChange(speed)}
              className={`px-2.5 py-1 text-xs font-medium rounded tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                rate === speed
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {speed}x
            </button>
          ))}
        </div>
      </div>

      {playing && (
        <div className="mt-3 h-1 w-full bg-slate-200 dark:bg-slate-800 overflow-hidden rounded-full">
          <div
            className="h-full bg-[#0E7490] dark:bg-cyan-400 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}
