import { useEffect, useMemo, useState } from 'react';
import type { Account, PhaseComment, PhaseKey } from '../types';
import InitialAvatar from './InitialAvatar';
import ArtworkFrame from './ArtworkFrame';
import GamePlayer from './GamePlayer';
import { lockBodyScroll } from '../lib/scrollLock';
import { safeHttpUrl } from '../lib/embed';
import { useFocusTrap } from '../lib/focusTrap';
import { useAuth } from '../context/AuthContext';
import {
  addPhaseComment,
  deletePhaseComment,
  listPhaseComments,
} from '../lib/api';
import {
  filledPhases,
  isComplete,
  padAbsen,
  splitMaterial,
  formatDate,
} from '../lib/format';

interface Props {
  student: Account;
  onClose: () => void;
}

export default function DetailModal({ student, onClose }: Props) {
  const material = splitMaterial(student.phase_1_material);
  const total = filledPhases(student);
  const complete = isComplete(student);
  const { isStaff, credentials } = useAuth();
  const [comments, setComments] = useState<PhaseComment[]>([]);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  // Tautan game yang aman (hanya http/https) — menutup celah stored XSS.
  const gameUrl = safeHttpUrl(student.phase_4_game_url);

  useEffect(() => {
    let active = true;
    listPhaseComments(student.username)
      .then((data) => {
        if (active) setComments(data);
      })
      .catch(() => {
        /* komentar opsional — abaikan bila gagal dimuat */
      });
    return () => {
      active = false;
    };
  }, [student.username]);

  const byPhase = useMemo(() => {
    const map: Record<PhaseKey, PhaseComment[]> = { 1: [], 2: [], 3: [], 4: [] };
    comments.forEach((c) => {
      map[c.phase]?.push(c);
    });
    return map;
  }, [comments]);

  async function handleAddComment(phase: PhaseKey, body: string) {
    if (!credentials) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    setCommentError(null);
    try {
      const created = await addPhaseComment(credentials, student.username, phase, body);
      setComments((prev) => [...prev, created]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menyimpan komentar.';
      setCommentError(message);
      throw err;
    }
  }

  async function handleDeleteComment(id: string) {
    if (!credentials) throw new Error('Sesi berakhir. Silakan masuk kembali.');
    setCommentError(null);
    try {
      await deletePhaseComment(credentials, id);
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghapus komentar.';
      setCommentError(message);
      throw err;
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !playing) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose, playing]);

  useEffect(() => lockBodyScroll(), []);

  const dialogRef = useFocusTrap<HTMLDivElement>(!playing);

  return (
    <div
      className="animate-overlay fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#191c1b]/50 p-3 backdrop-blur-[4px] sm:items-center sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-student-name"
        tabIndex={-1}
        className="animate-panel relative my-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-[#E5E2DC] bg-white shadow-float"
      >

        {/* Header metadata */}
        <div className="flex flex-col justify-between gap-3 border-b border-[#E5E2DC] bg-white px-5 pb-4 pt-5 sm:flex-row sm:items-center sm:px-8">
          <span className="label-micro text-[11px] font-bold uppercase tracking-wider text-primary">
            Absen {padAbsen(student.absen)} • 11 RPL SMKN 6 Jakarta
          </span>
          <button
            type="button"
            onClick={onClose}
            className="group inline-flex items-center gap-1.5 self-end rounded-lg border border-[#E5E2DC] bg-white/60 px-3 py-1.5 text-[13px] font-medium text-text-taupe transition-colors hover:border-text-taupe hover:text-text-espresso sm:self-auto"
          >
            <span>Tutup</span>
            <span className="label-micro text-[10px] uppercase tracking-wider opacity-60">Esc</span>
            <span className="text-xs transition-transform group-hover:rotate-90">✕</span>
          </button>
        </div>

        <div className="flex max-h-[82vh] flex-col gap-7 overflow-y-auto p-5 sm:p-8">
          {/* Identitas siswa */}
          <div className="flex flex-col justify-between gap-4 border-b border-[#E5E2DC] pb-6 sm:flex-row sm:items-start">
            <div className="flex items-start gap-4">
              <InitialAvatar
                name={student.full_name}
                absen={student.absen}
                src={student.avatar_url}
                size={56}
                rounded="rounded-lg"
              />
              <div>
                <h1
                  id="detail-student-name"
                  className="font-serif-editorial text-2xl font-medium leading-tight text-text-espresso"
                >
                  {student.full_name}
                </h1>
                <p className="mb-1 mt-1 line-clamp-2 label-micro text-[11px] uppercase tracking-wide text-primary">
                  {/* Judul materi bisa berupa kalimat panjang bila siswa tidak
                      memakai pemisah judul — cukup tampilkan cuplikannya. */}
                  {material.title
                    ? material.title.length > 72
                      ? `${material.title.slice(0, 72).trimEnd()}…`
                      : material.title
                    : 'Materi belum didokumentasikan'}
                </p>
                <p className="max-w-xl text-[13px] leading-relaxed text-text-taupe">
                  {student.bio || 'Belum ada deskripsi profil.'}
                </p>
              </div>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-3 py-1 font-mono-tabular text-[11px] ${
                complete
                  ? 'border-[#cbddfb] bg-[#eef4fe] text-primary'
                  : 'border-[#e2dacf] bg-white text-secondary'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${complete ? 'bg-[#e8a900]' : 'bg-secondary'}`}
              />
              {complete ? '4 Fase Terverifikasi' : `${total}/4 Fase Terisi`}
            </span>
          </div>

          {/* Pratinjau game */}
          <div className="flex flex-col gap-3">
            <div className="overflow-hidden rounded-xl border border-[#E5E2DC] bg-white shadow-card">
              <div className="flex h-8 items-center justify-between border-b border-[#E5E2DC] bg-white px-3.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E5E2DC]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E5E2DC]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E5E2DC]" />
                </div>
                <span className="label-micro text-[10px] uppercase tracking-wider text-text-taupe">
                  Pratinjau Artefak
                </span>
              </div>
              <ArtworkFrame student={student} className="aspect-video w-full" />
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E5E2DC] bg-white p-4 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="label-micro text-[10px] uppercase tracking-wider text-text-taupe">
                  Tautan Produksi Aktif
                </span>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined shrink-0 text-[17px] text-primary">
                    public
                  </span>
                  {gameUrl ? (
                    <a
                      href={gameUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate font-mono-tabular text-[13px] text-primary hover:underline"
                    >
                      {gameUrl}
                    </a>
                  ) : (
                    <span className="font-mono-tabular text-[13px] text-text-taupe">
                      Tautan game belum diisi
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 font-mono-tabular text-[11px] text-text-espresso">
                  {student.phase_2_tech || 'Teknologi belum diisi'}
                </span>
                {gameUrl ? (
                  <button
                    type="button"
                    onClick={() => setPlaying(true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white shadow-card transition-all hover:bg-brand-strong"
                  >
                    <span className="material-symbols-outlined text-[17px]">sports_esports</span>
                    <span>Mainkan Game</span>
                  </button>
                ) : (
                  <span className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg bg-surface-container px-5 py-2 text-sm text-charcoal-light">
                    Game Belum Tersedia
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Dokumentasi 4 fase */}
          <div className="flex flex-col gap-4 pt-1">
            <div className="flex flex-col justify-between gap-2 border-b border-[#E5E2DC] pb-3 sm:flex-row sm:items-end">
              <div>
                <span className="label-micro text-[11px] font-bold uppercase tracking-widest text-primary">
                  Dossier Kurikulum Portofolio
                </span>
                <h2 className="mt-0.5 font-serif-editorial text-2xl text-text-espresso">
                  Dokumentasi 4 Fase Pengembangan
                </h2>
              </div>
              <span className="self-start rounded-lg border border-[#cbddfb] bg-[#eef4fe] px-3 py-1 font-mono-tabular text-[11px] text-primary sm:self-auto">
                [ {total} / 4 Fase Terisi ]
              </span>
            </div>

            <PhaseCard
              phase={1}
              index="01"
              label="Fase 1 • Perencanaan Kurikulum"
              tag="Analisis Materi"
              title={material.title || 'Materi belum didokumentasikan'}
              body={student.phase_1_material}
              arabic={material.arabic}
              status={student.phase_1_material.trim() ? 'Terisi' : 'Kosong'}
              done={Boolean(student.phase_1_material.trim())}
              comments={byPhase[1]}
              canComment={isStaff}
              onAddComment={(body) => handleAddComment(1, body)}
              onDeleteComment={handleDeleteComment}
            />
            <PhaseCard
              phase={2}
              index="02"
              label="Fase 2 • Desain Sistem & Rekayasa"
              tag="Implementasi Teknis"
              title="Arsitektur & Teknologi Game"
              body={student.phase_2_tech}
              status={student.phase_2_tech.trim() ? 'Terisi' : 'Kosong'}
              done={Boolean(student.phase_2_tech.trim())}
              comments={byPhase[2]}
              canComment={isStaff}
              onAddComment={(body) => handleAddComment(2, body)}
              onDeleteComment={handleDeleteComment}
            />
            <PhaseCard
              phase={3}
              index="03"
              label="Fase 3 • Evaluasi Pembimbing"
              tag="Revisi Pedagogis"
              title="Catatan Bimbingan & Masukan Bu Nana"
              body={student.phase_3_feedback}
              status={student.phase_3_feedback.trim() ? 'Terisi' : 'Kosong'}
              done={Boolean(student.phase_3_feedback.trim())}
              quote
              comments={byPhase[3]}
              canComment={isStaff}
              onAddComment={(body) => handleAddComment(3, body)}
              onDeleteComment={handleDeleteComment}
            />
            <PhaseCard
              phase={4}
              index="04"
              label="Fase 4 • Publikasi Akhir"
              tag="Produksi & Uji Coba"
              title="Publikasi Game"
              body={
                gameUrl ? gameUrl : 'Tautan game belum dipublikasikan.'
              }
              status={gameUrl ? 'Online' : 'Kosong'}
              done={Boolean(gameUrl)}
              onPlay={gameUrl ? () => setPlaying(true) : undefined}
              comments={byPhase[4]}
              canComment={isStaff}
              onAddComment={(body) => handleAddComment(4, body)}
              onDeleteComment={handleDeleteComment}
            />
            {commentError && (
              <div className="rounded-lg border border-error/20 bg-error-container px-3 py-2 text-[12.5px] text-on-error-container">
                {commentError}
              </div>
            )}
            {!isStaff && comments.length > 0 && (
              <p className="font-mono-tabular text-[11px] text-text-taupe">
                Masuk sebagai Bu Nana / admin untuk membalas komentar tiap fase.
              </p>
            )}
          </div>

          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E5E2DC] pt-4 text-center sm:flex-row sm:text-left">
            <span className="font-mono-tabular text-[11px] text-text-taupe">
              Diperbarui {formatDate(student.updated_at)} • Jurusan Rekayasa Perangkat Lunak
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#E5E2DC] bg-white px-4 py-2.5 label-micro text-[11px] uppercase text-text-espresso transition-colors hover:border-text-taupe"
              >
                Tutup
              </button>
              {gameUrl && (
                <button
                  type="button"
                  onClick={() => setPlaying(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-5 py-2.5 label-micro text-[11px] uppercase text-white transition-colors hover:bg-brand-strong"
                >
                  <span className="material-symbols-outlined text-[14px]">sports_esports</span>
                  Uji Coba Game
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {playing && (
        <GamePlayer
          student={student}
          onClose={() => setPlaying(false)}
          onLeave={onClose}
        />
      )}
    </div>
  );
}

interface PhaseCardProps {
  phase: PhaseKey;
  index: string;
  label: string;
  tag: string;
  title: string;
  body: string;
  arabic?: string;
  status: string;
  done: boolean;
  quote?: boolean;
  onPlay?: () => void;
  comments: PhaseComment[];
  canComment: boolean;
  onAddComment: (body: string) => Promise<void>;
  onDeleteComment: (id: string) => Promise<void>;
}

function PhaseCard({
  index,
  label,
  tag,
  title,
  body,
  arabic,
  status,
  done,
  quote,
  onPlay,
  comments,
  canComment,
  onAddComment,
  onDeleteComment,
}: PhaseCardProps) {
  const isQuote = quote && done;
  return (
    <div
      className={`rounded-xl border ${
        isQuote
          ? 'border-[#e2dacf] bg-white'
          : 'border-[#E5E2DC] bg-white shadow-soft transition-all hover:border-accent-border hover:shadow-card'
      }`}
    >
      <div className="flex flex-col justify-between gap-4 p-5 md:flex-row md:items-start">
        <div className="flex items-start gap-4">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono-tabular text-xs font-bold ${
              done
                ? 'border-brand/20 bg-brand/5 text-primary'
                : 'border-[#E5E2DC] bg-surface-container text-charcoal-light'
            }`}
          >
            {index}
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`label-micro text-[11px] uppercase tracking-wider ${
                  isQuote ? 'font-bold text-secondary' : 'text-text-taupe'
                }`}
              >
                {label}
              </span>
              <span className="h-1 w-1 rounded-full bg-[#c4cbd6]" />
              <span
                className={`rounded-lg px-1.5 py-0.5 font-mono-tabular text-[10px] ${
                  isQuote
                    ? 'bg-secondary/10 text-secondary'
                    : 'bg-[#fff0bf] text-[#6b5200]'
                }`}
              >
                {tag}
              </span>
            </div>
            <h3 className="font-serif-editorial text-lg font-medium text-text-espresso">
              {title}
            </h3>
            {/* Isi yang identik dengan judul tidak ditampilkan ulang (fase 1
                sering diisi kalimat yang sama pada judul dan deskripsi). */}
            {!isQuote && body.trim() && body.trim().toLowerCase() !== title.trim().toLowerCase() && (
              <p className="break-words text-[13px] leading-relaxed text-text-taupe">
                {body}
              </p>
            )}
            {isQuote && (
              <blockquote className="my-1 border-l-2 border-secondary/60 pl-3.5 font-serif-editorial text-[15px] italic leading-relaxed text-text-espresso">
                “{body}”
              </blockquote>
            )}
            {!body.trim() && !isQuote && (
              <p className="break-words text-[13px] leading-relaxed text-text-taupe">
                Belum diisi oleh siswa.
              </p>
            )}
            {arabic && (
              <div className="mt-1 flex flex-wrap items-center gap-2 border-t border-[#f0eae1] pt-2">
                <span className="font-mono-tabular text-xs text-text-taupe">Materi:</span>
                <span
                  className="rounded-lg border border-[#E5E2DC] bg-white px-2 py-0.5 font-arabic text-base text-primary"
                  dir="rtl"
                  lang="ar"
                >
                  {arabic}
                </span>
              </div>
            )}
            {onPlay && (
              <button
                type="button"
                onClick={onPlay}
                className="mt-1 inline-flex w-fit items-center gap-1 font-mono-tabular text-xs text-primary hover:underline"
              >
                <span className="material-symbols-outlined text-[15px]">sports_esports</span>
                Mainkan di sini
              </button>
            )}
          </div>
        </div>
        <div className="shrink-0 md:min-w-[120px] md:text-right">
          <span
            className={`block font-mono-tabular text-xs font-medium ${
              done ? 'text-primary' : 'text-charcoal-light'
            }`}
          >
            Status: {status}
          </span>
          <span className="font-mono-tabular text-[10px] text-text-taupe">11 RPL SMKN 6</span>
        </div>
      </div>

      <CommentThread
        comments={comments}
        canComment={canComment}
        onAdd={onAddComment}
        onDelete={onDeleteComment}
      />
    </div>
  );
}

