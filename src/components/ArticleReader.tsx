import { useEffect, useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  Copy,
  Crown,
  ExternalLink,
  Focus,
  Link2,
  MessageCircle,
  MessageSquare,
  Printer,
  Quote,
  Send,
  Share2,
  ThumbsUp,
  Lightbulb,
  AlertCircle,
  BookmarkPlus,
  MapPin,
} from 'lucide-react';
import type { AdNetworkSettings, AdSlot, Article, ReaderComment, ShareSettings } from '../types';
import { api } from '../lib/api';
import { formatIndonesianDate, formatNumber, formatRelativeTime, stripHtml } from '../lib/format';
import { isInternalBergulirUrl, simpleTextToCleanHtml } from '../lib/articleFormat';
import { buildSocialShareUrls, getArticleShareUrl } from '../lib/shareBroadcast';
import { EditorialImage } from './EditorialImage';
import { AudioReaderBar } from './AudioReaderBar';
import { QuoteCardModal } from './QuoteCardModal';
import { AdPlacement } from './AdPlacement';

interface ArticleReaderProps {
  slugOrId: string;
  isBookmarked: boolean;
  isMember: boolean;
  paywallEnabled: boolean;
  ads?: AdSlot[];
  adSettings?: AdNetworkSettings;
  shareSettings?: ShareSettings;
  onToggleBookmark: (article: Article) => void;
  onOpenArticle: (slug: string) => void;
  onOpenCategory: (categorySlug: string) => void;
  onOpenTag: (tagSlug: string) => void;
  onOpenMembership: () => void;
  onOpenIklan?: () => void;
  onOpenRedaksi?: () => void;
  onCuratedChange?: (isCurated: boolean) => void;
  onBack: () => void;
}

