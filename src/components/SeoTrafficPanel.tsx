import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCode2,
  Globe,
  Link2,
  Rss,
  Share2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { Article, SeoAuditResponse } from '../types';
import { api } from '../lib/api';
import { formatNumber, formatShortDate } from '../lib/format';

interface SeoTrafficPanelProps {
  articles: Article[];
  onEditArticle: (articleId: string) => void;
  onDataChanged: () => void;
}

const UTM_CHANNELS = [
  { id: 'whatsapp', label: 'WhatsApp Group / Saluran', medium: 'social', campaign: 'share_wa' },
  { id: 'facebook', label: 'Facebook Page / Grup', medium: 'social', campaign: 'share_fb' },
  { id: 'instagram', label: 'Instagram Bio / Story', medium: 'social', campaign: 'bio_ig' },
  { id: 'telegram', label: 'Channel Telegram', medium: 'social', campaign: 'share_tg' },
  { id: 'tiktok', label: 'TikTok Bio', medium: 'video', campaign: 'bio_tiktok' },
];

export function SeoTrafficPanel({ articles, onEditArticle, onDataChanged }: SeoTrafficPanelProps) {
  const [audit, setAudit] = useState<SeoAuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [fixing, setFixing] = useState(false);
  const [fixMessage, setFixMessage] = useState('');

  const [selectedSlug, setSelectedSlug] = useState('');
  const [selectedChannel, setSelectedChannel] = useState('whatsapp');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadAudit = async () => {
    setLoading(true);
    try {
      const data = await api.getSeoAudit();
      setAudit(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAudit().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!selectedSlug && articles.length > 0) {
      setSelectedSlug(articles[0].slug);
    }
  }, [articles, selectedSlug]);

  const handleAutoFix = async () => {
    setFixing(true);
    setFixMessage('');
    try {
      const res = await api.autoFixSeo();
      setFixMessage(
        res.updatedCount > 0
          ? `Selesai! ${res.updatedCount} artikel berhasil dioptimalkan (judul SEO, deskripsi meta, canonical & tag topik).`
          : 'Seluruh artikel sudah memenuhi standar SEO optimal.'
      );
      await loadAudit();
      onDataChanged();
    } catch (err) {
      setFixMessage(err instanceof Error ? err.message : 'Gagal menjalankan optimasi otomatis.');
    } finally {
      setFixing(false);
    }
  };

  const selectedArticle = articles.find((a) => a.slug === selectedSlug) || articles[0];
  const channelMeta = UTM_CHANNELS.find((c) => c.id === selectedChannel) || UTM_CHANNELS[0];

  const utmUrl = useMemo(() => {
    if (!selectedArticle || typeof window === 'undefined') return '';
    const base = `${window.location.origin}/?artikel=${encodeURIComponent(selectedArticle.slug)}`;
    return `${base}&utm_source=${channelMeta.id}&utm_medium=${channelMeta.medium}&utm_campaign=${channelMeta.campaign}`;
  }, [selectedArticle, channelMeta]);

  const shareCaption = useMemo(() => {
    if (!selectedArticle) return '';
    return `${selectedArticle.title}\n\n${selectedArticle.excerpt}\n\nBaca selengkapnya di Bergulir.com:\n${utmUrl}`;
  }, [selectedArticle, utmUrl]);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  if (loading && !audit) {
    return (
      <div className="p-8 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] text-sm text-neutral-500 animate-pulse">
        Memindai kesehatan SEO &amp; peluang trafik…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] overflow-hidden">
        <div className="h-[3px] w-full bergulir-brand-rule" />
        <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
              <Globe className="w-3.5 h-3.5" />
              <span>Pusat SEO Teknis &amp; Pertumbuhan Tayangan</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#111318] dark:text-white">
              Skor Kesehatan SEO Portal: {audit?.score ?? 0}/100
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Optimalkan metadata pencarian Google, sitemap Google News, tautan promosi media sosial UTM, dan distribusi ulang artikel berpotensi tinggi untuk meningkatkan jumlah pembaca harian.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              disabled={fixing}
              onClick={handleAutoFix}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              <span>{fixing ? 'Mengoptimalkan…' : 'Optimalkan SEO Otomatis'}</span>
            </button>
            <button
              type="button"
              onClick={() => loadAudit().catch(() => undefined)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:border-[#0284C7] cursor-pointer"
            >
              Pindai Ulang
            </button>
          </div>
        </div>
        {fixMessage && (
          <div className="px-6 py-3 bg-emerald-50 dark:bg-emerald-950/30 border-t border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{fixMessage}</span>
          </div>
        )}
      </div>

      {audit && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: 'SEO Lengkap', value: `${audit.completeMetaCount}/${audit.totalPublished}`, tone: 'text-[#059669]' },
            { label: 'Deskripsi Kurang', value: audit.missingDescCount, tone: audit.missingDescCount ? 'text-amber-600' : 'text-[#059669]' },
            { label: 'Judul > 75 Kar.', value: audit.longTitleCount, tone: audit.longTitleCount ? 'text-amber-600' : 'text-[#059669]' },
            { label: 'Tanpa Tag Topik', value: audit.missingTagsCount, tone: audit.missingTagsCount ? 'text-amber-600' : 'text-[#059669]' },
            { label: 'Rata-rata Kata', value: formatNumber(audit.avgWords), tone: 'text-[#0284C7]' },
          ].map((stat) => (
            <div key={stat.label} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C]">
              <p className="text-[11px] font-medium text-neutral-500">{stat.label}</p>
              <p className={`font-mono text-2xl font-bold tabular-nums mt-1 ${stat.tone}`}>{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#0284C7]" />
            <h3 className="text-base font-bold text-[#111318] dark:text-white">
              Generator Link Promosi &amp; UTM
            </h3>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Buat tautan siap sebar untuk grup WhatsApp, Facebook, Instagram, atau Telegram beserta caption otomatis agar lebih banyak klik masuk ke portal.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Pilih Artikel</label>
              <select
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              >
                {articles.slice(0, 50).map((a) => (
                  <option key={a.id} value={a.slug}>
                    {a.title.slice(0, 65)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-500 mb-1">Kanal Distribusi</label>
              <select
                value={selectedChannel}
                onChange={(e) => setSelectedChannel(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              >
                {UTM_CHANNELS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-semibold text-neutral-500">Tautan Pelacakan UTM</label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={utmUrl}
                className="flex-1 min-w-0 px-3 py-2 text-xs font-mono rounded-md border border-neutral-200 dark:border-neutral-700 bg-[#F6F7F9] dark:bg-[#0E1015] text-neutral-700 dark:text-neutral-300"
              />
              <button
                type="button"
                onClick={() => handleCopy(utmUrl, 'url')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#111318] dark:bg-white text-white dark:text-[#111318] text-xs font-semibold cursor-pointer shrink-0"
              >
                {copiedKey === 'url' ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'url' ? 'Disalin' : 'Salin'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-semibold text-neutral-500">Caption Siap Sebar (WA / Sosmed)</label>
            <textarea
              readOnly
              rows={5}
              value={shareCaption}
              className="w-full px-3 py-2 text-xs rounded-md border border-neutral-200 dark:border-neutral-700 bg-[#F6F7F9] dark:bg-[#0E1015] text-neutral-700 dark:text-neutral-300"
            />
            <button
              type="button"
              onClick={() => handleCopy(shareCaption, 'caption')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer"
            >
              {copiedKey === 'caption' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'caption' ? 'Caption Disalin!' : 'Salin Caption Lengkap'}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
          <h3 className="text-base font-bold text-[#111318] dark:text-white">
            Berkas Indexing &amp; Google News
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Daftarkan tautan sitemap ini ke Google Search Console dan Google Publisher Center agar berita cepat terindeks di hasil pencarian.
          </p>
          <div className="space-y-2.5">
            {[
              { label: 'Google News Sitemap XML', path: '/api/sitemap-news.xml', icon: FileCode2 },
              { label: 'Sitemap Utama XML', path: '/sitemap.xml', icon: FileCode2 },
              { label: 'Robots.txt Crawler Rules', path: '/robots.txt', icon: Globe },
              { label: 'RSS 2.0 Feed Publik', path: '/api/rss.xml', icon: Rss },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:border-[#0284C7] text-sm font-medium transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-[#0284C7]" />
                    <span>{item.label}</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-neutral-400" />
                </a>
              );
            })}
          </div>
        </div>
      </div>

      {audit && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#059669]" />
              <h3 className="text-base font-bold text-[#111318] dark:text-white">
                Prioritas Promosi Ulang (Potensi Tayang Tinggi)
              </h3>
            </div>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {audit.promoteCandidates.map((art) => (
                <div key={art.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <a
                      href={`/?artikel=${encodeURIComponent(art.slug)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-[#111318] dark:text-neutral-100 hover:text-[#0284C7] line-clamp-1"
                    >
                      {art.title}
                    </a>
                    <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                      {art.category} · {formatNumber(art.views)} tayang · {art.readTimeMinutes} mnt · {formatShortDate(art.date)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSlug(art.slug)}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded border border-neutral-300 dark:border-neutral-700 hover:border-[#0284C7] shrink-0 cursor-pointer"
                  >
                    Buat UTM
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h3 className="text-base font-bold text-[#111318] dark:text-white">
                Daftar Perbaikan SEO ({audit.issues.length})
              </h3>
            </div>
            {audit.issues.length === 0 ? (
              <p className="text-sm text-[#059669] dark:text-emerald-400 py-4">
                Semua artikel sudah memiliki metadata SEO lengkap!
              </p>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800 max-h-80 overflow-y-auto pr-1">
                {audit.issues.map((issue) => (
                  <div key={issue.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#111318] dark:text-neutral-100 line-clamp-1">
                        {issue.title}
                      </p>
                      <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                        {issue.problems.join(' · ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEditArticle(issue.id)}
                      className="px-2.5 py-1 text-[11px] font-semibold rounded bg-[#111318] dark:bg-white text-white dark:text-[#111318] shrink-0 cursor-pointer"
                    >
                      Sunting
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
