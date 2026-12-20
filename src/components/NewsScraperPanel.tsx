import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileEdit,
  Globe2,
  Link2,
  Loader2,
  Newspaper,
  Play,
  RefreshCw,
  Rss,
  Save,
  Search,
  Send,
} from 'lucide-react';
import type {
  ScrapedArticleResult,
  ScrapedFeedItem,
  ScraperAutoConfig,
  ScraperAutoStatusResponse,
  ScraperPreset,
  TaxonomyItem,
} from '../types';
import { api } from '../lib/api';
import { formatRelativeTime } from '../lib/format';
import { BergulirPhotoFrame } from './BergulirPhotoFrame';

interface NewsScraperPanelProps {
  categories: TaxonomyItem[];
  onOpenInEditor: (article: ScrapedArticleResult, targetCategory: string, imageFrame: boolean) => void;
  onImported: (message: string) => void;
}

const TOPIC_ORDER: Array<ScraperPreset['topicGroup']> = [
  'Nasional',
  'Olahraga',
  'Otomotif',
  'Pendidikan',
  'Politik & Hukum',
  'Ekonomi',
  'Teknologi',
  'Dunia',
];

export function NewsScraperPanel({
  categories,
  onOpenInEditor,
  onImported,
}: NewsScraperPanelProps) {
  const [mode, setMode] = useState<'auto' | 'feed' | 'url'>('auto');
  const [presets, setPresets] = useState<ScraperPreset[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('antara-top');
  const [customFeedUrl, setCustomFeedUrl] = useState<string>('');
  const [targetCategory, setTargetCategory] = useState<string>(() => {
    const nasional = categories.find((c) => c.slug === 'nasional');
    return nasional?.name || 'Nasional';
  });

  // Auto-scanner state
  const [autoConfig, setAutoConfig] = useState<ScraperAutoConfig | null>(null);
  const [autoRunning, setAutoRunning] = useState(false);
  const [savingAuto, setSavingAuto] = useState(false);
  const [recentAuto, setRecentAuto] = useState<ScraperAutoStatusResponse['recentImported']>([]);

  // Manual feed state
  const [feedTitle, setFeedTitle] = useState('');
  const [feedItems, setFeedItems] = useState<ScrapedFeedItem[]>([]);
  const [feedFilter, setFeedFilter] = useState('');
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [busyLink, setBusyLink] = useState<string>('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Single URL state
  const [singleUrl, setSingleUrl] = useState('');
  const [loadingSingle, setLoadingSingle] = useState(false);
  const [singleResult, setSingleResult] = useState<ScrapedArticleResult | null>(null);
  const [importingSingle, setImportingSingle] = useState(false);
  const [usePhotoFrame, setUsePhotoFrame] = useState(true);

  const loadAutoStatus = async () => {
    try {
      const status = await api.getScraperAutoConfig();
      setAutoConfig(status.config);
      setPresets(status.presets || []);
      setRecentAuto(status.recentImported || []);
      setAutoRunning(Boolean(status.isRunning));
    } catch {
      // Fall back to presets endpoint if auto-config fails momentarily
      try {
        const res = await api.getScraperPresets();
        setPresets(res.presets || []);
      } catch {
        setError('Gagal memuat daftar sumber media nasional.');
      }
    }
  };

  useEffect(() => {
    void loadAutoStatus();
  }, []);

  const showTempNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4500);
  };

  const resolveCategoryLabel = (slug: string, fallback: string) => {
    const found = categories.find((c) => c.slug === slug);
    return found?.name || fallback;
  };

  const presetsByGroup = useMemo(() => {
    const map = new Map<ScraperPreset['topicGroup'], ScraperPreset[]>();
    for (const g of TOPIC_ORDER) map.set(g, []);
    for (const p of presets) {
      const g = map.get(p.topicGroup || 'Nasional') || map.get('Nasional')!;
      g.push(p);
    }
    return TOPIC_ORDER.map((group) => ({ group, items: map.get(group) || [] })).filter(
      (x) => x.items.length > 0
    );
  }, [presets]);

  const handleToggleAutoPreset = (id: string) => {
    setAutoConfig((prev) => {
      if (!prev) return prev;
      const exists = prev.presetIds.includes(id);
      const nextIds = exists
        ? prev.presetIds.filter((x) => x !== id)
        : [...prev.presetIds, id];
      return { ...prev, presetIds: nextIds };
    });
  };

  const handleSaveAutoConfig = async () => {
    if (!autoConfig) return;
    if (autoConfig.presetIds.length === 0) {
      setError('Pilih minimal satu sumber media nasional untuk dipindai otomatis.');
      return;
    }
    setError('');
    setSavingAuto(true);
    try {
      const res = await api.updateScraperAutoConfig({
        enabled: autoConfig.enabled,
        intervalMinutes: autoConfig.intervalMinutes,
        maxPerFeedPerRun: autoConfig.maxPerFeedPerRun,
        autoPublish: autoConfig.autoPublish,
        autoFrame: autoConfig.autoFrame,
        presetIds: autoConfig.presetIds,
      });
      setAutoConfig(res.config);
      setRecentAuto(res.recentImported || []);
      showTempNotice('Pengaturan pemindaian & publikasi otomatis berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan otomatis.');
    } finally {
      setSavingAuto(false);
    }
  };

  const handleRunAutoNow = async () => {
    setError('');
    setNotice('');
    setAutoRunning(true);
    try {
      const res = await api.runScraperAutoNow();
      setAutoConfig(res.config);
      if (res.imported > 0) {
        const msg = `${res.imported} berita baru berhasil dipindai dan ${res.config.autoPublish ? 'dipublikasikan' : 'disimpan sebagai draf'}.`;
        showTempNotice(msg);
        onImported(msg);
      } else if (res.errors.length > 0) {
        setError(`Tidak ada berita baru. Kendala: ${res.errors[0]}`);
      } else {
        showTempNotice(`Pemindaian selesai. Semua berita terbaru sudah tersedia (${res.skipped} duplikat dilewati).`);
      }
      await loadAutoStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menjalankan pemindaian otomatis.');
    } finally {
      setAutoRunning(false);
    }
  };

  const handleFetchFeed = async (overrideUrl?: string) => {
    const activePreset = presets.find((p) => p.id === selectedPresetId);
    const urlToFetch = (overrideUrl || customFeedUrl.trim() || activePreset?.url || '').trim();
    if (!urlToFetch) {
      setError('Pilih sumber media atau masukkan URL RSS terlebih dahulu.');
      return;
    }
    setError('');
    setNotice('');
    setLoadingFeed(true);
    try {
      const res = await api.fetchScraperFeed({ feedUrl: urlToFetch, limit: 20 });
      setFeedTitle(res.feedTitle || res.sourceName);
      setFeedItems(res.items || []);
      if (!res.items.length) {
        setError('Feed berhasil diakses tetapi tidak ada artikel terbaru.');
      }
    } catch (err) {
      setFeedItems([]);
      setError(err instanceof Error ? err.message : 'Gagal mengambil feed media sumber.');
    } finally {
      setLoadingFeed(false);
    }
  };

  const handleSelectPreset = (preset: ScraperPreset) => {
    setSelectedPresetId(preset.id);
    setCustomFeedUrl('');
    const mappedName = resolveCategoryLabel(preset.defaultCategorySlug, preset.topic || 'Nasional');
    setTargetCategory(mappedName);
    void handleFetchFeed(preset.url);
  };

  const handleOpenFeedItemInEditor = async (item: ScrapedFeedItem) => {
    setError('');
    setBusyLink(item.link);
    try {
      const extracted = await api.fetchScraperArticle({
        url: item.link,
        sourceName: item.sourceName,
        title: item.title,
        excerpt: item.excerpt,
        imageUrl: item.imageUrl,
        pubDate: item.pubDate,
      });
      onOpenInEditor(extracted, targetCategory, usePhotoFrame);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca isi artikel dari sumber.');
    } finally {
      setBusyLink('');
    }
  };

  const handleQuickSaveDraft = async (item: ScrapedFeedItem) => {
    setError('');
    setBusyLink(item.link);
    try {
      const extracted = await api.fetchScraperArticle({
        url: item.link,
        sourceName: item.sourceName,
        title: item.title,
        excerpt: item.excerpt,
        imageUrl: item.imageUrl,
        pubDate: item.pubDate,
      });
      await api.importScrapedArticle({
        title: extracted.title,
        excerpt: extracted.excerpt,
        plainContent: extracted.plainContent,
        featuredImage: extracted.featuredImage,
        sourceName: extracted.sourceName,
        sourceUrl: extracted.sourceUrl,
        publishedAt: extracted.publishedAt,
        category: targetCategory,
        status: 'draft',
        imageFrame: usePhotoFrame,
      });
      setFeedItems((prev) =>
        prev.map((x) => (x.link === item.link ? { ...x, alreadyImported: true } : x))
      );
      showTempNotice(`"${extracted.title.slice(0, 48)}…" disimpan sebagai Draf (${targetCategory}).`);
      onImported(`Berita dari ${extracted.sourceName} berhasil disimpan sebagai draf.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan draf artikel.');
    } finally {
      setBusyLink('');
    }
  };

  const handleFetchSingleUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = singleUrl.trim();
    if (!url) {
      setError('Tempel URL artikel berita terlebih dahulu.');
      return;
    }
    setError('');
    setNotice('');
    setSingleResult(null);
    setLoadingSingle(true);
    try {
      const res = await api.fetchScraperArticle({ url });
      setSingleResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengambil artikel dari URL tersebut.');
    } finally {
      setLoadingSingle(false);
    }
  };

  const handleImportSingle = async (status: 'draft' | 'published') => {
    if (!singleResult) return;
    setError('');
    setImportingSingle(true);
    try {
      await api.importScrapedArticle({
        title: singleResult.title,
        excerpt: singleResult.excerpt,
        plainContent: singleResult.plainContent,
        featuredImage: singleResult.featuredImage,
        sourceName: singleResult.sourceName,
        sourceUrl: singleResult.sourceUrl,
        publishedAt: singleResult.publishedAt,
        category: targetCategory,
        status,
        imageFrame: usePhotoFrame,
      });
      showTempNotice(
        status === 'published'
          ? `Berita berhasil dipublikasikan ke rubrik ${targetCategory}.`
          : `Berita berhasil disimpan sebagai draf di rubrik ${targetCategory}.`
      );
      onImported(
        status === 'published'
          ? `Berita nasional dari ${singleResult.sourceName} telah ditayangkan.`
          : `Berita nasional dari ${singleResult.sourceName} disimpan sebagai draf.`
      );
      setSingleResult(null);
      setSingleUrl('');
      await loadAutoStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengimpor artikel.');
    } finally {
      setImportingSingle(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = feedFilter.trim().toLowerCase();
    if (!q) return feedItems;
    return feedItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.excerpt.toLowerCase().includes(q) ||
        item.sourceName.toLowerCase().includes(q)
    );
  }, [feedItems, feedFilter]);

  return (
    <div className="space-y-5">
      {/* Header & Mode Switch */}
      <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold tracking-[-0.02em] text-[#111318] dark:text-white flex items-center gap-2">
              <Newspaper className="w-5 h-5 text-[#0284C7]" />
              Kurasi Nasional, Dunia, Teknologi &amp; Hukum
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-2xl leading-relaxed">
              Seluruh berita hasil kurasi otomatis dilindungi dari duplikasi pencarian &amp; kebijakan jaringan iklan: tidak masuk peta situs/RSS, ditandai tidak diindeks dengan tautan asli ke sumber, serta menonaktifkan iklan Google AdSense &amp; jaringan pihak ketiga di halaman kurasi.
            </p>
          </div>
          {mode !== 'auto' && (
            <div className="flex items-center gap-2">
              <label className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                Rubrik Tujuan:
              </label>
              <select
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
                {!categories.some((c) => c.slug === 'nasional') && (
                  <option value="Nasional">Nasional</option>
                )}
              </select>
            </div>
          )}
        </div>
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 px-3.5 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />Kecualikan dari Sitemap &amp; RSS</span>
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />Tautan Kanonik ke Sumber Asli</span>
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />Iklan AdSense &amp; Jaringan Dinonaktifkan</span>
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />Atribusi &amp; Tautan Baca Sumber</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={() => {
              setMode('auto');
              setError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
              mode === 'auto'
                ? 'border-[#0284C7] bg-[#0284C7] text-white'
                : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            Pemindaian Otomatis
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('feed');
              setError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
              mode === 'feed'
                ? 'border-[#0284C7] bg-[#0284C7] text-white'
                : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
            }`}
          >
            <Rss className="w-3.5 h-3.5" />
            Pilih Manual dari Feed
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('url');
              setError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
              mode === 'url'
                ? 'border-[#0284C7] bg-[#0284C7] text-white'
                : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            Ambil dari URL Artikel
          </button>
          {mode !== 'auto' && (
            <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-700 bg-[#F8FAFC] dark:bg-[#0B0D12] text-neutral-700 dark:text-neutral-200 cursor-pointer sm:ml-auto">
              <input
                type="checkbox"
                checked={usePhotoFrame}
                onChange={(e) => setUsePhotoFrame(e.target.checked)}
                className="accent-[#0284C7]"
              />
              <span>Bingkai Foto Bergulir.com Otomatis</span>
            </label>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 px-4 py-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-[#059669] dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {mode === 'auto' && (
        <div className="space-y-4">
          <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-5">
            {!autoConfig ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-neutral-500">
                <Loader2 className="w-4 h-4 animate-spin text-[#0284C7]" />
                Memuat pengaturan kurasi otomatis…
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
                  <div className="space-y-1">
                    <label className="inline-flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoConfig.enabled}
                        onChange={(e) =>
                          setAutoConfig({ ...autoConfig, enabled: e.target.checked })
                        }
                        className="w-4 h-4 accent-[#0284C7]"
                      />
                      <span className="text-sm font-bold text-[#111318] dark:text-white">
                        Aktifkan Pemindaian &amp; Publikasi Otomatis
                      </span>
                    </label>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {autoConfig.lastRunSummary || 'Siap memindai berita terbaru secara terjadwal.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingAuto}
                      onClick={() => void handleSaveAutoConfig()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-800 dark:text-neutral-100 hover:border-[#0284C7] cursor-pointer disabled:opacity-60"
                    >
                      {savingAuto ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      Simpan Pengaturan
                    </button>
                    <button
                      type="button"
                      disabled={autoRunning}
                      onClick={() => void handleRunAutoNow()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer disabled:opacity-60"
                    >
                      {autoRunning ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      {autoRunning ? 'Memindai…' : 'Pindai Sekarang'}
                    </button>
                  </div>
                </div>

                {/* Schedule & Behavior Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                      Jadwal Pemindaian
                    </label>
                    <select
                      value={autoConfig.intervalMinutes}
                      onChange={(e) =>
                        setAutoConfig({ ...autoConfig, intervalMinutes: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                    >
                      <option value={5}>Setiap 5 menit</option>
                      <option value={10}>Setiap 10 menit</option>
                      <option value={15}>Setiap 15 menit</option>
                      <option value={30}>Setiap 30 menit</option>
                      <option value={60}>Setiap 60 menit</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                      Batas Berita / Sumber
                    </label>
                    <select
                      value={autoConfig.maxPerFeedPerRun}
                      onChange={(e) =>
                        setAutoConfig({ ...autoConfig, maxPerFeedPerRun: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                    >
                      <option value={1}>Maksimal 1 berita</option>
                      <option value={2}>Maksimal 2 berita</option>
                      <option value={3}>Maksimal 3 berita</option>
                      <option value={5}>Maksimal 5 berita</option>
                    </select>
                  </div>

                  <label className="flex items-center gap-2.5 p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#0B0D12] cursor-pointer self-end">
                    <input
                      type="checkbox"
                      checked={autoConfig.autoPublish}
                      onChange={(e) =>
                        setAutoConfig({ ...autoConfig, autoPublish: e.target.checked })
                      }
                      className="accent-[#0284C7]"
                    />
                    <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                      Publikasikan Langsung
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#0B0D12] cursor-pointer self-end">
                    <input
                      type="checkbox"
                      checked={autoConfig.autoFrame}
                      onChange={(e) =>
                        setAutoConfig({ ...autoConfig, autoFrame: e.target.checked })
                      }
                      className="accent-[#0284C7]"
                    />
                    <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                      Bingkai Foto Otomatis
                    </span>
                  </label>
                </div>

                {/* Source Selection Grouped by Topic */}
                <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      Sumber Media &amp; Pemetaan Kategori ({autoConfig.presetIds.length} aktif)
                    </h3>
                    {autoConfig.lastRunAt && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-neutral-500">
                        <Clock className="w-3 h-3" />
                        Terakhir dipindai: {formatRelativeTime(autoConfig.lastRunAt)}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {presetsByGroup.map(({ group, items }) => (
                      <div
                        key={group}
                        className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#0B0D12] space-y-2"
                      >
                        <p className="text-xs font-bold text-[#0B2545] dark:text-sky-400 border-b border-neutral-200 dark:border-neutral-800 pb-1.5">
                          {group}
                        </p>
                        <div className="space-y-1.5">
                          {items.map((preset) => {
                            const checked = autoConfig.presetIds.includes(preset.id);
                            const catLabel = resolveCategoryLabel(
                              preset.defaultCategorySlug,
                              preset.topic
                            );
                            return (
                              <label
                                key={preset.id}
                                className="flex items-start gap-2 text-xs cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleAutoPreset(preset.id)}
                                  className="mt-0.5 accent-[#0284C7]"
                                />
                                <span className="min-w-0 leading-tight">
                                  <span className="font-medium text-neutral-800 dark:text-neutral-200 block">
                                    {preset.name}
                                  </span>
                                  <span className="text-[11px] text-neutral-500">
                                    Masuk ke rubrik: {catLabel}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Recently Curated Articles */}
          {recentAuto.length > 0 && (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#161A22]">
                <h3 className="text-sm font-bold text-[#111318] dark:text-white">
                  Berita Terakhir dari Kurasi Media Nasional
                </h3>
                <span className="text-[11px] text-neutral-500 tabular-nums">
                  {recentAuto.length} terbaru
                </span>
              </div>
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {recentAuto.map((item) => (
                  <div
                    key={item.id}
                    className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="font-semibold text-[#111318] dark:text-white line-clamp-1">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        <span className="font-semibold text-[#0284C7] dark:text-sky-400">
                          {item.category}
                        </span>
                        <span className="mx-1.5">·</span>
                        <span className="font-medium text-[#059669] dark:text-emerald-400">
                          {item.sourceName}
                        </span>
                        <span className="mx-1.5">·</span>
                        <span>{formatRelativeTime(item.date)}</span>
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold shrink-0 ${
                        item.status === 'published'
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-400'
                          : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {item.status === 'published' ? 'Tayang' : 'Draf'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'feed' && (
        <div className="space-y-4">
          <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Pilih Sumber Berita Nasional, Dunia &amp; Teknologi
              </h3>
              {loadingFeed && (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#0284C7]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Mengambil berita…
                </span>
              )}
            </div>

            <div className="space-y-3">
              {presetsByGroup.map(({ group, items }) => (
                <div key={group} className="space-y-1.5">
                  <p className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                    {group}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {items.map((preset) => {
                      const active = !customFeedUrl.trim() && selectedPresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleSelectPreset(preset)}
                          disabled={loadingFeed}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer disabled:opacity-60 ${
                            active
                              ? 'border-[#0284C7] bg-sky-50 dark:bg-sky-950/50 text-[#0284C7] dark:text-sky-300 font-semibold'
                              : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-[#0284C7]'
                          }`}
                        >
                          {preset.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <input
                type="url"
                value={customFeedUrl}
                onChange={(e) => setCustomFeedUrl(e.target.value)}
                placeholder="Atau masukkan URL RSS media lain (mis. https://contoh.com/rss)…"
                className="flex-1 px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
              />
              <button
                type="button"
                disabled={loadingFeed}
                onClick={() => void handleFetchFeed()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingFeed ? 'animate-spin' : ''}`} />
                Muat Feed
              </button>
            </div>
          </div>

          {feedItems.length > 0 && (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#161A22]">
                <div>
                  <h3 className="text-sm font-bold text-[#111318] dark:text-white">
                    {feedTitle || 'Daftar Berita Terbaru'}
                  </h3>
                  <p className="text-[11px] text-neutral-500 tabular-nums">
                    Menampilkan {filteredItems.length} dari {feedItems.length} berita · Rubrik tujuan: {targetCategory}
                  </p>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="search"
                    value={feedFilter}
                    onChange={(e) => setFeedFilter(e.target.value)}
                    placeholder="Saring judul berita…"
                    className="pl-8 pr-3 py-1.5 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white w-52"
                  />
                </div>
              </div>

              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {filteredItems.map((item) => {
                  const isBusy = busyLink === item.link;
                  return (
                    <div
                      key={item.link}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4 hover:bg-neutral-50/70 dark:hover:bg-neutral-900/40 transition-colors"
                    >
                      {item.imageUrl ? (
                        <div className="relative w-full sm:w-40 aspect-[16/10] rounded-md overflow-hidden bg-neutral-100 dark:bg-neutral-800 shrink-0">
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            loading="lazy"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                          {usePhotoFrame && <BergulirPhotoFrame size="sm" />}
                        </div>
                      ) : (
                        <div className="hidden sm:flex w-36 h-24 rounded-md bg-neutral-100 dark:bg-neutral-800/70 items-center justify-center shrink-0 text-neutral-400">
                          <Newspaper className="w-6 h-6" />
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-500">
                          <span className="font-semibold text-[#0284C7] dark:text-sky-400">
                            {item.sourceName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeTime(item.pubDate)}</span>
                          {item.alreadyImported && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-400 font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              Sudah Diimpor
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm sm:text-[15px] font-bold text-[#111318] dark:text-white leading-snug">
                          {item.title}
                        </h4>
                        {item.excerpt && (
                          <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                            {item.excerpt}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 pt-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleOpenFeedItemInEditor(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <FileEdit className="w-3.5 h-3.5" />
                            )}
                            Ambil &amp; Edit
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || item.alreadyImported}
                            onClick={() => void handleQuickSaveDraft(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:border-[#0284C7] cursor-pointer disabled:opacity-50"
                          >
                            Simpan Draf
                          </button>
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] text-neutral-500 hover:text-[#0284C7]"
                          >
                            Sumber Asli
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!loadingFeed && feedItems.length === 0 && (
            <div className="p-10 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#13161C] text-center space-y-2">
              <Rss className="w-7 h-7 text-neutral-400 mx-auto" />
              <p className="text-sm font-semibold text-[#111318] dark:text-white">
                Pilih salah satu sumber media di atas untuk memuat daftar berita
              </p>
              <p className="text-xs text-neutral-500">
                Mendukung kategori Nasional, Dunia, Teknologi, Politik, Hukum, dan Ekonomi dari berbagai media nasional.
              </p>
            </div>
          )}
        </div>
      )}

      {mode === 'url' && (
        <div className="space-y-4">
          <form
            onSubmit={handleFetchSingleUrl}
            className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-3"
          >
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Tempel Tautan (URL) Artikel Berita
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={singleUrl}
                onChange={(e) => setSingleUrl(e.target.value)}
                required
                placeholder="https://www.antaranews.com/berita/..."
                className="flex-1 px-3.5 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
              />
              <button
                type="submit"
                disabled={loadingSingle}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer disabled:opacity-60"
              >
                {loadingSingle ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                Ambil Berita
              </button>
            </div>
            <p className="text-[11px] text-neutral-500">
              Sistem mengekstrak judul, foto utama, isi paragraf bersih, serta tautan sumber asli secara otomatis.
            </p>
          </form>

          {singleResult && (
            <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
              {singleResult.extractionNote && (
                <div className="px-3.5 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
                  {singleResult.extractionNote}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-4">
                {singleResult.featuredImage && (
                  <div className="relative w-full sm:w-60 aspect-[16/10] rounded-lg overflow-hidden bg-neutral-100 dark:bg-neutral-800 shrink-0">
                    <img
                      src={singleResult.featuredImage}
                      alt={singleResult.title}
                      className="w-full h-full object-cover"
                    />
                    {usePhotoFrame && <BergulirPhotoFrame size="md" />}
                  </div>
                )}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                    <span className="font-semibold text-[#0284C7] dark:text-sky-400">
                      {singleResult.sourceName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{singleResult.wordCount} kata</span>
                    <span aria-hidden="true">·</span>
                    <span>Rubrik: {targetCategory}</span>
                  </div>
                  <h3 className="text-lg font-bold text-[#111318] dark:text-white leading-snug">
                    {singleResult.title}
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {singleResult.excerpt}
                  </p>
                  <a
                    href={singleResult.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#0284C7] hover:underline"
                  >
                    {singleResult.sourceUrl}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-[#F8FAFC] dark:bg-[#0B0D12] border border-neutral-200 dark:border-neutral-800 max-h-64 overflow-y-auto">
                <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2">
                  Pratinjau Isi Bersih (Siap Diedit)
                </p>
                <div className="space-y-2.5 text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed whitespace-pre-line">
                  {singleResult.plainContent}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  disabled={importingSingle}
                  onClick={() => onOpenInEditor(singleResult, targetCategory, usePhotoFrame)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-100 hover:border-[#0284C7] cursor-pointer"
                >
                  <FileEdit className="w-3.5 h-3.5" />
                  Edit Sebelum Tayang
                </button>
                <button
                  type="button"
                  disabled={importingSingle}
                  onClick={() => void handleImportSingle('draft')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-800 dark:text-neutral-100 hover:border-[#0284C7] cursor-pointer disabled:opacity-60"
                >
                  Simpan Draf
                </button>
                <button
                  type="button"
                  disabled={importingSingle}
                  onClick={() => void handleImportSingle('published')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer disabled:opacity-60"
                >
                  {importingSingle ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  Publikasikan ke {targetCategory}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
