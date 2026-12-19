import { useEffect, useState } from 'react';
import { ExternalLink, Save, CheckCircle2, Code2, Sparkles } from 'lucide-react';
import type { AdNetworkSettings } from '../types';
import { api } from '../lib/api';

interface AdNetworkSettingsCardProps {
  onSaved: (message: string) => void;
}

const DEFAULT_SETTINGS: AdNetworkSettings = {
  adsenseEnabled: false,
  adsensePublisherId: '',
  autoAdsEnabled: true,
  hideForMembers: true,
  showPlaceholders: false,
  headerScript: '',
  adsTxt: '',
};

export function AdNetworkSettingsCard({ onSaved }: AdNetworkSettingsCardProps) {
  const [settings, setSettings] = useState<AdNetworkSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getAdSettings()
      .then((res) => setSettings(res))
      .catch(() => setError('Gagal memuat pengaturan jaringan iklan.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const saved = await api.updateAdSettings(settings);
      setSettings(saved);
      onSaved('Pengaturan AdSense, jaringan iklan, dan ads.txt berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan iklan.');
    } finally {
      setSaving(false);
    }
  };

  const fillAdsenseAdsTxt = () => {
    const clean = settings.adsensePublisherId.trim();
    if (!/^ca-pub-\d{10,20}$/.test(clean)) {
      setError('Isi Publisher ID yang valid terlebih dahulu (contoh: ca-pub-1234567890123456).');
      return;
    }
    const pubNumeric = clean.replace(/^ca-/, '');
    const line = `google.com, ${pubNumeric}, DIRECT, f08c47fec0942fa0`;
    setError('');
    setSettings((prev) => {
      if (prev.adsTxt.includes(pubNumeric)) return prev;
      const prefix = prev.adsTxt.trim() ? `${prev.adsTxt.trim()}\n` : '';
      return { ...prev, adsTxt: `${prefix}${line}` };
    });
  };

  if (loading) {
    return (
      <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] animate-pulse space-y-3">
        <div className="h-5 w-56 bg-neutral-200 dark:bg-neutral-800 rounded" />
        <div className="h-10 w-full bg-neutral-200 dark:bg-neutral-800 rounded" />
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="p-5 sm:p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#111318] dark:text-white flex items-center gap-2">
            <Code2 className="w-5 h-5 text-[#0284C7] dark:text-sky-400" />
            Pengaturan Google AdSense &amp; Jaringan Iklan
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Hubungkan AdSense, atur file verifikasi ads.txt otomatis, dan aktifkan pratinjau lokasi slot iklan.
          </p>
        </div>
        <a
          href="/ads.txt"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:border-[#0284C7] whitespace-nowrap"
        >
          <span>Buka /ads.txt</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300 font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
            Publisher ID Google AdSense
          </label>
          <input
            type="text"
            value={settings.adsensePublisherId}
            onChange={(e) => setSettings((p) => ({ ...p, adsensePublisherId: e.target.value.trim() }))}
            placeholder="ca-pub-1234567890123456"
            className="w-full px-3 py-2 text-sm font-mono rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
          />
          <p className="text-[11px] text-neutral-500">
            Skrip resmi AdSense hanya dimuat jika toggle aktif &amp; format Publisher ID valid.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 content-start pt-1">
          <label className="flex items-start gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={settings.adsenseEnabled}
              onChange={(e) => setSettings((p) => ({ ...p, adsenseEnabled: e.target.checked }))}
              className="mt-0.5 accent-[#0284C7]"
            />
            <span>
              <span className="font-semibold text-[#111318] dark:text-white block leading-tight">
                Aktifkan Skrip Google AdSense Global
              </span>
              <span className="text-[11px] text-neutral-500">
                Muat otomatis pustaka resmi AdSense di seluruh halaman publik.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoAdsEnabled}
              onChange={(e) => setSettings((p) => ({ ...p, autoAdsEnabled: e.target.checked }))}
              className="mt-0.5 accent-[#0284C7]"
            />
            <span className="text-xs text-neutral-700 dark:text-neutral-300">
              Izinkan Auto Ads Google (penempatan otomatis tambahan)
            </span>
          </label>

          <label className="flex items-start gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={settings.hideForMembers}
              onChange={(e) => setSettings((p) => ({ ...p, hideForMembers: e.target.checked }))}
              className="mt-0.5 accent-[#0284C7]"
            />
            <span className="text-xs text-neutral-700 dark:text-neutral-300">
              Sembunyikan semua iklan untuk anggota Bergulir Plus
            </span>
          </label>

          <label className="flex items-start gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showPlaceholders}
              onChange={(e) => setSettings((p) => ({ ...p, showPlaceholders: e.target.checked }))}
              className="mt-0.5 accent-[#059669]"
            />
            <span className="text-xs text-neutral-700 dark:text-neutral-300">
              Tampilkan kotak pratinjau slot kosong di portal (mode penataan)
            </span>
          </label>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
            Isi File <code className="font-mono">/ads.txt</code> (AdSense, Adsterra, MGID, dll.)
          </label>
          <button
            type="button"
            onClick={fillAdsenseAdsTxt}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            Isi Otomatis dari Publisher ID
          </button>
        </div>
        <textarea
          rows={4}
          value={settings.adsTxt}
          onChange={(e) => setSettings((p) => ({ ...p, adsTxt: e.target.value }))}
          placeholder="google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0"
          className="w-full px-3 py-2 text-xs font-mono rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
        <p className="inline-flex items-center gap-1.5 text-[11px] text-[#059669] dark:text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Kode iklan jaringan pihak ketiga dijalankan terisolasi dalam iframe sandbox yang aman.
        </p>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Menyimpan…' : 'Simpan Pengaturan Iklan'}
        </button>
      </div>
    </form>
  );
}
