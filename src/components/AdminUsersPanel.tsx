import { useEffect, useState } from 'react';
import {
  Activity,
  KeyRound,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import type { AdminRole, AdminUser, AuditLogEntry } from '../types';
import { api } from '../lib/api';
import { formatRelativeTime } from '../lib/format';
import { evaluatePasswordStrength } from './AdminAuthGate';

interface AdminUsersPanelProps {
  currentUser: AdminUser;
  onNotice: (msg: string) => void;
}

export const ROLE_META: Record<AdminRole, { label: string; desc: string; badgeClass: string }> = {
  super_admin: {
    label: 'Super Admin',
    desc: 'Akses penuh seluruh fitur, pengelola akun admin, log keamanan, AdSense, dan migrasi.',
    badgeClass: 'bg-[#0284C7] text-white',
  },
  editor: {
    label: 'Editor / Redaktur',
    desc: 'Kelola artikel, SEO, rubrik, poling, komentar, pesan, serta kampanye iklan.',
    badgeClass: 'bg-[#059669] text-white',
  },
  writer: {
    label: 'Jurnalis / Penulis',
    desc: 'Lihat analitik, tulis & sunting berita, serta pantau audit SEO.',
    badgeClass: 'bg-neutral-800 dark:bg-neutral-700 text-white',
  },
  ad_manager: {
    label: 'Pengelola Iklan',
    desc: 'Fokus penuh mengelola iklan mandiri, AdSense, ads.txt, dan pesanan iklan.',
    badgeClass: 'bg-amber-600 text-white',
  },
};

export function AdminUsersPanel({ currentUser, onNotice }: AdminUsersPanelProps) {
  const isSuper = currentUser.role === 'super_admin';
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(isSuper);

  // Add new admin form
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('editor');
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);

  // Change own password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  // Reset another admin password
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
  const [resetPw, setResetPw] = useState('');

  const [error, setError] = useState('');

  const loadSuperData = async () => {
    if (!isSuper) return;
    setLoading(true);
    try {
      const [u, l] = await Promise.all([api.getAdminUsers(), api.getAuditLogs()]);
      setUsers(u);
      setLogs(l);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar admin.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuperData().catch(() => undefined);
  }, [isSuper]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      await api.createAdminUser({
        username: username.trim().toLowerCase(),
        displayName: displayName.trim(),
        email: email.trim(),
        role,
        password,
      });
      setUsername('');
      setDisplayName('');
      setEmail('');
      setRole('editor');
      setPassword('');
      onNotice('Akun admin baru berhasil ditambahkan dengan password terenkripsi.');
      await loadSuperData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat akun admin.');
    } finally {
      setCreating(false);
    }
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setChangingPw(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      onNotice('Password akun Anda berhasil diperbarui. Sesi perangkat lain otomatis dicabut.');
      await loadSuperData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah password.');
    } finally {
      setChangingPw(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setError('');
    try {
      await api.updateAdminUser(resetTarget.id, { newPassword: resetPw });
      onNotice(`Password untuk @${resetTarget.username} berhasil direset.`);
      setResetTarget(null);
      setResetPw('');
      await loadSuperData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mereset password.');
    }
  };

  const newPwStrength = evaluatePasswordStrength(password);
  const ownPwStrength = evaluatePasswordStrength(newPassword);

  return (
    <div className="space-y-6">
      {error && (
        <div className="px-4 py-3 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs font-medium text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Own account password change — available to every logged-in role */}
      <form
        onSubmit={handleChangeOwnPassword}
        className="p-5 sm:p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#111318] dark:text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
              Keamanan Akun Saya (@{currentUser.username})
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Mengganti password akan langsung mengeluarkan sesi aktif di perangkat lain.
            </p>
          </div>
          <span className={`px-2.5 py-1 rounded text-[11px] font-bold ${ROLE_META[currentUser.role].badgeClass}`}>
            {ROLE_META[currentUser.role].label}
          </span>
        </div>

        {currentUser.id === 'env-super-admin' ? (
          <p className="text-xs text-neutral-500">
            Akun ini masuk melalui kredensial environment server (`ADMIN_USERNAME` / `ADMIN_PASSWORD`). Ubah melalui pengaturan Secrets.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Password saat ini"
              className="px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
            />
            <div className="space-y-1">
              <input
                type="password"
                required
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Password baru (min 10 karakter)"
                className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
              {newPassword && (
                <p className="text-[10px] text-neutral-500">
                  Kekuatan: <strong className="text-[#111318] dark:text-white">{ownPwStrength.label}</strong>
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={changingPw}
              className="px-4 py-2 rounded-md bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {changingPw ? 'Menyimpan…' : 'Perbarui Password'}
            </button>
          </div>
        )}
      </form>

      {isSuper && (
        <>
          {/* Add new admin account */}
          <form
            onSubmit={handleCreateUser}
            className="p-5 sm:p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] space-y-4"
          >
            <div>
              <h2 className="text-lg font-bold text-[#111318] dark:text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#0284C7] dark:text-sky-400" />
                Tambah Akun Admin Multi-Akses
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Buat akun terpisah untuk Editor, Jurnalis, atau Pengelola Iklan dengan hak akses sesuai tugas.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username (cth: editor_sulteng)"
                className="px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nama Lengkap"
                className="px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (opsional)"
                className="px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as AdminRole)}
                className="px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
              >
                {(Object.keys(ROLE_META) as AdminRole[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_META[r].label}
                  </option>
                ))}
              </select>
              <div className="space-y-1">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password kuat (min 10 karakter)"
                  className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
                {password && (
                  <p className="text-[10px] text-neutral-500">
                    Kekuatan: <strong className="text-[#111318] dark:text-white">{newPwStrength.label}</strong>
                  </p>
                )}
              </div>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 rounded-md bg-[#059669] hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {creating ? 'Membuat…' : 'Tambah Akun Admin'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-neutral-100 dark:border-neutral-800">
              {(Object.keys(ROLE_META) as AdminRole[]).map((r) => (
                <div key={r} className="p-3 rounded-lg bg-neutral-50 dark:bg-[#0E1015] text-[11px] space-y-1">
                  <p className="font-bold text-[#111318] dark:text-white">{ROLE_META[r].label}</p>
                  <p className="text-neutral-500 leading-relaxed">{ROLE_META[r].desc}</p>
                </div>
              ))}
            </div>
          </form>

          {/* Users list */}
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] overflow-hidden">
            <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#111318] dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
                Daftar Akun Pengelola ({users.length})
              </h2>
            </div>
            {loading ? (
              <p className="p-6 text-sm text-neutral-500">Memuat daftar akun…</p>
            ) : users.length === 0 ? (
              <p className="p-6 text-sm text-neutral-500">
                Belum ada akun tersimpan di database (saat ini menggunakan akun environment).
              </p>
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {users.map((u) => (
                  <div key={u.id} className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#111318] dark:text-white flex items-center gap-2">
                        <span>{u.displayName}</span>
                        <span className="text-xs font-mono text-neutral-500">@{u.username}</span>
                        {!u.active && (
                          <span className="text-[10px] font-semibold text-rose-600">Nonaktif</span>
                        )}
                      </p>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {u.email || 'Tanpa email'} · Login terakhir:{' '}
                        {u.lastLoginAt ? formatRelativeTime(u.lastLoginAt) : 'Belum pernah'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={u.role}
                        onChange={async (e) => {
                          try {
                            await api.updateAdminUser(u.id, { role: e.target.value as AdminRole });
                            onNotice(`Peran @${u.username} diperbarui.`);
                            await loadSuperData();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Gagal mengubah peran.');
                          }
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                      >
                        {(Object.keys(ROLE_META) as AdminRole[]).map((r) => (
                          <option key={r} value={r}>
                            {ROLE_META[r].label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(u);
                          setResetPw('');
                        }}
                        className="px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium hover:border-[#0284C7] cursor-pointer"
                      >
                        Reset Password
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api.updateAdminUser(u.id, { active: !u.active });
                            onNotice(`Status @${u.username} diperbarui.`);
                            await loadSuperData();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Gagal mengubah status akun.');
                          }
                        }}
                        className={`p-1.5 rounded border cursor-pointer ${
                          u.active
                            ? 'border-neutral-300 dark:border-neutral-700 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                            : 'border-emerald-500 text-[#059669] hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                        }`}
                        title={u.active ? 'Nonaktifkan akun' : 'Aktifkan akun'}
                      >
                        {u.active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                      </button>

                      {u.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Hapus akun admin @${u.username}?`)) return;
                            try {
                              await api.deleteAdminUser(u.id);
                              onNotice(`Akun @${u.username} dihapus.`);
                              await loadSuperData();
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Gagal menghapus akun.');
                            }
                          }}
                          className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          title="Hapus akun"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {resetTarget && (
            <div className="fixed inset-0 z-50 bg-neutral-950/70 backdrop-blur-sm flex items-center justify-center p-4">
              <form
                onSubmit={handleResetPassword}
                className="w-full max-w-md rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] p-6 space-y-4"
              >
                <h3 className="text-base font-bold text-[#111318] dark:text-white">
                  Reset Password @{resetTarget.username}
                </h3>
                <p className="text-xs text-neutral-500">
                  Sesi aktif akun ini akan dicabut segera setelah password diperbarui.
                </p>
                <input
                  type="password"
                  required
                  value={resetPw}
                  onChange={(e) => setResetPw(e.target.value)}
                  placeholder="Password baru kuat (min 10 karakter)"
                  className="w-full px-3 py-2 text-sm rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0E1015] text-neutral-900 dark:text-white"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="px-4 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-md bg-[#0284C7] text-white text-xs font-semibold cursor-pointer"
                  >
                    Simpan Password Baru
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Security audit log */}
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#13161C] overflow-hidden">
            <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800">
              <h2 className="text-base font-bold text-[#111318] dark:text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#059669] dark:text-emerald-400" />
                Log Aktivitas Keamanan ({logs.length})
              </h2>
            </div>
            {logs.length === 0 ? (
              <p className="p-6 text-sm text-neutral-500">Belum ada catatan aktivitas keamanan.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800">
                {logs.slice(0, 40).map((log) => (
                  <div key={log.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-[#0284C7] dark:text-sky-400">{log.action}</span>
                      <span className="mx-1.5 text-neutral-400">·</span>
                      <span className="font-semibold text-[#111318] dark:text-white">@{log.actor}</span>
                      {log.target && <span className="text-neutral-500"> → {log.target}</span>}
                      {log.detail && <p className="text-neutral-500 mt-0.5">{log.detail}</p>}
                    </div>
                    <span className="text-[11px] text-neutral-400 whitespace-nowrap">
                      {formatRelativeTime(log.createdAt)} {log.ip ? `· ${log.ip}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
