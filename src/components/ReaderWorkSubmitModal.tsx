import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  ImagePlus,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ReaderWork, ReaderWorkCategory } from '../types';
import { api } from '../lib/api';

interface ReaderWorkSubmitModalProps {
  initialCategory?: ReaderWorkCategory;
  onClose: () => void;
  onPublished: (work: ReaderWork) => void;
}

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_RAW_BYTES = 12 * 1024 * 1024;
const MAX_FINAL_BYTES = 4 * 1024 * 1024;

function estimateDataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  if (comma === -1) return 0;
  const b64 = dataUrl.slice(comma + 1);
  return Math.floor((b64.length * 3) / 4);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca berkas foto.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas foto.'));
    reader.readAsDataURL(file);
  });
}

function compressImageIfNeeded(file: File): Promise<{ dataUrl: string; sizeBytes: number }> {
  return readFileAsDataUrl(file).then(async (rawUrl) => {
    if (file.type === 'image/gif' && file.size <= MAX_FINAL_BYTES) {
      return { dataUrl: rawUrl, sizeBytes: file.size };
    }
    if (file.size <= 700 * 1024 && (file.type === 'image/jpeg' || file.type === 'image/webp')) {
      return { dataUrl: rawUrl, sizeBytes: file.size };
    }

    return new Promise<{ dataUrl: string; sizeBytes: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1440;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (!width || !height) {
          reject(new Error('Dimensi foto tidak valid.'));
          return;
        }
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: rawUrl, sizeBytes: file.size });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const targetMime = file.type === 'image/png' ? 'image/jpeg' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
        let outUrl = canvas.toDataURL(targetMime, 0.84);
        let bytes = estimateDataUrlBytes(outUrl);
        if (bytes > MAX_FINAL_BYTES) {
          outUrl = canvas.toDataURL('image/jpeg', 0.72);
          bytes = estimateDataUrlBytes(outUrl);
        }
        if (bytes > MAX_FINAL_BYTES) {
          reject(new Error('Ukuran foto masih terlalu besar setelah dikompresi (maks. 4 MB).'));
          return;
        }
        resolve({ dataUrl: outUrl, sizeBytes: bytes });
      };
      img.onerror = () => reject(new Error('Berkas tidak dapat dimuat sebagai foto.'));
      img.src = rawUrl;
    });
  });
}

