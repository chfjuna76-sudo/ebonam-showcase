import { useEffect } from 'react';
import type { Account } from '../types';
import InitialAvatar from './InitialAvatar';
import ArtworkFrame from './ArtworkFrame';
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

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
        aria-labelledby="detail-student-name"
        className="animate-panel relative my-auto w-full max-w-4xl overflow-hidden rounded-xl border border-[#E5E2DC] bg-[#FFFDF9] shadow-[0_12px_48px_rgba(25,28,27,0.12)]"
      >
        <div className="h-1 w-full bg-gradient-to-r from-primary-container via-primary to-[#45645e]" />

        {/* Header metadata */}
        <div className="flex flex-col justify-between gap-3 border-b border-[#E5E2DC] bg-[#FAF6F0] px-5 pb-4 pt-5 sm:flex-row sm:items-center sm:px-8">
          <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-primary">
            Absen {padAbsen(student.absen)} • 11 RPL SMKN 6 Jakarta
          </span>
          <button
            type="button"
            onClick={onClose}
            className="group inline-flex items-center gap-1.5 self-end rounded border border-[#E5E2DC] bg-white/60 px-2.5 py-1 font-mono-tabular text-[11px] text-text-taupe transition-colors hover:border-text-taupe hover:text-text-espresso sm:self-auto"
          >
            <span>TUTUP [ESC]</span>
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
                <p className="mb-1 mt-1 font-mono-tabular text-[11px] uppercase tracking-wide text-primary">
                  {material.title || 'Materi belum didokumentasikan'}
                </p>
                <p className="max-w-xl text-[13px] leading-relaxed text-text-taupe">
                  {student.bio || 'Belum ada deskripsi profil.'}
                </p>
              </div>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-2 rounded border px-3 py-1 font-mono-tabular text-[11px] ${
                complete
                  ? 'border-[#c6ebdd] bg-[#f0f5f2] text-primary'
                  : 'border-[#e2dacf] bg-[#FAF6F0] text-secondary'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${complete ? 'bg-emerald-600' : 'bg-secondary'}`}
              />
              {complete ? '4 Fase Terverifikasi' : `${total}/4 Fase Terisi`}
            </span>
          </div>

          {/* Pratinjau game */}
          <div className="flex flex-col gap-3">
            <div className="overflow-hidden rounded-lg border border-[#E5E2DC] bg-white shadow-[0_2px_12px_rgba(44,37,32,0.04)]">
              <div className="flex h-8 items-center justify-between border-b border-[#E5E2DC] bg-[#FAF6F0] px-3.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E5E2DC]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E5E2DC]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E5E2DC]" />
                </div>
                <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-text-taupe">
                  Pratinjau Artefak
                </span>
              </div>
              <ArtworkFrame student={student} className="aspect-video w-full" />
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-lg border border-[#E5E2DC] bg-[#FAF6F0] p-4 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-col gap-1">
                <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-text-taupe">
                  Tautan Produksi Aktif
                </span>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined shrink-0 text-[17px] text-primary">
                    public
                  </span>
                  {student.phase_4_game_url ? (
                    <a
                      href={student.phase_4_game_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate font-mono-tabular text-[13px] text-primary hover:underline"
                    >
                      {student.phase_4_game_url}
                    </a>
                  ) : (
                    <span className="font-mono-tabular text-[13px] text-text-taupe">
                      Tautan game belum diisi
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded border border-[#E5E2DC] bg-white px-3 py-1.5 font-mono-tabular text-[11px] text-text-espresso">
                  {student.phase_2_tech || 'Teknologi belum diisi'}
                </span>
                {student.phase_4_game_url ? (
                  <a
                    href={student.phase_4_game_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded bg-primary-container px-5 py-2 text-sm font-medium text-[#FFFDF9] shadow-sm transition-colors hover:bg-primary"
                  >
                    <span>Mainkan Game</span>
                    <span className="font-mono-tabular text-xs">↗</span>
                  </a>
                ) : (
                  <span className="inline-flex cursor-not-allowed items-center gap-2 rounded bg-surface-container px-5 py-2 text-sm text-charcoal-light">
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
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-widest text-primary">
                  Dossier Kurikulum Portofolio
                </span>
                <h2 className="mt-0.5 font-serif-editorial text-2xl text-text-espresso">
                  Dokumentasi 4 Fase Pengembangan
                </h2>
              </div>
              <span className="self-start rounded border border-[#c6ebdd] bg-[#f0f5f2] px-3 py-1 font-mono-tabular text-[11px] text-primary sm:self-auto">
                [ {total} / 4 Fase Terisi ]
              </span>
            </div>

            <PhaseCard
              index="01"
              label="Fase 1 • Perencanaan Kurikulum"
              tag="Analisis Materi"
              title={material.title || 'Materi belum didokumentasikan'}
              body={student.phase_1_material}
              arabic={material.arabic}
              status={student.phase_1_material ? 'Terisi' : 'Kosong'}
              done={Boolean(student.phase_1_material)}
            />
            <PhaseCard
              index="02"
              label="Fase 2 • Desain Sistem & Rekayasa"
              tag="Implementasi Teknis"
              title="Arsitektur & Teknologi Game"
              body={student.phase_2_tech}
              status={student.phase_2_tech ? 'Terisi' : 'Kosong'}
              done={Boolean(student.phase_2_tech)}
            />
            <PhaseCard
              index="03"
              label="Fase 3 • Evaluasi Pembimbing"
              tag="Revisi Pedagogis"
              title="Catatan Bimbingan & Masukan Bu Nana"
              body={student.phase_3_feedback}
              status={student.phase_3_feedback ? 'Terisi' : 'Kosong'}
              done={Boolean(student.phase_3_feedback)}
              quote
            />
            <PhaseCard
              index="04"
              label="Fase 4 • Publikasi Akhir"
              tag="Produksi & Uji Coba"
              title="Deployment & Verifikasi Sidang"
              body={
                student.phase_4_game_url
                  ? student.phase_4_game_url
                  : 'Tautan game belum dipublikasikan.'
              }
              status={student.phase_4_game_url ? 'Online' : 'Kosong'}
              done={Boolean(student.phase_4_game_url)}
              link={student.phase_4_game_url}
            />
          </div>

          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E5E2DC] pt-4 text-center sm:flex-row sm:text-left">
            <span className="font-mono-tabular text-[11px] text-text-taupe">
              Diperbarui {formatDate(student.updated_at)} • Jurusan Rekayasa Perangkat Lunak
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-[#E5E2DC] bg-white px-4 py-2 font-mono-tabular text-[11px] uppercase text-text-espresso transition-colors hover:border-text-taupe"
              >
                Tutup
              </button>
              {student.phase_4_game_url && (
                <a
                  href={student.phase_4_game_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded bg-primary-container px-5 py-2 font-mono-tabular text-[11px] uppercase text-[#FFFDF9] transition-colors hover:bg-primary"
                >
                  Uji Coba Game ↗
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PhaseCardProps {
  index: string;
  label: string;
  tag: string;
  title: string;
  body: string;
  arabic?: string;
  status: string;
  done: boolean;
  quote?: boolean;
  link?: string;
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
  link,
}: PhaseCardProps) {
  const isQuote = quote && done;
  return (
    <div
      className={`flex flex-col justify-between gap-4 rounded-lg border p-5 md:flex-row md:items-start ${
        isQuote
          ? 'border-[#e2dacf] bg-[#FAF6F0]'
          : 'border-[#E5E2DC] bg-[#FFFDF9] transition-colors hover:border-[#cfc9be]'
      }`}
    >
      <div className="flex items-start gap-4">
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded border font-mono-tabular text-xs font-bold ${
            done
              ? 'border-primary/20 bg-primary/5 text-primary'
              : 'border-[#E5E2DC] bg-surface-container text-charcoal-light'
          }`}
        >
          {index}
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`font-mono-tabular text-[11px] uppercase tracking-wider ${
                isQuote ? 'font-bold text-secondary' : 'text-text-taupe'
              }`}
            >
              {label}
            </span>
            <span className="h-1 w-1 rounded-full bg-[#c1c8c5]" />
            <span
              className={`rounded px-1.5 py-0.5 font-mono-tabular text-[10px] ${
                isQuote
                  ? 'bg-secondary/10 text-secondary'
                  : 'bg-emerald-50 text-emerald-800'
              }`}
            >
              {tag}
            </span>
          </div>
          <h3 className="font-serif-editorial text-lg font-medium text-text-espresso">
            {title}
          </h3>
          {isQuote ? (
            <blockquote className="my-1 border-l-2 border-secondary/60 pl-3.5 font-serif-editorial text-[15px] italic leading-relaxed text-text-espresso">
              “{body}”
            </blockquote>
          ) : (
            <p className="break-words text-[13px] leading-relaxed text-text-taupe">
              {body || 'Belum diisi oleh siswa.'}
            </p>
          )}
          {arabic && (
            <div className="mt-1 flex flex-wrap items-center gap-2 border-t border-[#f0eae1] pt-2">
              <span className="font-mono-tabular text-xs text-text-taupe">Materi:</span>
              <span
                className="rounded border border-[#E5E2DC] bg-[#FAF6F0] px-2 py-0.5 font-arabic text-base text-primary"
                dir="rtl"
              >
                {arabic}
              </span>
            </div>
          )}
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 font-mono-tabular text-xs text-primary hover:underline"
            >
              <span className="material-symbols-outlined text-[15px]">verified</span>
              Buka tautan game ↗
            </a>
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
  );
}
