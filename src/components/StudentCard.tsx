import type { Account } from '../types';
import { useState } from 'react';
import ArtworkFrame from './ArtworkFrame';
import GamePlayer from './GamePlayer';
import InitialAvatar from './InitialAvatar';
import { completionLabel, padAbsen, splitMaterial } from '../lib/format';

interface Props {
  student: Account;
  onOpen: (student: Account) => void;
}

export default function StudentCard({ student, onOpen }: Props) {
  const [playing, setPlaying] = useState(false);
  const material = splitMaterial(student.phase_1_material);
  const tech = student.phase_2_tech || 'Belum ditentukan';
  const complete = completionLabel(student) === 'Lengkap';

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-border-archive bg-surface-card shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-accent-border hover:shadow-lift">
      <ArtworkFrame student={student} className="aspect-[16/9] w-full" />

      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular text-xs font-bold text-secondary">
              [{padAbsen(student.absen)}]
            </span>
            <span className="truncate font-mono-tabular text-[11px] text-charcoal-light">
              {tech}
            </span>
          </div>
          <div className="mb-2 flex items-center gap-2.5">
            <InitialAvatar
              name={student.full_name}
              absen={student.absen}
              src={student.avatar_url}
              size={32}
            />
            <h3 className="font-serif-editorial text-xl font-medium leading-snug text-charcoal">
              {student.full_name}
            </h3>
          </div>
          <div className="mb-1 flex flex-wrap gap-1.5">
            {material.title && (
              <span className="line-clamp-1 rounded-full border border-border-archive bg-surface-low px-2.5 py-1 label-micro text-[10px] uppercase tracking-wide text-charcoal-muted">
                {material.title}
              </span>
            )}
            <span
              className={`rounded-md px-2 py-0.5 label-micro text-[10px] uppercase tracking-wide ${
                complete
                  ? 'bg-accent-soft text-accent'
                  : 'bg-gold-soft text-gold'
              }`}
            >
              {completionLabel(student)}
            </span>
          </div>
        </div>

        <div className="flex items-stretch gap-2">
          <button
            type="button"
            onClick={() => onOpen(student)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-archive bg-surface-low px-3 py-2.5 text-sm font-medium text-primary transition-colors hover:border-accent-border hover:bg-accent-soft"
          >
            <span>Lihat Detail</span>
            <span className="material-symbols-outlined text-[13px]">arrow_forward</span>
          </button>
          {student.phase_4_game_url.trim() && (
            <button
              type="button"
              onClick={() => setPlaying(true)}
              title="Mainkan game di sini"
              aria-label={`Mainkan game ${student.full_name}`}
              className="flex items-center justify-center rounded-lg bg-primary px-3 py-2.5 text-white shadow-soft transition-colors hover:bg-accent-strong"
            >
              <span className="material-symbols-outlined text-[16px]">sports_esports</span>
            </button>
          )}
        </div>
      </div>

      {playing && <GamePlayer student={student} onClose={() => setPlaying(false)} />}
    </article>
  );
}
