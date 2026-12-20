import { useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  AlertCircle,
  Bold,
  BookOpen,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  MapPin,
  Minus,
  Quote,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserPen,
  X,
} from 'lucide-react';
import type { Article, TaxonomyItem } from '../types';
import { resolveMediaUrl, slugify, stripHtml } from '../lib/format';
import {
  extractFirstParagraphExcerpt,
  htmlToSimpleText,
  isInternalBergulirUrl,
  looksLikeRawHtml,
  simpleTextToCleanHtml,
} from '../lib/articleFormat';
import { BergulirPhotoFrame } from './BergulirPhotoFrame';

export interface ArticleEditorDraft {
  id?: string;
  title: string;
  slug: string;
  category: string;
  categorySlugs: string[];
  author: string;
  editor: string;
  sourceName: string;
  sourceUrl: string;
  dateline: string;
  excerpt: string;
  content: string;
  featuredImage: string;
  imageCaption: string;
  photoCredit: string;
  imageFrame: boolean;
  tagsText: string;
  status: 'published' | 'draft';
  sticky: boolean;
  isPremium: boolean;
  seoTitle: string;
  seoDescription: string;
}

const DATELINE_PRESETS = ['AMPANA', 'PALU', 'TOJO UNA-UNA', 'POSO', 'LUWUK', 'JAKARTA'];
const SOURCE_PRESETS = ['Bergulir.com', 'Rilis Humas', 'Liputan Redaksi', 'Antara Sulteng'];
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

export function createEmptyArticleDraft(
  defaultAuthor = 'Redaksi Bergulir',
  defaultCategory = 'Tojo Una-Una',
  defaultCategorySlug?: string
): ArticleEditorDraft {
  const catSlug = defaultCategorySlug || slugify(defaultCategory);
  return {
    title: '',
    slug: '',
    category: defaultCategory,
    categorySlugs: catSlug ? [catSlug] : [],
    author: defaultAuthor,
    editor: '',
    sourceName: 'Bergulir.com',
    sourceUrl: '',
    dateline: '',
    excerpt: '',
    content: '',
    featuredImage: '',
    imageCaption: '',
    photoCredit: '',
    imageFrame: true,
    tagsText: '',
    status: 'published',
    sticky: false,
    isPremium: false,
    seoTitle: '',
    seoDescription: '',
  };
}

export function articleToEditorDraft(article: Article): ArticleEditorDraft {
  const existingSlugs = (article.categories || []).map((c) => c.slug).filter(Boolean);
  const primarySlug = article.categorySlug || slugify(article.category);
  if (primarySlug && !existingSlugs.includes(primarySlug)) {
    existingSlugs.unshift(primarySlug);
  }
  return {
    id: article.id,
    title: article.title,
    slug: article.slug,
    category: article.category,
    categorySlugs: existingSlugs,
    author: article.author || 'Redaksi Bergulir',
    editor: article.editor || '',
    sourceName: article.sourceName || '',
    sourceUrl: article.sourceUrl || '',
    dateline: article.dateline || '',
    excerpt: article.excerpt || '',
    content: htmlToSimpleText(article.content || ''),
    featuredImage: article.featuredImage || '',
    imageCaption: article.imageCaption || '',
    photoCredit: article.photoCredit || '',
    imageFrame: Boolean(article.imageFrame),
    tagsText: (article.tags || []).map((t) => t.name).join(', '),
    status: article.status,
    sticky: Boolean(article.sticky),
    isPremium: Boolean(article.isPremium),
    seoTitle: article.seo?.title || article.title,
    seoDescription: article.seo?.description || article.excerpt || '',
  };
}

function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeImageInput(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return true;
  return isValidHttpUrl(trimmed);
}

interface ArticleEditorModalProps {
  draft: ArticleEditorDraft;
  categories: TaxonomyItem[];
  saving: boolean;
  onChange: React.Dispatch<React.SetStateAction<ArticleEditorDraft>>;
  onSave: (statusOverride?: 'published' | 'draft') => void;
  onClose: () => void;
}