export function ReaderWorkSubmitModal({
  initialCategory = 'Puisi',
  onClose,
  onPublished,
}: ReaderWorkSubmitModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<ReaderWorkCategory>(initialCategory);
  const [formAuthor, setFormAuthor] = useState('');
  const [formCity, setFormCity] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formBio, setFormBio] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formAccepted, setFormAccepted] = useState(false);

  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageName, setImageName] = useState('');
  const [imageSizeBytes, setImageSizeBytes] = useState(0);
  const [imageBusy, setImageBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [imageError, setImageError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const contentWordCount = useMemo(
    () => formContent.trim().split(/\s+/).filter(Boolean).length,
    [formContent]
  );

  const handleSelectedFile = async (file?: File | null) => {
    setImageError('');
    if (!file) return;
    if (!ACCEPTED_TYPES.has(file.type)) {
      setImageError('Format foto harus JPG, PNG, WebP, atau GIF.');
      return;
    }
    if (file.size > MAX_RAW_BYTES) {
      setImageError('Ukuran berkas foto terlalu besar. Pilih foto di bawah 12 MB.');
      return;
    }
    setImageBusy(true);
    try {
      const processed = await compressImageIfNeeded(file);
      setImageDataUrl(processed.dataUrl);
      setImageName(file.name);
      setImageSizeBytes(processed.sizeBytes);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setImageBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleClearImage = () => {
    setImageDataUrl('');
    setImageName('');
    setImageSizeBytes(0);
    setImageError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!formAccepted) {
      setSubmitError('Harap centang pernyataan tanggung jawab penuh sebelum mengirimkan karya.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.submitReaderWork({
        title: formTitle.trim(),
        category: formCategory,
        authorName: formAuthor.trim(),
        authorCity: formCity.trim(),
        authorEmail: formEmail.trim(),
        authorBio: formBio.trim(),
        content: formContent,
        imageDataUrl: imageDataUrl || undefined,
        responsibilityAccepted: formAccepted,
      });
      onPublished(created);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengirimkan karya.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kirim-karya-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-t-3xl sm:rounded-2xl animate-sheet-up bg-white dark:bg-[#13161C] border border-neutral-200 dark:border-neutral-800 shadow-2xl mt-auto sm:my-auto max-h-[92vh] overflow-y-auto pb-[max(env(safe-area-inset-bottom,0px),12px)] sm:pb-0">
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#13161C]/95 backdrop-blur border-b border-neutral-200 dark:border-neutral-800 px-5 sm:px-6 pt-2 sm:pt-4 pb-3.5 sm:pb-4">
          <div className="sm:hidden w-10 h-1 bg-neutral-300 dark:bg-neutral-700 rounded-full mx-auto mb-3" aria-hidden="true" />
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 id="kirim-karya-title" className="text-base sm:text-lg font-bold text-[#111318] dark:text-white">
                Tulis &amp; Publish Karya
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Puisi, cerpen, esai, catatan perjalanan, lengkap dengan foto ilustrasi
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center justify-center text-neutral-600 dark:text-neutral-300 cursor-pointer shrink-0"
              aria-label="Tutup formulir"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Judul Karya <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={160}
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Contoh: Senja di Teluk Tomini"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Jenis Karya <span className="text-rose-600">*</span>
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as ReaderWorkCategory)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white cursor-pointer"
              >
                <option value="Puisi">Puisi</option>
                <option value="Cerpen">Cerpen</option>
                <option value="Esai & Opini">Esai &amp; Opini</option>
                <option value="Catatan Perjalanan">Catatan Perjalanan</option>
                <option value="Karya Lain">Karya Lain</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Nama Penulis / Nama Pena <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={formAuthor}
                onChange={(e) => setFormAuthor(e.target.value)}
                placeholder="Nama Anda"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Kota / Domisili (Opsional)
              </label>
              <input
                type="text"
                maxLength={80}
                value={formCity}
                onChange={(e) => setFormCity(e.target.value)}
                placeholder="Contoh: Ampana, Palu"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:border-[#0284C7]"
              />
            </div>
          </div>

          {/* Photo Upload Slot */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-[#0284C7] dark:text-sky-400" />
                <span>Upload Foto / Ilustrasi Karya (Opsional)</span>
              </label>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                JPG, PNG, WebP · maks. 4 MB
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => {
                const file = e.target.files?.[0];
                handleSelectedFile(file).catch(() => undefined);
              }}
              className="sr-only"
              id="reader-work-photo-input"
            />

            {imageDataUrl ? (
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-[#F6F7F9] dark:bg-[#0E1015] overflow-hidden">
                <div className="relative aspect-[16/9] w-full bg-neutral-100 dark:bg-neutral-900">
                  <img
                    src={imageDataUrl}
                    alt="Pratinjau foto karya"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 dark:border-neutral-800">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 truncate">
                      {imageName || 'Foto karya terpilih'}
                    </p>
                    <p className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                      {formatFileSize(imageSizeBytes)} · siap ditayangkan
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#171A21] text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:border-[#0284C7] cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Ganti
                    </button>
                    <button
                      type="button"
                      onClick={handleClearImage}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:opacity-85 cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const file = e.dataTransfer.files?.[0];
                  handleSelectedFile(file).catch(() => undefined);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors cursor-pointer ${
                  dragActive
                    ? 'border-[#0284C7] bg-sky-50/70 dark:bg-sky-950/30'
                    : 'border-neutral-300 dark:border-neutral-700 bg-[#F6F7F9]/60 dark:bg-[#0E1015]/60 hover:border-[#0284C7]/70'
                }`}
              >
                <div className="mx-auto w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950/70 text-[#0284C7] dark:text-sky-400 flex items-center justify-center mb-2">
                  <ImagePlus className="w-5 h-5" />
                </div>
                <p className="text-xs sm:text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                  {imageBusy ? 'Memproses foto…' : 'Ketuk untuk unggah foto atau tarik berkas ke sini'}
                </p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Foto otomatis dioptimalkan agar tampil tajam di beranda dan layar ponsel
                </p>
              </div>
            )}

            {imageError && (
              <p className="text-xs text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{imageError}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Email Penulis (Opsional, tidak dipublikasikan)
              </label>
              <input
                type="email"
                maxLength={120}
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="email@contoh.com"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:border-[#0284C7]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Profil Singkat (Opsional)
              </label>
              <input
                type="text"
                maxLength={240}
                value={formBio}
                onChange={(e) => setFormBio(e.target.value)}
                placeholder="Contoh: Mahasiswa & penikmat sastra"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:border-[#0284C7]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Isi Naskah Karya <span className="text-rose-600">*</span>
              </label>
              <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 tabular-nums">
                {contentWordCount} kata · {formContent.length}/25.000 karakter
              </span>
            </div>
            <textarea
              required
              minLength={20}
              maxLength={25000}
              rows={formCategory === 'Puisi' ? 9 : 11}
              value={formContent}
              onChange={(e) => setFormContent(e.target.value)}
              placeholder={
                formCategory === 'Puisi'
                  ? 'Tuliskan bait demi bait puisi Anda di sini.\nBaris baru dan jarak antar bait akan dipertahankan apa adanya…'
                  : 'Tuliskan atau tempelkan naskah lengkap Anda di sini…'
              }
              className={`w-full px-3.5 py-3 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white leading-relaxed focus:outline-none focus:border-[#0284C7] ${
                formCategory === 'Puisi' ? 'font-serif' : ''
              }`}
            />
          </div>

          {/* Mandatory Responsibility Confirmation */}
          <label className="flex items-start gap-3 p-4 rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50/80 dark:bg-amber-950/30 cursor-pointer">
            <input
              type="checkbox"
              checked={formAccepted}
              onChange={(e) => setFormAccepted(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#0284C7] shrink-0"
            />
            <span className="text-xs text-amber-950 dark:text-amber-100 leading-relaxed">
              Saya menyatakan bahwa karya dan foto ini merupakan kiriman pribadi yang <strong>tidak berkaitan dengan redaksi Bergulir.com</strong>, bebas dari ujaran kebencian, SARA, fitnah, maupun plagiarisme, serta <strong>seluruh tanggung jawab atas isi karya dan foto sepenuhnya milik saya sebagai penulis</strong>.
            </span>
          </label>

          {submitError && (
            <p className="text-xs sm:text-sm text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{submitError}</span>
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || imageBusy || !formAccepted}
              className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#111318] dark:bg-sky-500 hover:bg-[#0284C7] dark:hover:bg-sky-400 text-white dark:text-[#0E1015] text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Mengirim…' : 'Kirim & Tayangkan Karya'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
