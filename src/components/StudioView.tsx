import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  BarChart3,
  Check,
  Copy,
  Crown,
  Download,
  Edit3,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Globe,
  Layers,
  LogOut,
  Megaphone,
  MessageSquare,
  Moon,
  Newspaper,
  Plus,
  RefreshCw,
  Rss,
  Search,
  Share2,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type {
  AdInquiry,
  AdminRole,
  AdminUser,
  AdSlot,
  AnalyticsResponse,
  Article,
  EditorialTip,
  NewsletterSubscriber,
  Poll,
  ReaderComment,
  ReaderWork,
  ShareSettings,
  SiteMeta,
  SyncReport,
  TaxonomyItem,
} from '../types';
import { api, getAuthToken } from '../lib/api';
import { formatIndonesianDate, formatNumber, formatShortDate, slugify } from '../lib/format';
import { buildBroadcastText, getArticleShareUrl, mergeShareSettings } from '../lib/shareBroadcast';
import { SeoTrafficPanel } from './SeoTrafficPanel';
import { AdNetworkSettingsCard } from './AdNetworkSettingsCard';
import { AdManagerModal, adToFormDraft, createEmptyAdDraft, type AdFormDraft } from './AdManagerModal';
import { getSlotDefinition } from './AdPlacement';
import { AdminUsersPanel, ROLE_META } from './AdminUsersPanel';
import {
  ArticleEditorModal,
  articleToEditorDraft,
  createEmptyArticleDraft,
  type ArticleEditorDraft,
} from './ArticleEditorModal';
import { simpleTextToCleanHtml } from '../lib/articleFormat';
import { NewsScraperPanel } from './NewsScraperPanel';
import { ShareSettingsPanel } from './ShareSettingsPanel';
import { CarouselStudioPanel } from './CarouselStudioPanel';
import type { ScrapedArticleResult } from '../types';

interface StudioViewProps {
  meta: SiteMeta;
  categories: TaxonomyItem[];
  ads: AdSlot[];
  polls: Poll[];
  currentUser: AdminUser;
  dark?: boolean;
  onToggleDark?: () => void;
  onLogout: () => void;
  onDataChanged: () => void;
  onOpenArticle: (slug: string) => void;
  onOpenIklan: () => void;
  onBackHome: () => void;
}

type StudioTab =
  | 'analytics'
  | 'articles'
  | 'scraper'
  | 'share'
  | 'carousel'
  | 'seo'
  | 'ads'
  | 'taxonomy'
  | 'community'
  | 'monetization'
  | 'migration'
  | 'users';

const ROLE_ALLOWED_TABS: Record<AdminRole, StudioTab[]> = {
  super_admin: ['analytics', 'articles', 'scraper', 'share', 'carousel', 'seo', 'ads', 'taxonomy', 'community', 'monetization', 'migration', 'users'],
  editor: ['analytics', 'articles', 'scraper', 'share', 'carousel', 'seo', 'ads', 'taxonomy', 'community', 'monetization', 'users'],
  writer: ['analytics', 'articles', 'scraper', 'carousel', 'seo', 'users'],
  ad_manager: ['analytics', 'ads', 'users'],
};

const INQUIRY_STATUS_LABELS: Record<AdInquiry['status'], string> = {
  baru: 'Baru',
  dihubungi: 'Dihubungi',
  aktif: 'Aktif Tayang',
  selesai: 'Selesai',
};

