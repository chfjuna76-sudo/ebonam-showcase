import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Account } from '../types';
import { useAuth } from '../context/AuthContext';
import InitialAvatar from '../components/InitialAvatar';
import DashboardBanner from '../components/DashboardBanner';
import DetailModal from '../components/DetailModal';
import GamePlayer from '../components/GamePlayer';
import {
  createStudent,
  deleteStudent,
  listCommentCounts,
  listStudents,
  updateStudent,
  updateStudentAccount,
} from '../lib/api';
import {
  completionLabel,
  filledPhases,
  isComplete,
  padAbsen,
  splitMaterial,
} from '../lib/format';
import { lockBodyScroll } from '../lib/scrollLock';
import type { StudentUpdatePayload } from '../types';

type StatusFilter = 'all' | 'complete' | 'incomplete';

export default function AdminDashboard() {
  const { credentials, isAdmin } = useAuth();
  const [students, setStudents] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [detail, setDetail] = useState<Account | null>(null);
  const [editing, setEditing] = useState<Account | null>(null);
  const [accountTarget, setAccountTarget] = useState<Account | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Account | null>(null);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});
  const [playing, setPlaying] = useState<Account | null>(null);
  const tableWrapRef = useRef<HTMLDivElement | null>(null);
  const [tableScroll, setTableScroll] = useState({ overflow: false, atEnd: true });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [data, counts] = await Promise.all([
        listStudents(),
        listCommentCounts(),
      ]);
      setStudents(data);
      setCommentCounts(counts);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data siswa.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Petunjuk geser untuk tabel di layar sempit: hanya muncul bila kolom
  // terakhir (Tindakan) masih berada di luar jendela pandang.
  useEffect(() => {
    const el = tableWrapRef.current;
    if (!el) return;
    const measure = () => {
      const overflow = el.scrollWidth > el.clientWidth + 2;
      const atEnd = !overflow || el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      setTableScroll((prev) =>
        prev.overflow === overflow && prev.atEnd === atEnd ? prev : { overflow, atEnd },
      );
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [students, loading, status, error]);

  const stats = useMemo(() => {
    const complete = students.filter(isComplete).length;
    const live = students.filter((s) => s.phase_4_game_url.trim()).length;
    return {
      total: students.length,
      complete,
      incomplete: students.length - complete,
      live,
    };
  }, [students]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return students.filter((student) => {
      const material = splitMaterial(student.phase_1_material);
      const haystack = [
        student.full_name,
        padAbsen(student.absen),
        student.absen != null ? String(student.absen) : '',
        material.title,
        student.phase_2_tech,
      ]
        .join(' ')
        .toLowerCase();
      const matchQuery = !term || haystack.includes(term);
      const complete = isComplete(student);
      const matchStatus =
        status === 'all' || (status === 'complete' ? complete : !complete);
      return matchQuery && matchStatus;
    });
  }, [students, query, status]);

  function flash(message: string) {
    setNotice(message);
    setTimeout(() => setNotice(null), 4500);
  }

  return (
    <>
      <main className="min-h-[calc(100vh-5rem)] w-full bg-surface">
        <DashboardBanner
          eyebrow={
            <span>
              Monitoring &amp; Evaluasi • {stats.total} Siswa
            </span>
          }
          title="E Portofolio Game Bahasa Arab XI RPL SMKN 6 Jakarta"
          description={
            isAdmin
              ? 'Kelola akun siswa, pantau kesiapan portofolio, dan beri komentar tiap fase.'
              : 'Pantau kesiapan portofolio dan beri komentar pada setiap fase siswa.'
          }
          actions={
            <>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setAccountTarget('new')}
                  className="flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 label-micro text-[11px] uppercase tracking-wider text-brand-strong shadow-soft transition-colors hover:bg-white/90"
                >
                  <span className="material-symbols-outlined text-[15px]">person_add</span>
                  <span>Tambah Siswa</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const rows = filtered.map((s) => [
                    padAbsen(s.absen),
                    s.full_name,
                    splitMaterial(s.phase_1_material).title,
                    s.phase_2_tech,
                    completionLabel(s),
                    s.phase_4_game_url,
                  ]);
                  const csv = [
                    ['Absen', 'Nama', 'Materi', 'Teknologi', 'Status', 'URL Game'],
                    ...rows,
                  ]
                    .map((r) =>
                      r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','),
                    )
                    .join('\n');
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'monitoring-36-siswa.csv';
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="flex items-center gap-1.5 rounded-lg border border-white/60 bg-white/10 px-4 py-2 label-micro text-[11px] uppercase tracking-wider text-white transition-colors hover:bg-white/20"
              >
                <span className="material-symbols-outlined text-[15px]">download</span>
                <span>Ekspor CSV</span>
              </button>
            </>
          }
          stats={
            <section className="grid grid-cols-2 divide-y divide-white/15 md:grid-cols-4 md:divide-x md:divide-y-0">
              <Metric label="Terdaftar Aktif" value={String(stats.total)} unit="Siswa" overlay />
              <Metric
                label="Fase Lengkap"
                value={String(stats.complete)}
                unit="Fase 1–4 Terisi"
                accent="primary"
                overlay
              />
              <Metric
                label="Perlu Bimbingan"
                value={String(stats.incomplete)}
                unit="Belum Lengkap"
                accent="secondary"
                overlay
              />
              <Metric label="Game Live" value={String(stats.live)} unit="Katalog Online" overlay />
            </section>
          }
        />

        <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 py-10 lg:px-14">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-error/20 bg-error-container px-4 py-3 text-sm text-on-error-container">
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="flex items-center gap-2 rounded-lg bg-brand px-4 py-3 text-sm text-on-brand">
              <span className="material-symbols-outlined text-[18px] text-brand-fixed">
                verified
              </span>
              <span>{notice}</span>
            </div>
          )}

          {/* Controls */}
          <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="relative max-w-lg flex-1">
              <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                search
              </span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama siswa, materi, atau nomor absen..."
                aria-label="Cari nama siswa, materi, atau nomor absen"
                className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest py-2.5 pl-10 pr-4 text-sm text-on-surface placeholder:text-outline focus:border-brand focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex max-w-full flex-wrap items-center gap-0.5 rounded-lg border border-surface-container bg-surface-container-lowest p-0.5">
                {(
                  [
                    ['all', `Semua (${stats.total})`],
                    ['complete', `Lengkap (${stats.complete})`],
                    ['incomplete', `Perlu Bimbingan (${stats.incomplete})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatus(key)}
                    className={`whitespace-nowrap rounded-md px-3 py-2 label-micro text-[10.5px] uppercase tracking-wider transition-colors ${
                      status === key
                        ? 'bg-brand text-on-brand'
                        : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Table */}
          <section className="relative overflow-hidden border border-surface-container bg-surface-container-lowest">
            <div ref={tableWrapRef} className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left lg:min-w-[860px]">
                <thead>
                  <tr className="border-b border-surface-container bg-surface-container-low">
                    {['No.', 'Nama Siswa', 'Materi Bahasa Arab (Fase 1)', 'Status Portofolio', 'Tindakan'].map(
                      (head) => (
                        <th
                          key={head}
                          className={`px-4 py-3 label-micro text-[10.5px] uppercase tracking-wider text-on-surface-variant ${
                            head === 'No.' ? 'w-16' : ''
                          } ${head === 'Tindakan' ? 'text-right' : ''} ${
                            head === 'Materi Bahasa Arab (Fase 1)' ? 'hidden lg:table-cell'
                              : ''
                          }`}
                        >
                          {head}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-sm text-on-surface-variant">
                        Memuat data siswa...
                      </td>
                    </tr>
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-sm text-on-surface-variant">
                        Tidak ada siswa yang cocok dengan filter.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((student) => {
                      const material = splitMaterial(student.phase_1_material);
                      const complete = isComplete(student);
                      return (
                        <tr
                          key={student.id}
                          className={`group transition-colors ${
                            complete ? 'hover:bg-surface-container-low/70' : 'bg-secondary-fixed/10 hover:bg-secondary-fixed/20'
                          }`}
                        >
                          <td className="px-4 py-3.5 font-mono-tabular text-[11px] text-on-surface-variant">
                            {padAbsen(student.absen)}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <InitialAvatar
                                name={student.full_name}
                                absen={student.absen}
                                src={student.avatar_url}
                                size={32}
                                rounded="rounded-full"
                              />
                              <div>
                                <div className="text-[14px] font-medium text-primary">
                                  {student.full_name}
                                </div>
                                <div className="label-micro text-[10px] uppercase text-on-surface-variant">
                                  @{student.username}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="hidden px-4 py-3.5 lg:table-cell">
                            <div className="line-clamp-1 text-[13px] text-on-surface">
                              {material.title || '—'}
                            </div>
                            <div className="font-mono-tabular text-[10px] text-on-surface-variant">
                              {filledPhases(student)}/4 fase terisi
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-mono-tabular text-[10.5px] ${
                                complete
                                  ? 'bg-brand-fixed/40 text-primary'
                                  : 'bg-secondary-fixed text-on-secondary-fixed'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  complete ? 'bg-brand' : 'bg-secondary'
                                }`}
                              />
                              <span>{complete ? 'Lengkap' : completionLabel(student)}</span>
                            </div>
                            {commentCounts[student.username] > 0 && (
                              <div className="mt-1 inline-flex items-center gap-1 font-mono-tabular text-[10px] text-secondary">
                                <span className="material-symbols-outlined text-[13px]">
                                  forum
                                </span>
                                {commentCounts[student.username]} komentar
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDetail(student)}
                                className="rounded px-2 py-2 label-micro text-[10.5px] uppercase tracking-wider text-primary transition-colors hover:bg-surface-container"
                              >
                                Detail
                              </button>
                              {isAdmin && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setEditing(student)}
                                    className="rounded px-2 py-2 label-micro text-[10.5px] uppercase tracking-wider text-primary transition-colors hover:bg-surface-container"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setAccountTarget(student)}
                                    className="rounded px-2 py-2 label-micro text-[10.5px] uppercase tracking-wider text-primary transition-colors hover:bg-surface-container"
                                  >
                                    Akun
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleting(student)}
                                    className="rounded px-2 py-2 label-micro text-[10.5px] uppercase tracking-wider text-error transition-colors hover:bg-error-container"
                                  >
                                    Hapus
                                  </button>
                                </>
                              )}
                              {student.phase_4_game_url && (
                                <button
                                  type="button"
                                  onClick={() => setPlaying(student)}
                                  className="hidden items-center gap-1 rounded bg-surface-container-high px-2 py-2 label-micro text-[10.5px] uppercase tracking-wider text-primary transition-colors hover:bg-brand hover:text-on-brand lg:flex"
                                >
                                  <span>Mainkan</span>
                                  <span className="material-symbols-outlined text-[11px]">
                                    sports_esports
                                  </span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {tableScroll.overflow && !tableScroll.atEnd && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-surface-container-lowest to-transparent"
              />
            )}
            <div className="flex flex-col items-center justify-between gap-2 border-t border-surface-container bg-surface-container-low/50 px-4 py-3 sm:flex-row">
              <span className="font-mono-tabular text-[11px] text-on-surface-variant">
                Menampilkan {filtered.length} dari {students.length} siswa terdaftar
              </span>
              {tableScroll.overflow && !tableScroll.atEnd && (
                <span className="label-micro flex items-center gap-1 text-[10px] uppercase tracking-wider text-secondary">
                  <span className="material-symbols-outlined text-[13px]">swipe_left</span>
                  Geser tabel ke samping
                </span>
              )}
            </div>
          </section>
        </div>
      </main>

      {detail && (
        <DetailModal
          student={detail}
          onClose={() => {
            setDetail(null);
            void listCommentCounts().then(setCommentCounts).catch(() => undefined);
          }}
        />
      )}

      {playing && <GamePlayer student={playing} onClose={() => setPlaying(null)} />}

      {editing && credentials && (
        <EditStudentModal
          student={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await load();
            flash('Data siswa berhasil diperbarui.');
          }}
        />
      )}

      {accountTarget && credentials && (
        <AccountModal
          target={accountTarget === 'new' ? null : accountTarget}
          nextAbsen={nextAbsen(students)}
          onClose={() => setAccountTarget(null)}
          onDone={(message) => {
            setAccountTarget(null);
            void load();
            flash(message);
          }}
        />
      )}

      {deleting && credentials && (
        <DeleteStudentModal
          student={deleting}
          onClose={() => setDeleting(null)}
          onDone={() => {
            const name = deleting.full_name;
            setDeleting(null);
            void load();
            flash(`Akun ${name} beserta komentarnya berhasil dihapus.`);
          }}
        />
      )}

    </>
  );
}

function Metric({
  label,
  value,
  unit,
  accent,
  overlay,
}: {
  label: string;
  value: string;
  unit: string;
  accent?: 'primary' | 'secondary';
  /** Tampil di atas foto banner (teks putih). */
  overlay?: boolean;
}) {
  return (
    <div className={`flex flex-col justify-between ${overlay ? 'px-4 py-4 md:px-5' : 'p-5'}`}>
      <span
        className={`label-micro text-[10.5px] uppercase tracking-wider ${
          overlay ? 'text-white/85' : 'text-on-surface-variant'
        }`}
      >
        {label}
      </span>
      <div className="mt-3 flex items-baseline gap-2">
        <span
          className={`font-serif-editorial text-3xl ${
            overlay
              ? accent === 'secondary'
                ? 'text-[#ffc72c]'
                : 'text-white'
              : accent === 'secondary'
                ? 'text-secondary'
                : 'text-primary'
          }`}
        >
          {value}
        </span>
        <span className={`text-[11px] ${overlay ? 'text-white/85' : 'text-on-surface-variant'}`}>
          {unit}
        </span>
      </div>
    </div>
  );
}

function EditStudentModal({
  student,
  onClose,
  onSaved,
}: {
  student: Account;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { credentials } = useAuth();
  const [form, setForm] = useState<StudentUpdatePayload>({
    full_name: student.full_name,
    bio: student.bio,
    avatar_url: student.avatar_url,
    phase_1_material: student.phase_1_material,
    phase_2_tech: student.phase_2_tech,
    phase_3_feedback: student.phase_3_feedback,
    phase_4_game_url: student.phase_4_game_url,
    phase_4_screenshot_url: student.phase_4_screenshot_url,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => lockBodyScroll(), []);

  function set<K extends keyof StudentUpdatePayload>(key: K, value: StudentUpdatePayload[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function save() {
    if (!credentials) return;
    setSaving(true);
    setError(null);
    try {
      await updateStudent(credentials, student.username, form);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="animate-overlay fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#191c1b]/45 p-3 backdrop-blur-[3px] sm:items-center sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        className="animate-panel my-auto w-full max-w-3xl overflow-hidden rounded-xl border border-[#E5E2DC] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-white px-6 py-4">
          <div>
            <span className="label-micro text-[10.5px] uppercase tracking-wider text-primary">
              Mode Pemeriksa • Edit Darurat
            </span>
            <h2 className="font-serif-editorial text-xl text-text-espresso">
              {student.full_name}{' '}
              <span className="font-mono-tabular text-sm text-secondary">
                [{padAbsen(student.absen)}]
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E2DC] bg-white text-text-taupe transition-colors hover:text-text-espresso"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-6">
          {error && (
            <div className="rounded-lg border border-error/20 bg-error-container px-3 py-2 text-[12.5px] text-on-error-container">
              {error}
            </div>
          )}
          <Field label="Nama Lengkap">
            <input
              value={form.full_name}
              onChange={(e) => set('full_name', e.target.value)}
              className="w-full rounded-lg bg-surface-container-low px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-brand"
            />
          </Field>
          <Field label="Bio Singkat">
            <textarea
              rows={2}
              value={form.bio}
              onChange={(e) => set('bio', e.target.value)}
              className="w-full resize-none rounded-lg bg-surface-container-low px-3 py-2 text-[13px] outline-none focus:ring-1 focus:ring-brand"
            />
          </Field>
          <Field label="Fase 1 — Materi Bahasa Arab">
            <textarea
              rows={2}
              value={form.phase_1_material}
              onChange={(e) => set('phase_1_material', e.target.value)}
              className="w-full resize-none rounded-lg bg-surface-container-low px-3 py-2 text-[13px] outline-none focus:ring-1 focus:ring-brand"
            />
          </Field>
          <Field label="Fase 2 — Teknologi Game">
            <input
              value={form.phase_2_tech}
              onChange={(e) => set('phase_2_tech', e.target.value)}
              className="w-full rounded-lg bg-surface-container-low px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-brand"
            />
          </Field>
          <Field label="Fase 3 — Catatan Bimbingan">
            <textarea
              rows={2}
              value={form.phase_3_feedback}
              onChange={(e) => set('phase_3_feedback', e.target.value)}
              className="w-full resize-none rounded-lg bg-surface-container-low px-3 py-2 text-[13px] outline-none focus:ring-1 focus:ring-brand"
            />
          </Field>
          <Field label="Fase 4 — Tautan Game">
            <input
              value={form.phase_4_game_url}
              onChange={(e) => set('phase_4_game_url', e.target.value)}
              placeholder="https://..."
              className="w-full rounded-lg bg-surface-container-low px-3 py-2 font-mono-tabular text-[12.5px] outline-none focus:ring-1 focus:ring-brand"
            />
          </Field>
          <Field label="Fase 4 — URL Screenshot">
            <input
              value={form.phase_4_screenshot_url}
              onChange={(e) => set('phase_4_screenshot_url', e.target.value)}
              placeholder="https://..."
              className="w-full rounded-lg bg-surface-container-low px-3 py-2 font-mono-tabular text-[12.5px] outline-none focus:ring-1 focus:ring-brand"
            />
          </Field>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E5E2DC] bg-white px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E5E2DC] bg-white px-4 py-2 label-micro text-[11px] uppercase text-text-espresso transition-colors hover:border-text-taupe"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-brand px-5 py-2 label-micro text-[11px] uppercase text-on-brand transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </div>
    </div>
  );
}

function nextAbsen(students: Account[]): number {
  const used = new Set(students.map((s) => s.absen).filter((n): n is number => n != null));
  let n = 1;
  while (used.has(n)) n += 1;
  return n;
}

/**
 * Modal tambah/ubah akun siswa: username, nomor absen, nama, dan kata sandi.
 * Hanya admin pengelola yang dapat membuka modal ini.
 */
function AccountModal({
  target,
  nextAbsen: suggestedAbsen,
  onClose,
  onDone,
}: {
  target: Account | null;
  nextAbsen: number;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { credentials } = useAuth();
  const [username, setUsername] = useState(target?.username ?? '');
  const [absen, setAbsen] = useState(String(target?.absen ?? suggestedAbsen));
  const [fullName, setFullName] = useState(target?.full_name ?? '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => lockBodyScroll(), []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!credentials) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        username: username.trim().toLowerCase(),
        absen: Number(absen),
        full_name: fullName,
        password,
      };
      if (target) {
        await updateStudentAccount(credentials, target.username, payload);
        onDone(`Akun ${payload.username} berhasil diperbarui.`);
      } else {
        await createStudent(credentials, payload);
        onDone(`Siswa ${payload.username} berhasil ditambahkan.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan akun.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="animate-overlay fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#191c1b]/45 p-3 backdrop-blur-[3px] sm:items-center sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        className="animate-panel my-auto w-full max-w-lg overflow-hidden rounded-xl border border-[#E5E2DC] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-white px-6 py-4">
          <div>
            <span className="label-micro text-[10.5px] uppercase tracking-wider text-primary">
              {target ? 'Ubah Akun Siswa' : 'Tambah Akun Siswa'}
            </span>
            <h2 id="account-modal-title" className="font-serif-editorial text-xl text-text-espresso">
              {target ? target.full_name : 'Siswa Baru'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E2DC] bg-white text-text-taupe transition-colors hover:text-text-espresso"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="space-y-4 p-6">
          {error && (
            <div className="rounded-lg border border-error/20 bg-error-container px-3 py-2 text-[12.5px] text-on-error-container">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Username">
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="off"
                placeholder="mis. 37-fatimah"
                className="w-full rounded-lg bg-surface-container-low px-3 py-2 font-mono-tabular text-[13px] outline-none focus:ring-1 focus:ring-brand"
              />
            </Field>
            <Field label="Nomor Absen">
              <input
                type="number"
                min={1}
                value={absen}
                onChange={(e) => setAbsen(e.target.value)}
                required
                className="w-full rounded-lg bg-surface-container-low px-3 py-2 font-mono-tabular text-[13px] outline-none focus:ring-1 focus:ring-brand"
              />
            </Field>
          </div>

          <Field label="Nama Lengkap">
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              maxLength={60}
              className="w-full rounded-lg bg-surface-container-low px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-brand"
            />
          </Field>

          <Field label={target ? 'Kata Sandi Baru (kosongkan bila tidak diubah)' : 'Kata Sandi Awal'}>
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required={!target}
              minLength={target ? undefined : 6}
              autoComplete="new-password"
              placeholder={target ? 'Biarkan kosong untuk mempertahankan' : 'Minimal 6 karakter'}
              className="w-full rounded-lg bg-surface-container-low px-3 py-2 font-mono-tabular text-[13px] outline-none focus:ring-1 focus:ring-brand"
            />
          </Field>

          <p className="text-[11px] leading-relaxed text-on-surface-variant">
            Username: 2–30 karakter, huruf kecil, angka, titik, garis bawah, atau tanda
            hubung. Mengubah username ikut memindahkan komentar fase siswa.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E5E2DC] bg-white px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E5E2DC] bg-white px-4 py-2 label-micro text-[11px] uppercase text-text-espresso transition-colors hover:border-text-taupe"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-brand px-5 py-2 label-micro text-[11px] uppercase text-on-brand transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : target ? 'Simpan Akun' : 'Tambah Siswa'}
          </button>
        </div>
      </form>
    </div>
  );
}

function DeleteStudentModal({
  student,
  onClose,
  onDone,
}: {
  student: Account;
  onClose: () => void;
  onDone: () => void;
}) {
  const { credentials } = useAuth();
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => lockBodyScroll(), []);

  const matches = confirm.trim().toLowerCase() === student.username.toLowerCase();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!credentials || !matches) return;
    setSaving(true);
    setError(null);
    try {
      await deleteStudent(credentials, student.username);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus siswa.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="animate-overlay fixed inset-0 z-50 flex items-center justify-center bg-[#191c1b]/45 p-4 backdrop-blur-[3px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-modal-title"
        className="animate-panel w-full max-w-md overflow-hidden rounded-xl border border-[#E5E2DC] bg-white shadow-xl"
      >
        <div className="border-b border-[#E5E2DC] bg-white px-6 py-4">
          <span className="label-micro text-[10.5px] uppercase tracking-wider text-error">
            Hapus Akun Siswa
          </span>
          <h2 id="delete-modal-title" className="font-serif-editorial text-xl text-text-espresso">
            {student.full_name}
          </h2>
          <p className="mt-1 font-mono-tabular text-[11px] text-text-taupe">
            @{student.username} · absen {padAbsen(student.absen)}
          </p>
        </div>

        <div className="space-y-3 p-6">
          {error && (
            <div className="rounded-lg border border-error/20 bg-error-container px-3 py-2 text-[12.5px] text-on-error-container">
              {error}
            </div>
          )}
          <p className="text-[12.5px] leading-relaxed text-on-surface-variant">
            Tindakan ini permanen: profil, seluruh dokumentasi fase, dan komentar
            pembimbing untuk siswa ini akan terhapus. Ketik{' '}
            <code className="font-mono-tabular text-error">{student.username}</code> untuk
            melanjutkan.
          </p>
          <input
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            aria-label="Ketik username untuk konfirmasi"
            placeholder={student.username}
            className="w-full rounded-lg bg-surface-container-low px-3 py-2.5 font-mono-tabular text-sm outline-none focus:ring-1 focus:ring-error"
          />
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E5E2DC] bg-white px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E5E2DC] bg-white px-4 py-2 label-micro text-[11px] uppercase text-text-espresso transition-colors hover:border-text-taupe"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving || !matches}
            className="rounded-lg bg-error px-5 py-2 label-micro text-[11px] uppercase text-white transition-opacity hover:opacity-95 disabled:opacity-40"
          >
            {saving ? 'Menghapus...' : 'Hapus Permanen'}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <span className="block label-micro text-[10.5px] uppercase tracking-wider text-on-surface-variant">
        {label}
      </span>
      {children}
    </div>
  );
}
