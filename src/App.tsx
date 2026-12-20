import { useCallback, useEffect, useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  Crown,
  Headphones,
  MapPin,
  Moon,
  Search,
  Send,
  Sun,
} from 'lucide-react';
import type {
  AdminUser,
  AppView,
  Article,
  BootstrapData,
  Poll,
  PostsResponse,
} from './types';
import { api, setAuthToken, setUnauthorizedHandler } from './lib/api';
import {
  formatIndonesianDate,
  formatNumber,
  formatRelativeTime,
  formatShortDate,
  formatTodayIndonesian,
} from './lib/format';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { EditorialImage } from './components/EditorialImage';
import { ArticleReader } from './components/ArticleReader';
import { StudioView } from './components/StudioView';
import { SearchModal } from './components/SearchModal';
import { MembershipModal } from './components/MembershipModal';
import { AudioBriefingCard } from './components/AudioBriefingCard';
import { SultengPulseBar } from './components/SultengPulseBar';
import { IklanPage } from './components/IklanPage';
import { MobileBottomNav } from './components/MobileBottomNav';
import { TrendingTopicsBar } from './components/TrendingTopicsBar';
import { CommunityGrowthBanner, MobileSwipeStories } from './components/VisitorGrowthSection';
import { AdPlacement } from './components/AdPlacement';
import { AdminAuthGate } from './components/AdminAuthGate';
import { NationalMediaSection } from './components/NationalMediaSection';
import { ReaderColumnPage } from './components/ReaderColumnPage';
import { ReaderColumnSection } from './components/ReaderColumnSection';
import { SULTENG_REGIONS, SULTENG_REGION_SLUGS } from './lib/sultengRegions';