function ReadAlsoBox({
  items,
  onOpenArticle,
  className = '',
}: {
  items: Article[];
  onOpenArticle: (slug: string) => void;
  className?: string;
}) {
  const safeItems = items.filter((item) => !item.sourceUrl && !item.sourceName && Boolean(item.slug));
  if (!safeItems.length) return null;
  return (
    <aside
      aria-label="Baca Juga"
      className={`px-4 py-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#161A22] border border-neutral-200 dark:border-neutral-800 border-l-[3px] border-l-[#0284C7] space-y-2.5 no-print ${className}`}
    >
      <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
        <BookOpen className="w-3.5 h-3.5" />
        <span>Baca Juga</span>
      </p>
      <ul className="space-y-2">
        {safeItems.map((item) => (
          <li key={item.id} className="flex items-start gap-2">
            <span
              className="mt-2 w-1.5 h-1.5 rounded-full bg-[#0284C7] dark:bg-sky-400 shrink-0"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => onOpenArticle(item.slug)}
              className="text-left text-sm sm:text-[15px] font-semibold leading-snug text-[#111318] dark:text-neutral-100 hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors cursor-pointer"
            >
              {item.title}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function ArticleReader({
  slugOrId,
  isBookmarked,
  isMember,
  paywallEnabled,
  ads = [],
  adSettings,
  shareSettings,
  onToggleBookmark,
  onOpenArticle,
  onOpenCategory,
  onOpenTag,
  onOpenMembership,
  onOpenIklan,
  onOpenRedaksi,
  onCuratedChange,
  onBack,
}: ArticleReaderProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [article, setArticle] = useState<Article | null>(null);
  const [related, setRelated] = useState<Article[]>([]);
  const [comments, setComments] = useState<ReaderComment[]>([]);
  const [readProgress, setReadProgress] = useState(0);
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>('md');
  const [focusMode, setFocusMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedBroadcast, setCopiedBroadcast] = useState(false);
  const [showBroadcastPreview, setShowBroadcastPreview] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);

  const [commentName, setCommentName] = useState('');
  const [commentEmail, setCommentEmail] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentMsg, setCommentMsg] = useState('');
  const [reactions, setReactions] = useState<Record<string, number>>({
    suka: 0,
    informatif: 0,
    penting: 0,
    menarik: 0,
  });
  const [reactedType, setReactedType] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const defaultTitle = 'Bergulir.com – Berita Sulawesi Tengah & Nasional Terkini';
    const defaultDesc =
      'Bergulir.com menyajikan berita terbaru Sulawesi Tengah, Tojo Una-Una, pemerintahan, hukum, ekonomi, pendidikan, dan nasional. Fakta yang terus bergulir.';
    const origin = window.location.origin;

    const setMeta = (selector: string, attrName: 'property' | 'name', attrValue: string, content: string) => {
      let el = document.querySelector(selector) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrValue);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const setCanonical = (href: string) => {
      let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
      }
      link.setAttribute('href', href);
    };

    setLoading(true);
    setError('');
    setFocusMode(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });

    api
      .getArticle(slugOrId)
      .then((res) => {
        if (!active) return;
        const art = res.article;
        setArticle(art);
        setRelated(res.related);
        setComments(res.comments);
        setReactions(art.reactions || { suka: 0, informatif: 0, penting: 0, menarik: 0 });
        try {
          setReactedType(localStorage.getItem(`bergulir_react_${art.id}`));
        } catch {
          setReactedType(null);
        }

        const isCuratedArticle = Boolean(art.sourceUrl || art.sourceName);
        onCuratedChange?.(isCuratedArticle);

        const safeSourceUrl =
          art.sourceUrl && /^https?:\/\//i.test(art.sourceUrl) ? art.sourceUrl : '';
        const seoTitle = `${art.seo?.title || art.title} — Bergulir.com`;
        const seoDesc = (art.seo?.description || art.excerpt || defaultDesc).slice(0, 160);
        const articleUrl = `${origin}/?artikel=${encodeURIComponent(art.slug)}`;
        const canonicalUrl = isCuratedArticle && safeSourceUrl ? safeSourceUrl : articleUrl;
        const rawImage = art.seo?.ogImage || art.featuredImage || '/assets/aistudio/cropped-Untitled-design_20260114_220743_0000__1__3a1b2366.png';
        const absoluteImage = /^https?:\/\//i.test(rawImage) ? rawImage : `${origin}${rawImage.startsWith('/') ? '' : '/'}${rawImage}`;

        document.title = seoTitle;
        setCanonical(canonicalUrl);
        if (isCuratedArticle) {
          setMeta('meta[name="robots"]', 'name', 'robots', 'noindex, nofollow, noarchive');
          setMeta('meta[name="googlebot-news"]', 'name', 'googlebot-news', 'noindex');
        } else {
          setMeta('meta[name="robots"]', 'name', 'robots', 'index, follow');
          const gbn = document.querySelector('meta[name="googlebot-news"]');
          if (gbn) gbn.remove();
        }
        setMeta('meta[name="description"]', 'name', 'description', seoDesc);
        setMeta('meta[property="og:type"]', 'property', 'og:type', 'article');
        setMeta('meta[property="og:title"]', 'property', 'og:title', seoTitle);
        setMeta('meta[property="og:description"]', 'property', 'og:description', seoDesc);
        setMeta('meta[property="og:url"]', 'property', 'og:url', articleUrl);
        setMeta('meta[property="og:image"]', 'property', 'og:image', absoluteImage);
        setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', seoTitle);
        setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', seoDesc);
        setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', absoluteImage);

        const existingLd = document.getElementById('bergulir-jsonld');
        if (existingLd) existingLd.remove();
        const ldScript = document.createElement('script');
        ldScript.id = 'bergulir-jsonld';
        ldScript.type = 'application/ld+json';
        if (isCuratedArticle) {
          ldScript.text = JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: art.title,
            description: seoDesc,
            url: articleUrl,
            inLanguage: 'id-ID',
            ...(safeSourceUrl ? { isBasedOn: safeSourceUrl, mainEntityOfPage: safeSourceUrl } : {}),
            ...(art.sourceName ? { creditText: `Sumber asli: ${art.sourceName}` } : {}),
          });
        } else {
          const articleSchema = {
            ...(res.jsonLd && typeof res.jsonLd === 'object' ? res.jsonLd : {}),
            '@type': 'NewsArticle',
            headline: art.title,
            description: seoDesc,
            image: [absoluteImage],
            datePublished: art.date,
            dateModified: art.modified || art.date,
            mainEntityOfPage: { '@type': 'WebPage', '@id': articleUrl },
            url: articleUrl,
            articleSection: art.category,
            author: { '@type': 'Person', name: art.author || 'Redaksi Bergulir' },
            ...(art.editor ? { editor: { '@type': 'Person', name: art.editor } } : {}),
            ...(art.dateline ? { contentLocation: { '@type': 'Place', name: art.dateline } } : {}),
            publisher: {
              '@type': 'NewsMediaOrganization',
              name: 'Bergulir.com',
              url: origin,
              logo: {
                '@type': 'ImageObject',
                url: `${origin}/assets/aistudio/cropped-Untitled-design_20260114_220743_0000__1__3a1b2366.png`,
              },
            },
          };
          const breadcrumbSchema = {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Beranda', item: origin },
              {
                '@type': 'ListItem',
                position: 2,
                name: art.category,
                item: `${origin}/?view=index&kategori=${encodeURIComponent(art.categorySlug)}`,
              },
              { '@type': 'ListItem', position: 3, name: art.title, item: articleUrl },
            ],
          };
          ldScript.text = JSON.stringify({
            '@context': 'https://schema.org',
            '@graph': [articleSchema, breadcrumbSchema],
          });
        }
        document.head.appendChild(ldScript);

        api.recordView(art.id).catch(() => undefined);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat artikel');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      onCuratedChange?.(false);
      const existingLd = document.getElementById('bergulir-jsonld');
      if (existingLd) existingLd.remove();
      const logoAbs = `${origin}/assets/aistudio/cropped-Untitled-design_20260114_220743_0000__1__3a1b2366.png`;
      document.title = defaultTitle;
      setCanonical(`${origin}/`);
      setMeta('meta[name="robots"]', 'name', 'robots', 'index, follow');
      const gbn = document.querySelector('meta[name="googlebot-news"]');
      if (gbn) gbn.remove();
      setMeta('meta[name="description"]', 'name', 'description', defaultDesc);
      setMeta('meta[property="og:type"]', 'property', 'og:type', 'website');
      setMeta('meta[property="og:title"]', 'property', 'og:title', defaultTitle);
      setMeta('meta[property="og:description"]', 'property', 'og:description', defaultDesc);
      setMeta('meta[property="og:url"]', 'property', 'og:url', `${origin}/`);
      setMeta('meta[property="og:image"]', 'property', 'og:image', logoAbs);
      setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', defaultTitle);
      setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', defaultDesc);
      setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', logoAbs);
    };
  }, [slugOrId, onCuratedChange]);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setReadProgress(0);
        return;
      }
      setReadProgress(Math.min(100, Math.max(0, Math.round((scrollTop / docHeight) * 100))));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const formattedHtml = useMemo(() => {
    if (!article) return '';
    return simpleTextToCleanHtml(article.content);
  }, [article]);

  const sanitizedHtml = useMemo(() => {
    if (!formattedHtml) return '';
    return DOMPurify.sanitize(formattedHtml, {
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
    });
  }, [formattedHtml]);

  const previewHtml = useMemo(() => {
    if (!formattedHtml) return '';
    const paragraphs = formattedHtml.split(/<\/p>/i);
    const sliced = paragraphs.slice(0, 2).join('</p>') + (paragraphs.length > 2 ? '</p>' : '');
    return DOMPurify.sanitize(sliced);
  }, [formattedHtml]);

  const splitArticle = useMemo(() => {
    if (!sanitizedHtml || typeof DOMParser === 'undefined') {
      return { before: sanitizedHtml, after: '', insertedMid: false };
    }
    const doc = new DOMParser().parseFromString(sanitizedHtml, 'text/html');
    // Remove any inline "Baca Juga" block pointing outside Bergulir.com
    for (const block of Array.from(doc.querySelectorAll('blockquote.baca-juga'))) {
      const links = Array.from(block.querySelectorAll('a[href]'));
      if (links.some((a) => !isInternalBergulirUrl(a.getAttribute('href') || ''))) {
        block.remove();
      }
    }
    const nodes = Array.from(doc.body.children);
    if (nodes.length < 4) {
      return { before: doc.body.innerHTML, after: '', insertedMid: false };
    }
    let splitIdx = Math.max(2, Math.floor(nodes.length / 2));
    // Avoid placing "Baca Juga" immediately after a heading
    const isHeading = (el: Element | undefined) =>
      Boolean(el && /^H[1-6]$/.test(el.tagName));
    if (isHeading(nodes[splitIdx - 1])) {
      if (splitIdx + 1 < nodes.length) splitIdx += 1;
      else if (splitIdx - 1 >= 2) splitIdx -= 1;
    }
    if (splitIdx >= nodes.length) {
      return { before: sanitizedHtml, after: '', insertedMid: false };
    }
    const before = nodes
      .slice(0, splitIdx)
      .map((el) => el.outerHTML)
      .join('\n');
    const after = nodes
      .slice(splitIdx)
      .map((el) => el.outerHTML)
      .join('\n');
    return { before, after, insertedMid: Boolean(before && after) };
  }, [sanitizedHtml]);

  const internalRelated = useMemo(
    () => related.filter((item) => !item.sourceUrl && !item.sourceName && Boolean(item.slug)),
    [related]
  );

  const topReadAlso = useMemo(() => internalRelated.slice(0, 2), [internalRelated]);
  const midReadAlso = useMemo(
    () => (internalRelated.length >= 4 ? internalRelated.slice(2, 4) : internalRelated.slice(1, 3)),
    [internalRelated]
  );
  const bottomReadAlso = useMemo(
    () =>
      internalRelated.length >= 6
        ? internalRelated.slice(4, 6)
        : internalRelated.slice(Math.max(0, internalRelated.length - 2)),
    [internalRelated]
  );

  const isLocked = Boolean(article?.isPremium && paywallEnabled && !isMember);
  const isCurated = Boolean(article?.sourceUrl || article?.sourceName);

  const shareUrl = useMemo(() => {
    if (!article) return '';
    return getArticleShareUrl(article);
  }, [article]);

  const shareBundle = useMemo(() => {
    if (!article || !shareUrl) {
      return {
        broadcast: '',
        whatsapp: '#',
        telegram: '#',
        x: '#',
        facebook: '#',
      };
    }
    return buildSocialShareUrls(article, shareUrl, shareSettings);
  }, [article, shareUrl, shareSettings]);

  const handleCopyLink = () => {
    if (!shareUrl) return;
    navigator.clipboard?.writeText(shareUrl).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyBroadcast = () => {
    if (!shareBundle.broadcast) return;
    navigator.clipboard?.writeText(shareBundle.broadcast).catch(() => undefined);
    setCopiedBroadcast(true);
    setTimeout(() => setCopiedBroadcast(false), 2200);
  };

  const handleNativeShare = async () => {
    if (!article || !navigator.share) return;
    try {
      await navigator.share({
        title: article.title,
        text: shareBundle.broadcast,
        url: shareUrl,
      });
    } catch {
      // user cancelled
    }
  };

  const handleReact = async (type: 'suka' | 'informatif' | 'penting' | 'menarik') => {
    if (!article || reactedType) return;
    setReactedType(type);
    setReactions((prev) => ({ ...prev, [type]: (prev[type] || 0) + 1 }));
    try {
      localStorage.setItem(`bergulir_react_${article.id}`, type);
      const res = await api.reactToPost(article.id, type);
      setReactions(res.reactions);
    } catch {
      // keep optimistic reaction
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!article) return;
    setCommentSubmitting(true);
    setCommentMsg('');
    try {
      const saved = await api.postComment({
        postId: article.id,
        authorName: commentName,
        authorEmail: commentEmail,
        content: commentBody,
      });
      setComments((prev) => [saved, ...prev]);
      setCommentName('');
      setCommentEmail('');
      setCommentBody('');
      setCommentMsg('Komentar Anda telah dipublikasikan.');
    } catch (err) {
      setCommentMsg(err instanceof Error ? err.message : 'Gagal mengirim komentar');
    } finally {
      setCommentSubmitting(false);
    }
  };

  const fontSizeClass = fontScale === 'sm' ? 'text-[15px]' : fontScale === 'lg' ? 'text-[19px]' : 'text-[17px]';
  const defaultQuote = article
    ? stripHtml(article.excerpt || article.content).slice(0, 200)
    : '';

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-6 animate-pulse">
        <div className="h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-12 w-full bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-10 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="aspect-[16/9] w-full bg-slate-200 dark:bg-slate-800 rounded-md" />
        <div className="space-y-3 pt-4">
          <div className="h-4 w-full bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-4 w-full bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-4 w-5/6 bg-slate-200 dark:bg-slate-800 rounded" />
        </div>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="font-serif text-2xl font-bold text-slate-900 dark:text-white">Artikel Tidak Ditemukan</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{error || 'Maaf, berita yang Anda cari tidak tersedia.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1D3849] rounded-md cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Beranda
        </button>
      </div>
    );
  }

  return (
    <article className="relative">
      <div className="fixed top-[59px] md:top-[67px] left-0 right-0 h-[3px] z-30 bg-transparent no-print">
        <div
          className="h-full bergulir-brand-rule transition-[width] duration-100"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      <div className={`mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 ${focusMode ? 'max-w-3xl' : 'max-w-7xl'}`}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8 no-print">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-md p-0.5">
              {(['sm', 'md', 'lg'] as const).map((sz, i) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setFontScale(sz)}
                  className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer transition-colors ${
                    fontScale === sz
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                  aria-label={`Ukuran teks ${sz}`}
                >
                  {i === 0 ? 'A-' : i === 1 ? 'A' : 'A+'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setFocusMode((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                focusMode
                  ? 'border-[#0E7490] bg-cyan-50 dark:bg-cyan-950/40 text-[#0E7490] dark:text-cyan-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Focus className="w-3.5 h-3.5" />
              <span>{focusMode ? 'Keluar Fokus' : 'Mode Fokus'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleBookmark(article)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              {isBookmarked ? <BookmarkCheck className="w-3.5 h-3.5 text-[#0E7490]" /> : <Bookmark className="w-3.5 h-3.5" />}
              <span>{isBookmarked ? 'Tersimpan' : 'Simpan'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak</span>
            </button>
          </div>
        </div>

        <div className={`grid grid-cols-1 gap-12 ${focusMode ? '' : 'lg:grid-cols-12'}`}>
          <div className={focusMode ? 'w-full' : 'lg:col-span-8'}>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-4">
              <button
                type="button"
                onClick={() => onOpenCategory(article.categorySlug)}
                className="text-[#0E7490] dark:text-cyan-400 font-semibold hover:underline cursor-pointer"
              >
                {article.category}
              </button>
              <span aria-hidden="true">·</span>
              <time dateTime={article.date}>{formatIndonesianDate(article.date)}</time>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{article.readTimeMinutes} menit baca</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatNumber(article.views)} dibaca</span>
              {article.isPremium && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                    <Crown className="w-3.5 h-3.5" />
                    Bergulir Plus
                  </span>
                </>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[2.45rem] font-bold leading-[1.18] tracking-[-0.025em] text-[#111318] dark:text-white mb-5">
              {article.title}
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
              {article.excerpt}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-4 pb-6 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span>
                  Penulis:{' '}
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {article.author}
                  </span>
                </span>
                {article.editor && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Redaktur:{' '}
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {article.editor}
                      </span>
                    </span>
                  </>
                )}
                {article.dateline && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 uppercase tracking-wide text-slate-700 dark:text-slate-300 font-medium">
                      <MapPin className="w-3 h-3 text-[#0E7490] dark:text-cyan-400" />
                      {article.dateline}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>Diperbarui {formatRelativeTime(article.modified || article.date)}</span>
              </div>
              {article.originalUrl && /^https?:\/\//i.test(article.originalUrl) && (
                <a
                  href={article.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#0E7490] dark:text-cyan-400 hover:underline no-print"
                >
                  <span>Arsip WordPress Asli</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <figure className="mb-6">
              <EditorialImage
                src={article.featuredImage}
                alt={article.title}
                category={article.category}
                priority
                showFrame={Boolean(article.imageFrame)}
                frameSize="lg"
                className="aspect-[16/9] w-full rounded-md"
              />
              {(article.imageCaption || article.photoCredit) && (
                <figcaption className="text-xs italic text-slate-500 dark:text-slate-400 mt-2.5">
                  {article.imageCaption}
                  {article.imageCaption && article.photoCredit ? ' — ' : ''}
                  {article.photoCredit && (
                    <span className="not-italic font-medium text-slate-600 dark:text-slate-300">
                      Foto: {article.photoCredit}
                    </span>
                  )}
                </figcaption>
              )}
            </figure>

            <AudioReaderBar title={article.title} contentHtml={article.content} />

            {isCurated && (
              <div className="mb-6 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
                <p className="text-emerald-950 dark:text-emerald-200 leading-relaxed">
                  <strong>Lintas Media Nasional:</strong> Ringkasan kurasi informatif bersumber dari{' '}
                  <span className="font-semibold">{article.sourceName || 'media partner'}</span>.
                  Halaman ini tidak diindeks sebagai karya asli Bergulir.com.
                </p>
                {article.sourceUrl && /^https?:\/\//i.test(article.sourceUrl) && (
                  <a
                    href={article.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white font-semibold whitespace-nowrap shrink-0"
                  >
                    <span>Baca Artikel Asli</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            <AdPlacement
              slot="in_article_top"
              ads={ads}
              adSettings={adSettings}
              isMember={isMember}
              isCurated={isCurated}
              className="mb-6 no-print"
              onInternalAction={(target) => {
                if (target === 'membership') onOpenMembership();
                else if (target === 'redaksi') onOpenRedaksi?.();
                else onOpenIklan?.();
              }}
            />

            {!isLocked && topReadAlso.length > 0 && (
              <ReadAlsoBox
                items={topReadAlso}
                onOpenArticle={onOpenArticle}
                className="mb-6 max-w-[68ch]"
              />
            )}

            {isLocked ? (
              <div className="relative">
                <div
                  className={`bergulir-prose max-w-none ${fontSizeClass}`}
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
                <div className="relative -mt-16 pt-24 pb-8 px-6 text-center bg-gradient-to-t from-white via-white/95 to-transparent dark:from-[#0E1015] dark:via-[#0E1015]/95 border-b border-neutral-200 dark:border-neutral-800">
                  <Crown className="w-7 h-7 text-[#0284C7] dark:text-sky-400 mx-auto mb-3" />
                  <h2 className="text-2xl font-bold text-[#111318] dark:text-white mb-2">
                    Lanjutkan Membaca dengan Bergulir Plus
                  </h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto mb-5">
                    Artikel ini merupakan laporan pilihan khusus anggota. Aktifkan akses Bergulir Plus untuk membaca versi lengkap tanpa batas.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenMembership}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Crown className="w-4 h-4" />
                    Aktifkan Bergulir Plus
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-w-[68ch]">
                <div
                  className={`bergulir-prose max-w-none ${fontSizeClass}`}
                  dangerouslySetInnerHTML={{ __html: splitArticle.before }}
                />

                {splitArticle.insertedMid && midReadAlso.length > 0 && (
                  <ReadAlsoBox
                    items={midReadAlso}
                    onOpenArticle={onOpenArticle}
                    className="my-7"
                  />
                )}

                {splitArticle.after && (
                  <div
                    className={`bergulir-prose bergulir-prose-cont max-w-none ${fontSizeClass}`}
                    dangerouslySetInnerHTML={{ __html: splitArticle.after }}
                  />
                )}
              </div>
            )}

            {!isLocked && (article.sourceName || article.sourceUrl) && (
              <div className="mt-8 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-slate-800 dark:text-slate-200">Sumber Berita:</span>
                {article.sourceUrl && /^https?:\/\//i.test(article.sourceUrl) ? (
                  <a
                    href={article.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#0E7490] dark:text-cyan-400 font-medium hover:underline"
                  >
                    <span>{article.sourceName || article.sourceUrl}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-slate-700 dark:text-slate-300">{article.sourceName}</span>
                )}
              </div>
            )}

            <AdPlacement
              slot="in_article_mid"
              ads={ads}
              adSettings={adSettings}
              isMember={isMember}
              isCurated={isCurated}
              className="mt-8 no-print"
              onInternalAction={(target) => {
                if (target === 'membership') onOpenMembership();
                else if (target === 'redaksi') onOpenRedaksi?.();
                else onOpenIklan?.();
              }}
            />

            {!isLocked && bottomReadAlso.length > 0 && (
              <ReadAlsoBox
                items={bottomReadAlso}
                onOpenArticle={onOpenArticle}
                className="mt-8 max-w-[68ch]"
              />
            )}

            {article.tags && article.tags.length > 0 && (
              <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">Topik terkait</p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-700 dark:text-slate-300">
                  {article.tags.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => onOpenTag(tag.slug)}
                      className="hover:text-[#0E7490] dark:hover:text-cyan-400 hover:underline cursor-pointer"
                    >
                      #{tag.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-8 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#14171D] p-4 sm:p-5 space-y-4 no-print">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#111318] dark:text-white">
                  <Share2 className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
                  <span>Bagikan &amp; Broadcast Berita</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBroadcastPreview((prev) => !prev)}
                  className="text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  {showBroadcastPreview ? 'Sembunyikan Pratinjau' : 'Lihat Pratinjau Pesan'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                <a
                  href={shareBundle.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-semibold rounded-xl bg-[#059669] hover:bg-emerald-700 text-white transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href={shareBundle.telegram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-semibold rounded-xl bg-[#0088cc] hover:bg-sky-700 text-white transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Telegram</span>
                </a>
                <a
                  href={shareBundle.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-semibold rounded-xl bg-[#1877F2] hover:bg-blue-700 text-white transition-colors"
                >
                  <span>Facebook</span>
                </a>
                <a
                  href={shareBundle.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-semibold rounded-xl bg-[#111318] dark:bg-neutral-700 hover:bg-neutral-800 text-white transition-colors"
                >
                  <span>X</span>
                </a>
                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-semibold rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Lainnya</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyBroadcast}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-semibold rounded-xl border border-[#0284C7]/40 bg-white dark:bg-[#1B1F27] text-[#0284C7] dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/30 cursor-pointer transition-colors"
                >
                  {copiedBroadcast ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedBroadcast ? 'Broadcast Disalin' : 'Salin Broadcast'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-medium rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#1B1F27] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Link Disalin' : 'Salin Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQuoteModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-medium rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#1B1F27] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer transition-colors"
                >
                  <Quote className="w-3.5 h-3.5" />
                  <span>Kartu Kutipan</span>
                </button>
              </div>

              {showBroadcastPreview && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-[#0F1E1A] p-3.5 sm:p-4 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#059669] dark:text-emerald-400">
                    Pratinjau Pesan Broadcast
                  </p>
                  <pre className="whitespace-pre-wrap break-words font-sans text-xs sm:text-[13px] leading-relaxed text-neutral-800 dark:text-neutral-200">
                    {shareBundle.broadcast}
                  </pre>
                </div>
              )}
            </div>

            <div className="mt-8 p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#F6F7F9] dark:bg-[#14171D] no-print">
              <p className="text-xs font-bold text-[#111318] dark:text-white mb-3">
                Bagaimana tanggapan Anda tentang berita ini?
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { id: 'suka' as const, label: 'Bermanfaat', icon: ThumbsUp },
                  { id: 'informatif' as const, label: 'Informatif', icon: Lightbulb },
                  { id: 'penting' as const, label: 'Penting', icon: AlertCircle },
                  { id: 'menarik' as const, label: 'Menarik', icon: BookmarkPlus },
                ].map((r) => {
                  const Icon = r.icon;
                  const active = reactedType === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={Boolean(reactedType)}
                      onClick={() => handleReact(r.id)}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#0284C7] bg-sky-500/15 text-[#0284C7] dark:text-sky-300'
                          : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#171A21] text-neutral-700 dark:text-neutral-200 hover:border-[#0284C7]'
                      } ${reactedType ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Icon className="w-3.5 h-3.5" />
                        <span>{r.label}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-neutral-500">
                        {reactions[r.id] || 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {internalRelated.length > 0 && (
              <section className="mt-10 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#14171D] overflow-hidden no-print">
                <div className="h-[3px] w-full bergulir-brand-rule" />
                <div className="p-5 sm:p-6">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400 mb-4">
                    Baca Selanjutnya
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenArticle(internalRelated[0].slug)}
                    className="w-full text-left group grid grid-cols-1 sm:grid-cols-12 gap-5 items-center cursor-pointer"
                  >
                    <div className="sm:col-span-5">
                      <EditorialImage
                        src={internalRelated[0].featuredImage}
                        alt={internalRelated[0].title}
                        category={internalRelated[0].category}
                        showFrame={Boolean(internalRelated[0].imageFrame)}
                        frameSize="md"
                        className="aspect-[16/9] w-full rounded-md"
                        imgClassName="group-hover:scale-105"
                      />
                    </div>
                    <div className="sm:col-span-7 space-y-2">
                      <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                        <span className="font-semibold text-[#0284C7] dark:text-sky-400">{internalRelated[0].category}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="tabular-nums">{internalRelated[0].readTimeMinutes} menit baca</span>
                      </p>
                      <h3 className="text-lg sm:text-xl font-bold leading-snug text-[#111318] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-sky-400 transition-colors">
                        {internalRelated[0].title}
                      </h3>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2">
                        {internalRelated[0].excerpt}
                      </p>
                      <span className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-[#0284C7] dark:text-sky-400">
                        <span>Baca Artikel</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </button>
                </div>
              </section>
            )}

            <section className="mt-12 no-print" aria-labelledby="comments-heading">
              <div className="flex items-center gap-2 mb-6">
                <MessageSquare className="w-5 h-5 text-[#0E7490] dark:text-cyan-400" />
                <h2 id="comments-heading" className="font-serif text-2xl font-bold text-slate-900 dark:text-white">
                  Komentar Pembaca ({comments.length})
                </h2>
              </div>

              <form onSubmit={handleCommentSubmit} className="space-y-4 pb-8 mb-8 border-b border-slate-200 dark:border-slate-800">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={commentName}
                    onChange={(e) => setCommentName(e.target.value)}
                    placeholder="Nama Anda"
                    required
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0E7490]"
                  />
                  <input
                    type="email"
                    value={commentEmail}
                    onChange={(e) => setCommentEmail(e.target.value)}
                    placeholder="Email (tidak ditampilkan)"
                    className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0E7490]"
                  />
                </div>
                <textarea
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Tulis tanggapan yang konstruktif dan sesuai etika berdiskusi…"
                  rows={3}
                  required
                  className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0E7490]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {commentMsg || 'Komentar disimpan langsung di server Node.js Bergulir.com.'}
                  </p>
                  <button
                    type="submit"
                    disabled={commentSubmitting}
                    className="px-5 py-2 text-sm font-semibold text-white bg-[#1D3849] hover:bg-[#0E7490] dark:bg-cyan-600 dark:hover:bg-cyan-500 rounded-md cursor-pointer disabled:opacity-60"
                  >
                    {commentSubmitting ? 'Mengirim…' : 'Kirim Komentar'}
                  </button>
                </div>
              </form>

              {comments.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Belum ada komentar. Jadilah yang pertama memberikan tanggapan untuk berita ini.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {comments.map((c) => (
                    <div key={c.id} className="py-5">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                        <span className="font-semibold text-slate-900 dark:text-white text-sm">{c.authorName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeTime(c.createdAt)}</span>
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{c.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {!focusMode && (
            <aside className="lg:col-span-4 space-y-10 no-print">
              <div className="lg:sticky lg:top-24 space-y-8">
                <div>
                  <h3 className="font-serif text-xl font-bold text-slate-900 dark:text-white border-b border-slate-900 dark:border-slate-200 pb-2.5 mb-5">
                    Berita Terkait
                  </h3>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {internalRelated.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onOpenArticle(item.slug)}
                        className="w-full py-4 first:pt-0 text-left group grid grid-cols-3 gap-3 items-start cursor-pointer"
                      >
                        <div className="col-span-2 space-y-1.5">
                          <p className="text-[11px] font-medium text-[#0E7490] dark:text-cyan-400">
                            {item.category}
                          </p>
                          <h4 className="font-serif text-[15px] font-semibold leading-snug text-slate-900 dark:text-slate-100 group-hover:text-[#0E7490] dark:group-hover:text-cyan-400 transition-colors line-clamp-3">
                            {item.title}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatIndonesianDate(item.date)}
                          </p>
                        </div>
                        <EditorialImage
                          src={item.featuredImage}
                          alt={item.title}
                          category={item.category}
                          showFrame={Boolean(item.imageFrame)}
                          frameSize="sm"
                          className="aspect-[4/3] w-full rounded"
                          imgClassName="group-hover:scale-105"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <AdPlacement
                  slot="sidebar_mpu"
                  ads={ads}
                  adSettings={adSettings}
                  isMember={isMember}
                  isCurated={isCurated}
                  onInternalAction={(target) => {
                    if (target === 'membership') onOpenMembership();
                    else if (target === 'redaksi') onOpenRedaksi?.();
                    else onOpenIklan?.();
                  }}
                />

                {!isMember && (
                  <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#111318] text-white overflow-hidden">
                    <div className="h-[3px] w-full bergulir-brand-rule" />
                    <div className="p-6 space-y-3">
                      <div className="flex items-center gap-2 text-sky-400 text-xs font-bold tracking-wider uppercase">
                        <Crown className="w-4 h-4" />
                        <span>Bergulir Plus</span>
                      </div>
                      <h4 className="text-xl font-bold leading-snug">
                        Baca berita lebih jernih, tanpa iklan.
                      </h4>
                      <p className="text-sm text-neutral-300 leading-relaxed">
                        Dukung jurnalisme independen dan buka seluruh arsip investigasi Bergulir.com.
                      </p>
                      <button
                        type="button"
                        onClick={onOpenMembership}
                        className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold bg-white text-[#111318] rounded-md hover:bg-sky-50 transition-colors cursor-pointer"
                      >
                        Lihat Paket Plus
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>

      {quoteModalOpen && (
        <QuoteCardModal
          article={article}
          initialQuote={defaultQuote}
          onClose={() => setQuoteModalOpen(false)}
        />
      )}
    </article>
  );
}
