import { useEffect, useState } from 'react';
import type { Account } from '../types';
import ArtworkFrame from './ArtworkFrame';
import InitialAvatar from './InitialAvatar';
import { embedKind, hostLabel, normalizeUrl } from '../lib/embed';
import { padAbsen } from '../lib/format';
import { lockBodyScroll } from '../lib/scrollLock';
import { useFocusTrap } from '../lib/focusTrap';

interface Props {
  student: Account;
  onClose: () => void;
  /** Dipanggil saat game dibuka di tab baru — biasanya ikut menutup modal induk. */
  onLeave?: () => void;
}

/**
 * Pemutar game di dalam aplikasi. Game yang mengizinkan penyematan dimuat
 * langsung lewat <iframe>; game yang memblokir iframe (WordWall, ChatGPT Site)
 * menampilkan panel penjelasan + tombol buka tab baru.
 */
export default function GamePlayer({ student, onClose, onLeave }: Props) {
  const url = normalizeUrl(student.phase_4_game_url);
  const kind = embedKind(url);
  const [loaded, setLoaded] = useState(false);
  const host = hostLabel(url);
  const handleExternal = () => {
    onClose();
    onLeave?.();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  useEffect(() => lockBodyScroll(), []);

  const dialogRef = useFocusTrap<HTMLDivElement>();

  return (
    <div
      className="animate-overlay fixed inset-0 z-[60] flex flex-col bg-[#191c1b]/70 backdrop-blur-[3px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Game ${student.full_name}`}
        tabIndex={-1}
        className="animate-panel m-auto flex h-full w-full max-w-6xl flex-col overflow-hidden bg-[#FFFDF9] sm:h-[92vh] sm:rounded-2xl sm:border sm:border-[#E5E2DC] sm:shadow-float"
      >
        {/* Bilah atas ala jendela arsip */}
        <div className="flex flex-col gap-3 border-b border-[#E5E2DC] bg-[#FAF6F0] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <InitialAvatar
              name={student.full_name}
              absen={student.absen}
              src={student.avatar_url}
              size={36}
              rounded="rounded-lg"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="label-micro text-[10px] font-bold uppercase tracking-wider text-secondary">
                  [{padAbsen(student.absen)}]
                </span>
                <span className="truncate font-serif-editorial text-[15px] font-medium text-text-espresso">
                  {student.full_name}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="truncate font-mono-tabular text-[10.5px] text-text-taupe">
                  {host}
                </span>
                {student.phase_2_tech && (
                  <span className="rounded-lg border border-[#e2dacf] bg-white px-1.5 py-0.5 label-micro text-[9.5px] uppercase tracking-wide text-text-taupe">
                    {student.phase_2_tech}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleExternal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-3 py-1.5 label-micro text-[10.5px] uppercase tracking-wider text-primary transition-colors hover:bg-surface-container"
            >
              <span className="material-symbols-outlined text-[14px]">open_in_new</span>
              Tab Baru
            </a>
            <button
              type="button"
              onClick={onClose}
              className="group inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white/60 px-2.5 py-1.5 font-mono-tabular text-[10.5px] text-text-taupe transition-colors hover:border-text-taupe hover:text-text-espresso"
            >
              <span>Tutup</span>
              <span className="label-micro text-[10px] uppercase tracking-wider opacity-70">Esc</span>
              <span className="text-xs transition-transform group-hover:rotate-90">✕</span>
            </button>
          </div>
        </div>

        {/* Isi pemutar */}
        {kind === 'frame' ? (
          <div className="relative flex-1 bg-[#F1ECE2]">
            {!loaded && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#FAF6F0]">
                <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#dcd6c8] border-t-primary" />
                <span className="label-micro text-[11px] uppercase tracking-wider text-text-taupe">
                  Memuat game dari {host}...
                </span>
              </div>
            )}
            <iframe
              src={url}
              title={`Game ${student.full_name}`}
              onLoad={() => setLoaded(true)}
              allow="fullscreen; autoplay; clipboard-write; encrypted-media; pointer-lock; gamepad"
              referrerPolicy="no-referrer-when-downgrade"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation"
              className="h-full w-full border-0 bg-white"
            />
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 overflow-y-auto bg-[#FAF6F0] p-6 sm:p-10">
            <div className="w-full max-w-xl overflow-hidden rounded-xl border border-[#E5E2DC] bg-white shadow-card">
              <ArtworkFrame student={student} className="aspect-video w-full" />
            </div>

            <div className="max-w-xl text-center">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2dacf] bg-gold-soft px-2.5 py-1 label-micro text-[10px] uppercase tracking-wider text-gold">
                <span className="material-symbols-outlined text-[13px]">lock</span>
                Penyematan dibatasi {host}
              </span>
              <h2 className="mt-3 font-serif-editorial text-2xl font-medium leading-snug text-text-espresso">
                Game ini harus dibuka di tab baru
              </h2>
              <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-text-taupe">
                {host} mengirim header keamanan{' '}
                <code className="rounded-lg bg-white px-1 py-0.5 font-mono-tabular text-[11.5px] text-text-espresso">
                  X-Frame-Options
                </code>{' '}
                yang melarang halaman ditampilkan di dalam situs lain. Tekan tombol di
                bawah untuk memainkannya — tetap aman dan tanpa perlu kembali ke katalog.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleExternal}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white shadow-card transition-all hover:bg-accent-strong"
                >
                  <span className="material-symbols-outlined text-[17px]">sports_esports</span>
                  Mainkan di Tab Baru
                  <span className="font-mono-tabular text-xs">↗</span>
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-4 py-2.5 label-micro text-[10.5px] uppercase tracking-wider text-text-taupe transition-colors hover:text-text-espresso"
                >
                  Kembali ke Katalog
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
