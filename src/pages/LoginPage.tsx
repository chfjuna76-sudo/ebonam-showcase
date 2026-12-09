import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isDemoMode } from '../lib/supabase';

interface LocationState {
  from?: string;
}

export default function LoginPage() {
  const { signIn, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as LocationState | null)?.from;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [role, setRole] = useState<'siswa' | 'penguji'>('siswa');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const account = await signIn(username, password, remember);
      const destination =
        from ?? (account.role === 'admin' ? '/admin' : '/dashboard');
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillCredential(user: string, pass: string, kind: 'siswa' | 'penguji') {
    setRole(kind);
    setUsername(user);
    setPassword(pass);
    setError(null);
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col px-6 py-10 lg:px-12">
      <div className="mb-6 flex items-center justify-between border-b border-border-archive pb-5">
        <Link
          to="/"
          className="group inline-flex items-center gap-2 font-mono-tabular text-[11px] text-charcoal-muted transition-colors hover:text-primary"
        >
          <span className="material-symbols-outlined text-[15px] transition-transform group-hover:-translate-x-0.5">
            arrow_back
          </span>
          <span>Kembali ke Katalog Publik</span>
        </Link>
        <span className="hidden font-mono-tabular text-[11px] uppercase tracking-widest text-charcoal-muted sm:inline">
          11 RPL · SMKN 6 JAKARTA
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
        {/* Marginalia */}
        <aside className="order-2 flex flex-col gap-4 lg:order-1 lg:col-span-4">
          <div className="rounded-xl bg-surface-container-low p-6">
            <h2 className="mb-2 font-serif-editorial text-lg font-semibold text-primary">
              Catatan Kuratorial &amp; Integritas Data
            </h2>
            <p className="mb-4 text-sm leading-relaxed text-on-surface-variant">
              Seluruh artefak dan karya siswa kelas 11 RPL tersimpan rapi untuk sesi
              evaluasi tesis.
            </p>
            <div className="flex items-center justify-between border-t border-border-archive py-2 font-mono-tabular text-[11px]">
              <span className="uppercase tracking-wider text-outline">Kohort Tercatat</span>
              <span className="font-semibold text-on-surface">36 KANDIDAT</span>
            </div>
            <div className="flex items-center justify-between border-t border-border-archive py-2 font-mono-tabular text-[11px]">
              <span className="uppercase tracking-wider text-outline">Autentikasi</span>
              <span className="font-semibold text-on-surface">
                {isDemoMode ? 'MODE DEMO' : 'SUPABASE RPC'}
              </span>
            </div>
          </div>

          {isDemoMode && (
            <div className="rounded-xl bg-surface-container-lowest p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-outline">
                  Akses Cepat Pengujian
                </span>
                <span className="material-symbols-outlined text-[16px] text-outline">
                  touch_app
                </span>
              </div>
              <p className="mb-3 text-[12.5px] leading-relaxed text-on-surface-variant">
                Ketuk kredensial percontohan untuk mengisi formulir otomatis saat sesi
                tinjauan:
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => fillCredential('01-muhammad', 'siswa11rpl', 'siswa')}
                  className="group flex w-full items-center justify-between rounded bg-surface-container-low p-2.5 text-left transition-colors hover:bg-surface-container"
                >
                  <div>
                    <div className="font-mono-tabular text-[11px] font-medium text-primary">
                      SISWA: 01-muhammad
                    </div>
                    <div className="text-[11px] text-outline">Perancang Game Edukasi</div>
                  </div>
                  <span className="material-symbols-outlined text-[18px] text-outline group-hover:text-primary">
                    chevron_right
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => fillCredential('bu-nana', 'dewanpenguji2025', 'penguji')}
                  className="group flex w-full items-center justify-between rounded bg-surface-container-low p-2.5 text-left transition-colors hover:bg-surface-container"
                >
                  <div>
                    <div className="font-mono-tabular text-[11px] font-medium text-secondary">
                      ADMIN: bu-nana
                    </div>
                    <div className="text-[11px] text-outline">Guru Pembimbing / Penguji</div>
                  </div>
                  <span className="material-symbols-outlined text-[18px] text-outline group-hover:text-secondary">
                    chevron_right
                  </span>
                </button>
              </div>
            </div>
          )}
        </aside>

        {/* Form card */}
        <div className="order-1 lg:order-2 lg:col-span-8">
          <div className="rounded-xl bg-surface-container-lowest p-6 shadow-sm sm:p-10">
            <div className="mb-7">
              <h1 className="font-serif-editorial text-3xl font-normal leading-tight tracking-tight text-primary sm:text-[38px]">
                Akses Siswa &amp; Dewan Penguji
              </h1>
              <p className="mt-2 max-w-2xl text-base leading-relaxed text-on-surface-variant">
                Masukkan username dan kata sandi yang telah dialokasikan oleh laboratorium
                untuk mengelola portofolio atau memantau evaluasi karya.
              </p>
            </div>

            <div className="mb-7 grid grid-cols-2 gap-1 rounded-lg bg-surface-container p-1">
              <button
                type="button"
                onClick={() => setRole('siswa')}
                className={`flex items-center justify-center gap-1.5 rounded py-2 font-mono-tabular text-[10.5px] uppercase tracking-wide transition-all ${
                  role === 'siswa'
                    ? 'bg-surface-container-lowest font-semibold text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">school</span>
                Siswa 11 RPL
              </button>
              <button
                type="button"
                onClick={() => setRole('penguji')}
                className={`flex items-center justify-center gap-1.5 rounded py-2 font-mono-tabular text-[10.5px] uppercase tracking-wide transition-all ${
                  role === 'penguji'
                    ? 'bg-surface-container-lowest font-semibold text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">verified_user</span>
                Dewan Penguji
              </button>
            </div>

            <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <label
                    htmlFor="username"
                    className="font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-primary"
                  >
                    Username
                  </label>
                  <span className="text-[11px] text-outline">
                    {role === 'siswa' ? 'Contoh: 01-muhammad' : 'Contoh: bu-nana'}
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    autoComplete="username"
                    placeholder={
                      role === 'siswa'
                        ? 'Masukkan username siswa...'
                        : 'Masukkan ID dewan penguji...'
                    }
                    className="w-full rounded-lg bg-surface-bright px-3.5 py-3 text-sm text-on-surface transition-all placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <span className="material-symbols-outlined pointer-events-none absolute right-3 top-3 text-[20px] text-outline">
                    badge
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <label
                    htmlFor="password"
                    className="font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-primary"
                  >
                    Kata Sandi
                  </label>
                  <a href="#help" className="text-[11px] text-secondary hover:underline">
                    Bantuan Kredensial?
                  </a>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi autentikasi..."
                    className="w-full rounded-lg bg-surface-bright px-3.5 py-3 pr-11 text-sm text-on-surface transition-all placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <button
                    type="button"
                    aria-label="Tampilkan atau sembunyikan sandi"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-2.5 p-1 text-outline transition-colors hover:text-primary"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex cursor-pointer select-none items-center gap-2">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-4 w-4 rounded border-border-archive accent-primary"
                  />
                  <span className="text-[12.5px] text-on-surface-variant">
                    Simpan sesi pada perangkat sidang ini
                  </span>
                </label>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-error/20 bg-error-container px-3 py-2.5 text-[12.5px] text-on-error-container">
                  <span className="material-symbols-outlined text-[18px]">error</span>
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-3 rounded-lg bg-primary-container px-6 py-3.5 text-base tracking-wide text-on-primary shadow transition-all hover:opacity-95 active:translate-y-0.5 disabled:opacity-70"
              >
                <span>{submitting ? 'Memverifikasi...' : 'Masuk ke Dashboard'}</span>
                <span className="material-symbols-outlined text-[20px]">
                  {submitting ? 'hourglass_top' : 'arrow_forward'}
                </span>
              </button>
            </form>

            <div id="help" className="mt-7 rounded-lg bg-surface-container-low p-4">
              <div className="flex items-start gap-3">
                <span className="material-symbols-outlined mt-0.5 text-[22px] text-secondary">
                  info
                </span>
                <div className="space-y-1">
                  <div className="font-mono-tabular text-[11px] font-semibold text-primary">
                    BANTUAN SIDANG &amp; LUPA SANDI
                  </div>
                  <p className="text-[12.5px] leading-relaxed text-on-surface-variant">
                    Jika mengalami kendala saat masuk, silakan hubungi{' '}
                    <span className="font-medium text-on-surface">Bu Nana</span> atau
                    panitia di meja operator.
                    {user && (
                      <span className="ml-1">
                        Anda sudah masuk sebagai {user.full_name}.
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
