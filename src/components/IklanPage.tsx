import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  LayoutTemplate,
  Mail,
  Megaphone,
  Newspaper,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { AdSlot, BootstrapData } from '../types';
import { api } from '../lib/api';
import { formatNumber } from '../lib/format';

interface IklanPageProps {
  bootstrap: BootstrapData;
  onBack: () => void;
}

interface AdPackage {
  id: string;
  slotKey: string;
  name: string;
  size: string;
  price: string;
  description: string;
  features: string[];
  highlight?: boolean;
}

const DEFAULT_PACKAGES: AdPackage[] = [
  {
    id: 'pkg-leaderboard',
    slotKey: 'header_leaderboard',
    name: 'Leaderboard Utama (Header)',
    size: '970 × 120 px (Desktop) · 320 × 100 px (Mobile)',
    price: 'Rp 150.000 / bulan',
    description:
      'Posisi paling strategis tepat di bawah navigasi utama, tampil di seluruh halaman berita dengan visibilitas pertama.',
    features: [
      'Tampil di Beranda, Indeks & halaman artikel',
      'Laporan tayangan (impression) & klik (CTR)',
      'Dukungan materi JPG/PNG/WebP & tautan langsung',
    ],
    highlight: true,
  },
  {
    id: 'pkg-sidebar',
    slotKey: 'sidebar_mpu',
    name: 'Sidebar Sticky MPU',
    size: '300 × 250 px',
    price: 'Rp 75.000 / bulan',
    description:
      'Menempel di kolom samping saat pembaca membaca berita sehingga durasi paparan iklan jauh lebih tinggi.',
    features: [
      'Posisi sticky mengikuti alur baca artikel',
      'Cocok untuk promo UMKM, instansi & event',
      'Pelacakan klik langsung di dashboard admin',
    ],
  },
  {
    id: 'pkg-infeed',
    slotKey: 'in_feed_banner',
    name: 'In-Feed Arus Berita',
    size: '728 × 90 px (Responsif)',
    price: 'Rp 100.000 / bulan',
    description:
      'Menyatu alami di sela daftar berita terbaru untuk menjaga kenyamanan pembaca sekaligus menarik perhatian.',
    features: [
      'Terintegrasi di tengah arus berita utama',
      'Tampilan bersih & ramah perangkat seluler',
      'Bebas ganggu alur baca berita',
    ],
  },
  {
    id: 'pkg-advertorial',
    slotKey: 'advertorial',
    name: 'Advertorial & Liputan Khusus',
    size: 'Artikel Penuh + Galeri + SEO Yoast',
    price: 'Rp 125.000 / tayang',
    description:
      'Publikasi artikel profil, program pemerintah, produk, atau kegiatan Anda yang ditulis mengikuti standar redaksi.',
    features: [
      'Tayang permanen di arsip & indeks berita',
      'Distribusi rubrik Sulawesi Tengah & nasional',
      'Optimasi judul, deskripsi SEO & Schema NewsArticle',
    ],
  },
];

