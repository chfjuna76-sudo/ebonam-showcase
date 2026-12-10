import type { ReactNode } from 'react';

interface Props {
  eyebrow?: ReactNode;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** Selubung konten di dalam banner (default: container dashboard). */
  containerClass?: string;
}

const DEFAULT_CONTAINER =
  'mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-14';

/**
 * Banner foto full-bleed (penuh kiri–kanan layar) untuk bagian atas
 * dashboard dan katalog: foto gedung SMKN 6 dengan scrim biru perisai
 * agar teks putih tetap terbaca, plus strip aksen kuning–hijau logo.
 */
export default function DashboardBanner({
  eyebrow,
  title,
  description,
  actions,
  containerClass = DEFAULT_CONTAINER,
}: Props) {
  return (
    <section className="relative w-full overflow-hidden">
      <img
        src="/assets/smkn6-gerbang.webp"
        alt="Gedung SMKN 6 Jakarta Selatan"
        className="absolute inset-0 h-full w-full object-cover object-center"
        decoding="async"
      />
      {/* Scrim biru perisai: gelap di kiri (tempat teks), terang ke kanan */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0b2a6b]/95 via-[#123a86]/85 to-[#2a5cb4]/45" />
      <div className="absolute inset-0 bg-[#0b1f4a]/25" />
      {/* Strip aksen kuning–hijau logo SMKN 6 */}
      <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#ffc72c] via-[#f5c518] to-[#2e7d32]" />

      <div
        className={`relative flex flex-col justify-between gap-6 py-10 sm:py-12 lg:flex-row lg:items-end lg:py-14 ${containerClass}`}
      >
        <div className="max-w-2xl space-y-2">
          {eyebrow && (
            <div className="flex flex-wrap items-center gap-2 label-micro text-[11px] uppercase tracking-widest text-white/85">
              <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#ffc72c]" />
              {eyebrow}
            </div>
          )}
          <h1 className="font-serif-editorial text-3xl leading-tight tracking-tight text-white sm:text-4xl">
            {title}
          </h1>
          {description && (
            <p className="max-w-xl text-sm leading-relaxed text-white/85">{description}</p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
    </section>
  );
}
