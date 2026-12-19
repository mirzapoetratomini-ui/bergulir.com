import { useState } from 'react';
import { Check, Crown, X } from 'lucide-react';
import { api } from '../lib/api';

interface MembershipModalProps {
  isMember: boolean;
  onActivateMember: (email: string, name: string) => void;
  onDeactivateMember: () => void;
  onClose: () => void;
}

export function MembershipModal({
  isMember,
  onActivateMember,
  onDeactivateMember,
  onClose,
}: MembershipModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [plan, setPlan] = useState<'plus' | 'free'>('plus');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      await api.subscribeNewsletter({
        email: email.trim(),
        name: name.trim() || 'Pembaca Bergulir',
        plan,
      });
      if (plan === 'plus') {
        onActivateMember(email.trim(), name.trim() || 'Anggota Bergulir Plus');
        setMessage('Keanggotaan Bergulir Plus Anda aktif. Semua laporan investigasi dan mode bebas iklan kini terbuka.');
      } else {
        setMessage('Terima kasih! Email Anda telah terdaftar untuk ringkasan berita pagi Bergulir.com.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan langganan');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bergulir Plus"
    >
      <div className="bg-white dark:bg-[#121C24] border border-slate-200 dark:border-slate-800 rounded-lg max-w-xl w-full p-6 sm:p-8 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4 mb-6">
          <div>
            <div className="flex items-center gap-2 text-[#0E7490] dark:text-cyan-400 text-xs font-semibold tracking-wider uppercase mb-1">
              <Crown className="w-4 h-4" />
              <span>Bergulir Plus</span>
            </div>
            <h2 className="font-serif text-2xl font-bold text-slate-900 dark:text-white">
              Jurnalisme Mendalam Tanpa Batas
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isMember ? (
          <div className="space-y-5">
            <div className="p-4 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Status Keanggotaan: Aktif (Bergulir Plus)
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Anda dapat membaca seluruh artikel premium, menggunakan audio berita, membuat kartu kutipan, dan menikmati tampilan tanpa iklan.
              </p>
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onDeactivateMember}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Keluar dari Mode Plus
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#1D3849] dark:bg-cyan-600 rounded-md hover:bg-[#0E7490] cursor-pointer"
              >
                Lanjutkan Membaca
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
              {[
                'Akses penuh ke seluruh artikel pilihan redaksi & laporan khusus',
                'Tampilan baca bersih tanpa gangguan slot iklan',
                'Pemutar audio berita Bahasa Indonesia & pengunduh kartu kutipan',
                'Ringkasan berita pilihan langsung ke kotak masuk setiap pagi',
              ].map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#0E7490] dark:text-cyan-400 mt-0.5 shrink-0" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => setPlan('plus')}
                className={`p-3.5 rounded-md border text-left transition-colors cursor-pointer ${
                  plan === 'plus'
                    ? 'border-[#0E7490] bg-cyan-50/50 dark:bg-cyan-950/30'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Bergulir Plus</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Uji coba akses penuh</p>
              </button>
              <button
                type="button"
                onClick={() => setPlan('free')}
                className={`p-3.5 rounded-md border text-left transition-colors cursor-pointer ${
                  plan === 'free'
                    ? 'border-[#0E7490] bg-cyan-50/50 dark:bg-cyan-950/30'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Newsletter Gratis</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Ringkasan berita harian</p>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama lengkap"
                required
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0E7490]"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Alamat email aktif"
                required
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0E7490]"
              />
            </div>

            {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
            {message && <p className="text-sm text-emerald-700 dark:text-emerald-400">{message}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-md bg-[#1D3849] hover:bg-[#0E7490] dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? 'Memproses…'
                : plan === 'plus'
                ? 'Aktifkan Akses Bergulir Plus'
                : 'Daftar Newsletter Harian'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