const BOOKMARKS_KEY = 'bergulir_bookmarks_v1';
const HISTORY_KEY = 'bergulir_history_v1';
const THEME_KEY = 'bergulir_theme_v1';
const MEMBER_KEY = 'bergulir_member_v1';
const VOTED_POLLS_KEY = 'bergulir_voted_polls_v1';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [dark, setDark] = useState<boolean>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) return saved === 'dark';
    return false;
  });

  const [view, setView] = useState<AppView>('home');
  const [activeSlug, setActiveSlug] = useState<string>('');
  const [activePageSlug, setActivePageSlug] = useState<string>('pedoman-media-siber');

  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [homePosts, setHomePosts] = useState<Article[]>([]);
  const [curatedHeroPosts, setCuratedHeroPosts] = useState<Article[]>([]);
  const [popularPosts, setPopularPosts] = useState<Article[]>([]);
  const [tounaPosts, setTounaPosts] = useState<Article[]>([]);
  const [pemerintahanPosts, setPemerintahanPosts] = useState<Article[]>([]);
  const [pendidikanPosts, setPendidikanPosts] = useState<Article[]>([]);
  const [ekonomiPosts, setEkonomiPosts] = useState<Article[]>([]);
  const [feedCategory, setFeedCategory] = useState<string>('semua');
  const [feedSort, setFeedSort] = useState<'newest' | 'popular'>('newest');
  const [feedItems, setFeedItems] = useState<Article[]>([]);
  const [feedPage, setFeedPage] = useState<number>(1);
  const [feedTotal, setFeedTotal] = useState<number>(0);
  const [feedLoading, setFeedLoading] = useState<boolean>(false);

  const [indexCategory, setIndexCategory] = useState<string>('semua');
  const [indexTag, setIndexTag] = useState<string>('');
  const [indexQuery, setIndexQuery] = useState<string>('');
  const [indexSort, setIndexSort] = useState<'newest' | 'popular' | 'oldest'>('newest');
  const [indexPremiumOnly, setIndexPremiumOnly] = useState<boolean>(false);
  const [indexMonth, setIndexMonth] = useState<string>('');
  const [indexData, setIndexData] = useState<PostsResponse | null>(null);
  const [indexPage, setIndexPage] = useState<number>(1);
  const [indexLoading, setIndexLoading] = useState<boolean>(false);

  const [bookmarks, setBookmarks] = useState<Article[]>(() => readJsonStorage(BOOKMARKS_KEY, []));
  const [history, setHistory] = useState<Article[]>(() => readJsonStorage(HISTORY_KEY, []));
  const [member, setMember] = useState<{ email: string; name: string } | null>(() =>
    readJsonStorage(MEMBER_KEY, null)
  );
  const [votedPolls, setVotedPolls] = useState<Record<string, string>>(() =>
    readJsonStorage(VOTED_POLLS_KEY, {})
  );
  const [polls, setPolls] = useState<Poll[]>([]);

  const [searchOpen, setSearchOpen] = useState(false);
  const [membershipOpen, setMembershipOpen] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [authChecking, setAuthChecking] = useState(false);
  const [authNeedsSetup, setAuthNeedsSetup] = useState(false);
  const [viewingCurated, setViewingCurated] = useState(false);
  const [activeReaderWorkSlug, setActiveReaderWorkSlug] = useState<string>('');
  const [openReaderSubmit, setOpenReaderSubmit] = useState<boolean>(false);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAdminUser(null);
      setAuthNeedsSetup(false);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (view !== 'studio') return;
    setAuthChecking(true);
    api
      .getAuthStatus()
      .then((res) => {
        setAuthNeedsSetup(res.needsSetup);
        setAdminUser(res.user);
      })
      .catch(() => {
        setAdminUser(null);
      })
      .finally(() => setAuthChecking(false));
  }, [view]);

  const [nlEmail, setNlEmail] = useState('');
  const [nlStatus, setNlStatus] = useState('');
  const [tipForm, setTipForm] = useState<{
    name: string;
    email: string;
    subject: 'Kirim Berita' | 'Hak Jawab' | 'Kerja Sama' | 'Iklan' | 'Redaksi';
    message: string;
  }>({ name: '', email: '', subject: 'Kirim Berita', message: '' });
  const [tipNotice, setTipNotice] = useState('');
  const [tipSending, setTipSending] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const art = params.get('artikel');
    const hal = params.get('halaman');
    const kat = params.get('kategori');
    const vw = params.get('view') as AppView | null;
    const karya = params.get('karya');

    if (art) {
      setActiveSlug(art);
      setView('article');
    } else if (hal) {
      setActivePageSlug(hal);
      setView('page');
    } else if (vw === 'pembaca' || karya) {
      if (karya) setActiveReaderWorkSlug(karya);
      setView('pembaca');
    } else if (kat) {
      setIndexCategory(kat);
      setView('index');
    } else if (vw && ['home', 'index', 'saved', 'pembaca', 'iklan', 'redaksi', 'studio'].includes(vw)) {
      setView(vw);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadBootstrap = useCallback(async () => {
    const data = await api.getBootstrap();
    setBootstrap(data);
    setPolls(data.polls || []);
  }, []);

  const loadHomeCore = useCallback(async () => {
    const [latestRes, curatedHeroRes, popRes, tounaRes, pemRes, hukRes, pendRes, pemuRes, ekoRes] = await Promise.all([
      api.getPosts({ status: 'published', curated: 'false', sort: 'newest', limit: 16, page: 1 }),
      api.getPosts({ status: 'published', curated: 'true', sort: 'newest', limit: 3, page: 1 }),
      api.getPosts({ status: 'published', sort: 'popular', limit: 6, page: 1 }),
      api.getPosts({ status: 'published', category: 'tojo-una-una', sort: 'newest', limit: 4, page: 1 }),
      api.getPosts({ status: 'published', category: 'pemerintahan', sort: 'newest', limit: 2, page: 1 }),
      api.getPosts({ status: 'published', category: 'hukum-kriminal', sort: 'newest', limit: 2, page: 1 }),
      api.getPosts({ status: 'published', category: 'pendidikan', sort: 'newest', limit: 2, page: 1 }),
      api.getPosts({ status: 'published', category: 'pemuda', sort: 'newest', limit: 2, page: 1 }),
      api.getPosts({ status: 'published', category: 'ekonomi-wisata', sort: 'newest', limit: 4, page: 1 }),
    ]);
    const dedupeById = (items: Article[]) => {
      const seen = new Set<string>();
      return items.filter((item) => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      });
    };

    setHomePosts(dedupeById(latestRes.items));
    setCuratedHeroPosts(dedupeById(curatedHeroRes.items));
    setPopularPosts(dedupeById(popRes.items));
    setTounaPosts(dedupeById(tounaRes.items));
    setPemerintahanPosts(dedupeById([...pemRes.items, ...hukRes.items]).slice(0, 4));
    setPendidikanPosts(dedupeById([...pendRes.items, ...pemuRes.items]).slice(0, 4));
    setEkonomiPosts(dedupeById(ekoRes.items));
  }, []);

  const loadFeed = useCallback(
    async (category: string, sort: 'newest' | 'popular', page: number, append: boolean) => {
      setFeedLoading(true);
      try {
        const res = await api.getPosts({
          status: 'published',
          category: category === 'semua' ? undefined : category,
          sort,
          limit: 8,
          page,
        });
        setFeedItems((prev) => {
          const combined = append ? [...prev, ...res.items] : res.items;
          const seen = new Set<string>();
          return combined.filter((item) => {
            if (seen.has(item.id)) return false;
            seen.add(item.id);
            return true;
          });
        });
        setFeedTotal(res.total);
        setFeedPage(page);
      } finally {
        setFeedLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadBootstrap().catch(() => undefined);
    loadHomeCore().catch(() => undefined);
  }, [loadBootstrap, loadHomeCore]);

  useEffect(() => {
    loadFeed(feedCategory, feedSort, 1, false).catch(() => undefined);
  }, [feedCategory, feedSort, loadFeed]);

  useEffect(() => {
    if (view !== 'index') return;
    setIndexLoading(true);
    api
      .getPosts({
        status: 'published',
        category: indexCategory === 'semua' ? undefined : indexCategory,
        tag: indexTag || undefined,
        q: indexQuery.trim() || undefined,
        sort: indexSort,
        premium: indexPremiumOnly ? 'true' : undefined,
        month: indexMonth || undefined,
        page: indexPage,
        limit: 12,
      })
      .then((res) => setIndexData(res))
      .catch(() => setIndexData(null))
      .finally(() => setIndexLoading(false));
  }, [view, indexCategory, indexTag, indexQuery, indexSort, indexPremiumOnly, indexMonth, indexPage]);

  const syncUrl = (nextView: AppView, params?: Record<string, string>) => {
    const url = new URL(window.location.href);
    url.search = '';
    if (nextView === 'article' && params?.artikel) {
      url.searchParams.set('artikel', params.artikel);
    } else if (nextView === 'page' && params?.halaman) {
      url.searchParams.set('halaman', params.halaman);
    } else if (nextView === 'index') {
      if (params?.kategori && params.kategori !== 'semua') {
        url.searchParams.set('kategori', params.kategori);
      } else {
        url.searchParams.set('view', 'index');
      }
    } else if (nextView === 'pembaca') {
      url.searchParams.set('view', 'pembaca');
      if (params?.karya) {
        url.searchParams.set('karya', params.karya);
      }
    } else if (nextView !== 'home') {
      url.searchParams.set('view', nextView);
    }
    window.history.replaceState({}, '', url.toString());
  };

  const navigate = (nextView: AppView, opts?: { category?: string; pageSlug?: string; tag?: string }) => {
    if (opts?.category !== undefined) {
      setIndexCategory(opts.category);
      setIndexPage(1);
    }
    if (opts?.tag !== undefined) {
      setIndexTag(opts.tag);
      setIndexPage(1);
    }
    if (opts?.pageSlug) {
      setActivePageSlug(opts.pageSlug);
    }
    setView(nextView);
    syncUrl(nextView, {
      kategori: opts?.category || indexCategory,
      halaman: opts?.pageSlug || activePageSlug,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openArticle = (slug: string, articleObj?: Article) => {
    setActiveSlug(slug);
    setView('article');
    syncUrl('article', { artikel: slug });
    if (articleObj) {
      setHistory((prev) => {
        const next = [articleObj, ...prev.filter((a) => a.id !== articleObj.id)].slice(0, 30);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        return next;
      });
    }
  };

  const toggleBookmark = (article: Article) => {
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.id === article.id);
      const next = exists ? prev.filter((b) => b.id !== article.id) : [article, ...prev];
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const isBookmarked = useCallback(
    (id: string) => bookmarks.some((b) => b.id === id),
    [bookmarks]
  );

  const handleActivateMember = (email: string, name: string) => {
    const m = { email, name };
    setMember(m);
    localStorage.setItem(MEMBER_KEY, JSON.stringify(m));
  };

  const handleDeactivateMember = () => {
    setMember(null);
    localStorage.removeItem(MEMBER_KEY);
  };

  const handleVote = async (pollId: string, optionId: string) => {
    if (votedPolls[pollId]) return;
    try {
      const updated = await api.votePoll(pollId, optionId);
      setPolls((prev) => prev.map((p) => (p.id === pollId ? updated : p)));
      const nextVoted = { ...votedPolls, [pollId]: optionId };
      setVotedPolls(nextVoted);
      localStorage.setItem(VOTED_POLLS_KEY, JSON.stringify(nextVoted));
    } catch {
      // ignore error
    }
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    setNlStatus('');
    try {
      await api.subscribeNewsletter({ email: nlEmail.trim(), plan: 'free' });
      setNlEmail('');
      setNlStatus('Berhasil terdaftar! Ringkasan berita akan dikirim ke email Anda.');
    } catch (err) {
      setNlStatus(err instanceof Error ? err.message : 'Gagal mendaftar.');
    }
  };

  const handleTipSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTipSending(true);
    setTipNotice('');
    try {
      await api.submitTip(tipForm);
      setTipForm({ name: '', email: '', subject: 'Kirim Berita', message: '' });
      setTipNotice('Terima kasih. Pesan Anda telah diterima meja redaksi Bergulir.com.');
    } catch (err) {
      setTipNotice(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setTipSending(false);
    }
  };

  const leadArticle = homePosts[0];
  const heroSideArticles = curatedHeroPosts.length > 0 ? curatedHeroPosts : homePosts.slice(1, 4);
  const spotlightRow = curatedHeroPosts.length > 0 ? homePosts.slice(1, 4) : homePosts.slice(4, 7);
  const tickerArticles = homePosts.slice(0, 8);
  const allAds = bootstrap?.ads || [];
  const adSettings = bootstrap?.adSettings || bootstrap?.meta?.adSettings;
  const activePoll = polls.find((p) => p.active) || polls[0];
  const activePage = bootstrap?.pages?.find((p) => p.slug === activePageSlug);

  useEffect(() => {
    const existing = document.getElementById('bergulir-adsense-script');
    const pubId = (adSettings?.adsensePublisherId || '').trim();
    const shouldLoad =
      view !== 'studio' &&
      !(view === 'article' && viewingCurated) &&
      Boolean(adSettings?.adsenseEnabled) &&
      /^ca-pub-\d{10,20}$/.test(pubId) &&
      !(adSettings?.hideForMembers !== false && Boolean(member));

    if (!shouldLoad) {
      if (existing) existing.remove();
      return;
    }
    if (existing && existing.getAttribute('data-client') === pubId) return;
    if (existing) existing.remove();
    const script = document.createElement('script');
    script.id = 'bergulir-adsense-script';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.setAttribute('data-client', pubId);
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(pubId)}`;
    document.head.appendChild(script);
  }, [view, viewingCurated, adSettings?.adsenseEnabled, adSettings?.adsensePublisherId, adSettings?.hideForMembers, member]);

  const handleAdInternalAction = useCallback(
    (target: 'iklan' | 'redaksi' | 'membership') => {
      if (target === 'membership') {
        setMembershipOpen(true);
      } else {
        navigate(target);
      }
    },
    [navigate]
  );

  const visibleCategories = useMemo(() => {
    const raw = bootstrap?.categories || [];
    return raw.filter((c) => c.slug !== 'uncategorized' && (c.count || 0) > 0);
  }, [bootstrap]);

  const sultengRegionCategories = useMemo(() => {
    const bySlug = new Map((bootstrap?.categories || []).map((c) => [c.slug, c]));
    return SULTENG_REGIONS.map((region) => {
      const matched = bySlug.get(region.slug);
      return {
        id: matched?.id ?? region.slug,
        name: region.name,
        slug: region.slug,
        count: matched?.count || 0,
      };
    });
  }, [bootstrap]);

  const nonRegionCategories = useMemo(
    () => (bootstrap?.categories || []).filter((c) => c.slug !== 'uncategorized' && !SULTENG_REGION_SLUGS.has(c.slug)),
    [bootstrap]
  );

  const paywallEnabled = bootstrap?.meta?.paywallEnabled !== false;

  return (
    <div
      className={`min-h-screen flex flex-col bg-white dark:bg-[#0E1015] text-[#111318] dark:text-[#F4F5F7] transition-colors ${
        view === 'studio' ? '' : 'pb-28 md:pb-0'
      }`}
    >
      {view !== 'studio' && (
        <Header
          currentView={view}
          dark={dark}
          onToggleDark={() => setDark((d) => !d)}
          onOpenSearch={() => setSearchOpen(true)}
          onNavigate={navigate}
        />
      )}

      {view !== 'studio' && (
        <div className="border-b border-neutral-200/80 dark:border-neutral-800/80 bg-white dark:bg-[#0E1015] no-print">
          <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-11 md:h-10 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-4 md:gap-5 overflow-x-auto min-w-0 py-1 no-scrollbar">
              <span className="hidden lg:inline text-neutral-500 dark:text-neutral-400 whitespace-nowrap shrink-0">
                {formatTodayIndonesian()}
              </span>
              <span className="hidden lg:inline text-neutral-200 dark:text-neutral-800" aria-hidden="true">|</span>
              {visibleCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate('index', { category: cat.slug })}
                  className="py-1 md:p-0 font-semibold md:font-medium text-neutral-700 dark:text-neutral-200 hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {cat.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  if (view === 'home') {
                    document.getElementById('wilayah-sulteng')?.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    navigate('index', { category: 'sulteng-raya' });
                  }
                }}
                className="inline-flex items-center gap-1 py-1 md:p-0 font-semibold text-[#0284C7] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MapPin className="w-3 h-3" />
                <span>Kab/Kota Sulteng</span>
              </button>
            </div>

            <div className="flex items-center gap-3 shrink-0 pl-1">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="hidden md:inline-flex items-center gap-1.5 text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white cursor-pointer whitespace-nowrap"
                aria-label="Cari berita"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Cari</span>
              </button>

              <span className="hidden md:inline text-neutral-200 dark:text-neutral-800" aria-hidden="true">|</span>

              <button
                type="button"
                onClick={() => setDark((d) => !d)}
                className="hidden md:inline-flex items-center gap-1.5 text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white cursor-pointer whitespace-nowrap"
                aria-label={dark ? 'Gunakan mode terang' : 'Gunakan mode gelap'}
              >
                {dark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{dark ? 'Terang' : 'Gelap'}</span>
              </button>

              <span className="hidden md:inline text-neutral-200 dark:text-neutral-800" aria-hidden="true">|</span>

              <button
                type="button"
                onClick={() => setMembershipOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 md:p-0 rounded-full md:rounded-none bg-sky-50 dark:bg-sky-950/40 md:bg-transparent md:dark:bg-transparent font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>{member ? 'Plus Aktif' : 'Plus'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">
        {view === 'home' && (
          <>
            <SultengPulseBar onFilterRegion={(slug) => navigate('index', { category: slug })} />

            <TrendingTopicsBar
              tags={bootstrap?.tags || []}
              onSelectTag={(tagSlug) => navigate('index', { tag: tagSlug, category: 'semua' })}
            />

            {tickerArticles.length > 0 && (
              <div className="border-b border-neutral-200 dark:border-neutral-800 bg-[#F6F7F9] dark:bg-[#14171D] overflow-hidden">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center gap-3.5">
                  <span className="text-[11px] font-bold tracking-wider uppercase text-white bg-[#DC2626] px-2 py-0.5 rounded-[3px] whitespace-nowrap shrink-0">
                    Terkini
                  </span>
                  <div className="overflow-hidden flex-1">
                    <div className="animate-bergulir-ticker items-center gap-8 text-xs font-medium text-neutral-700 dark:text-neutral-200">
                      {[...tickerArticles, ...tickerArticles].map((item, idx) => (
                        <button
                          key={`${item.id}-${idx}`}
                          type="button"
                          onClick={() => openArticle(item.slug, item)}
                          className="hover:text-[#0284C7] dark:hover:text-sky-400 whitespace-nowrap cursor-pointer transition-colors"
                        >
                          {item.title}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 empty:hidden">
              <AdPlacement
                slot="header_leaderboard"
                ads={allAds}
                adSettings={adSettings}
                isMember={Boolean(member)}
                onInternalAction={handleAdInternalAction}
              />
            </div>

            <section aria-label="Berita Utama" className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-8 pb-8 sm:pb-10">
              {!leadArticle ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse">
                  <div className="lg:col-span-7 space-y-4">
                    <div className="aspect-[16/9] bg-neutral-200 dark:bg-neutral-800 rounded-2xl" />
                    <div className="h-8 w-full bg-neutral-200 dark:bg-neutral-800 rounded" />
                    <div className="h-5 w-3/4 bg-neutral-200 dark:bg-neutral-800 rounded" />
                  </div>
                  <div className="lg:col-span-5 space-y-4">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="h-28 bg-neutral-200 dark:bg-neutral-800 rounded-lg" />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
                  {/* Mobile Magazine Cover Hero */}
                  <article className="md:hidden space-y-3">
                    <button
                      type="button"
                      onClick={() => openArticle(leadArticle.slug, leadArticle)}
                      className="relative block w-full text-left rounded-2xl overflow-hidden bg-neutral-900 shadow-md active:scale-[0.99] transition-transform cursor-pointer aspect-[4/4.2]"
                    >
                      <div className="absolute inset-0">
                        <EditorialImage
                          src={leadArticle.featuredImage}
                          alt={leadArticle.title}
                          category={leadArticle.category}
                          priority
                          showFrame={false}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover"
                        >
                          <span className="sr-only">{leadArticle.title}</span>
                        </EditorialImage>
                      </div>
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/10 pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-sky-300">
                          <span>{leadArticle.category}</span>
                          <span className="text-white/50 font-normal" aria-hidden="true">·</span>
                          <time className="text-white/85 font-normal" dateTime={leadArticle.date}>
                            {formatRelativeTime(leadArticle.date)}
                          </time>
                          <span className="text-white/50 font-normal" aria-hidden="true">·</span>
                          <span className="text-white/85 font-normal tabular-nums">
                            {leadArticle.readTimeMinutes} mnt
                          </span>
                        </div>
                        <h1 className="font-serif text-[23px] font-bold leading-[1.2] text-white line-clamp-3">
                          {leadArticle.title}
                        </h1>
                        <p className="text-[12.5px] text-white/80 line-clamp-2 leading-relaxed">
                          {leadArticle.excerpt}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center justify-between gap-2 px-1 text-xs text-neutral-600 dark:text-neutral-400">
                      <span className="truncate">
                        <strong className="text-neutral-900 dark:text-neutral-200">{leadArticle.author}</strong>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatNumber(leadArticle.views)} dibaca</span>
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openArticle(leadArticle.slug, leadArticle)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-full bg-neutral-100 dark:bg-[#171A21] font-semibold text-neutral-800 dark:text-neutral-200 active:scale-95 transition-transform cursor-pointer"
                        >
                          <Headphones className="w-3.5 h-3.5 text-[#0284C7]" />
                          <span>Dengar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleBookmark(leadArticle)}
                          className="min-h-[38px] w-10 inline-flex items-center justify-center rounded-full bg-neutral-100 dark:bg-[#171A21] text-neutral-800 dark:text-neutral-200 active:scale-95 transition-transform cursor-pointer"
                          aria-label={isBookmarked(leadArticle.id) ? 'Hapus simpanan' : 'Simpan berita'}
                        >
                          {isBookmarked(leadArticle.id) ? (
                            <BookmarkCheck className="w-4 h-4 text-[#0284C7]" />
                          ) : (
                            <Bookmark className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </article>

                  {/* Desktop Lead Article */}
                  <article className="hidden md:block lg:col-span-7 group">
                    <button
                      type="button"
                      onClick={() => openArticle(leadArticle.slug, leadArticle)}
                      className="block w-full text-left cursor-pointer mb-4 rounded-xl overflow-hidden shadow-sm border border-neutral-200/70 dark:border-neutral-800"
                    >
                      <EditorialImage
                        src={leadArticle.featuredImage}
                        alt={leadArticle.title}
                        category={leadArticle.category}
                        priority
                        showFrame={Boolean(leadArticle.imageFrame)}
                        frameSize="lg"
                        className="aspect-[16/9] w-full"
                        imgClassName="group-hover:scale-[1.03]"
                      />
                    </button>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2.5">
                      <span className="font-bold text-[#0284C7] dark:text-sky-400">
                        {leadArticle.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <time dateTime={leadArticle.date}>{formatRelativeTime(leadArticle.date)}</time>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{leadArticle.readTimeMinutes} menit baca</span>
                    </div>

                    <h1 className="text-2xl sm:text-3xl lg:text-[2.1rem] font-bold leading-[1.2] tracking-[-0.025em] text-[#111318] dark:text-white mb-3">
                      <button
                        type="button"
                        onClick={() => openArticle(leadArticle.slug, leadArticle)}
                        className="text-left hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors cursor-pointer"
                      >
                        {leadArticle.title}
                      </button>
                    </h1>

                    <p className="text-[15px] text-neutral-600 dark:text-neutral-300 leading-relaxed line-clamp-2 mb-4">
                      {leadArticle.excerpt}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-neutral-800 dark:text-neutral-200">{leadArticle.author}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatNumber(leadArticle.views)} dibaca</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => openArticle(leadArticle.slug, leadArticle)}
                          className="inline-flex items-center gap-1.5 font-medium text-neutral-700 dark:text-neutral-300 hover:text-[#0284C7] dark:hover:text-sky-400 cursor-pointer"
                        >
                          <Headphones className="w-3.5 h-3.5" />
                          <span>Dengarkan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleBookmark(leadArticle)}
                          className="inline-flex items-center gap-1.5 font-medium text-neutral-700 dark:text-neutral-300 hover:text-[#0284C7] dark:hover:text-sky-400 cursor-pointer"
                        >
                          {isBookmarked(leadArticle.id) ? (
                            <>
                              <BookmarkCheck className="w-3.5 h-3.5 text-[#0284C7]" />
                              <span>Tersimpan</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="w-3.5 h-3.5" />
                              <span>Simpan</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>

                  <div className="lg:col-span-5 lg:border-l lg:border-neutral-200 dark:lg:border-neutral-800 lg:pl-8">
                    <div className="flex items-center justify-between pb-3 mb-2 border-b border-neutral-900 dark:border-neutral-200">
                      <h2 className="text-sm font-bold tracking-wide text-[#111318] dark:text-white">
                        Pilihan Redaksi
                      </h2>
                      <button
                        type="button"
                        onClick={() => navigate('index', { category: 'nasional' })}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Nasional
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                      {heroSideArticles.map((art) => (
                        <article key={art.id} className="py-5 last:pb-0 group">
                          <div className="grid grid-cols-12 gap-4 items-start">
                            <button
                              type="button"
                              onClick={() => openArticle(art.slug, art)}
                              className="col-span-5 block cursor-pointer rounded-lg overflow-hidden border border-neutral-200/70 dark:border-neutral-800"
                            >
                              <EditorialImage
                                src={art.featuredImage}
                                alt={art.title}
                                category={art.category}
                                showFrame={Boolean(art.imageFrame)}
                                frameSize="sm"
                                className="aspect-[16/9] w-full"
                                imgClassName="group-hover:scale-105"
                              />
                            </button>
                            <div className="col-span-7 space-y-1.5">
                              <p className="text-[11px] font-semibold text-[#0284C7] dark:text-sky-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                <span>{art.category}</span>
                                {art.sourceName && (
                                  <>
                                    <span className="text-neutral-400 font-normal">·</span>
                                    <span className="text-[#059669] dark:text-emerald-400 font-medium">
                                      {art.sourceName}
                                    </span>
                                  </>
                                )}
                                <span className="text-neutral-400 font-normal">·</span>
                                <span className="text-neutral-500 dark:text-neutral-400 font-normal">
                                  {formatShortDate(art.date)}
                                </span>
                              </p>
                              <h3 className="text-[15px] font-bold leading-snug tracking-[-0.015em] text-[#111318] dark:text-neutral-100 group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors line-clamp-3">
                                <button
                                  type="button"
                                  onClick={() => openArticle(art.slug, art)}
                                  className="text-left cursor-pointer"
                                >
                                  {art.title}
                                </button>
                              </h3>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {spotlightRow.length > 0 && (
                <div className="hidden md:grid md:grid-cols-3 gap-7 mt-10 pt-9 border-t border-neutral-200 dark:border-neutral-800">
                  {spotlightRow.map((art) => (
                    <article key={art.id} className="group flex flex-col">
                      <button
                        type="button"
                        onClick={() => openArticle(art.slug, art)}
                        className="block w-full text-left cursor-pointer mb-3.5 rounded-lg overflow-hidden border border-neutral-200/70 dark:border-neutral-800"
                      >
                        <EditorialImage
                          src={art.featuredImage}
                          alt={art.title}
                          category={art.category}
                          showFrame={Boolean(art.imageFrame)}
                          frameSize="sm"
                          className="aspect-[16/9] w-full"
                          imgClassName="group-hover:scale-105"
                        />
                      </button>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
                        <span className="font-semibold text-[#059669] dark:text-emerald-400">{art.category}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{formatShortDate(art.date)}</span>
                      </p>
                      <h3 className="text-[17px] font-bold leading-snug tracking-[-0.015em] text-[#111318] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors line-clamp-3">
                        <button
                          type="button"
                          onClick={() => openArticle(art.slug, art)}
                          className="text-left cursor-pointer"
                        >
                          {art.title}
                        </button>
                      </h3>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <MobileSwipeStories articles={homePosts.slice(4, 10)} onOpenArticle={openArticle} />

            <section
              aria-label="Terpopuler dan Sorotan Rubrik"
              className="bg-[#F6F7F9] dark:bg-[#14171D] border-y border-neutral-200 dark:border-neutral-800 py-12"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
                <div>
                  <div className="flex items-center justify-between border-b border-neutral-300 dark:border-neutral-700 pb-3 mb-6">
                    <h2 className="text-base font-bold tracking-[-0.01em] text-[#111318] dark:text-white">
                      Terpopuler Minggu Ini
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setFeedSort('popular');
                        document.getElementById('arus-berita')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Lihat semua
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="sm:hidden divide-y divide-neutral-200 dark:divide-neutral-800">
                    {popularPosts.slice(0, 4).map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openArticle(item.slug, item)}
                        className="w-full py-3.5 first:pt-1 text-left flex items-start gap-3.5 active:opacity-75 transition-opacity cursor-pointer"
                      >
                        <span className="font-mono text-2xl font-bold text-[#0284C7] dark:text-sky-400 tabular-nums leading-none w-8 shrink-0 pt-0.5">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <h3 className="text-[14.5px] font-bold leading-snug text-[#111318] dark:text-white line-clamp-2">
                            {item.title}
                          </h3>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                            {item.category} · {formatNumber(item.views)} dibaca
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7">
                    {popularPosts.slice(0, 4).map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openArticle(item.slug, item)}
                        className="text-left bg-white dark:bg-[#1B1F27] border border-neutral-200/80 dark:border-neutral-800 rounded-lg p-5 hover:border-[#0284C7]/60 dark:hover:border-sky-500/60 transition-colors group cursor-pointer flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2.5">
                          <span className="font-mono text-2xl font-semibold text-[#0284C7] dark:text-sky-400 tabular-nums leading-none block">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <h3 className="text-[15px] font-bold leading-snug tracking-[-0.01em] text-[#111318] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors line-clamp-3">
                            {item.title}
                          </h3>
                        </div>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                          {item.category} · {formatNumber(item.views)} dibaca
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {(tounaPosts.length > 0 ||
                  pemerintahanPosts.length > 0 ||
                  pendidikanPosts.length > 0 ||
                  ekonomiPosts.length > 0) && (
                  <div className="space-y-6 pt-2">
                    <div className="flex items-end justify-between gap-4 border-b border-neutral-300 dark:border-neutral-700 pb-3">
                      <div>
                        <p className="text-[11px] font-bold tracking-wider uppercase text-[#0284C7] dark:text-sky-400">
                          Fokus Sulawesi Tengah
                        </p>
                        <h2 className="text-lg font-bold tracking-[-0.015em] text-[#111318] dark:text-white mt-0.5">
                          Rubrik Utama Daerah &amp; Publik
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('index', { category: 'sulteng-raya' })}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer shrink-0"
                      >
                        Indeks Sulteng Raya
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* All 13 Sulawesi Tengah Regencies & City */}
                    <div
                      id="wilayah-sulteng"
                      className="scroll-mt-24 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#181C24] p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111318] dark:text-white">
                          <MapPin className="w-3.5 h-3.5 text-[#0284C7] dark:text-sky-400" />
                          <span>Kanal Kabupaten &amp; Kota Sulawesi Tengah</span>
                        </span>
                        <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                          12 Kabupaten · 1 Kota
                        </span>
                      </div>
                      <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible no-scrollbar">
                        {sultengRegionCategories.map((region) => (
                          <button
                            key={region.slug}
                            type="button"
                            onClick={() => navigate('index', { category: region.slug })}
                            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700/90 bg-[#F6F7F9] dark:bg-[#12151B] hover:border-[#0284C7] hover:text-[#0284C7] dark:hover:border-sky-400 dark:hover:text-sky-300 text-xs font-semibold text-neutral-800 dark:text-neutral-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <span>{region.name}</span>
                            {region.count > 0 && (
                              <span className="font-mono text-[10px] font-bold text-[#0284C7] dark:text-sky-400 tabular-nums">
                                {region.count}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12">
                      {[
                        { title: 'Tojo Una-Una', slug: 'tojo-una-una', items: tounaPosts },
                        { title: 'Pemerintahan & Hukum', slug: 'pemerintahan', items: pemerintahanPosts },
                        { title: 'Pendidikan & Pemuda', slug: 'pendidikan', items: pendidikanPosts },
                        { title: 'Ekonomi & Wisata', slug: 'ekonomi-wisata', items: ekonomiPosts },
                      ]
                        .filter((g) => g.items.length > 0)
                        .map((group) => {
                          const first = group.items[0];
                          const others = group.items.slice(1, 4);
                          return (
                            <div key={group.title}>
                              <div className="flex items-center justify-between border-b-2 border-[#111318] dark:border-white pb-2.5 mb-5">
                                <h3 className="text-base font-bold text-[#111318] dark:text-white">
                                  {group.title}
                                </h3>
                                <button
                                  type="button"
                                  onClick={() => navigate('index', { category: group.slug })}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                                >
                                  Semua
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {first && (
                                <article className="group mb-5 pb-5 border-b border-neutral-200 dark:border-neutral-800">
                                  <button
                                    type="button"
                                    onClick={() => openArticle(first.slug, first)}
                                    className="block w-full mb-3 rounded-lg overflow-hidden border border-neutral-200/70 dark:border-neutral-800 cursor-pointer"
                                  >
                                    <EditorialImage
                                      src={first.featuredImage}
                                      alt={first.title}
                                      category={first.category}
                                      showFrame={Boolean(first.imageFrame)}
                                      frameSize="md"
                                      className="aspect-[16/9] w-full"
                                      imgClassName="group-hover:scale-105"
                                    />
                                  </button>
                                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
                                    <span className="font-semibold text-[#0284C7] dark:text-sky-400">{first.category}</span>
                                    <span className="mx-1.5" aria-hidden="true">·</span>
                                    <span>{formatShortDate(first.date)}</span>
                                  </p>
                                  <h4 className="text-lg font-bold leading-snug tracking-[-0.015em] text-[#111318] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors line-clamp-2">
                                    <button
                                      type="button"
                                      onClick={() => openArticle(first.slug, first)}
                                      className="text-left cursor-pointer"
                                    >
                                      {first.title}
                                    </button>
                                  </h4>
                                </article>
                              )}

                              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                                {others.map((sub) => (
                                  <article key={sub.id} className="py-3.5 first:pt-0 group flex items-start justify-between gap-4">
                                    <div className="space-y-1 min-w-0">
                                      <h5 className="text-[15px] font-semibold leading-snug text-[#111318] dark:text-neutral-100 group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors line-clamp-2">
                                        <button
                                          type="button"
                                          onClick={() => openArticle(sub.slug, sub)}
                                          className="text-left cursor-pointer"
                                        >
                                          {sub.title}
                                        </button>
                                      </h5>
                                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                        {sub.category} · {formatShortDate(sub.date)}
                                      </p>
                                    </div>
                                  </article>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            </section>

            <ReaderColumnSection
              onOpenColumn={(opts) => {
                setActiveReaderWorkSlug(opts?.workSlug || '');
                setOpenReaderSubmit(Boolean(opts?.openSubmit));
                setView('pembaca');
                syncUrl('pembaca', opts?.workSlug ? { karya: opts.workSlug } : undefined);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />

            <NationalMediaSection
              onOpenArticle={openArticle}
              onOpenIndex={(categorySlug) => navigate('index', { category: categorySlug })}
            />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 empty:hidden">
              <AdPlacement
                slot="in_feed_banner"
                ads={allAds}
                adSettings={adSettings}
                isMember={Boolean(member)}
                onInternalAction={handleAdInternalAction}
              />
            </div>

            <div id="arus-berita" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <section className="lg:col-span-8" aria-label="Arus Berita Terbaru">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-3 mb-2 sm:mb-4">
                    <div className="flex items-center gap-5 overflow-x-auto pb-1 no-scrollbar">
                      <button
                        type="button"
                        onClick={() => setFeedCategory('semua')}
                        className={`text-sm whitespace-nowrap shrink-0 cursor-pointer pb-1 transition-colors ${
                          feedCategory === 'semua'
                            ? 'font-bold text-[#0284C7] dark:text-sky-400 border-b-2 border-[#0284C7] dark:border-sky-400'
                            : 'font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                      >
                        Semua
                      </button>
                      {visibleCategories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setFeedCategory(cat.slug)}
                          className={`text-sm whitespace-nowrap shrink-0 cursor-pointer pb-1 transition-colors ${
                            feedCategory === cat.slug
                              ? 'font-bold text-[#0284C7] dark:text-sky-400 border-b-2 border-[#0284C7] dark:border-sky-400'
                              : 'font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                          }`}
                        >
                          {cat.name}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 p-0.5 bg-neutral-100 dark:bg-neutral-800 rounded-md shrink-0">
                      <button
                        type="button"
                        onClick={() => setFeedSort('newest')}
                        className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                          feedSort === 'newest'
                            ? 'bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white shadow-sm'
                            : 'text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        Terbaru
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeedSort('popular')}
                        className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                          feedSort === 'popular'
                            ? 'bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white shadow-sm'
                            : 'text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        Terpopuler
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {feedItems.map((item) => (
                      <article
                        key={item.id}
                        className="py-4 sm:py-6 flex flex-row-reverse sm:grid sm:grid-cols-12 gap-3.5 sm:gap-5 items-start group"
                      >
                        <button
                          type="button"
                          onClick={() => openArticle(item.slug, item)}
                          className="w-[112px] shrink-0 sm:w-auto sm:col-span-4 block text-left cursor-pointer rounded-xl sm:rounded-lg overflow-hidden border border-neutral-200/70 dark:border-neutral-800"
                        >
                          <EditorialImage
                            src={item.featuredImage}
                            alt={item.title}
                            category={item.category}
                            showFrame={Boolean(item.imageFrame)}
                            frameSize="sm"
                            className="aspect-[4/3] sm:aspect-[16/9] w-full"
                            imgClassName="group-hover:scale-105"
                          />
                        </button>

                        <div className="min-w-0 flex-1 sm:col-span-8 flex flex-col">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-neutral-500 dark:text-neutral-400 mb-1 sm:mb-1.5">
                            <span className="font-semibold text-[#0284C7] dark:text-sky-400">{item.category}</span>
                            {item.sourceName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-[#059669] dark:text-emerald-400">{item.sourceName}</span>
                              </>
                            )}
                            <span className="hidden sm:inline" aria-hidden="true">·</span>
                            <span className="hidden sm:inline">{formatIndonesianDate(item.date)}</span>
                            <span className="sm:hidden" aria-hidden="true">·</span>
                            <span className="sm:hidden">{formatRelativeTime(item.date)}</span>
                            <span className="hidden sm:inline" aria-hidden="true">·</span>
                            <span className="hidden sm:inline tabular-nums">{item.readTimeMinutes} menit baca</span>
                            {item.isPremium && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#059669] dark:text-emerald-400 font-semibold">Plus</span>
                              </>
                            )}
                          </div>

                          <h3 className="text-[15px] sm:text-[19px] font-bold leading-snug tracking-[-0.015em] text-[#111318] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors mb-1.5 sm:mb-2 line-clamp-3 sm:line-clamp-none">
                            <button
                              type="button"
                              onClick={() => openArticle(item.slug, item)}
                              className="text-left cursor-pointer"
                            >
                              {item.title}
                            </button>
                          </h3>

                          <p className="hidden sm:block text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed mb-3">
                            {item.excerpt}
                          </p>

                          <div className="flex items-center justify-between text-[11px] sm:text-xs text-neutral-500 dark:text-neutral-400">
                            <span className="tabular-nums">{formatNumber(item.views)} dibaca</span>
                            <button
                              type="button"
                              onClick={() => toggleBookmark(item)}
                              className="min-h-[32px] inline-flex items-center gap-1 hover:text-[#0284C7] dark:hover:text-sky-400 cursor-pointer"
                            >
                              {isBookmarked(item.id) ? (
                                <>
                                  <BookmarkCheck className="w-3.5 h-3.5 text-[#0284C7]" />
                                  <span>Tersimpan</span>
                                </>
                              ) : (
                                <>
                                  <Bookmark className="w-3.5 h-3.5" />
                                  <span>Simpan</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>

                  {feedItems.length < feedTotal && (
                    <div className="pt-8 text-center">
                      <button
                        type="button"
                        disabled={feedLoading}
                        onClick={() => loadFeed(feedCategory, feedSort, feedPage + 1, true)}
                        className="px-7 py-2.5 text-sm font-semibold rounded-md bg-[#111318] dark:bg-white hover:bg-[#0284C7] dark:hover:bg-sky-400 text-white dark:text-[#111318] transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {feedLoading
                          ? 'Memuat…'
                          : `Muat Berita Lainnya (${feedItems.length} dari ${feedTotal})`}
                      </button>
                    </div>
                  )}
                </section>

                <aside className="lg:col-span-4 space-y-8">
                  <div className="lg:sticky lg:top-24 space-y-8">
                    <AudioBriefingCard articles={homePosts} onOpenArticle={openArticle} />

                    <AdPlacement
                      slot="sidebar_mpu"
                      ads={allAds}
                      adSettings={adSettings}
                      isMember={Boolean(member)}
                      onInternalAction={handleAdInternalAction}
                    />

                    {activePoll && (
                      <div className="p-6 rounded-lg bg-[#F6F7F9] dark:bg-[#171A21] border border-neutral-200 dark:border-neutral-800 space-y-4">
                        <p className="text-xs font-bold text-[#059669] dark:text-emerald-400">
                          Jajak Pendapat Pembaca
                        </p>
                        <h3 className="text-base font-bold leading-snug text-[#111318] dark:text-white">
                          {activePoll.question}
                        </h3>
                        <div className="space-y-2.5">
                          {(() => {
                            const totalVotes = activePoll.options.reduce((s, o) => s + o.votes, 0) || 1;
                            const hasVoted = Boolean(votedPolls[activePoll.id]);
                            return activePoll.options.map((opt) => {
                              const pct = Math.round((opt.votes / totalVotes) * 100);
                              const selected = votedPolls[activePoll.id] === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  disabled={hasVoted}
                                  onClick={() => handleVote(activePoll.id, opt.id)}
                                  className={`w-full text-left p-2.5 rounded-md border text-xs transition-colors relative overflow-hidden bg-white dark:bg-[#0E1015] ${
                                    selected
                                      ? 'border-[#0284C7] text-[#111318] dark:text-white font-semibold'
                                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-[#0284C7]'
                                  } ${hasVoted ? 'cursor-default' : 'cursor-pointer'}`}
                                >
                                  {hasVoted && (
                                    <span
                                      className="absolute inset-y-0 left-0 bg-sky-500/15 dark:bg-sky-400/20"
                                      style={{ width: `${pct}%` }}
                                    />
                                  )}
                                  <span className="relative flex items-center justify-between gap-2">
                                    <span>{opt.label}</span>
                                    {hasVoted && <span className="font-mono tabular-nums">{pct}%</span>}
                                  </span>
                                </button>
                              );
                            });
                          })()}
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                          Total partisipasi: {formatNumber(activePoll.options.reduce((s, o) => s + o.votes, 0))} suara
                        </p>
                      </div>
                    )}

                    <form
                      onSubmit={handleNewsletter}
                      className="p-6 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171A21] space-y-3"
                    >
                      <h3 className="text-base font-bold text-[#111318] dark:text-white">
                        Ringkasan Berita Pagi
                      </h3>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        Kurasi berita utama Bergulir.com langsung di email Anda setiap pagi.
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="email"
                          value={nlEmail}
                          onChange={(e) => setNlEmail(e.target.value)}
                          placeholder="email@anda.com"
                          required
                          className="flex-1 min-w-0 px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 text-sm font-semibold rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer whitespace-nowrap"
                        >
                          Daftar
                        </button>
                      </div>
                      {nlStatus && (
                        <p className="text-xs text-[#059669] dark:text-emerald-400">{nlStatus}</p>
                      )}
                    </form>
                  </div>
                </aside>
              </div>
            </div>

            <CommunityGrowthBanner
              totalArticles={bootstrap?.stats.publishedPosts || homePosts.length}
              readTodayCount={history.length}
              onOpenRedaksi={() => navigate('redaksi')}
              onOpenIklan={() => navigate('iklan')}
            />
          </>
        )}

        {view === 'article' && activeSlug && (
          <ArticleReader
            slugOrId={activeSlug}
            isBookmarked={Boolean(
              bookmarks.some((b) => b.slug === activeSlug || b.id === activeSlug)
            )}
            isMember={Boolean(member)}
            paywallEnabled={paywallEnabled}
            ads={allAds}
            adSettings={adSettings}
            shareSettings={bootstrap?.shareSettings || bootstrap?.meta?.shareSettings}
            onToggleBookmark={toggleBookmark}
            onOpenArticle={(slug) => openArticle(slug)}
            onOpenCategory={(catSlug) => navigate('index', { category: catSlug })}
            onOpenTag={(tagSlug) => navigate('index', { tag: tagSlug, category: 'semua' })}
            onOpenMembership={() => setMembershipOpen(true)}
            onOpenIklan={() => navigate('iklan')}
            onOpenRedaksi={() => navigate('redaksi')}
            onCuratedChange={setViewingCurated}
            onBack={() => navigate('home')}
          />
        )}

        {view === 'index' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
            <div className="border-b border-neutral-200 dark:border-neutral-800 pb-6">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#111318] dark:text-white">
                Indeks Berita Bergulir.com
              </h1>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2">
                Jelajahi seluruh {formatNumber(bootstrap?.stats.publishedPosts || 0)} artikel hasil migrasi berdasarkan rubrik, kata kunci, bulan terbit, atau tag.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              <div className="md:col-span-5 relative">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={indexQuery}
                  onChange={(e) => {
                    setIndexQuery(e.target.value);
                    setIndexPage(1);
                  }}
                  placeholder="Cari judul atau isi artikel…"
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#171A21] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />
              </div>

              <select
                value={indexCategory}
                onChange={(e) => {
                  setIndexCategory(e.target.value);
                  setIndexPage(1);
                }}
                className="md:col-span-2 px-3 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#171A21] text-neutral-900 dark:text-white"
              >
                <option value="semua">Semua Rubrik</option>
                <optgroup label="Wilayah Sulawesi Tengah (13 Kab/Kota)">
                  {sultengRegionCategories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name} ({c.count})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Rubrik Lainnya">
                  {nonRegionCategories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name} ({c.count || 0})
                    </option>
                  ))}
                </optgroup>
              </select>

              <input
                type="month"
                value={indexMonth}
                onChange={(e) => {
                  setIndexMonth(e.target.value);
                  setIndexPage(1);
                }}
                className="md:col-span-2 px-3 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#171A21] text-neutral-900 dark:text-white"
                aria-label="Filter bulan terbit"
              />

              <select
                value={indexSort}
                onChange={(e) => setIndexSort(e.target.value as 'newest' | 'popular' | 'oldest')}
                className="md:col-span-2 px-3 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#171A21] text-neutral-900 dark:text-white"
              >
                <option value="newest">Terbaru</option>
                <option value="popular">Terpopuler</option>
                <option value="oldest">Terlama</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  setIndexPremiumOnly((p) => !p);
                  setIndexPage(1);
                }}
                className={`md:col-span-1 px-3 py-2.5 text-xs font-semibold rounded-md border cursor-pointer transition-colors ${
                  indexPremiumOnly
                    ? 'bg-[#0284C7] text-white border-[#0284C7]'
                    : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                Plus
              </button>
            </div>

            {indexTag && (
              <div className="flex items-center gap-3 text-sm text-neutral-600 dark:text-neutral-400">
                <span>Menampilkan tag: <strong className="text-[#0284C7] dark:text-sky-400">#{indexTag}</strong></span>
                <button
                  type="button"
                  onClick={() => setIndexTag('')}
                  className="text-xs underline hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                >
                  Hapus filter tag
                </button>
              </div>
            )}

            {indexLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 animate-pulse">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="space-y-3">
                    <div className="aspect-[16/9] bg-neutral-200 dark:bg-neutral-800 rounded-lg" />
                    <div className="h-4 w-24 bg-neutral-200 dark:bg-neutral-800 rounded" />
                    <div className="h-6 w-full bg-neutral-200 dark:bg-neutral-800 rounded" />
                  </div>
                ))}
              </div>
            ) : !indexData || indexData.items.length === 0 ? (
              <div className="py-16 text-center text-neutral-500 dark:text-neutral-400">
                Tidak ditemukan artikel sesuai filter yang dipilih.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                  {indexData.items.map((item) => (
                    <article key={item.id} className="group flex flex-col">
                      <button
                        type="button"
                        onClick={() => openArticle(item.slug, item)}
                        className="block text-left cursor-pointer mb-3 rounded-lg overflow-hidden border border-neutral-200/70 dark:border-neutral-800"
                      >
                        <EditorialImage
                          src={item.featuredImage}
                          alt={item.title}
                          category={item.category}
                          showFrame={Boolean(item.imageFrame)}
                          frameSize="sm"
                          className="aspect-[16/9] w-full"
                          imgClassName="group-hover:scale-105"
                        />
                      </button>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
                        <span className="font-semibold text-[#0284C7] dark:text-sky-400">{item.category}</span>
                        {item.sourceName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#059669] dark:text-emerald-400">{item.sourceName}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{formatShortDate(item.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatNumber(item.views)} dibaca</span>
                      </div>
                      <h2 className="text-[17px] font-bold leading-snug tracking-[-0.015em] text-[#111318] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors line-clamp-3">
                        <button
                          type="button"
                          onClick={() => openArticle(item.slug, item)}
                          className="text-left cursor-pointer"
                        >
                          {item.title}
                        </button>
                      </h2>
                    </article>
                  ))}
                </div>

                {indexData.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-8 border-t border-neutral-200 dark:border-neutral-800">
                    <button
                      type="button"
                      disabled={indexPage <= 1}
                      onClick={() => setIndexPage((p) => Math.max(1, p - 1))}
                      className="px-4 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 disabled:opacity-40 cursor-pointer"
                    >
                      Sebelumnya
                    </button>
                    <span className="text-sm text-neutral-600 dark:text-neutral-400 tabular-nums">
                      Halaman {indexPage} dari {indexData.totalPages} ({indexData.total} artikel)
                    </span>
                    <button
                      type="button"
                      disabled={indexPage >= indexData.totalPages}
                      onClick={() => setIndexPage((p) => Math.min(indexData.totalPages, p + 1))}
                      className="px-4 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 disabled:opacity-40 cursor-pointer"
                    >
                      Berikutnya
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {view === 'saved' && (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
            <section>
              <div className="border-b border-neutral-200 dark:border-neutral-800 pb-4 mb-6">
                <h1 className="text-3xl font-bold tracking-[-0.02em] text-[#111318] dark:text-white">
                  Artikel Tersimpan ({bookmarks.length})
                </h1>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                  Daftar bacaan pribadi yang Anda simpan untuk dibaca kembali kapan saja.
                </p>
              </div>
              {bookmarks.length === 0 ? (
                <p className="text-sm text-neutral-500 dark:text-neutral-400 py-8">
                  Belum ada artikel yang disimpan. Tekan tombol Simpan pada berita mana pun untuk menambahkannya ke sini.
                </p>
              ) : (
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {bookmarks.map((item) => (
                    <div key={item.id} className="py-5 flex flex-col sm:flex-row gap-5 items-start">
                      <button
                        type="button"
                        onClick={() => openArticle(item.slug, item)}
                        className="w-full sm:w-48 shrink-0 cursor-pointer rounded-lg overflow-hidden border border-neutral-200/70 dark:border-neutral-800"
                      >
                        <EditorialImage
                          src={item.featuredImage}
                          alt={item.title}
                          category={item.category}
                          showFrame={Boolean(item.imageFrame)}
                          frameSize="sm"
                          className="aspect-[16/9] w-full"
                        />
                      </button>
                      <div className="flex-1 space-y-1.5">
                        <p className="text-xs text-[#0284C7] dark:text-sky-400 font-semibold">
                          {item.category} · {formatShortDate(item.date)}
                        </p>
                        <h2 className="text-lg font-bold text-[#111318] dark:text-white">
                          <button
                            type="button"
                            onClick={() => openArticle(item.slug, item)}
                            className="text-left hover:text-[#0284C7] dark:hover:text-sky-400 cursor-pointer"
                          >
                            {item.title}
                          </button>
                        </h2>
                        <button
                          type="button"
                          onClick={() => toggleBookmark(item)}
                          className="text-xs text-rose-600 hover:underline pt-1 cursor-pointer"
                        >
                          Hapus dari simpanan
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {history.length > 0 && (
              <section>
                <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3 mb-4">
                  <h2 className="text-xl font-bold text-[#111318] dark:text-white">
                    Riwayat Baca Terakhir
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setHistory([]);
                      localStorage.removeItem(HISTORY_KEY);
                    }}
                    className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                  >
                    Bersihkan Riwayat
                  </button>
                </div>
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {history.slice(0, 10).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openArticle(item.slug, item)}
                      className="w-full py-3.5 text-left flex items-center justify-between gap-4 hover:text-[#0284C7] dark:hover:text-sky-400 cursor-pointer"
                    >
                      <span className="text-base font-semibold line-clamp-1">{item.title}</span>
                      <span className="text-xs text-neutral-500 whitespace-nowrap shrink-0">
                        {formatShortDate(item.date)}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {view === 'page' && (
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="inline-flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white mb-6 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Beranda</span>
            </button>

            <div className="flex flex-wrap items-center gap-2 mb-6 pb-4 border-b border-neutral-200 dark:border-neutral-800">
              {[
                { label: 'Pedoman Media Siber', slug: 'pedoman-media-siber', type: 'page' as const },
                { label: 'Kode Etik', slug: 'kode-etik', type: 'page' as const },
                { label: 'Indeks', slug: 'indeks', type: 'index' as const },
                { label: 'Privacy Policy', slug: 'privacy-policy-2', type: 'page' as const },
                { label: 'Disclaimer', slug: 'disclaimer', type: 'page' as const },
              ].map((item) => {
                const isActive = item.type === 'page' && activePageSlug === item.slug;
                return (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() =>
                      item.type === 'index'
                        ? navigate('index', { category: 'semua' })
                        : navigate('page', { pageSlug: item.slug })
                    }
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[#0284C7] bg-[#0284C7] text-white'
                        : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-[#0284C7]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#111318] dark:text-white pb-6 border-b border-neutral-200 dark:border-neutral-800 mb-8">
              {activePage?.title || 'Halaman'}
            </h1>
            {activePage?.content ? (
              <div
                className="bergulir-prose bergulir-prose-cont max-w-none"
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(activePage.content) }}
              />
            ) : (
              <p className="text-neutral-600 dark:text-neutral-400">Halaman tidak ditemukan.</p>
            )}
          </div>
        )}

        {view === 'redaksi' && (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#111318] dark:text-white mb-3">
                  Redaksi Bergulir.com
                </h1>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Bergulir.com menjunjung tinggi Kode Etik Jurnalistik dan Pedoman Pemberitaan Media Siber. Setiap laporan disusun berdasarkan verifikasi lapangan dan keberimbangan informasi.
                </p>
              </div>

              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-5 space-y-3 text-sm">
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Email Resmi Redaksi</p>
                  <p className="font-semibold text-[#111318] dark:text-white">redaksibergulircom@gmail.com</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Slogan</p>
                  <p className="font-medium text-neutral-800 dark:text-neutral-200">Fakta yang terus bergulir</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Layanan Hak Jawab & Koreksi</p>
                  <p className="text-neutral-700 dark:text-neutral-300">
                    Kirimkan permintaan hak jawab, rilis resmi, atau klarifikasi berita melalui formulir di samping.
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleTipSubmit}
              className="lg:col-span-7 p-6 sm:p-8 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#F6F7F9] dark:bg-[#171A21] space-y-4"
            >
              <h2 className="text-xl font-bold text-[#111318] dark:text-white">
                Kirim Berita, Hak Jawab & Kerja Sama
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={tipForm.name}
                  onChange={(e) => setTipForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Nama lengkap / Instansi"
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
                <input
                  type="email"
                  value={tipForm.email}
                  onChange={(e) => setTipForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="Alamat email aktif"
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>
              <select
                value={tipForm.subject}
                onChange={(e) =>
                  setTipForm((p) => ({
                    ...p,
                    subject: e.target.value as typeof tipForm.subject,
                  }))
                }
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              >
                <option value="Kirim Berita">Kirim Berita / Rilis</option>
                <option value="Hak Jawab">Hak Jawab / Koreksi</option>
                <option value="Kerja Sama">Kerja Sama Media</option>
                <option value="Iklan">Pemasangan Iklan</option>
                <option value="Redaksi">Pertanyaan Umum Redaksi</option>
              </select>
              <textarea
                value={tipForm.message}
                onChange={(e) => setTipForm((p) => ({ ...p, message: e.target.value }))}
                rows={5}
                placeholder="Tuliskan pesan, kronologi informasi, atau rilis Anda secara lengkap…"
                required
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
              {tipNotice && (
                <p className="text-sm text-[#059669] dark:text-emerald-400 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{tipNotice}</span>
                </p>
              )}
              <button
                type="submit"
                disabled={tipSending}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-md bg-[#111318] dark:bg-sky-500 hover:bg-[#0284C7] text-white dark:text-[#0E1015] text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                {tipSending ? 'Mengirim…' : 'Kirim ke Redaksi'}
              </button>
            </form>
          </div>
        )}

        {view === 'pembaca' && (
          <ReaderColumnPage
            initialWorkSlug={activeReaderWorkSlug || undefined}
            openSubmitOnMount={openReaderSubmit}
            onWorkUrlChange={(slug) => {
              setActiveReaderWorkSlug(slug || '');
              setOpenReaderSubmit(false);
              syncUrl('pembaca', slug ? { karya: slug } : undefined);
            }}
            onBackHome={() => {
              setActiveReaderWorkSlug('');
              setOpenReaderSubmit(false);
              navigate('home');
            }}
          />
        )}

        {view === 'iklan' && bootstrap && (
          <IklanPage bootstrap={bootstrap} onBack={() => navigate('home')} />
        )}

        {view === 'studio' && bootstrap && (
          authChecking ? (
            <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] dark:bg-[#0E1015] text-sm text-neutral-500">
              Memeriksa status keamanan sesi admin…
            </div>
          ) : !adminUser ? (
            <AdminAuthGate
              needsSetup={authNeedsSetup}
              dark={dark}
              onToggleDark={() => setDark((d) => !d)}
              onAuthenticated={(user) => {
                setAuthNeedsSetup(false);
                setAdminUser(user);
              }}
            />
          ) : adminUser.mustChangePassword ? (
            <AdminAuthGate
              needsSetup={false}
              mustChangeUser={adminUser}
              dark={dark}
              onToggleDark={() => setDark((d) => !d)}
              onAuthenticated={(user) => {
                setAuthNeedsSetup(false);
                setAdminUser({ ...user, mustChangePassword: false });
              }}
              onLogout={async () => {
                await api.logout().catch(() => undefined);
                setAuthToken(null);
                setAdminUser(null);
              }}
            />
          ) : (
            <StudioView
              meta={bootstrap.meta}
              categories={bootstrap.categories}
              ads={bootstrap.ads}
              polls={bootstrap.polls}
              currentUser={adminUser}
              dark={dark}
              onToggleDark={() => setDark((d) => !d)}
              onLogout={async () => {
                await api.logout().catch(() => undefined);
                setAuthToken(null);
                setAdminUser(null);
              }}
              onDataChanged={() => {
                loadBootstrap().catch(() => undefined);
                loadHomeCore().catch(() => undefined);
                loadFeed(feedCategory, feedSort, 1, false).catch(() => undefined);
              }}
              onOpenArticle={(slug) => openArticle(slug)}
              onOpenIklan={() => navigate('iklan')}
              onBackHome={() => navigate('home')}
            />
          )
        )}
      </main>

      {view !== 'studio' && (
        <>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 w-full empty:hidden">
            <AdPlacement
              slot="footer_banner"
              ads={allAds}
              adSettings={adSettings}
              isMember={Boolean(member)}
              isCurated={view === 'article' && viewingCurated}
              onInternalAction={handleAdInternalAction}
            />
          </div>
          <Footer
            categories={bootstrap?.categories || []}
            pages={bootstrap?.pages || []}
            onNavigate={navigate}
          />
          <AdPlacement
            slot="sticky_bottom"
            ads={allAds}
            adSettings={adSettings}
            isMember={Boolean(member)}
            isCurated={view === 'article' && viewingCurated}
            onInternalAction={handleAdInternalAction}
          />
        </>
      )}

      {searchOpen && (
        <SearchModal
          onClose={() => setSearchOpen(false)}
          onSelectArticle={(slug) => openArticle(slug)}
        />
      )}

      {membershipOpen && (
        <MembershipModal
          isMember={Boolean(member)}
          onActivateMember={handleActivateMember}
          onDeactivateMember={handleDeactivateMember}
          onClose={() => setMembershipOpen(false)}
        />
      )}

      {view !== 'studio' && (
        <MobileBottomNav
          currentView={view}
          bookmarkCount={bookmarks.length}
          onNavigate={navigate}
          onOpenSearch={() => setSearchOpen(true)}
        />
      )}
    </div>
  );
}