export function ArticleEditorModal({
  draft,
  categories,
  saving,
  onChange,
  onSave,
  onClose,
}: ArticleEditorModalProps) {
  const [previewMode, setPreviewMode] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [formError, setFormError] = useState('');
  const [cleanNotice, setCleanNotice] = useState('');
  const [insertPopover, setInsertPopover] = useState<'none' | 'link' | 'image' | 'related'>('none');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');
  const [inlineImgUrl, setInlineImgUrl] = useState('');
  const [inlineImgAlt, setInlineImgAlt] = useState('');
  const [relatedTitle, setRelatedTitle] = useState('');
  const [relatedUrl, setRelatedUrl] = useState('');

  const contentAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const formattedHtml = useMemo(
    () => simpleTextToCleanHtml(draft.content),
    [draft.content]
  );

  const stats = useMemo(() => {
    const plain = stripHtml(formattedHtml);
    const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
    const readMin = Math.max(1, Math.round(words / 200));
    const tagsList = draft.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const checks = [
      {
        label: 'Judul ideal (30–95 karakter)',
        ok: draft.title.trim().length >= 30 && draft.title.trim().length <= 95,
      },
      {
        label: 'Lead / Meta deskripsi ≥ 70 karakter',
        ok:
          draft.seoDescription.trim().length >= 70 ||
          draft.excerpt.trim().length >= 70,
      },
      {
        label: 'Foto utama terpasang',
        ok: draft.featuredImage.trim().length > 0 && isSafeImageInput(draft.featuredImage),
      },
      {
        label: 'Penulis & Redaktur terisi',
        ok: draft.author.trim().length > 0 && draft.editor.trim().length > 0,
      },
      {
        label: 'Minimal 2 tag topik',
        ok: tagsList.length >= 2,
      },
      {
        label: 'Panjang isi ≥ 150 kata',
        ok: words >= 150,
      },
    ];
    const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
    return { words, readMin, tagsList, checks, score };
  }, [draft, formattedHtml]);

  const sourceUrlValid = isValidHttpUrl(draft.sourceUrl);
  const featuredImgValid = isSafeImageInput(draft.featuredImage);

  const showCleanFeedback = (msg: string) => {
    setCleanNotice(msg);
    setTimeout(() => setCleanNotice(''), 2800);
  };

  const insertSnippet = (snippet: string, wrapBefore?: string, wrapAfter?: string) => {
    const el = contentAreaRef.current;
    if (!el) {
      onChange((prev) => ({ ...prev, content: prev.content + snippet }));
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = draft.content.slice(start, end);
    const inserted =
      wrapBefore !== undefined
        ? `${wrapBefore}${selected || snippet}${wrapAfter || ''}`
        : snippet;
    const next = draft.content.slice(0, start) + inserted + draft.content.slice(end);
    onChange((prev) => ({ ...prev, content: next }));
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + inserted.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleCleanFormat = () => {
    const cleaned = htmlToSimpleText(draft.content);
    onChange((prev) => ({ ...prev, content: cleaned }));
    showCleanFeedback('Teks berhasil dirapikan tanpa kode HTML.');
  };

  const handleContentPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedText = e.clipboardData.getData('text/plain');
    if (!pastedText || !looksLikeRawHtml(pastedText)) return;
    e.preventDefault();
    const cleaned = htmlToSimpleText(pastedText);
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = draft.content.slice(0, start) + cleaned + draft.content.slice(end);
    onChange((prev) => ({ ...prev, content: next }));
    showCleanFeedback('Kode HTML dari teks tempelan dibersihkan otomatis.');
    requestAnimationFrame(() => {
      const cursor = start + cleaned.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleInsertDateline = () => {
    const loc = (draft.dateline || 'AMPANA').trim().toUpperCase();
    const prefix = `${loc}, Bergulir.com — `;
    if (draft.content.trim().toLowerCase().startsWith(loc.toLowerCase() + ', bergulir.com')) {
      return;
    }
    const cleanedStart = htmlToSimpleText(draft.content).replace(/^\s+/, '');
    onChange((prev) => ({
      ...prev,
      dateline: loc,
      content: `${prefix}${cleanedStart}`,
    }));
  };

  const handleAutoExcerpt = () => {
    const truncated = extractFirstParagraphExcerpt(draft.content, 200);
    if (!truncated) return;
    onChange((prev) => ({
      ...prev,
      excerpt: truncated,
      seoDescription: prev.seoDescription || truncated.slice(0, 160),
    }));
  };

  const handleToggleMultiCategory = (slug: string, name: string) => {
    onChange((prev) => {
      const exists = prev.categorySlugs.includes(slug);
      let nextSlugs: string[];
      if (exists) {
        nextSlugs = prev.categorySlugs.filter((s) => s !== slug);
        if (nextSlugs.length === 0) {
          nextSlugs = [slug];
        }
      } else {
        nextSlugs = [...prev.categorySlugs, slug];
      }
      const primarySlug = slugify(prev.category);
      if (!nextSlugs.includes(primarySlug)) {
        const nextPrimaryCat = categories.find((c) => c.slug === nextSlugs[0]);
        return {
          ...prev,
          category: nextPrimaryCat?.name || name,
          categorySlugs: nextSlugs,
        };
      }
      return { ...prev, categorySlugs: nextSlugs };
    });
  };

  const handlePrimaryCategoryChange = (name: string) => {
    const match = categories.find((c) => c.name === name);
    const slug = match?.slug || slugify(name);
    onChange((prev) => {
      const nextSlugs = prev.categorySlugs.includes(slug)
        ? prev.categorySlugs
        : [slug, ...prev.categorySlugs];
      return {
        ...prev,
        category: name,
        categorySlugs: nextSlugs,
      };
    });
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setUploadError('Format harus PNG, JPG, WebP, atau GIF.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('Ukuran foto maksimal 2 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange((prev) => ({ ...prev, featuredImage: reader.result as string }));
      }
    };
    reader.onerror = () => setUploadError('Gagal membaca file gambar.');
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApplyLink = () => {
    const url = linkUrl.trim();
    if (!url || !isValidHttpUrl(url)) {
      setFormError('Masukkan URL tautan yang valid (http:// atau https://).');
      return;
    }
    setFormError('');
    const safeText = (linkText.trim() || url).replace(/[\[\]()]/g, '');
    insertSnippet(`[${safeText}](${url})`);
    setLinkUrl('');
    setLinkText('');
    setInsertPopover('none');
  };

  const handleApplyInlineImage = () => {
    const url = inlineImgUrl.trim();
    if (!url || !isSafeImageInput(url)) {
      setFormError('URL gambar tidak valid.');
      return;
    }
    setFormError('');
    const safeAlt = inlineImgAlt.trim().replace(/[\[\]]/g, '');
    insertSnippet(`\n\n[Foto: ${safeAlt}](${url})\n\n`);
    setInlineImgUrl('');
    setInlineImgAlt('');
    setInsertPopover('none');
  };

  const handleApplyRelatedBox = () => {
    const title = relatedTitle.trim().replace(/[\[\]]/g, '');
    const url = relatedUrl.trim();
    if (!title) return;
    if (!url || !isInternalBergulirUrl(url)) {
      setFormError(
        'Tautan Baca Juga hanya boleh menuju artikel internal Bergulir.com (contoh: /?artikel=slug-berita atau https://bergulir.com/...).'
      );
      return;
    }
    setFormError('');
    insertSnippet(`\n\n[Baca Juga: ${title}](${url})\n\n`);
    setRelatedTitle('');
    setRelatedUrl('');
    setInsertPopover('none');
  };

  const handleSubmit = (e: React.FormEvent, statusOverride?: 'published' | 'draft') => {
    e.preventDefault();
    if (!draft.title.trim()) {
      setFormError('Judul berita wajib diisi.');
      return;
    }
    if (!stripHtml(formattedHtml).trim()) {
      setFormError('Isi berita tidak boleh kosong.');
      return;
    }
    if (!draft.author.trim()) {
      setFormError('Nama penulis wajib diisi.');
      return;
    }
    if (!sourceUrlValid) {
      setFormError('URL Sumber harus diawali http:// atau https://.');
      return;
    }
    if (!featuredImgValid) {
      setFormError('URL Foto Utama tidak valid.');
      return;
    }
    setFormError('');
    onSave(statusOverride);
  };

  const previewImageSrc = draft.featuredImage.trim()
    ? resolveMediaUrl(draft.featuredImage.trim())
    : '';

  const sanitizedPreviewHtml = useMemo(
    () =>
      DOMPurify.sanitize(formattedHtml, {
        FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed'],
        FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
      }),
    [formattedHtml]
  );

  const selectedCategoryNames = categories
    .filter((c) => draft.categorySlugs.includes(c.slug))
    .map((c) => c.name);

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={draft.id ? 'Sunting Berita' : 'Tulis Berita Baru'}
    >
      <form
        onSubmit={(e) => handleSubmit(e)}
        className="bg-white dark:bg-[#11141A] border border-neutral-200 dark:border-neutral-800 rounded-xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#161A22] shrink-0">
          <div>
            <h2 className="text-lg font-bold text-[#111318] dark:text-white flex items-center gap-2">
              {draft.id ? 'Sunting Berita' : 'Tulis Berita Baru'}
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-neutral-200/80 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                {draft.status === 'published' ? 'Tayang' : 'Draf'}
              </span>
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
              {stats.words} kata · {stats.readMin} menit baca · Kelengkapan redaksi:{' '}
              <span
                className={
                  stats.score >= 80
                    ? 'font-semibold text-[#059669] dark:text-emerald-400'
                    : stats.score >= 50
                      ? 'font-semibold text-amber-600 dark:text-amber-400'
                      : 'font-semibold text-rose-600 dark:text-rose-400'
                }
              >
                {stats.score}/100
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewMode((p) => !p)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                previewMode
                  ? 'border-[#0284C7] bg-sky-50 dark:bg-sky-950/50 text-[#0284C7] dark:text-sky-300'
                  : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {previewMode ? 'Kembali Edit' : 'Pratinjau Penuh'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup editor"
              className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {formError && (
            <div className="mb-4 flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {previewMode ? (
            <article className="max-w-3xl mx-auto py-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-3">
                <span className="text-[#0284C7] dark:text-sky-400 font-bold">
                  {selectedCategoryNames.length > 0 ? selectedCategoryNames.join(' · ') : draft.category}
                </span>
                {draft.dateline && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 uppercase tracking-wide">
                      <MapPin className="w-3 h-3" />
                      {draft.dateline}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{stats.readMin} menit baca</span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-bold leading-[1.18] tracking-[-0.02em] text-[#111318] dark:text-white mb-4">
                {draft.title || 'Judul Berita Belum Diisi'}
              </h1>

              {draft.excerpt && (
                <p className="text-base sm:text-lg text-neutral-600 dark:text-neutral-300 leading-relaxed mb-5">
                  {draft.excerpt}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-b border-neutral-200 dark:border-neutral-800 py-3 mb-6 text-xs text-neutral-600 dark:text-neutral-400">
                <span className="inline-flex items-center gap-1.5">
                  <UserPen className="w-3.5 h-3.5 text-[#0284C7]" />
                  Penulis: <strong className="text-neutral-900 dark:text-neutral-100">{draft.author || '-'}</strong>
                </span>
                {draft.editor.trim() && (
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#059669]" />
                    Redaktur: <strong className="text-neutral-900 dark:text-neutral-100">{draft.editor}</strong>
                  </span>
                )}
              </div>

              {previewImageSrc && (
                <figure className="mb-6">
                  <div className="relative aspect-[16/9] w-full overflow-hidden rounded-md bg-neutral-100 dark:bg-neutral-900">
                    <img
                      src={previewImageSrc}
                      alt={draft.imageCaption || draft.title || 'Pratinjau foto utama'}
                      className="w-full h-full object-cover"
                    />
                    {draft.imageFrame && <BergulirPhotoFrame size="lg" />}
                  </div>
                  {(draft.imageCaption || draft.photoCredit) && (
                    <figcaption className="text-xs italic text-neutral-500 dark:text-neutral-400 mt-2">
                      {draft.imageCaption}
                      {draft.imageCaption && draft.photoCredit ? ' — ' : ''}
                      {draft.photoCredit && (
                        <span className="not-italic font-medium text-neutral-600 dark:text-neutral-300">
                          Foto: {draft.photoCredit}
                        </span>
                      )}
                    </figcaption>
                  )}
                </figure>
              )}

              <div
                className="bergulir-prose max-w-[68ch] text-[17px]"
                dangerouslySetInnerHTML={{ __html: sanitizedPreviewHtml }}
              />

              {(draft.sourceName.trim() || draft.sourceUrl.trim()) && (
                <div className="mt-8 pt-4 border-t border-neutral-200 dark:border-neutral-800 text-xs text-neutral-600 dark:text-neutral-400">
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200">Sumber Berita: </span>
                  {draft.sourceUrl.trim() && sourceUrlValid ? (
                    <a
                      href={draft.sourceUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#0284C7] dark:text-sky-400 font-medium hover:underline"
                    >
                      {draft.sourceName.trim() || draft.sourceUrl.trim()}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span>{draft.sourceName.trim()}</span>
                  )}
                </div>
              )}

              {stats.tagsList.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                  {stats.tagsList.map((t) => (
                    <span key={t}>#{t}</span>
                  ))}
                </div>
              )}
            </article>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Editor Column */}
              <div className="lg:col-span-8 space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                      Judul Berita <span className="text-rose-500">*</span>
                    </label>
                    <span
                      className={`text-[11px] tabular-nums ${
                        draft.title.length > 95
                          ? 'text-amber-600 dark:text-amber-400 font-semibold'
                          : 'text-neutral-400'
                      }`}
                    >
                      {draft.title.length} / 95 karakter
                    </span>
                  </div>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        title: e.target.value,
                        slug: prev.id ? prev.slug : slugify(e.target.value),
                      }))
                    }
                    placeholder="Judul berita yang kuat, jelas, dan informatif…"
                    required
                    className="w-full px-3.5 py-2.5 text-base font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>

                {/* Editable Slug */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <label className="text-[11px] font-semibold text-neutral-500 shrink-0">URL Slug:</label>
                  <div className="flex-1 flex items-center rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#0B0D12] overflow-hidden">
                    <span className="px-2.5 py-1.5 text-[11px] font-mono text-neutral-500 border-r border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 shrink-0">
                      bergulir.com/
                    </span>
                    <input
                      type="text"
                      value={draft.slug}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, slug: slugify(e.target.value) }))
                      }
                      placeholder="judul-berita-anda"
                      className="w-full px-2.5 py-1.5 text-[11px] font-mono bg-transparent text-neutral-900 dark:text-neutral-100 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Dateline / Lokasi */}
                <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#161A22] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                      <MapPin className="w-3.5 h-3.5 text-[#0284C7]" />
                      Lokasi Liputan (Dateline)
                    </label>
                    <button
                      type="button"
                      onClick={handleInsertDateline}
                      className="text-[11px] font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      + Sisipkan ke Awal Isi
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={draft.dateline}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, dateline: e.target.value.toUpperCase() }))
                      }
                      placeholder="Contoh: AMPANA"
                      className="w-40 px-2.5 py-1.5 text-xs font-semibold uppercase rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {DATELINE_PRESETS.map((city) => (
                        <button
                          key={city}
                          type="button"
                          onClick={() => onChange((prev) => ({ ...prev, dateline: city }))}
                          className={`px-2 py-1 text-[11px] rounded border transition-colors cursor-pointer ${
                            draft.dateline === city
                              ? 'border-[#0284C7] bg-sky-50 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 font-semibold'
                              : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400'
                          }`}
                        >
                          {city}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Excerpt / Lead */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                      Ringkasan / Lead Berita
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoExcerpt}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Ambil dari Paragraf Pertama
                    </button>
                  </div>
                  <textarea
                    value={draft.excerpt}
                    onChange={(e) => onChange((prev) => ({ ...prev, excerpt: e.target.value }))}
                    placeholder="Tulis ringkasan singkat (tampil di kartu berita & pratinjau media sosial)…"
                    rows={2}
                    className="w-full px-3.5 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>

                {/* Simple Writing Toolbar + Content */}
                <div className="border border-neutral-300 dark:border-neutral-700 rounded-md overflow-hidden">
                  <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 bg-[#F6F7F9] dark:bg-[#171A21] border-b border-neutral-200 dark:border-neutral-800">
                    {[
                      { label: 'Subjudul Besar', icon: Heading2, fn: () => insertSnippet('Subjudul', '\n\n## ', '\n\n') },
                      { label: 'Subjudul Kecil', icon: Heading3, fn: () => insertSnippet('Subjudul', '\n\n### ', '\n\n') },
                      { label: 'Tebal', icon: Bold, fn: () => insertSnippet('teks tebal', '**', '**') },
                      { label: 'Miring', icon: Italic, fn: () => insertSnippet('teks miring', '*', '*') },
                      { label: 'Kutipan', icon: Quote, fn: () => insertSnippet('Kutipan narasumber', '\n\n> ', '\n\n') },
                      { label: 'Daftar Poin', icon: List, fn: () => insertSnippet('Poin pertama', '\n- ', '\n') },
                      { label: 'Daftar Nomor', icon: ListOrdered, fn: () => insertSnippet('Poin pertama', '\n1. ', '\n') },
                      { label: 'Garis Pemisah', icon: Minus, fn: () => insertSnippet('\n\n---\n\n') },
                    ].map((tool) => {
                      const Icon = tool.icon;
                      return (
                        <button
                          key={tool.label}
                          type="button"
                          onClick={tool.fn}
                          title={tool.label}
                          className="p-1.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 cursor-pointer"
                        >
                          <Icon className="w-4 h-4" />
                        </button>
                      );
                    })}
                    <span className="w-px h-5 bg-neutral-300 dark:bg-neutral-700 mx-1" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => setInsertPopover((p) => (p === 'link' ? 'none' : 'link'))}
                      title="Sisipkan Tautan"
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                        insertPopover === 'link'
                          ? 'bg-[#0284C7] text-white'
                          : 'hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Tautan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInsertPopover((p) => (p === 'image' ? 'none' : 'image'))}
                      title="Sisipkan Gambar di Isi Berita"
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                        insertPopover === 'image'
                          ? 'bg-[#0284C7] text-white'
                          : 'hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Foto</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInsertPopover((p) => (p === 'related' ? 'none' : 'related'))}
                      title="Sisipkan Blok Baca Juga"
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                        insertPopover === 'related'
                          ? 'bg-[#0284C7] text-white'
                          : 'hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Baca Juga</span>
                    </button>
                    <span className="flex-1" />
                    <button
                      type="button"
                      onClick={handleCleanFormat}
                      title="Bersihkan kode HTML & rapikan spasi/paragraf otomatis"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-[#0284C7] dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Rapikan</span>
                    </button>
                  </div>

                  {/* Inline toolbar popovers (no window.prompt) */}
                  {insertPopover === 'link' && (
                    <div className="p-2.5 bg-sky-50/70 dark:bg-sky-950/30 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-2">
                      <input
                        type="url"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        placeholder="https://contoh.com/referensi"
                        className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12]"
                      />
                      <input
                        type="text"
                        value={linkText}
                        onChange={(e) => setLinkText(e.target.value)}
                        placeholder="Teks tautan (opsional)"
                        className="flex-1 min-w-[150px] px-2.5 py-1.5 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12]"
                      />
                      <button
                        type="button"
                        onClick={handleApplyLink}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-[#0284C7] text-white cursor-pointer"
                      >
                        Sisipkan
                      </button>
                      <button
                        type="button"
                        onClick={() => setInsertPopover('none')}
                        className="px-2 py-1.5 text-xs text-neutral-500 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  )}

                  {insertPopover === 'image' && (
                    <div className="p-2.5 bg-sky-50/70 dark:bg-sky-950/30 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-2">
                      <input
                        type="url"
                        value={inlineImgUrl}
                        onChange={(e) => setInlineImgUrl(e.target.value)}
                        placeholder="URL gambar (https://…)"
                        className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12]"
                      />
                      <input
                        type="text"
                        value={inlineImgAlt}
                        onChange={(e) => setInlineImgAlt(e.target.value)}
                        placeholder="Keterangan / alt text foto"
                        className="flex-1 min-w-[150px] px-2.5 py-1.5 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12]"
                      />
                      <button
                        type="button"
                        onClick={handleApplyInlineImage}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-[#0284C7] text-white cursor-pointer"
                      >
                        Sisipkan
                      </button>
                      <button
                        type="button"
                        onClick={() => setInsertPopover('none')}
                        className="px-2 py-1.5 text-xs text-neutral-500 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  )}

                  {insertPopover === 'related' && (
                    <div className="p-2.5 bg-sky-50/70 dark:bg-sky-950/30 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={relatedTitle}
                        onChange={(e) => setRelatedTitle(e.target.value)}
                        placeholder="Judul berita terkait"
                        className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12]"
                      />
                      <input
                        type="text"
                        value={relatedUrl}
                        onChange={(e) => setRelatedUrl(e.target.value)}
                        placeholder="/?artikel=slug-berita atau https://bergulir.com/…"
                        className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12]"
                      />
                      <button
                        type="button"
                        onClick={handleApplyRelatedBox}
                        className="px-3 py-1.5 text-xs font-semibold rounded bg-[#0284C7] text-white cursor-pointer"
                      >
                        Sisipkan
                      </button>
                      <button
                        type="button"
                        onClick={() => setInsertPopover('none')}
                        className="px-2 py-1.5 text-xs text-neutral-500 cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  )}

                  <textarea
                    ref={contentAreaRef}
                    value={draft.content}
                    onChange={(e) => onChange((prev) => ({ ...prev, content: e.target.value }))}
                    onPaste={handleContentPaste}
                    rows={16}
                    required
                    placeholder={`Tulis atau tempel berita biasa di sini tanpa kode HTML…\n\nPisahkan antarparagraf dengan baris kosong (Enter 2×).\nGunakan 1. 2. 3. untuk daftar bernomor, - untuk poin, atau > untuk kutipan.`}
                    className="w-full px-4 py-3.5 font-sans text-[15px] leading-[1.78] bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-t border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#161A22] text-[11px] text-neutral-500 dark:text-neutral-400">
                    <span>
                      Tulis biasa tanpa kode HTML — paragraf, lokasi liputan, dan daftar bernomor dirapikan otomatis saat dipublikasikan.
                    </span>
                    {cleanNotice && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#059669] dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {cleanNotice}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Sidebar Column */}
              <div className="lg:col-span-4 space-y-4">
                {/* Penulis, Redaktur & Sumber Berita */}
                <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#161A22] space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-200">
                    Redaksi & Sumber Berita
                  </h3>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Penulis / Reporter <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={draft.author}
                      onChange={(e) => onChange((prev) => ({ ...prev, author: e.target.value }))}
                      placeholder="Nama penulis / wartawan"
                      required
                      className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Redaktur / Editor
                    </label>
                    <input
                      type="text"
                      value={draft.editor}
                      onChange={(e) => onChange((prev) => ({ ...prev, editor: e.target.value }))}
                      placeholder="Nama redaktur penyunting"
                      className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Sumber Berita
                    </label>
                    <input
                      type="text"
                      value={draft.sourceName}
                      onChange={(e) => onChange((prev) => ({ ...prev, sourceName: e.target.value }))}
                      placeholder="Mis. Bergulir.com / Rilis Humas"
                      className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                    />
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {SOURCE_PRESETS.map((src) => (
                        <button
                          key={src}
                          type="button"
                          onClick={() => onChange((prev) => ({ ...prev, sourceName: src }))}
                          className="px-1.5 py-0.5 text-[10px] rounded border border-neutral-200 dark:border-neutral-700 text-neutral-500 dark:text-neutral-400 hover:border-[#0284C7] hover:text-[#0284C7] cursor-pointer"
                        >
                          {src}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      URL Sumber (Opsional)
                    </label>
                    <input
                      type="url"
                      value={draft.sourceUrl}
                      onChange={(e) => onChange((prev) => ({ ...prev, sourceUrl: e.target.value }))}
                      placeholder="https://sumber-resmi.go.id/..."
                      className={`w-full px-3 py-2 text-xs rounded-md border bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white ${
                        sourceUrlValid
                          ? 'border-neutral-300 dark:border-neutral-700'
                          : 'border-rose-500 focus:ring-rose-500'
                      }`}
                    />
                    {!sourceUrlValid && (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">
                        URL harus diawali http:// atau https://
                      </p>
                    )}
                  </div>
                </div>

                {/* Rubrik & Multi-Rubrik */}
                <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#161A22] space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                        Rubrik Utama
                      </label>
                      <select
                        value={draft.category}
                        onChange={(e) => handlePrimaryCategoryChange(e.target.value)}
                        className="w-full px-2 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                        Status
                      </label>
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            status: e.target.value as 'published' | 'draft',
                          }))
                        }
                        className="w-full px-2 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                      >
                        <option value="published">Tayang</option>
                        <option value="draft">Draf</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
                      Rubrik Tambahan (Multi-Rubrik)
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto pr-1">
                      {categories.map((c) => {
                        const checked = draft.categorySlugs.includes(c.slug);
                        return (
                          <label
                            key={c.slug}
                            className={`flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] cursor-pointer transition-colors ${
                              checked
                                ? 'border-[#0284C7] bg-sky-50 dark:bg-sky-950/40 text-neutral-900 dark:text-white font-medium'
                                : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleMultiCategory(c.slug, c.name)}
                              className="accent-[#0284C7]"
                            />
                            <span className="truncate">{c.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Tag (pisahkan koma)
                    </label>
                    <input
                      type="text"
                      value={draft.tagsText}
                      onChange={(e) => onChange((prev) => ({ ...prev, tagsText: e.target.value }))}
                      placeholder="Ampana, Sulteng, Togean"
                      className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                    />
                  </div>

                  <div className="flex items-center gap-4 text-xs pt-1">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-neutral-700 dark:text-neutral-300">
                      <input
                        type="checkbox"
                        checked={draft.sticky}
                        onChange={(e) => onChange((prev) => ({ ...prev, sticky: e.target.checked }))}
                        className="accent-[#0284C7]"
                      />
                      <span>Headline Utama</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-neutral-700 dark:text-neutral-300">
                      <input
                        type="checkbox"
                        checked={draft.isPremium}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, isPremium: e.target.checked }))
                        }
                        className="accent-[#0284C7]"
                      />
                      <span>Bergulir Plus</span>
                    </label>
                  </div>
                </div>

                {/* Foto Utama, Upload, Caption & Kredit */}
                <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#161A22] space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-200">
                    Foto Utama & Kredit
                  </h3>

                  {previewImageSrc && (
                    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-md bg-neutral-200 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                      <img
                        src={previewImageSrc}
                        alt="Pratinjau foto utama"
                        className="w-full h-full object-cover"
                      />
                      {draft.imageFrame && <BergulirPhotoFrame size="md" />}
                    </div>
                  )}

                  <label className="flex items-start gap-2 p-2.5 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0B0D12] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.imageFrame}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, imageFrame: e.target.checked }))
                      }
                      className="mt-0.5 accent-[#0284C7]"
                    />
                    <span className="text-[11px] leading-snug text-neutral-700 dark:text-neutral-300">
                      <strong className="block text-neutral-900 dark:text-white">
                        Pasang Bingkai Bergulir.com
                      </strong>
                      Otomatis tambahkan pita logo di bagian bawah foto. Matikan jika foto sudah berbingkai.
                    </span>
                  </label>

                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleImageFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-800 dark:text-neutral-200 hover:border-[#0284C7] cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#0284C7]" />
                      Upload Foto
                    </button>
                    {draft.featuredImage && (
                      <button
                        type="button"
                        onClick={() => onChange((prev) => ({ ...prev, featuredImage: '' }))}
                        title="Hapus foto utama"
                        className="p-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {uploadError && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400">{uploadError}</p>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Atau URL Foto
                    </label>
                    <input
                      type="text"
                      value={draft.featuredImage.startsWith('data:') ? '' : draft.featuredImage}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, featuredImage: e.target.value }))
                      }
                      placeholder={
                        draft.featuredImage.startsWith('data:')
                          ? 'Foto diunggah dari perangkat (maks 2 MB)'
                          : 'https://bergulir.com/wp-content/...'
                      }
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Keterangan Foto (Caption)
                    </label>
                    <input
                      type="text"
                      value={draft.imageCaption}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, imageCaption: e.target.value }))
                      }
                      placeholder="Suasana rapat paripurna di Ampana…"
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                      Kredit Foto
                    </label>
                    <input
                      type="text"
                      value={draft.photoCredit}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, photoCredit: e.target.value }))
                      }
                      placeholder="Dok. Bergulir.com / Humas Pemkab"
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* SEO & Checklist */}
                <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#161A22] space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-neutral-800 dark:text-neutral-200">SEO Google & Checklist</span>
                    <span
                      className={
                        stats.score >= 80
                          ? 'text-[#059669] dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }
                    >
                      {stats.score}%
                    </span>
                  </div>

                  <div className="p-2.5 rounded bg-white dark:bg-[#0B0D12] border border-neutral-200 dark:border-neutral-800 space-y-0.5">
                    <p className="text-xs font-medium text-[#0284C7] dark:text-sky-400 line-clamp-1">
                      {draft.seoTitle || draft.title || 'Judul Berita — Bergulir.com'}
                    </p>
                    <p className="text-[10px] text-emerald-700 dark:text-emerald-400 truncate font-mono">
                      bergulir.com/{draft.slug || 'judul-berita'}
                    </p>
                    <p className="text-[11px] text-neutral-500 line-clamp-2">
                      {draft.seoDescription || draft.excerpt || 'Deskripsi meta akan muncul di sini.'}
                    </p>
                  </div>

                  <input
                    type="text"
                    value={draft.seoTitle}
                    onChange={(e) => onChange((prev) => ({ ...prev, seoTitle: e.target.value }))}
                    placeholder="Judul SEO khusus (opsional)"
                    className="w-full px-2.5 py-1.5 text-[11px] rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                  />
                  <div>
                    <textarea
                      rows={2}
                      value={draft.seoDescription}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, seoDescription: e.target.value }))
                      }
                      placeholder="Deskripsi meta SEO (ideal 70–160 karakter)…"
                      className="w-full px-2.5 py-1.5 text-[11px] rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
                    />
                    <p className="text-[10px] text-right text-neutral-400 tabular-nums">
                      {draft.seoDescription.length}/160
                    </p>
                  </div>

                  <ul className="space-y-1 pt-1 border-t border-neutral-200 dark:border-neutral-800">
                    {stats.checks.map((c) => (
                      <li
                        key={c.label}
                        className={`flex items-center gap-1.5 text-[11px] ${
                          c.ok
                            ? 'text-[#059669] dark:text-emerald-400'
                            : 'text-neutral-500 dark:text-neutral-400'
                        }`}
                      >
                        {c.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Check className="w-3.5 h-3.5 shrink-0 opacity-35" />
                        )}
                        <span>{c.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-[#F8FAFC] dark:bg-[#161A22] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs sm:text-sm font-medium rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            Batal
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={(e) => handleSubmit(e, 'draft')}
              className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-800 dark:text-neutral-100 hover:border-[#0284C7] cursor-pointer disabled:opacity-60"
            >
              Simpan Draf
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={(e) => handleSubmit(e, 'published')}
              className="px-5 py-2 text-xs sm:text-sm font-semibold rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer disabled:opacity-60"
            >
              {saving
                ? 'Menyimpan…'
                : draft.id
                  ? 'Simpan & Tayangkan'
                  : 'Publikasikan Berita'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
