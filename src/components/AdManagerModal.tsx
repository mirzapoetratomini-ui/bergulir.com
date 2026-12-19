import { useRef, useState } from 'react';
import { Code2, Image as ImageIcon, LayoutTemplate, Upload, X } from 'lucide-react';
import type { AdSlot, AdType } from '../types';
import { AD_SLOT_DEFINITIONS, getSlotDefinition } from './AdPlacement';

export interface AdFormDraft {
  id?: string;
  name: string;
  slot: string;
  active: boolean;
  adType: AdType;
  networkName: string;
  adClient: string;
  adSlotId: string;
  adFormat: 'auto' | 'fluid' | 'rectangle' | 'horizontal' | 'vertical';
  customCode: string;
  title: string;
  subtitle: string;
  ctaText: string;
  targetUrl: string;
  imageUrl: string;
  sizeLabel: string;
  priceLabel: string;
  sponsorName: string;
  expiresAt: string;
}

interface AdManagerModalProps {
  draft: AdFormDraft;
  saving: boolean;
  onChange: (next: AdFormDraft) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

const NETWORK_PRESETS = ['Adsterra', 'MGID', 'PropellerAds', 'Taboola', 'Ezoic', 'Lainnya'];

export function createEmptyAdDraft(adType: AdType = 'direct', slot = 'header_leaderboard'): AdFormDraft {
  const def = getSlotDefinition(slot);
  return {
    name: '',
    slot,
    active: true,
    adType,
    networkName: adType === 'adsense' ? 'Google AdSense' : adType === 'network' ? 'Adsterra' : 'Iklan Mandiri',
    adClient: '',
    adSlotId: '',
    adFormat: 'auto',
    customCode: '',
    title: adType === 'adsense' ? `AdSense · ${def.label}` : '',
    subtitle: '',
    ctaText: 'Selengkapnya',
    targetUrl: 'https://',
    imageUrl: '',
    sizeLabel: def.recommendedSize,
    priceLabel: adType === 'direct' ? 'Rp 2.500.000 / bulan' : 'CPC / CPM',
    sponsorName: '',
    expiresAt: '',
  };
}

export function adToFormDraft(ad: AdSlot): AdFormDraft {
  return {
    id: ad.id,
    name: ad.name,
    slot: ad.slot,
    active: ad.active,
    adType: ad.adType || 'direct',
    networkName: ad.networkName || 'Iklan Mandiri',
    adClient: ad.adClient || '',
    adSlotId: ad.adSlotId || '',
    adFormat: ad.adFormat || 'auto',
    customCode: ad.customCode || '',
    title: ad.title,
    subtitle: ad.subtitle,
    ctaText: ad.ctaText,
    targetUrl: ad.targetUrl,
    imageUrl: ad.imageUrl || '',
    sizeLabel: ad.sizeLabel || getSlotDefinition(ad.slot).recommendedSize,
    priceLabel: ad.priceLabel || '',
    sponsorName: ad.sponsorName || '',
    expiresAt: ad.expiresAt || '',
  };
}

export function AdManagerModal({ draft, saving, onChange, onSubmit, onClose }: AdManagerModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState('');

  const slotDef = getSlotDefinition(draft.slot);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      setUploadError('Format file harus PNG, JPG, WebP, atau GIF.');
      return;
    }
    if (file.size > 1.8 * 1024 * 1024) {
      setUploadError('Ukuran gambar maksimal 1,8 MB agar situs tetap cepat.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange({ ...draft, imageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Form Slot Iklan"
    >
      <form
        onSubmit={onSubmit}
        className="bg-white dark:bg-[#13161C] border border-neutral-200 dark:border-neutral-800 rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
          <div>
            <h2 className="text-xl font-bold text-[#111318] dark:text-white">
              {draft.id ? 'Sunting Iklan' : 'Tambah Iklan Baru'}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Pilih iklan mandiri yang diisi sendiri, unit Google AdSense, atau kode jaringan iklan lain.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            aria-label="Tutup form iklan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'direct' as const, label: 'Iklan Mandiri', sub: 'Isi sendiri + gambar', icon: ImageIcon },
            { id: 'adsense' as const, label: 'Google AdSense', sub: 'Publisher & Slot ID', icon: LayoutTemplate },
            { id: 'network' as const, label: 'Jaringan Lain', sub: 'Adsterra / MGID / HTML', icon: Code2 },
          ].map((mode) => {
            const Icon = mode.icon;
            const active = draft.adType === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() =>
                  onChange({
                    ...draft,
                    adType: mode.id,
                    networkName:
                      mode.id === 'adsense'
                        ? 'Google AdSense'
                        : mode.id === 'network'
                        ? draft.networkName && draft.networkName !== 'Google AdSense' && draft.networkName !== 'Iklan Mandiri'
                          ? draft.networkName
                          : 'Adsterra'
                        : 'Iklan Mandiri',
                  })
                }
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#0284C7] bg-sky-500/10 text-[#0284C7] dark:text-sky-300'
                    : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                <Icon className="w-4 h-4 mb-1.5" />
                <p className="text-xs font-bold leading-tight">{mode.label}</p>
                <p className="text-[10px] text-neutral-500 mt-0.5">{mode.sub}</p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Nama Kampanye / Slot
            </label>
            <input
              type="text"
              required
              value={draft.name}
              onChange={(e) => onChange({ ...draft, name: e.target.value })}
              placeholder={draft.adType === 'adsense' ? 'cth: AdSense Tengah Artikel' : 'cth: Promo UMKM Ampana'}
              className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Lokasi Penempatan
            </label>
            <select
              value={draft.slot}
              onChange={(e) => {
                const nextSlot = e.target.value;
                const nextDef = getSlotDefinition(nextSlot);
                onChange({ ...draft, slot: nextSlot, sizeLabel: nextDef.recommendedSize });
              }}
              className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
            >
              {AD_SLOT_DEFINITIONS.map((def) => (
                <option key={def.slot} value={def.slot}>
                  {def.label} — {def.location}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-neutral-500">
              Ukuran ideal: {slotDef.recommendedSize}
            </p>
          </div>
        </div>

        {draft.adType === 'direct' && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Judul Iklan
                </label>
                <input
                  type="text"
                  required
                  value={draft.title}
                  onChange={(e) => onChange({ ...draft, title: e.target.value })}
                  placeholder="Headline promosi Anda"
                  className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Nama Sponsor / Pengiklan
                </label>
                <input
                  type="text"
                  value={draft.sponsorName}
                  onChange={(e) => onChange({ ...draft, sponsorName: e.target.value })}
                  placeholder="cth: Hotel Lawaka / Pemkab"
                  className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Deskripsi Singkat
              </label>
              <textarea
                rows={2}
                value={draft.subtitle}
                onChange={(e) => onChange({ ...draft, subtitle: e.target.value })}
                placeholder="Pesan promo singkat yang tampil di bawah judul"
                className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={draft.ctaText}
                onChange={(e) => onChange({ ...draft, ctaText: e.target.value })}
                placeholder="Teks tombol (cth: Kunjungi)"
                className="px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
              <input
                type="text"
                value={draft.priceLabel}
                onChange={(e) => onChange({ ...draft, priceLabel: e.target.value })}
                placeholder="Tarif / catatan"
                className="px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
              <input
                type="date"
                value={draft.expiresAt}
                onChange={(e) => onChange({ ...draft, expiresAt: e.target.value })}
                className="px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                title="Tanggal berakhir (opsional)"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Link Tujuan Saat Diklik
              </label>
              <input
                type="text"
                value={draft.targetUrl}
                onChange={(e) => onChange({ ...draft, targetUrl: e.target.value })}
                placeholder="https://... atau #iklan / #redaksi / #membership"
                className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Gambar Banner (Upload Sendiri atau Paste URL)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#0284C7] text-[#0284C7] dark:text-sky-400 text-xs font-semibold hover:bg-sky-50 dark:hover:bg-sky-950/30 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Unggah Banner
                  </button>
                  {draft.imageUrl && (
                    <button
                      type="button"
                      onClick={() => onChange({ ...draft, imageUrl: '' })}
                      className="text-xs text-rose-600 hover:underline cursor-pointer"
                    >
                      Hapus Gambar
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={draft.imageUrl.startsWith('data:') ? '' : draft.imageUrl}
                onChange={(e) => onChange({ ...draft, imageUrl: e.target.value })}
                placeholder={
                  draft.imageUrl.startsWith('data:')
                    ? 'Gambar berhasil diunggah dari perangkat (lihat pratinjau di bawah)'
                    : 'https://contoh.com/banner.jpg (opsional)'
                }
                className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
              {uploadError && <p className="text-xs text-rose-600">{uploadError}</p>}
            </div>

            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#F6F7F9] dark:bg-[#171A21] overflow-hidden">
              <div className="h-[3px] w-full bergulir-brand-rule" />
              <div className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {draft.imageUrl && (
                    <img
                      src={draft.imageUrl}
                      alt="Pratinjau iklan"
                      className="h-12 w-24 object-cover rounded border border-neutral-200 dark:border-neutral-700 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                      Pratinjau · {draft.sponsorName || 'Sponsor'}
                    </p>
                    <p className="text-sm font-bold text-[#111318] dark:text-white truncate">
                      {draft.title || 'Judul iklan akan tampil di sini'}
                    </p>
                    {draft.subtitle && (
                      <p className="text-xs text-neutral-500 truncate">{draft.subtitle}</p>
                    )}
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-md bg-[#0284C7] text-white text-xs font-semibold shrink-0">
                  {draft.ctaText || 'Selengkapnya'}
                </span>
              </div>
            </div>
          </div>
        )}

        {draft.adType === 'adsense' && (
          <div className="space-y-3.5 p-4 rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50/40 dark:bg-sky-950/20">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Publisher ID (opsional jika global diisi)
                </label>
                <input
                  type="text"
                  value={draft.adClient}
                  onChange={(e) => onChange({ ...draft, adClient: e.target.value.trim() })}
                  placeholder="ca-pub-1234567890123456"
                  className="w-full px-3 py-2 text-sm font-mono rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Ad Slot ID (angka dari dashboard AdSense)
                </label>
                <input
                  type="text"
                  value={draft.adSlotId}
                  onChange={(e) => onChange({ ...draft, adSlotId: e.target.value.trim() })}
                  placeholder="1234567890"
                  className="w-full px-3 py-2 text-sm font-mono rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Format Unit AdSense
                </label>
                <select
                  value={draft.adFormat}
                  onChange={(e) =>
                    onChange({
                      ...draft,
                      adFormat: e.target.value as AdFormDraft['adFormat'],
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                >
                  <option value="auto">Auto (Responsif Penuh)</option>
                  <option value="fluid">In-Article Fluid</option>
                  <option value="horizontal">Horizontal Banner</option>
                  <option value="rectangle">Rectangle (Kotak)</option>
                  <option value="vertical">Vertical Sidebar</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Label Internal
                </label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => onChange({ ...draft, title: e.target.value })}
                  placeholder="Unit AdSense Header"
                  className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        )}

        {draft.adType === 'network' && (
          <div className="space-y-3.5 p-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Nama Jaringan Iklan
                </label>
                <select
                  value={NETWORK_PRESETS.includes(draft.networkName) ? draft.networkName : 'Lainnya'}
                  onChange={(e) => onChange({ ...draft, networkName: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                >
                  {NETWORK_PRESETS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Label Unit Iklan
                </label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => onChange({ ...draft, title: e.target.value })}
                  placeholder="cth: Adsterra Native Banner"
                  className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Kode Embed HTML / Script dari Jaringan Iklan
              </label>
              <textarea
                rows={6}
                value={draft.customCode}
                onChange={(e) => onChange({ ...draft, customCode: e.target.value })}
                placeholder={'<script type="text/javascript">...</script>\n<!-- atau tag <iframe> / <a><img></a> dari Adsterra, MGID, Taboola, dll. -->'}
                className="w-full px-3 py-2 text-xs font-mono rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
              <p className="text-[11px] text-[#059669] dark:text-emerald-400">
                Kode akan dirender otomatis di dalam iframe sandbox terisolasi sehingga tidak mengganggu tampilan portal berita.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-200 dark:border-neutral-800">
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(e) => onChange({ ...draft, active: e.target.checked })}
              className="accent-[#059669]"
            />
            <span className="font-medium">Aktifkan penempatan ini sekarang</span>
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-md border border-neutral-300 dark:border-neutral-700 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Menyimpan…' : 'Simpan Iklan'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
