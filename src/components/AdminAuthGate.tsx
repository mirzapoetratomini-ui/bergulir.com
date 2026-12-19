import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  UserPlus,
} from 'lucide-react';
import type { AdminUser } from '../types';
import { api, setAuthToken } from '../lib/api';

interface AdminAuthGateProps {
  needsSetup: boolean;
  mustChangeUser?: AdminUser | null;
  dark: boolean;
  onToggleDark: () => void;
  onAuthenticated: (user: AdminUser) => void;
  onLogout?: () => void;
}

export function evaluatePasswordStrength(pw: string): {
  score: number;
  label: string;
  color: string;
  rules: Array<{ ok: boolean; text: string }>;
} {
  const rules = [
    { ok: pw.length >= 10, text: 'Minimal 10 karakter' },
    { ok: /[A-Z]/.test(pw), text: 'Huruf besar (A-Z)' },
    { ok: /[a-z]/.test(pw), text: 'Huruf kecil (a-z)' },
    { ok: /[0-9]/.test(pw), text: 'Angka (0-9)' },
    { ok: /[^A-Za-z0-9]/.test(pw), text: 'Simbol (!@#$%)' },
  ];
  const score = rules.filter((r) => r.ok).length;
  const label = score <= 2 ? 'Lemah' : score === 3 ? 'Cukup' : score === 4 ? 'Kuat' : 'Sangat Kuat';
  const color = score <= 2 ? 'bg-rose-500' : score === 3 ? 'bg-amber-500' : score === 4 ? 'bg-[#0284C7]' : 'bg-[#059669]';
  return { score, label, color, rules };
}

function generateStrongPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*_-+=';
  const all = upper + lower + digits + symbols;
  const pick = (chars: string, bytes: Uint8Array, idx: number) => chars[bytes[idx] % chars.length];
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const chars = [
    pick(upper, bytes, 0),
    pick(lower, bytes, 1),
    pick(digits, bytes, 2),
    pick(symbols, bytes, 3),
    ...Array.from({ length: 12 }, (_, i) => pick(all, bytes, i + 4)),
  ];
  for (let i = chars.length - 1; i > 0; i--) {
    const rand = new Uint8Array(1);
    crypto.getRandomValues(rand);
    const j = rand[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function AdminAuthGate({
  needsSetup,
  mustChangeUser = null,
  dark,
  onToggleDark,
  onAuthenticated,
  onLogout,
}: AdminAuthGateProps) {
  const isForceChange = Boolean(mustChangeUser);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [copiedPw, setCopiedPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const strength = evaluatePasswordStrength(password);

  const handleGenerate = () => {
    const generated = generateStrongPassword();
    setPassword(generated);
    setConfirmPassword(generated);
    setShowPw(true);
    setCopiedPw(false);
  };

  const handleCopyPw = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopiedPw(true);
      setTimeout(() => setCopiedPw(false), 2000);
    } catch {
      // ignore clipboard errors in restricted iframes
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isForceChange && mustChangeUser) {
      if (password !== confirmPassword) {
        setError('Konfirmasi password baru tidak cocok.');
        return;
      }
      if (strength.score < 5) {
        setError('Lengkapi seluruh syarat keamanan password baru terlebih dahulu.');
        return;
      }
      if (password === currentPassword) {
        setError('Password baru harus berbeda dari password sementara.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await api.changePassword({ currentPassword, newPassword: password });
        onAuthenticated(res.user || { ...mustChangeUser, mustChangePassword: false });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memperbarui password.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (needsSetup) {
      const normalized = username.trim().toLowerCase();
      if (!/^[a-z0-9._-]{4,32}$/.test(normalized)) {
        setError('Username harus 4–32 karakter (huruf kecil, angka, titik, strip, atau garis bawah).');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi password tidak cocok.');
        return;
      }
      if (strength.score < 5) {
        setError('Lengkapi seluruh syarat keamanan password terlebih dahulu.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = needsSetup
        ? await api.setupFirstAdmin({
            username: username.trim().toLowerCase(),
            displayName: displayName.trim() || 'Pemimpin Redaksi',
            email: email.trim(),
            password,
          })
        : await api.login({
            username: username.trim().toLowerCase(),
            password,
          });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0E1015] flex flex-col">
      <div className="h-[3px] w-full bergulir-brand-rule" />
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/assets/aistudio/cropped-Untitled-design_20260114_220743_0000__1__3a1b2366.png"
            alt="Bergulir.com"
            className="h-8 w-auto object-contain dark:bg-white/95 dark:px-2 dark:py-0.5 dark:rounded"
          />
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 border-l border-neutral-300 dark:border-neutral-700 pl-3">
            Akses Terproteksi
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleDark}
            className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#171A21] text-neutral-700 dark:text-neutral-200 hover:border-[#0284C7] cursor-pointer"
            aria-label={dark ? 'Mode terang' : 'Mode gelap'}
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#171A21] text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:border-[#0284C7]"
          >
            <span>Buka Portal (Tab Baru)</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] shadow-sm overflow-hidden">
          <div className="h-[3px] w-full bergulir-brand-rule" />
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
            <div className="space-y-1.5 text-center">
              <div className="w-12 h-12 rounded-xl bg-sky-500/10 text-[#0284C7] dark:text-sky-400 flex items-center justify-center mx-auto mb-3">
                {isForceChange ? (
                  <KeyRound className="w-6 h-6" />
                ) : needsSetup ? (
                  <UserPlus className="w-6 h-6" />
                ) : (
                  <ShieldCheck className="w-6 h-6" />
                )}
              </div>
              <h1 className="text-xl font-bold text-[#111318] dark:text-white">
                {isForceChange
                  ? 'Ganti Password Sementara'
                  : needsSetup
                  ? 'Buat Akun Super Admin Pertama'
                  : 'Login Panel Admin Redaksi'}
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                {isForceChange
                  ? `Halo @${mustChangeUser?.username}. Demi keamanan, ganti password sementara dengan password pribadi Anda sebelum masuk ke panel admin.`
                  : needsSetup
                  ? 'Pengaturan keamanan satu kali. Password dienkripsi dengan scrypt dan halaman ini otomatis terkunci setelah akun dibuat.'
                  : 'Masukkan username dan password akun redaksi Anda. Sesi aktif dilindungi token aman di memori.'}
              </p>
            </div>

            {error && (
              <div className="px-3.5 py-2.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="space-y-3.5">
              {!isForceChange && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={needsSetup ? 'cth: superadmin' : 'cth: superadmin'}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                  {needsSetup && (
                    <p className="text-[10px] text-neutral-500">
                      4–32 karakter: huruf kecil, angka, titik, strip, atau garis bawah.
                    </p>
                  )}
                </div>
              )}

              {isForceChange && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    Password Sementara Saat Ini
                  </label>
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Masukkan password sementara"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                </div>
              )}

              {needsSetup && !isForceChange && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                      Nama Lengkap / Jabatan
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="cth: Pemimpin Redaksi"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                      Email Redaksi (opsional)
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="redaksibergulircom@gmail.com"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    {isForceChange ? 'Password Baru Pribadi' : 'Password'}
                  </label>
                  {(needsSetup || isForceChange) && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleGenerate}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Buat Otomatis
                      </button>
                      {password && (
                        <button
                          type="button"
                          onClick={handleCopyPw}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          {copiedPw ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedPw ? 'Disalin' : 'Salin'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    autoComplete={needsSetup || isForceChange ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      needsSetup || isForceChange
                        ? 'Minimal 10 karakter kombinasi kuat'
                        : 'Masukkan password Anda'
                    }
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-white cursor-pointer"
                    aria-label={showPw ? 'Sembunyikan password' : 'Lihat password'}
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {(needsSetup || isForceChange) && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                      Ulangi Password Baru
                    </label>
                    <input
                      type={showPw ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ketik ulang password yang sama"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                  </div>

                  <div className="p-3 rounded-lg bg-neutral-50 dark:bg-[#0E1015] border border-neutral-200 dark:border-neutral-800 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-neutral-500">Kekuatan Password</span>
                      <span className="text-[#111318] dark:text-white">{strength.label}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                      <div
                        className={`h-full transition-all ${strength.color}`}
                        style={{ width: `${(strength.score / 5) * 100}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1 pt-1">
                      {strength.rules.map((r) => (
                        <p
                          key={r.text}
                          className={`text-[10px] inline-flex items-center gap-1 ${
                            r.ok ? 'text-[#059669] dark:text-emerald-400' : 'text-neutral-400'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          <span>{r.text}</span>
                        </p>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold cursor-pointer disabled:opacity-60 transition-colors"
            >
              {isForceChange || needsSetup ? (
                <KeyRound className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              <span>
                {submitting
                  ? 'Memverifikasi…'
                  : isForceChange
                  ? 'Simpan Password & Masuk Panel'
                  : needsSetup
                  ? 'Aktifkan Akun Super Admin'
                  : 'Masuk ke Admin Redaksi'}
              </span>
            </button>

            {isForceChange && onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-white cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar & gunakan akun lain
              </button>
            )}

            <p className="text-[11px] text-center text-neutral-500 dark:text-neutral-400">
              Dilindungi kunci otomatis setelah 5 percobaan gagal · Enkripsi password scrypt + garam acak
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
