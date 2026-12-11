import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import GamePlayer from '../components/GamePlayer';
import DashboardBanner from '../components/DashboardBanner';
import InitialAvatar from '../components/InitialAvatar';
import { updateStudent, uploadImage, listPhaseComments } from '../lib/api';
import { formatDate, padAbsen } from '../lib/format';
import { validateImage } from '../lib/imageUpload';
import type { PhaseComment, PhaseKey, StudentUpdatePayload } from '../types';

const EMPTY_FORM: StudentUpdatePayload = {
  full_name: '',
  bio: '',
  avatar_url: null,
  phase_1_material: '',
  phase_2_tech: '',
  phase_3_feedback: '',
  phase_4_game_url: '',
  phase_4_screenshot_url: '',
};

export default function StudentDashboard() {
  const { user, credentials, applyAccount } = useAuth();
  const [form, setForm] = useState<StudentUpdatePayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<'avatar' | 'screenshot' | null>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const screenshotInput = useRef<HTMLInputElement>(null);
  const [comments, setComments] = useState<PhaseComment[]>([]);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    listPhaseComments(user.username)
      .then((data) => {
        if (active) setComments(data);
      })
      .catch(() => {
        /* komentar opsional */
      });
    return () => {
      active = false;
    };
  }, [user]);

  const commentsFor = (phase: PhaseKey) =>
    comments.filter((comment) => comment.phase === phase);

  useEffect(() => {
    if (!user) return;
    setForm({
      full_name: user.full_name,
      bio: user.bio,
      avatar_url: user.avatar_url,
      phase_1_material: user.phase_1_material,
      phase_2_tech: user.phase_2_tech,
      phase_3_feedback: user.phase_3_feedback,
      phase_4_game_url: user.phase_4_game_url,
      phase_4_screenshot_url: user.phase_4_screenshot_url,
    });
  }, [user]);

  const filled = useMemo(
    () =>
      [
        form.phase_1_material,
        form.phase_2_tech,
        form.phase_3_feedback,
        form.phase_4_game_url,
      ].filter((value) => value.trim()).length,
    [form],
  );

  const dirty = useMemo(() => {
    if (!user) return false;
    return (
      form.full_name !== user.full_name ||
      form.bio !== user.bio ||
      (form.avatar_url ?? '') !== (user.avatar_url ?? '') ||
      form.phase_1_material !== user.phase_1_material ||
      form.phase_2_tech !== user.phase_2_tech ||
      form.phase_3_feedback !== user.phase_3_feedback ||
      form.phase_4_game_url !== user.phase_4_game_url ||
      form.phase_4_screenshot_url !== user.phase_4_screenshot_url
    );
  }, [form, user]);

  // Peringatkan sebelum menutup tab bila masih ada perubahan yang belum disimpan.
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  function update<K extends keyof StudentUpdatePayload>(key: K, value: StudentUpdatePayload[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleImage(
    file: File | undefined,
    kind: 'avatar' | 'screenshot',
  ) {
    if (!file) return;
    if (!credentials) {
      setError('Sesi berakhir. Silakan masuk kembali.');
      return;
    }
    const validation = validateImage(file);
    if (validation) {
      setError(validation);
      return;
    }
    setError(null);
    setUploading(kind);
    try {
      const url = await uploadImage(file, kind, credentials);
      if (kind === 'avatar') update('avatar_url', url);
      else update('phase_4_screenshot_url', url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(null);
    }
  }

  async function handleSave() {
    if (!user || !credentials) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await updateStudent(credentials, user.username, form);
      applyAccount(updated);
      setToast('Perubahan portofolio berhasil disimpan.');
      setTimeout(() => setToast(null), 4500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  }

  if (!user) return null;

  return (
    <>
      <main className="min-h-[calc(100vh-5rem)] w-full bg-surface">
        <DashboardBanner
          eyebrow={
            <>
              <span>Portal Siswa • 11 RPL</span>
              <span className="text-white/85">2024/2025</span>
            </>
          }
          title="Dashboard Portofolio Siswa"
          description="Kelola profil dan 4 fase dokumentasi portofolio game edukasi bahasa Arab Anda."
          actions={
            <>
              <Link
                to="/"
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/60 bg-white/10 px-4 py-2.5 label-micro text-[11px] uppercase tracking-wider text-white transition-colors hover:bg-white/20"
              >
                <span>Lihat Tampilan Publik</span>
                <span className="material-symbols-outlined text-[15px]">arrow_outward</span>
              </Link>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !dirty}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-5 py-2.5 label-micro text-[11px] uppercase tracking-wider text-brand-strong shadow-sm transition-all hover:bg-white/90 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[16px]">
                  {saving ? 'sync' : 'check_circle'}
                </span>
                <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
              </button>
            </>
          }
          stats={
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4 sm:gap-x-14">
              <div>
                <div className="font-serif-editorial text-3xl font-normal text-white">
                  {filled}/4
                </div>
                <div className="mt-1 text-[12.5px] font-medium tracking-wide text-white">
                  Fase Terisi
                </div>
              </div>
              <div className="hidden h-8 w-px bg-white/30 sm:block" />
              <div>
                <div
                  className={`font-serif-editorial text-3xl font-normal ${
                    filled === 4 ? 'text-white' : 'text-[#ffcf3d]'
                  }`}
                >
                  {filled === 4 ? 'Lengkap' : 'Proses'}
                </div>
                <div className="mt-1 text-[12.5px] font-medium tracking-wide text-white">
                  Status Berkas
                </div>
              </div>
              <div className="hidden h-8 w-px bg-white/30 sm:block" />
              <div>
                <div className="font-serif-editorial text-3xl font-normal text-white">XI RPL</div>
                <div className="mt-1 text-[12.5px] font-medium tracking-wide text-white">
                  Kelas • Nomor {padAbsen(user.absen)}
                </div>
              </div>
            </div>
          }
        />

        <div className="mx-auto w-full max-w-7xl px-5 py-10 lg:px-14">
          {error && (
            <div className="mb-5 flex items-start gap-2 rounded-lg border border-error/20 bg-error-container px-4 py-3 text-sm text-on-error-container">
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Kolom profil */}
            <aside className="space-y-5 lg:col-span-4">
              <div className="space-y-4 rounded-lg bg-surface-container-lowest p-6 shadow-sm">
                <div className="flex items-start justify-between">
                  <InitialAvatar
                    name={form.full_name || user.full_name}
                    absen={user.absen}
                    src={form.avatar_url}
                    size={56}
                  />
                  <div className="flex flex-col items-end">
                    <span className="label-micro text-[11px] uppercase text-on-surface-variant">
                      Nomor Absen
                    </span>
                    <span className="font-mono-tabular text-sm font-bold text-primary">
                      [{padAbsen(user.absen)}]
                    </span>
                  </div>
                </div>

                <div>
                  <h2 className="font-serif-editorial text-lg font-semibold tracking-tight text-primary">
                    {form.full_name || user.full_name}
                  </h2>
                  <p className="mt-0.5 font-mono-tabular text-[11px] text-secondary">
                    11 RPL (Rekayasa Perangkat Lunak)
                  </p>
                  <p className="mt-1 label-micro text-[10px] uppercase tracking-wider text-on-surface-variant">
                    @{user.username}
                  </p>
                </div>

                <div className="space-y-1 rounded-lg bg-surface-container-low p-3">
                  <div className="flex items-center justify-between">
                    <span className="label-micro text-[10.5px] uppercase text-on-surface-variant">
                      Pembimbing
                    </span>
                    <span className="text-[12.5px] text-primary">Bu Nana, S.Pd.</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="label-micro text-[10.5px] uppercase text-on-surface-variant">
                      Terakhir diubah
                    </span>
                    <span className="text-[12.5px] text-primary">
                      {formatDate(user.updated_at)}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="fullName"
                    className="block label-micro text-[10.5px] uppercase tracking-wider text-on-surface-variant"
                  >
                    Nama Lengkap
                  </label>
                  <input
                    id="fullName"
                    value={form.full_name}
                    onChange={(e) => update('full_name', e.target.value)}
                    className="w-full rounded-lg bg-surface-container-low px-3 py-2 text-sm text-on-surface outline-none focus:ring-1 focus:ring-brand"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="bio"
                    className="block label-micro text-[10.5px] uppercase tracking-wider text-on-surface-variant"
                  >
                    Profil Singkat
                  </label>
                  <textarea
                    id="bio"
                    rows={4}
                    value={form.bio}
                    onChange={(e) => update('bio', e.target.value)}
                    placeholder="Tuliskan minat dan fokus karya Anda..."
                    maxLength={500}
                    className="w-full resize-none rounded-lg bg-surface-container-low px-3 py-2 text-[12.5px] leading-relaxed text-on-surface outline-none focus:ring-1 focus:ring-brand"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={avatarInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label="Pilih foto profil"
                    className="hidden"
                    onChange={(e) => {
                      void handleImage(e.target.files?.[0], 'avatar');
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => avatarInput.current?.click()}
                    disabled={uploading === 'avatar'}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border-archive bg-surface-container-low px-3 py-2 label-micro text-[10.5px] uppercase tracking-wider text-primary transition-colors hover:bg-surface-container disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[15px]">upload</span>
                    {uploading === 'avatar' ? 'Mengunggah...' : 'Unggah Foto'}
                  </button>
                  {form.avatar_url && (
                    <button
                      type="button"
                      onClick={() => update('avatar_url', null)}
                      className="inline-flex items-center gap-1 label-micro text-[10.5px] uppercase tracking-wider text-secondary hover:underline"
                    >
                      Hapus Foto
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3 rounded-lg bg-surface-container-high p-3 text-primary">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      filled === 4 ? 'bg-brand-container' : 'bg-secondary'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="label-micro text-[10.5px] font-bold uppercase tracking-wider text-primary">
                      Status Berkas
                    </div>
                    <div className="truncate text-[12.5px] text-on-surface-variant">
                      {filled === 4
                        ? '4 Fase lengkap — semua terisi'
                        : `${filled}/4 Fase terisi — lengkapi dokumentasi`}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 rounded-lg bg-surface-container-low p-6">
                <div className="flex items-center gap-1.5 text-secondary">
                  <span className="material-symbols-outlined text-[18px]">verified</span>
                  <span className="label-micro text-[10.5px] uppercase tracking-wider">
                    Pedoman Pengesahan
                  </span>
                </div>
                <p className="text-[12.5px] leading-relaxed text-on-surface-variant">
                  Pastikan seluruh artefak pada 4 fase selaras dengan rubrik SMKN 6 Jakarta.
                  Perubahan setelah verifikasi memerlukan persetujuan ulang guru pembimbing.
                </p>
              </div>
            </aside>

            {/* Kolom 4 fase */}
            <section className="space-y-5 lg:col-span-8">
              <PhaseEditor
                index="01"
                title="Materi Bahasa Arab"
                tag="Fase 1"
                hint="Jelaskan materi bahasa Arab yang dijadikan permainan (contoh: Isim Isyaroh, kosakata transportasi, Ta'aruf)."
                value={form.phase_1_material}
                onChange={(v) => update('phase_1_material', v)}
                comments={commentsFor(1)}
              />
              <PhaseEditor
                index="02"
                title="Arsitektur & Teknologi Game"
                tag="Fase 2"
                hint="Sebutkan teknologi/engine yang digunakan dan catatan teknis pengembangan."
                value={form.phase_2_tech}
                onChange={(v) => update('phase_2_tech', v)}
                comments={commentsFor(2)}
              />
              <PhaseEditor
                index="03"
                title="Catatan & Bimbingan Bu Nana"
                tag="Fase 3"
                hint="Tuliskan hasil koreksi dan masukan dari Bu Nana, serta tindakan perbaikan Anda."
                value={form.phase_3_feedback}
                onChange={(v) => update('phase_3_feedback', v)}
                comments={commentsFor(3)}
              />

              <article className="space-y-4 rounded-lg bg-surface-container-lowest p-6 shadow-sm sm:p-8">
                <div className="flex items-center justify-between border-b border-surface-container pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-sm font-bold text-secondary">
                      04
                    </span>
                    <span className="text-on-surface-variant">/</span>
                    <h3 className="font-serif-editorial text-lg font-semibold text-primary">
                      Deployment &amp; Tangkapan Layar
                    </h3>
                  </div>
                  <span className="rounded-lg bg-surface-container px-2 py-1 label-micro text-[10px] uppercase text-on-surface-variant">
                    Fase 4
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="gameUrl"
                    className="block label-micro text-[10.5px] uppercase tracking-wider text-on-surface-variant"
                  >
                    Tautan Game
                  </label>
                  <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                    <div className="flex flex-1 items-center rounded-lg bg-surface-container-low px-3 py-2.5">
                      <span className="material-symbols-outlined mr-2 text-[18px] text-on-surface-variant">
                        public
                      </span>
                      <input
                        id="gameUrl"
                        value={form.phase_4_game_url}
                        onChange={(e) => update('phase_4_game_url', e.target.value)}
                        placeholder="username.github.io/game atau https://..."
                        className="w-full bg-transparent font-mono-tabular text-[12.5px] font-medium text-primary outline-none"
                      />
                    </div>
                    {form.phase_4_game_url.trim() && (
                      <button
                        type="button"
                        onClick={() => setPlaying(true)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-surface-container px-4 py-2.5 label-micro text-[10.5px] uppercase tracking-wider text-primary transition-colors hover:bg-surface-container-high"
                      >
                        <span>Uji Tautan</span>
                        <span className="material-symbols-outlined text-[15px]">
                          sports_esports
                        </span>
                      </button>
                    )}
                  </div>
                  <p className="font-mono-tabular text-[10.5px] text-on-surface-variant">
                    Domain tanpa protokol otomatis ditambahkan https:// saat disimpan.
                  </p>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="block label-micro text-[10.5px] uppercase tracking-wider text-on-surface-variant">
                      Tangkapan Layar (16:9)
                    </label>
                    <span className="font-mono-tabular text-[10px] text-on-surface-variant">
                      Maks 2 MB — JPG/PNG/WebP
                    </span>
                  </div>
                  <div className="group relative aspect-video w-full overflow-hidden rounded-lg bg-surface-container-high">
                    {form.phase_4_screenshot_url ? (
                      <img
                        src={form.phase_4_screenshot_url}
                        alt="Pratinjau tangkapan layar"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center text-on-surface-variant">
                        <span className="material-symbols-outlined text-[30px]">
                          add_photo_alternate
                        </span>
                        <span className="mt-1 font-mono-tabular text-[11px]">
                          Belum ada tangkapan layar
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-brand/40 opacity-0 backdrop-blur-[1px] transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => screenshotInput.current?.click()}
                        disabled={uploading === 'screenshot'}
                        className="inline-flex items-center gap-2 rounded-lg bg-surface-container-lowest px-4 py-2 label-micro text-[10.5px] uppercase tracking-wider text-primary shadow-sm transition-colors hover:bg-surface-container-low disabled:opacity-70"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          upload_file
                        </span>
                        <span>
                          {uploading === 'screenshot' ? 'Mengunggah...' : 'Ganti Tangkapan Layar'}
                        </span>
                      </button>
                    </div>
                    <div className="absolute bottom-3 left-3 rounded-lg bg-surface-container-lowest/90 px-2 py-1 backdrop-blur-sm">
                      <span className="label-micro text-[10px] font-semibold uppercase text-primary">
                        Pratinjau
                      </span>
                    </div>
                  </div>
                  <input
                    ref={screenshotInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label="Pilih tangkapan layar hasil karya"
                    className="hidden"
                    onChange={(e) => {
                      void handleImage(e.target.files?.[0], 'screenshot');
                      e.target.value = '';
                    }}
                  />
                  <div className="flex items-center justify-between pt-1 text-on-surface-variant">
                    <span className="flex items-center gap-1.5 text-[11px]">
                      <span className="material-symbols-outlined text-[16px] text-secondary">
                        image
                      </span>
                      Gambar dikompresi otomatis ke WebP di browser.
                    </span>
                    <button
                      type="button"
                      onClick={() => screenshotInput.current?.click()}
                      className="inline-flex items-center px-1 py-2 label-micro text-[10.5px] uppercase tracking-wider text-primary underline hover:text-secondary"
                    >
                      Unggah
                    </button>
                  </div>
                  <PhaseNotes comments={commentsFor(4)} />
                </div>
              </article>

              {toast && (
                <div className="flex items-center justify-between rounded-lg bg-brand p-4 text-on-brand shadow-md">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[20px] text-brand-fixed">
                      verified
                    </span>
                    <span className="text-[12.5px] font-medium">{toast}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setToast(null)}
                    className="text-on-brand/80 hover:text-on-brand"
                  >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {playing && user && (
        <GamePlayer
          student={{ ...user, phase_4_game_url: form.phase_4_game_url }}
          onClose={() => setPlaying(false)}
        />
      )}
    </>
  );
}

interface PhaseEditorProps {
  index: string;
  title: string;
  tag: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  comments: PhaseComment[];
}

function PhaseEditor({
  index,
  title,
  tag,
  hint,
  value,
  onChange,
  comments,
}: PhaseEditorProps) {
  const filled = Boolean(value.trim());
  return (
    <article className="space-y-3 rounded-lg bg-surface-container-lowest p-6 shadow-sm sm:p-8">
      <div className="flex items-center justify-between border-b border-surface-container pb-3">
        <div className="flex items-center gap-2">
          <span className="font-mono-tabular text-sm font-bold text-secondary">{index}</span>
          <span className="text-on-surface-variant">/</span>
          <h3 className="font-serif-editorial text-lg font-semibold text-primary">
            {title}
          </h3>
        </div>
        <span
          className={`rounded-lg px-2 py-1 label-micro text-[10px] uppercase ${
            filled
              ? 'bg-brand-fixed/50 text-primary'
              : 'bg-surface-container text-on-surface-variant'
          }`}
        >
          {filled ? `${tag} Terisi` : `${tag} Kosong`}
        </span>
      </div>
      <p className="text-[12px] leading-relaxed text-on-surface-variant">{hint}</p>
      <textarea
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Tuliskan dokumentasi fase ini..."
        maxLength={1000}
        aria-label="Dokumentasi fase"
        className="w-full resize-none rounded-lg bg-surface-container-low px-3 py-2.5 text-[13px] leading-relaxed text-on-surface outline-none focus:ring-1 focus:ring-brand"
      />
      <PhaseNotes comments={comments} />
    </article>
  );
}

/** Daftar komentar Bu Nana untuk satu fase (hanya baca, untuk siswa). */
function PhaseNotes({ comments }: { comments: PhaseComment[] }) {
  if (comments.length === 0) return null;
  return (
    <div className="rounded-lg border border-secondary/25 bg-secondary-fixed/20 p-3">
      <div className="mb-2 flex items-center gap-1.5">
        <span className="material-symbols-outlined text-[15px] text-secondary">
          forum
        </span>
        <span className="label-micro text-[10px] font-bold uppercase tracking-wider text-secondary">
          Catatan Bu Nana
        </span>
      </div>
      <ul className="space-y-2">
        {comments.map((comment) => (
          <li key={comment.id} className="rounded-lg bg-surface-container-lowest/80 px-3 py-2">
            <div className="mb-0.5 flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-[10px] font-medium text-primary">
                {comment.author_name}
              </span>
              <span className="font-mono-tabular text-[10px] text-on-surface-variant">
                {formatDate(comment.created_at)}
              </span>
            </div>
            <p className="whitespace-pre-line text-[12.5px] leading-relaxed text-on-surface">
              {comment.body}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
