import type { Account } from '../types';
import { splitMaterial } from '../lib/format';

interface Props {
  student: Account;
  className?: string;
  /** Tampilkan label judul di bawah pratinjau Arab. */
  showCaption?: boolean;
}

/**
 * Bingkai pratinjau karya. Bila screenshot belum diunggah, tampilkan
 * ilustrasi placeholder tipografis Arab yang rapi (bukan kotak kosong).
 */
export default function ArtworkFrame({ student, className = '', showCaption = true }: Props) {
  const { title, arabic } = splitMaterial(student.phase_1_material);

  if (student.phase_4_screenshot_url) {
    return (
      <div className={`relative overflow-hidden bg-surface-container-low ${className}`}>
        <img
          src={student.phase_4_screenshot_url}
          alt={`Tangkapan layar game ${student.full_name}`}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden border-b border-border-archive bg-gradient-to-br from-[#f4f7f5] via-[#f8f5ee] to-[#f1ece2] px-5 text-center ${className}`}
    >
      <div className="pointer-events-none absolute inset-0 opacity-[0.5]">
        <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full border border-[#dcd6c8]" />
        <div className="absolute -bottom-8 -left-4 h-28 w-28 rounded-full border border-[#dcd6c8]" />
      </div>
      {arabic ? (
        <span className="font-arabic relative text-[26px] leading-snug text-primary" dir="rtl">
          {arabic}
        </span>
      ) : (
        <span className="material-symbols-outlined relative text-[30px] text-[#a9b3ad]">
          sports_esports
        </span>
      )}
      {showCaption && (
        <span className="relative mt-2 line-clamp-1 font-mono-tabular text-[11px] text-charcoal-light">
          {title || 'Belum ada materi'}
        </span>
      )}
      {!student.phase_4_screenshot_url && (
        <span className="absolute left-2 top-2 rounded-sm border border-[#e2dacf] bg-white/70 px-1.5 py-0.5 font-mono-tabular text-[9px] uppercase tracking-wider text-charcoal-light">
          Pratinjau
        </span>
      )}
    </div>
  );
}
