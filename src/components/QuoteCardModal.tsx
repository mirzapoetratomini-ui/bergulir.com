import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import type { Article } from '../types';
import { formatIndonesianDate } from '../lib/format';

interface QuoteCardModalProps {
  article: Article;
  initialQuote: string;
  onClose: () => void;
}

export function QuoteCardModal({ article, initialQuote, onClose }: QuoteCardModalProps) {
  const [quoteText, setQuoteText] = useState(initialQuote);
  const [theme, setTheme] = useState<'navy' | 'light' | 'teal'>('navy');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;

    if (theme === 'navy') {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#0B1924');
      grad.addColorStop(1, '#1D3849');
      ctx.fillStyle = grad;
    } else if (theme === 'teal') {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#0B3A46');
      grad.addColorStop(1, '#0E7490');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#F8FAFC';
    }
    ctx.fillRect(0, 0, W, H);

    const isDark = theme !== 'light';
    const textPrimary = isDark ? '#F8FAFC' : '#0F172A';
    const textMuted = isDark ? 'rgba(226, 232, 240, 0.72)' : '#475569';
    const accent = isDark ? '#38BDF8' : '#0E7490';
    const hairline = isDark ? 'rgba(255,255,255,0.18)' : '#CBD5E1';

    ctx.strokeStyle = hairline;
    ctx.lineWidth = 2;
    ctx.strokeRect(64, 64, W - 128, H - 128);

    ctx.fillStyle = accent;
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(article.category.toUpperCase(), 112, 152);

    ctx.fillStyle = accent;
    ctx.font = '700 120px "Playfair Display", Georgia, serif';
    ctx.fillText('“', 102, 290);

    ctx.fillStyle = textPrimary;
    ctx.font = '600 44px "Playfair Display", Georgia, serif';
    const maxLineW = W - 224;
    const words = quoteText.trim().split(/\s+/);
    const lines: string[] = [];
    let currentLine = '';
    for (const w of words) {
      const test = currentLine ? `${currentLine} ${w}` : w;
      if (ctx.measureText(test).width > maxLineW && currentLine) {
        lines.push(currentLine);
        currentLine = w;
      } else {
        currentLine = test;
      }
    }
    if (currentLine) lines.push(currentLine);

    let y = 340;
    for (const line of lines.slice(0, 8)) {
      ctx.fillText(line, 112, y);
      y += 66;
    }

    ctx.strokeStyle = hairline;
    ctx.beginPath();
    ctx.moveTo(112, H - 220);
    ctx.lineTo(W - 112, H - 220);
    ctx.stroke();

    ctx.fillStyle = textPrimary;
    ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('bergulir.com', 112, H - 156);

    ctx.fillStyle = textMuted;
    ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('fakta yang terus bergulir', 112, H - 118);

    ctx.textAlign = 'right';
    ctx.fillStyle = textMuted;
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(formatIndonesianDate(article.date), W - 112, H - 156);
    ctx.fillText(article.author, W - 112, H - 118);
    ctx.textAlign = 'left';
  }, [quoteText, theme, article]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `kutipan-${article.slug.slice(0, 40)}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Buat kartu kutipan"
    >
      <div className="bg-white dark:bg-[#121C24] border border-slate-200 dark:border-slate-800 rounded-lg max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4 mb-5">
          <div>
            <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white">Kartu Kutipan Berita</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Buat grafis kutipan siap unggah ke media sosial dari artikel ini.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Teks Kutipan
              </label>
              <textarea
                value={quoteText}
                onChange={(e) => setQuoteText(e.target.value)}
                rows={6}
                maxLength={280}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0E7490]"
              />
              <p className="text-xs text-slate-500 mt-1 tabular-nums">{quoteText.length}/280 karakter</p>
            </div>

            <div>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Tema Warna</p>
              <div className="flex gap-2">
                {[
                  { key: 'navy', label: 'Navy Redaksi' },
                  { key: 'teal', label: 'Teal Modern' },
                  { key: 'light', label: 'Kertas Terang' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setTheme(opt.key as 'navy' | 'light' | 'teal')}
                    className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      theme === opt.key
                        ? 'bg-[#1D3849] text-white border-[#1D3849] dark:bg-cyan-600 dark:border-cyan-600'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownload}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#0E7490] hover:bg-[#0891B2] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Unduh Gambar PNG (1080×1080)
            </button>
          </div>

          <div className="bg-slate-100 dark:bg-slate-900 rounded-md p-3">
            <canvas ref={canvasRef} className="w-full h-auto rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}
