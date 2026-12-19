import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  RotateCcw,
  Save,
  Share2,
} from 'lucide-react';
import type { Article, ShareSettings } from '../types';
import { api } from '../lib/api';
import {
  DEFAULT_SHARE_SETTINGS,
  SHARE_PRESET_TEMPLATES,
  buildBroadcastText,
  getArticleShareUrl,
  mergeShareSettings,
} from '../lib/shareBroadcast';

interface ShareSettingsPanelProps {
  initialSettings?: ShareSettings;
  sampleArticle?: Article;
  onSaved: (settings: ShareSettings) => void;
}

const PLACEHOLDERS = [
  { token: '{header}', label: 'Header' },
  { token: '{title}', label: 'Judul' },
  { token: '{excerpt}', label: 'Ringkasan' },
  { token: '{category}', label: 'Rubrik' },
  { token: '{source_line}', label: 'Baris Sumber' },
  { token: '{date}', label: 'Tanggal' },
  { token: '{cta}', label: 'Ajakan Baca' },
  { token: '{url}', label: 'Tautan' },
  { token: '{hashtags}', label: 'Tagar' },
  { token: '{footer}', label: 'Footer' },
];

export function ShareSettingsPanel({
  initialSettings,
  sampleArticle,
  onSaved,
}: ShareSettingsPanelProps) {
  const [form, setForm] = useState<ShareSettings>(() => mergeShareSettings(initialSettings));
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialSettings) {
      setForm(mergeShareSettings(initialSettings));
    }
  }, [initialSettings]);

  const previewArticle: Partial<Article> & { title: string; slug: string } = useMemo(() => {
    if (sampleArticle) return sampleArticle;
    return {
      title: 'Pemerintah Dorong Percepatan Infrastruktur Digital di Sulawesi Tengah',
      slug: 'contoh-berita-bergulir',
      excerpt:
        'Sejumlah program penguatan jaringan internet dan layanan publik berbasis digital mulai diperluas ke wilayah kabupaten guna mempercepat akses informasi warga.',
      category: 'Sulteng Raya',
      sourceName: 'Redaksi Bergulir',
      date: new Date().toISOString(),
    };
  }, [sampleArticle]);

  const previewUrl = getArticleShareUrl(previewArticle);
  const previewText = useMemo(
    () => buildBroadcastText(previewArticle, previewUrl, form),
    [previewArticle, previewUrl, form]
  );

  const handleInsertPlaceholder = (token: string) => {
    setForm((prev) => ({
      ...prev,
      template: `${prev.template}${prev.template.endsWith('\n') || !prev.template ? '' : ' '}${token}`,
    }));
  };

  const handleCopyPreview = () => {
    navigator.clipboard?.writeText(previewText).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const saved = await api.updateShareSettings(form);
      setForm(mergeShareSettings(saved));
      onSaved(saved);
      setNotice('Format link & broadcast media sosial berhasil disimpan dan aktif di seluruh artikel.');
      setTimeout(() => setNotice(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan broadcast.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold tracking-[-0.02em] text-[#111318] dark:text-white flex items-center gap-2">
              <Share2 className="w-5 h-5 text-[#0284C7]" />
              Format Bagikan &amp; Broadcast Sosial Media
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-2xl leading-relaxed">
              Atur susunan teks broadcast otomatis saat redaksi atau pembaca membagikan berita ke WhatsApp, Telegram, Facebook, X, atau tombol Salin Broadcast.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setForm(DEFAULT_SHARE_SETTINGS)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Bawaan
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Simpan Format
            </button>
          </div>
        </div>

        {/* Preset Gaya */}
        <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Pilih Gaya Template Cepat
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {SHARE_PRESET_TEMPLATES.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    ...preset.values,
                  }))
                }
                className="text-left p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-[#F8FAFC] dark:bg-[#0B0D12] hover:border-[#0284C7] transition-colors cursor-pointer space-y-1"
              >
                <p className="text-xs font-bold text-[#111318] dark:text-white">{preset.label}</p>
                <p className="text-[11px] text-neutral-500 leading-snug">{preset.description}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs font-medium text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-[#059669] dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Form Controls */}
        <div className="lg:col-span-7 p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                Header Pembuka
              </label>
              <input
                type="text"
                value={form.headerText}
                onChange={(e) => setForm({ ...form, headerText: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                Teks Ajakan Baca (CTA)
              </label>
              <input
                type="text"
                value={form.ctaText}
                onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                Susunan Template Broadcast
              </label>
              <span className="text-[11px] text-neutral-400">Klik variabel untuk menyisipkan</span>
            </div>
            <div className="flex flex-wrap gap-1.5 pb-1">
              {PLACEHOLDERS.map((p) => (
                <button
                  key={p.token}
                  type="button"
                  onClick={() => handleInsertPlaceholder(p.token)}
                  className="px-2 py-1 text-[11px] font-medium rounded border border-neutral-200 dark:border-neutral-700 bg-[#F8FAFC] dark:bg-[#0B0D12] text-[#0284C7] dark:text-sky-400 hover:border-[#0284C7] cursor-pointer"
                >
                  + {p.label}
                </button>
              ))}
            </div>
            <textarea
              rows={8}
              value={form.template}
              onChange={(e) => setForm({ ...form, template: e.target.value })}
              className="w-full px-3.5 py-2.5 text-xs leading-relaxed rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                Tagar Bawaan
              </label>
              <input
                type="text"
                value={form.defaultHashtags}
                onChange={(e) => setForm({ ...form, defaultHashtags: e.target.value })}
                placeholder="#BergulirCom #SulawesiTengah"
                className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                Footer Identitas Media
              </label>
              <input
                type="text"
                value={form.footerText}
                onChange={(e) => setForm({ ...form, footerText: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12] text-neutral-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.includeExcerpt}
                onChange={(e) => setForm({ ...form, includeExcerpt: e.target.checked })}
                className="accent-[#0284C7]"
              />
              <span>Sertakan Ringkasan</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.includeSource}
                onChange={(e) => setForm({ ...form, includeSource: e.target.checked })}
                className="accent-[#0284C7]"
              />
              <span>Sertakan Sumber</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.includeHashtags}
                onChange={(e) => setForm({ ...form, includeHashtags: e.target.checked })}
                className="accent-[#0284C7]"
              />
              <span>Sertakan Tagar</span>
            </label>
            <label className="inline-flex items-center gap-2 ml-auto">
              <span className="text-neutral-500">Maks ringkasan:</span>
              <select
                value={form.excerptMaxLength}
                onChange={(e) => setForm({ ...form, excerptMaxLength: Number(e.target.value) })}
                className="px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0B0D12]"
              >
                <option value={100}>100 huruf</option>
                <option value={160}>160 huruf</option>
                <option value={220}>220 huruf</option>
                <option value={300}>300 huruf</option>
              </select>
            </label>
          </div>
        </div>

        {/* Live Preview */}
        <div className="lg:col-span-5 p-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Pratinjau Pesan WhatsApp / Broadcast
            </h3>
            <button
              type="button"
              onClick={handleCopyPreview}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:border-[#0284C7] cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3 text-[#059669]" /> : <Copy className="w-3 h-3" />}
              {copied ? 'Disalin' : 'Salin Contoh'}
            </button>
          </div>

          <div className="rounded-xl p-4 bg-[#E7F8EE] dark:bg-[#11261E] border border-emerald-200 dark:border-emerald-900/60 shadow-inner">
            <div className="bg-white dark:bg-[#1B2D26] rounded-xl rounded-tl-sm p-3.5 shadow-sm text-xs leading-relaxed text-neutral-800 dark:text-neutral-100 whitespace-pre-wrap break-words">
              {previewText}
            </div>
          </div>

          <p className="text-[11px] text-neutral-500 leading-relaxed">
            Saat pembaca menekan tombol <strong>WhatsApp</strong>, <strong>Telegram</strong>, atau <strong>Salin Broadcast</strong> pada artikel, teks otomatis terbentuk rapi seperti pratinjau di atas lengkap dengan tautan berita.
          </p>
        </div>
      </div>
    </form>
  );
}