function CommentThread({
  comments,
  canComment,
  onAdd,
  onDelete,
}: {
  comments: PhaseComment[];
  canComment: boolean;
  onAdd: (body: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function remove(id: string) {
    setLocalError(null);
    try {
      await onDelete(id);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Gagal menghapus komentar.');
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || busy) return;
    setBusy(true);
    setLocalError(null);
    try {
      await onAdd(draft);
      setDraft('');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Gagal mengirim komentar.');
    } finally {
      setBusy(false);
    }
  }

  if (comments.length === 0 && !canComment) return null;

  return (
    <div className="border-t border-[#ece5da] bg-[#fdfaf4] px-5 py-4">
      <div className="mb-2 flex items-center gap-2">
        <span className="material-symbols-outlined text-[16px] text-secondary">
          forum
        </span>
        <span className="label-micro text-[10.5px] font-bold uppercase tracking-wider text-secondary">
          Komentar Pembimbing
        </span>
        {comments.length > 0 && (
          <span className="rounded-lg bg-secondary/10 px-1.5 py-0.5 font-mono-tabular text-[10px] text-secondary">
            {comments.length}
          </span>
        )}
      </div>

      {comments.length > 0 && (
        <ul className="mb-3 space-y-2">
          {comments.map((comment) => (
            <li
              key={comment.id}
              className="rounded-lg border border-[#ece5da] bg-white px-3 py-2 shadow-soft"
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-mono-tabular text-[10.5px] font-medium text-primary">
                  <span className="material-symbols-outlined text-[14px]">
                    verified_user
                  </span>
                  {comment.author_name}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-[10px] text-text-taupe">
                    {formatDate(comment.created_at)}
                  </span>
                  {canComment && (
                    <button
                      type="button"
                      onClick={() => void remove(comment.id)}
                      title="Hapus komentar"
                      className="text-[#b9b1a4] transition-colors hover:text-error"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        delete
                      </span>
                    </button>
                  )}
                </div>
              </div>
              <p className="whitespace-pre-line text-[12.5px] leading-relaxed text-text-espresso">
                {comment.body}
              </p>
            </li>
          ))}
        </ul>
      )}

      {canComment ? (
        <form onSubmit={submit} className="flex flex-col gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            maxLength={1000}
            placeholder="Tulis catatan/koreksi untuk fase ini sebagai Bu Nana..."
            className="w-full resize-none rounded-lg border border-[#e2dacf] bg-white px-3 py-2 text-[12.5px] leading-relaxed text-text-espresso outline-none focus:border-brand"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tabular text-[10px] text-text-taupe">
              {draft.trim().length}/1000 karakter
            </span>
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 label-micro text-[10.5px] uppercase tracking-wider text-white transition-colors hover:bg-brand-strong disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[14px]">
                {busy ? 'hourglass_top' : 'send'}
              </span>
              {busy ? 'Mengirim...' : 'Kirim Komentar'}
            </button>
          </div>
          {localError && (
            <p className="font-mono-tabular text-[10.5px] text-error">{localError}</p>
          )}
        </form>
      ) : (
        comments.length === 0 && (
          <p className="font-mono-tabular text-[10.5px] text-text-taupe">
            Belum ada komentar untuk fase ini.
          </p>
        )
      )}
    </div>
  );
}