export function IklanPage({ bootstrap, onBack }: IklanPageProps) {
  const [previewSlot, setPreviewSlot] = useState<string>('header_leaderboard');
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [packageName, setPackageName] = useState(DEFAULT_PACKAGES[0].name);
  const [budget, setBudget] = useState(DEFAULT_PACKAGES[0].price);
  const [startDate, setStartDate] = useState('');
  const [duration, setDuration] = useState('1 Bulan');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const slotStatusMap = useMemo(() => {
    const map = new Map<string, AdSlot>();
    for (const ad of bootstrap.ads || []) {
      map.set(ad.slot, ad);
    }
    return map;
  }, [bootstrap.ads]);

  const activePackage = DEFAULT_PACKAGES.find((p) => p.slotKey === previewSlot) || DEFAULT_PACKAGES[0];

  const handleSelectPackage = (pkg: AdPackage) => {
    setPackageName(pkg.name);
    setBudget(pkg.price);
    setPreviewSlot(pkg.slotKey);
    document.getElementById('form-pesan-iklan')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError('');
    setSubmittedRef(null);
    try {
      const saved = await api.submitAdInquiry({
        companyName,
        contactName,
        email,
        phone,
        packageName,
        budget,
        startDate,
        duration,
        notes,
      });
      setSubmittedRef(saved.id);
      setCompanyName('');
      setContactName('');
      setEmail('');
      setPhone('');
      setStartDate('');
      setNotes('');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengirim permintaan iklan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#0E1015]">
      <section className="border-b border-neutral-200 dark:border-neutral-800 bg-[#F6F7F9] dark:bg-[#13161C]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#111318] dark:hover:text-white mb-6 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Beranda</span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[#0284C7] dark:text-sky-400">
                <Megaphone className="w-4 h-4" />
                <span>Media Kit &amp; Pemasangan Iklan</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.08] text-[#111318] dark:text-white">
                Jangkau Pembaca Sulawesi Tengah &amp; Nasional Bersama Bergulir.com
              </h1>
              <p className="text-base text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-2xl">
                Promosikan program instansi pemerintah, kampanye publik, produk usaha, kegiatan daerah, hingga rilis resmi dalam ekosistem berita digital yang bersih, cepat, dan terpercaya.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => document.getElementById('form-pesan-iklan')?.scrollIntoView({ behavior: 'smooth' })}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#111318] dark:bg-white text-white dark:text-[#111318] hover:bg-[#0284C7] dark:hover:bg-sky-400 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>Pesan Ruang Iklan</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="mailto:redaksibergulircom@gmail.com?subject=Permintaan%20Media%20Kit%20Bergulir.com"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-sm font-semibold text-[#111318] dark:text-white hover:border-[#0284C7] transition-colors"
                >
                  <Mail className="w-4 h-4 text-[#0284C7]" />
                  <span>redaksibergulircom@gmail.com</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-4 grid grid-cols-2 gap-4">
              {[
                { label: 'Artikel Terbit', value: formatNumber(bootstrap.stats.publishedPosts), icon: Newspaper },
                { label: 'Total Tayangan', value: formatNumber(bootstrap.stats.totalViews), icon: BarChart3 },
                { label: 'Rubrik Aktif', value: `${bootstrap.categories.length} Rubrik`, icon: LayoutTemplate },
                { label: 'Pelanggan Email', value: formatNumber(bootstrap.stats.totalSubscribers), icon: Sparkles },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="p-4 rounded-lg bg-white dark:bg-[#171A21] border border-neutral-200 dark:border-neutral-800"
                  >
                    <Icon className="w-4 h-4 text-[#0284C7] dark:text-sky-400 mb-2" />
                    <p className="font-mono text-xl font-bold text-[#111318] dark:text-white tabular-nums">
                      {stat.value}
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{stat.label}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
          <div>
            <p className="text-xs font-bold tracking-wider uppercase text-[#0284C7] dark:text-sky-400">
              Simulasi Posisi Iklan
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#111318] dark:text-white mt-1">
              Pratinjau Penempatan di Portal
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {DEFAULT_PACKAGES.map((pkg) => (
              <button
                key={pkg.id}
                type="button"
                onClick={() => setPreviewSlot(pkg.slotKey)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer transition-colors ${
                  previewSlot === pkg.slotKey
                    ? 'bg-[#0284C7] border-[#0284C7] text-white'
                    : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-[#0284C7]'
                }`}
              >
                {pkg.name.split(' (')[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#F6F7F9] dark:bg-[#14171D] p-5 space-y-3">
            <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500 pb-2 border-b border-neutral-200 dark:border-neutral-800">
              <span>bergulir.com</span>
              <span>Simulasi Tata Letak</span>
            </div>

            <div className="h-7 rounded bg-white dark:bg-[#1C2029] border border-neutral-200 dark:border-neutral-700 flex items-center px-3 justify-between">
              <div className="h-2.5 w-20 rounded bg-[#0284C7]/60" />
              <div className="flex gap-2">
                <div className="h-2 w-8 rounded bg-neutral-300 dark:bg-neutral-600" />
                <div className="h-2 w-8 rounded bg-neutral-300 dark:bg-neutral-600" />
                <div className="h-2 w-8 rounded bg-neutral-300 dark:bg-neutral-600" />
              </div>
            </div>

            <div
              className={`rounded-md border border-dashed px-3 py-3 text-center text-xs font-semibold transition-all ${
                previewSlot === 'header_leaderboard'
                  ? 'border-[#0284C7] bg-sky-500/15 text-[#0284C7] dark:text-sky-300'
                  : 'border-neutral-300 dark:border-neutral-700 text-neutral-400'
              }`}
            >
              Slot Leaderboard Utama · 970 × 120 px
            </div>

            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-8 space-y-3">
                <div
                  className={`h-32 rounded-md border p-3 flex flex-col justify-end transition-all ${
                    previewSlot === 'advertorial'
                      ? 'border-[#059669] bg-emerald-500/15'
                      : 'border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1C2029]'
                  }`}
                >
                  <div className="h-2 w-24 rounded bg-neutral-400/50 mb-2" />
                  <div className="h-3.5 w-3/4 rounded bg-neutral-700/30 dark:bg-neutral-300/30" />
                  {previewSlot === 'advertorial' && (
                    <span className="text-[11px] font-semibold text-[#059669] dark:text-emerald-400 mt-2">
                      Advertorial / Liputan Khusus Terindeks
                    </span>
                  )}
                </div>

                <div
                  className={`rounded-md border border-dashed px-3 py-2.5 text-center text-xs font-semibold transition-all ${
                    previewSlot === 'in_feed_banner'
                      ? 'border-[#0284C7] bg-sky-500/15 text-[#0284C7] dark:text-sky-300'
                      : 'border-neutral-300 dark:border-neutral-700 text-neutral-400'
                  }`}
                >
                  Slot In-Feed Arus Berita · 728 × 90 px
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="h-14 rounded bg-white dark:bg-[#1C2029] border border-neutral-200 dark:border-neutral-700" />
                  <div className="h-14 rounded bg-white dark:bg-[#1C2029] border border-neutral-200 dark:border-neutral-700" />
                </div>
              </div>

              <div className="col-span-4 space-y-3">
                <div
                  className={`h-36 rounded-md border border-dashed p-3 flex flex-col items-center justify-center text-center text-xs font-semibold transition-all ${
                    previewSlot === 'sidebar_mpu'
                      ? 'border-[#0284C7] bg-sky-500/15 text-[#0284C7] dark:text-sky-300'
                      : 'border-neutral-300 dark:border-neutral-700 text-neutral-400'
                  }`}
                >
                  <span>Sidebar Sticky MPU</span>
                  <span className="font-mono text-[10px] mt-1">300 × 250 px</span>
                </div>
                <div className="h-20 rounded bg-white dark:bg-[#1C2029] border border-neutral-200 dark:border-neutral-700" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#171A21] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
                Spesifikasi Slot
              </span>
              <span className="text-xs font-semibold text-[#059669] dark:text-emerald-400">
                {slotStatusMap.get(activePackage.slotKey)?.active ? 'Tersedia / Aktif' : 'Tersedia'}
              </span>
            </div>
            <h3 className="text-2xl font-bold text-[#111318] dark:text-white">{activePackage.name}</h3>
            <p className="font-mono text-xs text-neutral-500 dark:text-neutral-400">{activePackage.size}</p>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {activePackage.description}
            </p>
            <p className="font-mono text-2xl font-bold text-[#111318] dark:text-white pt-1">
              {activePackage.price}
            </p>
            <ul className="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              {activePackage.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2.5 text-sm text-neutral-700 dark:text-neutral-300">
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => handleSelectPackage(activePackage)}
              className="w-full py-2.5 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Pilih Paket Ini
            </button>
          </div>
        </div>
      </section>

      <section className="bg-[#F6F7F9] dark:bg-[#13161C] border-y border-neutral-200 dark:border-neutral-800 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-1">
            <p className="text-xs font-bold tracking-wider uppercase text-[#0284C7] dark:text-sky-400">
              Rate Card Bergulir.com
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#111318] dark:text-white">
              Pilihan Paket &amp; Kerja Sama Komersial
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {DEFAULT_PACKAGES.map((pkg) => (
              <div
                key={pkg.id}
                className={`rounded-xl border bg-white dark:bg-[#171A21] flex flex-col justify-between overflow-hidden ${
                  pkg.highlight
                    ? 'border-[#0284C7] ring-1 ring-[#0284C7]/20'
                    : 'border-neutral-200 dark:border-neutral-800'
                }`}
              >
                {pkg.highlight && <div className="h-[3px] w-full bergulir-brand-rule" />}
                <div className="p-6 space-y-4 flex-1">
                  <div>
                    <p className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                      {pkg.highlight ? 'Paling Diminati' : 'Paket Reguler'}
                    </p>
                    <h3 className="text-lg font-bold text-[#111318] dark:text-white mt-1 leading-snug">
                      {pkg.name}
                    </h3>
                  </div>
                  <p className="font-mono text-xl font-bold text-[#0284C7] dark:text-sky-400">
                    {pkg.price}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">{pkg.size}</p>
                  <ul className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                    {pkg.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                        <Check className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="p-6 pt-0">
                  <button
                    type="button"
                    onClick={() => handleSelectPackage(pkg)}
                    className={`w-full py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      pkg.highlight
                        ? 'bg-[#111318] dark:bg-white text-white dark:text-[#111318] hover:bg-[#0284C7] dark:hover:bg-sky-400'
                        : 'border border-neutral-300 dark:border-neutral-700 text-[#111318] dark:text-white hover:border-[#0284C7]'
                    }`}
                  >
                    Ajukan Pemasangan
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="form-pesan-iklan" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-bold tracking-wider uppercase text-[#059669] dark:text-emerald-400">
                Formulir Resmi
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#111318] dark:text-white">
                Pesan Ruang Iklan Sekarang
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Setiap pengajuan akan langsung masuk ke panel Admin Redaksi Bergulir.com dan ditindaklanjuti oleh tim bisnis kami maksimal 1×24 jam kerja.
              </p>
            </div>

            <div className="space-y-4 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-sm">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#0284C7] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#111318] dark:text-white">Sesuai Kode Etik &amp; Pedoman Media Siber</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Materi iklan dan advertorial ditandai secara transparan untuk menjaga kredibilitas pembaca.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <BarChart3 className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#111318] dark:text-white">Pelacakan Performa Real-Time</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Tayangan, klik, dan rasio CTR tercatat langsung di server Bergulir.com.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 p-6 sm:p-8 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#F6F7F9] dark:bg-[#171A21] space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
                  Nama Instansi / Usaha *
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Contoh: Dinas Pariwisata / CV Maju"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
                  Nama Penanggung Jawab *
                </label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Nama lengkap"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
                  Email Bisnis *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@instansi.go.id"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
                  Nomor WhatsApp / Telepon
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="08xx xxxx xxxx"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
                  Paket Iklan
                </label>
                <select
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                >
                  {DEFAULT_PACKAGES.map((pkg) => (
                    <option key={pkg.id} value={pkg.name}>
                      {pkg.name}
                    </option>
                  ))}
                  <option value="Paket Custom / Bundling">Paket Custom / Bundling</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
                  Durasi Tayang
                </label>
                <select
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                >
                  <option value="1 Minggu">1 Minggu</option>
                  <option value="1 Bulan">1 Bulan</option>
                  <option value="3 Bulan">3 Bulan</option>
                  <option value="6 Bulan">6 Bulan</option>
                  <option value="1 Tahun">1 Tahun</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
                  Mulai Tayang
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
                Estimasi Anggaran
              </label>
              <input
                type="text"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="Contoh: Rp 75.000 – Rp 150.000 / bulan"
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
                Catatan Kampanye / Tautan Materi
              </label>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Jelaskan target audiens, tautan situs, atau jadwal publikasi yang diinginkan…"
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
            </div>

            {submitError && <p className="text-sm text-rose-600 dark:text-rose-400">{submitError}</p>}

            {submittedRef && (
              <div className="p-4 rounded-md bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Permintaan iklan berhasil dikirim!</p>
                  <p className="text-xs mt-0.5">
                    Nomor referensi: <span className="font-mono">{submittedRef}</span>. Tim Bergulir.com akan menghubungi Anda segera.
                  </p>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md bg-[#111318] dark:bg-white text-white dark:text-[#111318] hover:bg-[#0284C7] dark:hover:bg-sky-400 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Mengirim Pengajuan…' : 'Kirim Pengajuan Iklan'}</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