export function StudioView({
  meta,
  categories: initialCategories,
  ads: initialAds,
  polls: initialPolls,
  currentUser,
  dark = false,
  onToggleDark,
  onLogout,
  onDataChanged,
}: StudioViewProps) {
  const allowedTabs = ROLE_ALLOWED_TABS[currentUser.role] || ROLE_ALLOWED_TABS.writer;
  const canEditPosts = ['super_admin', 'editor', 'writer'].includes(currentUser.role);
  const canManageAdSettings = ['super_admin', 'ad_manager'].includes(currentUser.role);
  const [tab, setTab] = useState<StudioTab>('analytics');
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [chartMetric, setChartMetric] = useState<'count' | 'views'>('count');
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<TaxonomyItem[]>(initialCategories);
  const [comments, setComments] = useState<ReaderComment[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [subscriberQ, setSubscriberQ] = useState('');
  const [tips, setTips] = useState<EditorialTip[]>([]);
  const [readerWorks, setReaderWorks] = useState<ReaderWork[]>([]);
  const [ads, setAds] = useState<AdSlot[]>(initialAds);
  const [adInquiries, setAdInquiries] = useState<AdInquiry[]>([]);
  const [polls, setPolls] = useState<Poll[]>(initialPolls);
  const [paywallEnabled, setPaywallEnabled] = useState(meta.paywallEnabled !== false);
  const [shareSettings, setShareSettings] = useState<ShareSettings>(() =>
    mergeShareSettings(meta.shareSettings)
  );

  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [premiumOnly, setPremiumOnly] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<ArticleEditorDraft>(() =>
    createEmptyArticleDraft(currentUser.displayName || 'Redaksi Bergulir')
  );
  const [saving, setSaving] = useState(false);

  const [adModalOpen, setAdModalOpen] = useState(false);
  const [adDraft, setAdDraft] = useState<AdFormDraft>(() => createEmptyAdDraft('direct'));
  const [savingAd, setSavingAd] = useState(false);

  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newPollQuestion, setNewPollQuestion] = useState('');
  const [newPollOptions, setNewPollOptions] = useState<string>('');

  const [notice, setNotice] = useState('');
  const [wpUrl, setWpUrl] = useState(meta.sourceUrl || 'https://bergulir.com');
  const [syncing, setSyncing] = useState(false);
  const [syncReport, setSyncReport] = useState<SyncReport | null>(null);
  const [syncError, setSyncError] = useState('');
  const [wxrStatus, setWxrStatus] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadAll = async () => {
    const canCommunity = ['super_admin', 'editor'].includes(currentUser.role);
    const canAds = ['super_admin', 'editor', 'ad_manager'].includes(currentUser.role);

    const [an, postRes, boot, cmt, sub, tipList, rwList, inqList] = await Promise.all([
      api.getAnalytics(),
      canEditPosts
        ? api.getPosts({ status: 'all', limit: 200, sort: 'newest' })
        : Promise.resolve({ items: [], total: 0, page: 1, limit: 0, totalPages: 0 }),
      api.getBootstrap(),
      canCommunity ? api.getAllComments() : Promise.resolve([]),
      canCommunity ? api.getSubscribers() : Promise.resolve([]),
      canCommunity ? api.getTips() : Promise.resolve([]),
      canCommunity ? api.getAllReaderWorksAdmin() : Promise.resolve([]),
      canAds ? api.getAdInquiries() : Promise.resolve([]),
    ]);
    setAnalytics(an);
    setArticles(postRes.items);
    setComments(cmt);
    setSubscribers(sub);
    setTips(tipList);
    setReaderWorks(rwList);
    setAdInquiries(inqList);
    setAds(boot.ads || []);
    setCategories(boot.categories || []);
    setPolls(boot.polls || []);
    if (boot.shareSettings || boot.meta?.shareSettings) {
      setShareSettings(mergeShareSettings(boot.shareSettings || boot.meta?.shareSettings));
    }
  };

  useEffect(() => {
    loadAll().catch(() => undefined);
  }, [currentUser.role]);

  useEffect(() => {
    if (!allowedTabs.includes(tab)) {
      setTab(allowedTabs[0] || 'analytics');
    }
  }, [currentUser.role, tab]);

  const downloadProtectedExport = async (endpoint: string, filename: string) => {
    try {
      const token = getAuthToken();
      const res = await fetch(endpoint, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Gagal mengunduh file cadangan.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Gagal mengunduh file.');
    }
  };

  useEffect(() => {
    setAds(initialAds);
  }, [initialAds]);

  useEffect(() => {
    setCategories(initialCategories);
  }, [initialCategories]);

  useEffect(() => {
    setPolls(initialPolls);
  }, [initialPolls]);

  const showNotice = (text: string) => {
    setNotice(text);
    setTimeout(() => setNotice(''), 4200);
  };

  const filteredArticles = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return articles.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && a.categorySlug !== categoryFilter) return false;
      if (premiumOnly && !a.isPremium) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.author.toLowerCase().includes(q)
      );
    });
  }, [articles, searchQ, statusFilter, categoryFilter, premiumOnly]);

  const filteredSubscribers = useMemo(() => {
    const q = subscriberQ.trim().toLowerCase();
    if (!q) return subscribers;
    return subscribers.filter(
      (s) => s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
    );
  }, [subscribers, subscriberQ]);

  const qualityAudit = useMemo(() => {
    const missingImg = articles.filter((a) => !a.featuredImage).length;
    const missingSeo = articles.filter((a) => !a.seo?.description || a.seo.description.length < 40).length;
    const drafts = articles.filter((a) => a.status === 'draft').length;
    const stickyCount = articles.filter((a) => a.sticky).length;
    return { missingImg, missingSeo, drafts, stickyCount };
  }, [articles]);

  const newInquiriesCount = adInquiries.filter((i) => i.status === 'baru').length;
  const totalAdImpressions = ads.reduce((s, a) => s + (a.impressions || 0), 0);
  const totalAdClicks = ads.reduce((s, a) => s + (a.clicks || 0), 0);
  const overallCtr = totalAdImpressions > 0 ? ((totalAdClicks / totalAdImpressions) * 100).toFixed(2) : '0.00';

  const openNewEditor = () => {
    const firstCat = categories[0];
    setDraft(
      createEmptyArticleDraft(
        currentUser.displayName || 'Redaksi Bergulir',
        firstCat?.name || 'Tojo Una-Una',
        firstCat?.slug
      )
    );
    setEditorOpen(true);
  };

  const openEditEditor = (article: Article) => {
    setDraft(articleToEditorDraft(article));
    setEditorOpen(true);
  };

  const openScrapedInEditor = (
    scraped: ScrapedArticleResult,
    targetCategoryName: string,
    imageFrame = true
  ) => {
    const matchedCat = categories.find(
      (c) => c.name.toLowerCase() === targetCategoryName.toLowerCase()
    );
    const catName = matchedCat?.name || targetCategoryName || 'Nasional';
    const catSlug = matchedCat?.slug || slugify(catName);
    setDraft({
      title: scraped.title,
      slug: slugify(scraped.title),
      category: catName,
      categorySlugs: [catSlug],
      author: currentUser.displayName || 'Redaksi Bergulir',
      editor: '',
      sourceName: scraped.sourceName || 'Media Nasional',
      sourceUrl: scraped.sourceUrl || '',
      dateline: '',
      excerpt: scraped.excerpt || '',
      content: scraped.plainContent || '',
      featuredImage: scraped.featuredImage || '',
      imageCaption: scraped.title.slice(0, 180),
      photoCredit: scraped.featuredImage ? scraped.sourceName || '' : '',
      imageFrame,
      tagsText: `${catName}, ${scraped.sourceName || 'Berita Nasional'}`,
      status: 'draft',
      sticky: false,
      isPremium: false,
      seoTitle: scraped.title.slice(0, 75),
      seoDescription: (scraped.excerpt || '').slice(0, 160),
    });
    setEditorOpen(true);
  };

  const handleSaveDraft = async (statusOverride?: 'published' | 'draft') => {
    setSaving(true);
    try {
      const finalStatus = statusOverride || draft.status;
      const finalSlug = draft.slug || slugify(draft.title);
      const primaryCatObj = categories.find((c) => c.name === draft.category);
      const primarySlug = primaryCatObj?.slug || slugify(draft.category);
      const selectedCategories: TaxonomyItem[] = draft.categorySlugs
        .map((slug) => {
          const found = categories.find((c) => c.slug === slug);
          return found ? { id: found.id, name: found.name, slug: found.slug } : null;
        })
        .filter((c): c is TaxonomyItem => Boolean(c));
      if (!selectedCategories.some((c) => c.slug === primarySlug)) {
        selectedCategories.unshift({
          id: primaryCatObj?.id || 0,
          name: draft.category,
          slug: primarySlug,
        });
      }

      const payload: Partial<Article> = {
        title: draft.title.trim(),
        slug: finalSlug,
        category: draft.category,
        categorySlug: primarySlug,
        categories: selectedCategories,
        author: draft.author.trim() || currentUser.displayName || 'Redaksi Bergulir',
        editor: draft.editor.trim(),
        sourceName: draft.sourceName.trim(),
        sourceUrl: draft.sourceUrl.trim(),
        dateline: draft.dateline.trim().toUpperCase(),
        excerpt: draft.excerpt.trim(),
        content: simpleTextToCleanHtml(draft.content),
        featuredImage: draft.featuredImage.trim(),
        imageCaption: draft.imageCaption.trim(),
        photoCredit: draft.photoCredit.trim(),
        imageFrame: draft.imageFrame,
        tags: draft.tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .map((name, i) => ({ id: i + 1, name, slug: slugify(name) })),
        status: finalStatus,
        sticky: draft.sticky,
        isPremium: draft.isPremium,
        seo: {
          title: (draft.seoTitle || draft.title).trim(),
          description: (draft.seoDescription || draft.excerpt).trim(),
          canonical: `https://bergulir.com/${finalSlug}/`,
          ogImage: draft.featuredImage.trim(),
        },
      };

      if (draft.id) {
        await api.updatePost(draft.id, payload);
        showNotice(finalStatus === 'draft' ? 'Perubahan disimpan sebagai draf.' : 'Berita berhasil diperbarui.');
      } else {
        await api.createPost(payload);
        showNotice(finalStatus === 'draft' ? 'Draf berita baru tersimpan.' : 'Berita baru berhasil dipublikasikan.');
      }
      setEditorOpen(false);
      await loadAll();
      onDataChanged();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Gagal menyimpan artikel.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickUpdate = async (article: Article, patch: Partial<Article>, msg: string) => {
    await api.updatePost(article.id, patch);
    showNotice(msg);
    await loadAll();
    onDataChanged();
  };

  const handleDeleteArticle = async (article: Article) => {
    if (!window.confirm(`Hapus artikel "${article.title}" secara permanen?`)) return;
    await api.deletePost(article.id);
    setSelectedIds((prev) => prev.filter((id) => id !== article.id));
    showNotice('Artikel berhasil dihapus.');
    await loadAll();
    onDataChanged();
  };

  const handleBulkAction = async (
    action: 'publish' | 'draft' | 'premium_on' | 'premium_off' | 'sticky_on' | 'sticky_off' | 'delete'
  ) => {
    if (selectedIds.length === 0) return;
    if (action === 'delete' && !window.confirm(`Hapus ${selectedIds.length} artikel terpilih secara permanen?`)) {
      return;
    }
    const res = await api.bulkUpdatePosts(selectedIds, action);
    setSelectedIds([]);
    showNotice(`Aksi massal selesai: ${res.updated} artikel diperbarui.`);
    await loadAll();
    onDataChanged();
  };

  const openNewAd = (type: 'direct' | 'adsense' | 'network' = 'direct', slot = 'header_leaderboard') => {
    setAdDraft(createEmptyAdDraft(type, slot));
    setAdModalOpen(true);
  };

  const openEditAd = (ad: AdSlot) => {
    setAdDraft(adToFormDraft(ad));
    setAdModalOpen(true);
  };

  const handleSaveAd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAd(true);
    try {
      if (adDraft.id) {
        await api.updateAd(adDraft.id, adDraft);
        showNotice('Slot iklan berhasil diperbarui.');
      } else {
        await api.createAd(adDraft);
        showNotice('Kampanye iklan baru berhasil ditambahkan.');
      }
      setAdModalOpen(false);
      await loadAll();
      onDataChanged();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Gagal menyimpan iklan.');
    } finally {
      setSavingAd(false);
    }
  };

  const handleToggleAd = async (ad: AdSlot) => {
    await api.updateAd(ad.id, { active: !ad.active });
    await loadAll();
    onDataChanged();
  };

  const handleDeleteAd = async (ad: AdSlot) => {
    if (!window.confirm(`Hapus slot iklan "${ad.name}"?`)) return;
    await api.deleteAd(ad.id);
    showNotice('Slot iklan dihapus.');
    await loadAll();
    onDataChanged();
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await api.createCategory({ name: newCatName.trim(), description: newCatDesc.trim() });
      setNewCatName('');
      setNewCatDesc('');
      showNotice('Rubrik berita baru ditambahkan.');
      await loadAll();
      onDataChanged();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Gagal menambah kategori.');
    }
  };

  const handleAddPoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const options = newPollOptions
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!newPollQuestion.trim() || options.length < 2) {
      showNotice('Masukkan pertanyaan dan minimal 2 opsi (satu per baris).');
      return;
    }
    try {
      await api.createPoll({ question: newPollQuestion.trim(), options, active: true });
      setNewPollQuestion('');
      setNewPollOptions('');
      showNotice('Jajak pendapat baru diaktifkan di beranda.');
      await loadAll();
      onDataChanged();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Gagal membuat poling.');
    }
  };

  const handleRunSync = async () => {
    setSyncing(true);
    setSyncError('');
    setSyncReport(null);
    try {
      const report = await api.syncWordPress(wpUrl.trim());
      setSyncReport(report);
      await loadAll();
      onDataChanged();
      showNotice(`Sinkronisasi selesai: ${report.addedPosts} baru, ${report.updatedPosts} diperbarui.`);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Sinkronisasi gagal');
    } finally {
      setSyncing(false);
    }
  };

  const handleWxrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setWxrStatus('Membaca berkas WXR XML…');
    try {
      const text = await file.text();
      const result = await api.importWxr(text);
      setWxrStatus(
        `Impor selesai: ${result.importedPosts} artikel dan ${result.importedPages} halaman ditambahkan. Total: ${result.totalPostsNow}.`
      );
      await loadAll();
      onDataChanged();
    } catch (err) {
      setWxrStatus(err instanceof Error ? err.message : 'Gagal mengimpor WXR XML');
    }
    e.target.value = '';
  };

  const handleTogglePaywall = async () => {
    const next = !paywallEnabled;
    await api.togglePaywall(next);
    setPaywallEnabled(next);
    onDataChanged();
    showNotice(next ? 'Paywall Bergulir Plus diaktifkan.' : 'Paywall dibuka untuk semua pembaca.');
  };

  const handleExportSubscribersCsv = () => {
    const rows = [
      'id,nama,email,paket,tanggal',
      ...subscribers.map((s) => `${s.id},"${s.name}",${s.email},${s.plan},${s.createdAt}`),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bergulir-subscribers.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleAllVisible = () => {
    if (selectedIds.length === filteredArticles.length && filteredArticles.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredArticles.map((a) => a.id));
    }
  };

  const allNavItems: Array<{ id: StudioTab; label: string; icon: typeof BarChart3; badge?: number }> = [
    { id: 'analytics', label: 'Ringkasan & Analitik', icon: BarChart3 },
    { id: 'articles', label: 'Kelola Artikel', icon: FileText, badge: articles.length },
    { id: 'scraper', label: 'Kurasi Nasional', icon: Newspaper },
    { id: 'share', label: 'Bagikan & Broadcast', icon: Share2 },
    { id: 'carousel', label: 'Desain Carousel', icon: Layers },
    { id: 'seo', label: 'SEO & Trafik', icon: Globe },
    { id: 'ads', label: 'Iklan & Pesanan', icon: Megaphone, badge: newInquiriesCount || undefined },
    { id: 'taxonomy', label: 'Rubrik & Poling', icon: FolderKanban },
    { id: 'community', label: 'Komentar & Pesan', icon: MessageSquare, badge: comments.length + tips.length + readerWorks.length || undefined },
    { id: 'monetization', label: 'Plus & Pelanggan', icon: Users, badge: subscribers.length || undefined },
    { id: 'migration', label: 'Migrasi WordPress', icon: RefreshCw },
    {
      id: 'users',
      label: currentUser.role === 'super_admin' ? 'Pengelola Admin' : 'Akun & Password',
      icon: ShieldCheck,
    },
  ];
  const navItems = allNavItems.filter((item) => allowedTabs.includes(item.id));

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0E1015]">
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#13161C]/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800">
        <div className="h-[3px] w-full bergulir-brand-rule" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src="/assets/aistudio/cropped-Untitled-design_20260114_220743_0000__1__3a1b2366.png"
              alt="Bergulir.com"
              className="h-8 sm:h-9 w-auto object-contain shrink-0 dark:bg-white/95 dark:px-2 dark:py-0.5 dark:rounded"
            />
            <span className="text-neutral-300 dark:text-neutral-700 hidden sm:inline" aria-hidden="true">|</span>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-[-0.02em] text-[#111318] dark:text-white truncate">
                Admin Redaksi
              </h1>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 hidden sm:flex items-center gap-1.5">
                <span className="font-semibold text-[#111318] dark:text-neutral-200">{currentUser.displayName}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#0284C7] dark:text-sky-400 font-semibold">{ROLE_META[currentUser.role].label}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onToggleDark && (
              <button
                type="button"
                onClick={onToggleDark}
                className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#171A21] text-neutral-700 dark:text-neutral-200 hover:border-[#0284C7] cursor-pointer"
                aria-label={dark ? 'Mode terang' : 'Mode gelap'}
              >
                {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}
            <a
              href="/?view=iklan"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#171A21] text-xs font-semibold text-[#111318] dark:text-white hover:border-[#0284C7] whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#0284C7]" />
              <span className="hidden sm:inline">Laman Iklan</span>
              <span className="sm:hidden">Iklan</span>
            </a>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#0284C7]/50 bg-sky-50 dark:bg-sky-950/30 text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-950/60 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka Portal (Tab Baru)</span>
            </a>
            {canEditPosts && (
              <button
                type="button"
                onClick={openNewEditor}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#111318] dark:bg-white hover:bg-[#0284C7] dark:hover:bg-sky-400 text-white dark:text-[#111318] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Tulis Berita</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-rose-300 dark:border-rose-800 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {notice && (
          <div className="mb-6 px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <aside className="lg:col-span-3 lg:sticky lg:top-24">
            <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0 bg-white dark:bg-[#13161C] border border-neutral-200 dark:border-neutral-800 rounded-xl p-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#0284C7] text-white font-semibold'
                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? 'text-white/90' : 'text-neutral-500 dark:text-neutral-400'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>

          <div className="lg:col-span-9 space-y-6">
            {tab === 'analytics' && analytics && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    {
                      label: 'Total Artikel',
                      value: formatNumber(analytics.summary.totalPosts),
                      sub: `${analytics.summary.publishedPosts} tayang · ${analytics.summary.draftPosts} draf`,
                    },
                    {
                      label: 'Total Tayangan',
                      value: formatNumber(analytics.summary.totalViews),
                      sub: `Rata-rata ${analytics.summary.avgReadTime} mnt baca`,
                    },
                    {
                      label: 'Pesanan Iklan',
                      value: formatNumber(adInquiries.length),
                      sub: `${newInquiriesCount} baru · ${ads.filter((a) => a.active).length} slot aktif`,
                    },
                    {
                      label: 'Kesiapan SEO',
                      value: `${analytics.summary.seoCompletePercent}%`,
                      sub: `${analytics.summary.imagesReadyPercent}% foto utama lengkap`,
                    },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C]"
                    >
                      <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{kpi.label}</p>
                      <p className="font-mono text-2xl sm:text-3xl font-bold text-[#111318] dark:text-white tabular-nums mt-1.5">
                        {kpi.value}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">{kpi.sub}</p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C]">
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div>
                        <h3 className="text-base font-bold text-[#111318] dark:text-white">
                          Tren Bulanan
                        </h3>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">12 bulan terakhir</p>
                      </div>
                      <div className="flex bg-neutral-100 dark:bg-neutral-800 rounded-md p-0.5">
                        <button
                          type="button"
                          onClick={() => setChartMetric('count')}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                            chartMetric === 'count'
                              ? 'bg-white dark:bg-[#0E1015] text-[#111318] dark:text-white shadow-sm'
                              : 'text-neutral-500'
                          }`}
                        >
                          Artikel
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartMetric('views')}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                            chartMetric === 'views'
                              ? 'bg-white dark:bg-[#0E1015] text-[#111318] dark:text-white shadow-sm'
                              : 'text-neutral-500'
                          }`}
                        >
                          Tayangan
                        </button>
                      </div>
                    </div>
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={analytics.monthlyPosts}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                          <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                          <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#111318',
                              borderColor: '#334155',
                              borderRadius: '8px',
                              color: '#fff',
                              fontSize: '12px',
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey={chartMetric}
                            name={chartMetric === 'count' ? 'Artikel' : 'Tayangan'}
                            stroke="#0284C7"
                            fill="#0284C7"
                            fillOpacity={0.18}
                            strokeWidth={2}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C]">
                    <h3 className="text-base font-bold text-[#111318] dark:text-white">
                      Sebaran Rubrik Berita
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">
                      Distribusi artikel utama per kategori
                    </p>
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics.categoryBreakdown.slice(0, 8)}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                          <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
                          <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#111318',
                              borderColor: '#334155',
                              borderRadius: '8px',
                              color: '#fff',
                              fontSize: '12px',
                            }}
                          />
                          <Bar dataKey="count" name="Jumlah" fill="#059669" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-5 p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#111318] dark:text-white">
                      <AlertCircle className="w-4 h-4 text-[#0284C7]" />
                      <span>Audit Kualitas Redaksi</span>
                    </div>
                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-sm">
                      {[
                        { label: 'Artikel Headline (Sticky)', value: qualityAudit.stickyCount },
                        { label: 'Antrian Draf Belum Tayang', value: qualityAudit.drafts },
                        { label: 'Tanpa Foto Utama', value: qualityAudit.missingImg },
                        { label: 'Deskripsi SEO Pendek', value: qualityAudit.missingSeo },
                      ].map((row) => (
                        <div key={row.label} className="py-2.5 flex items-center justify-between">
                          <span className="text-neutral-600 dark:text-neutral-400">{row.label}</span>
                          <span className="font-mono font-semibold text-[#111318] dark:text-white tabular-nums">
                            {row.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="md:col-span-7 p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C]">
                    <h3 className="text-base font-bold text-[#111318] dark:text-white mb-3">
                      Artikel Paling Banyak Dibaca
                    </h3>
                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {analytics.topArticles.slice(0, 5).map((art, i) => (
                        <div key={art.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono text-xs text-[#0284C7] font-semibold tabular-nums shrink-0">
                              {String(i + 1).padStart(2, '0')}
                            </span>
                            <a
                              href={`/?artikel=${encodeURIComponent(art.slug)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-medium text-[#111318] dark:text-neutral-100 hover:text-[#0284C7] text-left truncate"
                            >
                              {art.title}
                            </a>
                          </div>
                          <span className="font-mono text-xs text-neutral-500 tabular-nums shrink-0">
                            {formatNumber(art.views)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'articles' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQ}
                      onChange={(e) => setSearchQ(e.target.value)}
                      placeholder="Cari judul, rubrik, atau penulis…"
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                    />
                  </div>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                  >
                    <option value="all">Semua Rubrik</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
                    className="px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                  >
                    <option value="all">Semua Status</option>
                    <option value="published">Tayang</option>
                    <option value="draft">Draf</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setPremiumOnly((p) => !p)}
                    className={`px-3 py-2 text-xs font-semibold rounded-md border cursor-pointer ${
                      premiumOnly
                        ? 'bg-[#059669] border-[#059669] text-white'
                        : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    Plus
                  </button>
                </div>

                {selectedIds.length > 0 && (
                  <div className="px-4 py-3 rounded-lg bg-[#111318] dark:bg-sky-950 text-white flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="font-semibold">{selectedIds.length} artikel dipilih</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" onClick={() => handleBulkAction('publish')} className="px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 font-semibold cursor-pointer">
                        Tayangkan
                      </button>
                      <button type="button" onClick={() => handleBulkAction('draft')} className="px-2.5 py-1.5 rounded bg-neutral-700 hover:bg-neutral-600 font-semibold cursor-pointer">
                        Jadikan Draf
                      </button>
                      <button type="button" onClick={() => handleBulkAction('premium_on')} className="px-2.5 py-1.5 rounded bg-sky-600 hover:bg-sky-500 font-semibold cursor-pointer">
                        Tandai Plus
                      </button>
                      <button type="button" onClick={() => handleBulkAction('delete')} className="px-2.5 py-1.5 rounded bg-rose-600 hover:bg-rose-500 font-semibold cursor-pointer">
                        Hapus
                      </button>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F6F7F9] dark:bg-[#171A21] border-b border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                      <tr>
                        <th className="py-3 px-4 w-10">
                          <input
                            type="checkbox"
                            checked={filteredArticles.length > 0 && selectedIds.length === filteredArticles.length}
                            onChange={toggleAllVisible}
                            aria-label="Pilih semua artikel"
                          />
                        </th>
                        <th className="py-3 px-3">Judul</th>
                        <th className="py-3 px-3">Rubrik</th>
                        <th className="py-3 px-3">Status &amp; Label</th>
                        <th className="py-3 px-3 text-right">Tayangan</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                      {filteredArticles.map((art) => (
                        <tr key={art.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-900/50">
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(art.id)}
                              onChange={() =>
                                setSelectedIds((prev) =>
                                  prev.includes(art.id) ? prev.filter((id) => id !== art.id) : [...prev, art.id]
                                )
                              }
                              aria-label={`Pilih ${art.title}`}
                            />
                          </td>
                          <td className="py-3 px-3 max-w-sm">
                            <a
                              href={`/?artikel=${encodeURIComponent(art.slug)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-[#111318] dark:text-neutral-100 hover:text-[#0284C7] text-left line-clamp-1"
                            >
                              {art.title}
                            </a>
                            <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                              {art.author}
                              {art.editor ? ` · Ed: ${art.editor}` : ''}
                              {art.sourceName ? ` · ${art.sourceName}` : ''}
                              {' · '}
                              {formatShortDate(art.date)} · {art.wordCount} kata
                            </p>
                          </td>
                          <td className="py-3 px-3 text-xs font-medium text-neutral-700 dark:text-neutral-300 whitespace-nowrap">
                            {art.category}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5 text-xs">
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickUpdate(
                                    art,
                                    { status: art.status === 'published' ? 'draft' : 'published' },
                                    art.status === 'published' ? 'Dipindahkan ke draf.' : 'Artikel ditayangkan.'
                                  )
                                }
                                className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                                  art.status === 'published'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                    : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400'
                                }`}
                              >
                                {art.status === 'published' ? 'Tayang' : 'Draf'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickUpdate(
                                    art,
                                    { sticky: !art.sticky },
                                    !art.sticky ? 'Ditandai sebagai Headline.' : 'Headline dilepas.'
                                  )
                                }
                                title="Headline / Sticky"
                                className={`p-1 rounded cursor-pointer ${
                                  art.sticky ? 'text-amber-500' : 'text-neutral-300 hover:text-neutral-500'
                                }`}
                              >
                                <Star className="w-3.5 h-3.5" fill={art.sticky ? 'currentColor' : 'none'} />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickUpdate(
                                    art,
                                    { isPremium: !art.isPremium },
                                    !art.isPremium ? 'Ditandai sebagai Bergulir Plus.' : 'Akses dibuka gratis.'
                                  )
                                }
                                title="Bergulir Plus"
                                className={`p-1 rounded cursor-pointer ${
                                  art.isPremium ? 'text-[#0284C7]' : 'text-neutral-300 hover:text-neutral-500'
                                }`}
                              >
                                <Crown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-neutral-700 dark:text-neutral-300">
                            {formatNumber(art.views)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                const url = getArticleShareUrl(art);
                                const text = buildBroadcastText(art, url, shareSettings);
                                navigator.clipboard?.writeText(text).catch(() => undefined);
                                showNotice(`Broadcast "${art.title.slice(0, 38)}…" berhasil disalin.`);
                              }}
                              className="p-1.5 rounded text-[#059669] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                              title="Salin pesan broadcast"
                              aria-label="Salin broadcast artikel"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditEditor(art)}
                              className="p-1.5 rounded text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                              aria-label="Edit artikel"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteArticle(art)}
                              className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              aria-label="Hapus artikel"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'seo' && (
              <SeoTrafficPanel
                articles={articles}
                onEditArticle={(articleId) => {
                  const found = articles.find((a) => a.id === articleId);
                  if (found) openEditEditor(found);
                }}
                onDataChanged={() => {
                  loadAll().catch(() => undefined);
                  onDataChanged();
                }}
              />
            )}

            {tab === 'ads' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C]">
                    <p className="text-xs text-neutral-500">Total Impresi Iklan</p>
                    <p className="font-mono text-2xl font-bold text-[#111318] dark:text-white tabular-nums mt-1">
                      {formatNumber(totalAdImpressions)}
                    </p>
                  </div>
                  <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C]">
                    <p className="text-xs text-neutral-500">Total Klik Iklan</p>
                    <p className="font-mono text-2xl font-bold text-[#0284C7] dark:text-sky-400 tabular-nums mt-1">
                      {formatNumber(totalAdClicks)}
                    </p>
                  </div>
                  <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C]">
                    <p className="text-xs text-neutral-500">Rasio CTR Keseluruhan</p>
                    <p className="font-mono text-2xl font-bold text-[#059669] dark:text-emerald-400 tabular-nums mt-1">
                      {overallCtr}%
                    </p>
                  </div>
                </div>

                {canManageAdSettings && (
                  <AdNetworkSettingsCard
                    onSaved={(msg) => {
                      showNotice(msg);
                      onDataChanged();
                    }}
                  />
                )}

                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-[#111318] dark:text-white">
                        Penempatan Iklan Aktif &amp; Mandiri ({ads.length})
                      </h2>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        Tambahkan iklan banner buatan sendiri, unit Google AdSense, atau kode jaringan iklan lain (Adsterra, MGID, Taboola, dll).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openNewAd('direct', 'header_leaderboard')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        Iklan Mandiri
                      </button>
                      <button
                        type="button"
                        onClick={() => openNewAd('adsense', 'in_article_mid')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#111318] hover:bg-neutral-800 dark:bg-sky-700 dark:hover:bg-sky-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        Google AdSense
                      </button>
                      <button
                        type="button"
                        onClick={() => openNewAd('network', 'in_feed_banner')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#059669] hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        Jaringan Lain
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {ads.map((ad) => {
                      const ctr =
                        (ad.impressions || 0) > 0
                          ? (((ad.clicks || 0) / (ad.impressions || 1)) * 100).toFixed(1)
                          : '0.0';
                      const slotDef = getSlotDefinition(ad.slot);
                      const typeLabel =
                        ad.adType === 'adsense'
                          ? 'AdSense'
                          : ad.adType === 'network'
                          ? ad.networkName || 'Jaringan Lain'
                          : 'Mandiri';
                      return (
                        <div
                          key={ad.id}
                          className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[11px] font-mono text-[#0284C7] dark:text-sky-400">
                                {typeLabel} · {slotDef.label}
                              </p>
                              <h3 className="text-base font-bold text-[#111318] dark:text-white mt-0.5 truncate">
                                {ad.name}
                              </h3>
                              <p className="text-xs text-neutral-500 mt-0.5 truncate">
                                {ad.adType === 'adsense'
                                  ? `Slot ID: ${ad.adSlotId || 'Belum diisi'} · ${ad.adFormat || 'auto'}`
                                  : ad.title}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleAd(ad)}
                              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer shrink-0 ${
                                ad.active
                                  ? 'bg-[#059669] text-white'
                                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                              }`}
                            >
                              {ad.active ? 'Aktif' : 'Nonaktif'}
                            </button>
                          </div>

                          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                            <div>
                              <p className="text-neutral-500">Impresi</p>
                              <p className="font-mono font-semibold text-[#111318] dark:text-white tabular-nums">
                                {formatNumber(ad.impressions || 0)}
                              </p>
                            </div>
                            <div>
                              <p className="text-neutral-500">Klik</p>
                              <p className="font-mono font-semibold text-[#111318] dark:text-white tabular-nums">
                                {formatNumber(ad.clicks || 0)}
                              </p>
                            </div>
                            <div>
                              <p className="text-neutral-500">CTR</p>
                              <p className="font-mono font-semibold text-[#059669] dark:text-emerald-400 tabular-nums">
                                {ctr}%
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                            <span className="text-neutral-500">{ad.priceLabel || 'Custom'}</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditAd(ad)}
                                className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 font-medium hover:border-[#0284C7] cursor-pointer"
                              >
                                Sunting
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAd(ad)}
                                className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                aria-label="Hapus slot iklan"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                  <h2 className="text-lg font-bold text-[#111318] dark:text-white">
                    Pesanan Iklan Masuk ({adInquiries.length})
                  </h2>
                  {adInquiries.length === 0 ? (
                    <div className="p-8 text-center rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#13161C] text-sm text-neutral-500">
                      Belum ada pengajuan iklan masuk. Setiap pesanan dari Laman Iklan akan otomatis tampil di sini.
                    </div>
                  ) : (
                    <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C]">
                      {adInquiries.map((inq) => (
                        <div key={inq.id} className="p-5 space-y-2">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-base font-bold text-[#111318] dark:text-white">
                                {inq.companyName}
                              </p>
                              <p className="text-xs text-neutral-500">
                                {inq.contactName} · {inq.email} {inq.phone ? `· ${inq.phone}` : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <select
                                value={inq.status}
                                onChange={async (e) => {
                                  await api.updateAdInquiryStatus(inq.id, e.target.value as AdInquiry['status']);
                                  await loadAll();
                                  showNotice(`Status pesanan diperbarui ke ${INQUIRY_STATUS_LABELS[e.target.value as AdInquiry['status']]}.`);
                                }}
                                className="px-2.5 py-1 text-xs font-semibold rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                              >
                                <option value="baru">Baru</option>
                                <option value="dihubungi">Dihubungi</option>
                                <option value="aktif">Aktif Tayang</option>
                                <option value="selesai">Selesai</option>
                              </select>
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.deleteAdInquiry(inq.id);
                                  await loadAll();
                                  showNotice('Pesanan iklan dihapus.');
                                }}
                                className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                aria-label="Hapus pesanan iklan"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <p className="text-xs font-medium text-[#0284C7] dark:text-sky-400">
                            {inq.packageName} · {inq.duration} {inq.budget ? `· ${inq.budget}` : ''} {inq.startDate ? `· Mulai ${inq.startDate}` : ''}
                          </p>
                          {inq.notes && <p className="text-sm text-neutral-700 dark:text-neutral-300">{inq.notes}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'taxonomy' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <form
                    onSubmit={handleAddCategory}
                    className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-3"
                  >
                    <h3 className="text-base font-bold text-[#111318] dark:text-white">Tambah Rubrik Berita</h3>
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="Nama rubrik (contoh: Poso, Morowali, Kuliner)"
                      required
                      className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={newCatDesc}
                      onChange={(e) => setNewCatDesc(e.target.value)}
                      placeholder="Deskripsi singkat rubrik"
                      className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer"
                    >
                      Simpan Rubrik
                    </button>
                  </form>

                  <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] divide-y divide-neutral-100 dark:divide-neutral-800">
                    {categories.map((cat) => (
                      <div key={cat.id} className="px-4 py-3 flex items-center justify-between gap-2 text-sm">
                        <div>
                          <p className="font-semibold text-[#111318] dark:text-white">{cat.name}</p>
                          <p className="text-xs text-neutral-500 font-mono">/{cat.slug} · {cat.count || 0} artikel</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Hapus rubrik "${cat.name}"?`)) return;
                            await api.deleteCategory(cat.id);
                            await loadAll();
                            onDataChanged();
                          }}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded cursor-pointer"
                          aria-label="Hapus kategori"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <form
                    onSubmit={handleAddPoll}
                    className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-3"
                  >
                    <h3 className="text-base font-bold text-[#111318] dark:text-white">Buat Jajak Pendapat Baru</h3>
                    <input
                      type="text"
                      value={newPollQuestion}
                      onChange={(e) => setNewPollQuestion(e.target.value)}
                      placeholder="Pertanyaan poling untuk pembaca Sulteng…"
                      required
                      className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                    />
                    <textarea
                      rows={4}
                      value={newPollOptions}
                      onChange={(e) => setNewPollOptions(e.target.value)}
                      placeholder={'Tulis 1 opsi per baris\nContoh:\nWisata Togean\nInfrastruktur Jalan\nPendidikan & Beasiswa'}
                      required
                      className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-md bg-[#059669] hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Terbitkan &amp; Aktifkan
                    </button>
                  </form>

                  <div className="space-y-3">
                    {polls.map((poll) => {
                      const totalVotes = poll.options.reduce((s, o) => s + o.votes, 0);
                      return (
                        <div
                          key={poll.id}
                          className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-bold text-[#111318] dark:text-white">{poll.question}</p>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.updatePoll(poll.id, { active: !poll.active });
                                  await loadAll();
                                  onDataChanged();
                                }}
                                className={`px-2 py-0.5 text-[11px] font-semibold rounded cursor-pointer ${
                                  poll.active ? 'bg-[#059669] text-white' : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600'
                                }`}
                              >
                                {poll.active ? 'Aktif' : 'Aktifkan'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.deletePoll(poll.id);
                                  await loadAll();
                                  onDataChanged();
                                }}
                                className="p-1 text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            {poll.options.map((opt) => (
                              <div key={opt.id} className="flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400">
                                <span>{opt.label}</span>
                                <span className="font-mono tabular-nums">{opt.votes} suara</span>
                              </div>
                            ))}
                          </div>
                          <p className="text-[11px] text-neutral-500 tabular-nums">Total: {totalVotes} suara</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === 'community' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-[#111318] dark:text-white">
                    Moderasi Komentar ({comments.length})
                  </h3>
                  {comments.length === 0 ? (
                    <p className="text-sm text-neutral-500 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 bg-white dark:bg-[#13161C]">
                      Belum ada komentar masuk.
                    </p>
                  ) : (
                    <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-[#13161C]">
                      {comments.map((c) => (
                        <div key={c.id} className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-[#111318] dark:text-white">{c.authorName}</p>
                              <p className="text-xs text-neutral-500 line-clamp-1">{c.postTitle}</p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.updateCommentStatus(c.id, c.status === 'approved' ? 'pending' : 'approved');
                                  await loadAll();
                                }}
                                className="px-2.5 py-1 text-xs rounded border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                              >
                                {c.status === 'approved' ? 'Sembunyikan' : 'Setujui'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.deleteComment(c.id);
                                  await loadAll();
                                }}
                                className="p-1.5 text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <p className="text-sm text-neutral-700 dark:text-neutral-300">{c.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="text-base font-bold text-[#111318] dark:text-white">
                    Pesan, Rilis &amp; Hak Jawab ({tips.length})
                  </h3>
                  {tips.length === 0 ? (
                    <p className="text-sm text-neutral-500 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 bg-white dark:bg-[#13161C]">
                      Belum ada kiriman berita atau hak jawab.
                    </p>
                  ) : (
                    <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-[#13161C]">
                      {tips.map((tip) => (
                        <div key={tip.id} className="p-4 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-semibold text-[#111318] dark:text-white text-sm">{tip.name}</span>
                              <span className="mx-1.5 text-neutral-400">·</span>
                              <span className="text-xs text-[#0284C7] font-semibold">{tip.subject}</span>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await api.deleteTip(tip.id);
                                await loadAll();
                              }}
                              className="p-1 text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-xs text-neutral-500">{tip.email}</p>
                          <p className="text-sm text-neutral-700 dark:text-neutral-300 pt-1">{tip.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="md:col-span-2 space-y-3 pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#111318] dark:text-white">
                      Moderasi Kolom Pembaca ({readerWorks.length})
                    </h3>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400">
                      Karya independen pembaca (puisi, cerpen, esai &amp; karya lain)
                    </span>
                  </div>
                  {readerWorks.length === 0 ? (
                    <p className="text-sm text-neutral-500 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 bg-white dark:bg-[#13161C]">
                      Belum ada karya pembaca yang dikirimkan.
                    </p>
                  ) : (
                    <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-[#13161C]">
                      {readerWorks.map((rw) => (
                        <div key={rw.id} className="p-4 sm:p-5 space-y-2.5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              {rw.imageUrl && rw.imageUrl.startsWith('/api/uploads/reader-works/') && (
                                <img
                                  src={rw.imageUrl}
                                  alt={rw.title}
                                  className="w-16 h-12 rounded-lg object-cover border border-neutral-200 dark:border-neutral-700 shrink-0"
                                />
                              )}
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                                    {rw.category}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-full ${
                                      rw.status === 'published'
                                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                        : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                    }`}
                                  >
                                    {rw.status === 'published' ? 'Tayang' : 'Disembunyikan'}
                                  </span>
                                  <span className="text-xs text-neutral-500">
                                    {formatIndonesianDate(rw.createdAt)}
                                  </span>
                                </div>
                                <p className="text-sm font-bold text-[#111318] dark:text-white">{rw.title}</p>
                                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                  Penulis: <strong className="text-neutral-700 dark:text-neutral-200">{rw.authorName}</strong>
                                  {rw.authorCity ? ` · ${rw.authorCity}` : ''}
                                  {rw.authorEmail ? ` · ${rw.authorEmail}` : ''}
                                  {rw.responsibilityAccepted ? ' · Pernyataan tanggung jawab disetujui' : ''}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.updateReaderWorkStatus(rw.id, rw.status === 'published' ? 'pending' : 'published');
                                  onDataChanged();
                                  await loadAll();
                                }}
                                className="px-3 py-1.5 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 hover:border-[#0284C7] cursor-pointer"
                              >
                                {rw.status === 'published' ? 'Sembunyikan' : 'Tayangkan'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.deleteReaderWork(rw.id);
                                  onDataChanged();
                                  await loadAll();
                                }}
                                className="p-1.5 text-rose-600 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                aria-label="Hapus karya pembaca"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <details className="text-xs text-neutral-600 dark:text-neutral-300">
                            <summary className="cursor-pointer font-semibold text-[#0284C7] dark:text-sky-400 hover:underline">
                              Lihat isi naskah ({rw.views} dibaca · {rw.likes} apresiasi)
                            </summary>
                            <div className="mt-2 p-3 rounded-lg bg-neutral-50 dark:bg-[#0E1015] border border-neutral-200 dark:border-neutral-800 whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
                              {rw.content}
                            </div>
                          </details>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'monetization' && (
              <div className="space-y-6">
                <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-1.5 text-[#0284C7] text-xs font-bold uppercase tracking-wider mb-1">
                      <Crown className="w-4 h-4" />
                      <span>Paywall Bergulir Plus</span>
                    </div>
                    <p className="text-sm font-semibold text-[#111318] dark:text-white">
                      {paywallEnabled ? 'Aktif — Artikel bertanda Plus terkunci untuk non-anggota' : 'Nonaktif — Seluruh artikel terbuka gratis'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleTogglePaywall}
                    className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                      paywallEnabled ? 'bg-[#111318] text-white' : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200'
                    }`}
                  >
                    {paywallEnabled ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </div>

                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-base font-bold text-[#111318] dark:text-white">
                      Pelanggan Newsletter &amp; Bergulir Plus ({subscribers.length})
                    </h3>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={subscriberQ}
                        onChange={(e) => setSubscriberQ(e.target.value)}
                        placeholder="Cari pelanggan…"
                        className="px-3 py-1.5 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                      />
                      {subscribers.length > 0 && (
                        <button
                          type="button"
                          onClick={handleExportSubscribersCsv}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          CSV
                        </button>
                      )}
                    </div>
                  </div>

                  {filteredSubscribers.length === 0 ? (
                    <p className="text-sm text-neutral-500 py-4">Belum ada pelanggan terdaftar.</p>
                  ) : (
                    <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                      {filteredSubscribers.map((s) => (
                        <div key={s.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                          <div>
                            <p className="font-medium text-[#111318] dark:text-white">{s.name}</p>
                            <p className="text-xs text-neutral-500">{s.email}</p>
                          </div>
                          <span className="text-xs font-semibold text-[#0284C7]">
                            {s.plan === 'plus' ? 'Bergulir Plus' : 'Newsletter'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'migration' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-7 space-y-5">
                  <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
                    <h3 className="text-lg font-bold text-[#111318] dark:text-white">
                      Sinkronisasi WordPress REST API
                    </h3>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="url"
                        value={wpUrl}
                        onChange={(e) => setWpUrl(e.target.value)}
                        className="flex-1 px-3.5 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={handleRunSync}
                        disabled={syncing}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                      >
                        <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                        {syncing ? 'Menyinkronkan…' : 'Sinkronkan'}
                      </button>
                    </div>
                    <p className="text-xs text-neutral-500">
                      Terakhir sinkron: {formatIndonesianDate(meta.lastSyncedAt)} · Total: {articles.length} artikel.
                    </p>
                    {syncError && <p className="text-sm text-rose-600">{syncError}</p>}
                    {syncReport && (
                      <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
                        <p className="font-semibold">Sinkronisasi Berhasil</p>
                        <p>
                          Diambil: {syncReport.fetchedPosts} · Baru: {syncReport.addedPosts} · Diperbarui: {syncReport.updatedPosts}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-3">
                    <h3 className="text-lg font-bold text-[#111318] dark:text-white">Impor WXR XML</h3>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xml,text/xml,application/xml"
                      onChange={handleWxrUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 text-sm font-medium cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      Pilih Berkas WXR XML
                    </button>
                    {wxrStatus && <p className="text-xs text-[#0284C7]">{wxrStatus}</p>}
                  </div>
                </div>

                <div className="md:col-span-5 p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-3">
                  <h3 className="text-lg font-bold text-[#111318] dark:text-white">Cadangan &amp; SEO Feed</h3>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => downloadProtectedExport('/api/export/json', 'bergulir-node-backup.json')}
                      className="w-full flex items-center justify-between p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:border-[#0284C7] text-sm font-medium cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2"><Download className="w-4 h-4 text-[#0284C7]" />Backup JSON</span>
                      <span className="text-xs text-neutral-400">.json</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadProtectedExport('/api/export/csv', 'bergulir-posts.csv')}
                      className="w-full flex items-center justify-between p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:border-[#0284C7] text-sm font-medium cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2"><FileSpreadsheet className="w-4 h-4 text-[#0284C7]" />Ekspor CSV</span>
                      <span className="text-xs text-neutral-400">.csv</span>
                    </button>
                    <a href="/api/rss.xml" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:border-[#0284C7] text-sm font-medium">
                      <span className="inline-flex items-center gap-2"><Rss className="w-4 h-4 text-[#0284C7]" />RSS 2.0 Feed</span>
                      <ExternalLink className="w-3.5 h-3.5 text-neutral-400" />
                    </a>
                    <a href="/api/sitemap.xml" target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:border-[#0284C7] text-sm font-medium">
                      <span className="inline-flex items-center gap-2"><FileCode2 className="w-4 h-4 text-[#0284C7]" />Sitemap XML</span>
                      <ExternalLink className="w-3.5 h-3.5 text-neutral-400" />
                    </a>
                  </div>
                </div>
              </div>
            )}

            {tab === 'scraper' && (
              <NewsScraperPanel
                categories={categories}
                onOpenInEditor={openScrapedInEditor}
                onImported={(msg) => {
                  showNotice(msg);
                  void loadAll();
                  onDataChanged();
                }}
              />
            )}

            {tab === 'share' && (
              <ShareSettingsPanel
                initialSettings={shareSettings}
                sampleArticle={articles[0]}
                onSaved={(saved) => {
                  setShareSettings(saved);
                  onDataChanged();
                  showNotice('Format tautan & broadcast media sosial berhasil disimpan.');
                }}
              />
            )}

            {tab === 'carousel' && (
              <CarouselStudioPanel
                articles={articles}
                shareSettings={shareSettings}
                onNotice={showNotice}
              />
            )}

            {tab === 'users' && (
              <AdminUsersPanel currentUser={currentUser} onNotice={showNotice} />
            )}
          </div>
        </div>
      </div>

      {editorOpen && (
        <ArticleEditorModal
          draft={draft}
          categories={categories}
          saving={saving}
          onChange={setDraft}
          onSave={handleSaveDraft}
          onClose={() => setEditorOpen(false)}
        />
      )}

      {adModalOpen && (
        <AdManagerModal
          draft={adDraft}
          saving={savingAd}
          onChange={setAdDraft}
          onSubmit={handleSaveAd}
          onClose={() => setAdModalOpen(false)}
        />
      )}
    </div>
  );
}
