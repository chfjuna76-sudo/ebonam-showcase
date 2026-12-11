import type { ReactNode } from 'react';

interface Props {
  eyebrow?: ReactNode;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** Baris statistik yang ditumpuk di atas foto (bawah banner). */
  stats?: ReactNode;
  /** Tampilkan maskot ebonam di sisi kanan (dipakai katalog saja). */
  showMascot?: boolean;
  /** Selubung konten di dalam banner (default: container dashboard). */
  containerClass?: string;
}

const DEFAULT_CONTAINER =
  'mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-14';

/**
 * Banner foto full-bleed (penuh kiri–kanan layar) untuk bagian atas
 * dashboard dan katalog: foto gedung SMKN 6 dengan scrim biru perisai
 * agar teks putih tetap terbaca, plus strip aksen kuning logo.
 * Tinggi dinaikkan agar foto tampil lebih utuh, dan teks + statistik
 * menempel di bagian bawah sehingga tidak melewati searchbar.
 */
export default function DashboardBanner({
  eyebrow,
  title,
  description,
  actions,
  stats,
  showMascot = false,
  containerClass = DEFAULT_CONTAINER,
}: Props) {
  return (
    <section className="relative flex min-h-[400px] w-full flex-col overflow-hidden sm:min-h-[440px] lg:min-h-[492px]">
      <img
        src="/assets/smkn6-gerbang.webp"
        alt="Gedung SMKN 6 Jakarta Selatan"
        className="absolute inset-0 h-full w-full object-cover object-center"
        decoding="async"
      />
      {/* Scrim biru perisai: gelap di kiri (tempat teks), terang ke kanan */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0b2a6b]/95 via-[#123a86]/85 to-[#2a5cb4]/45" />
      <div className="absolute inset-0 bg-[#0b1f4a]/25" />
      {/* Scrim bawah: menggelapkan bagian bawah foto agar teks & statistik tetap terbaca */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#04122f]/75 via-[#04122f]/25 to-transparent" />
      {/* Strip aksen kuning logo SMKN 6 */}
      <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#e8a900] via-[#ffc72c] to-[#ffd95c]" />

      <div
        className={`relative flex flex-1 flex-col justify-center py-8 sm:py-10 lg:py-12 ${containerClass}`}
      >
        <div className="flex flex-col items-stretch gap-5">
          {/* Maskot ebonam — mobile: di tengah alur teks; desktop: mengambang di kanan */}
          {showMascot && (
            <img
              src="/assets/logo-portofolio-96.png"
              alt="Maskot Portofolio"
              className="mb-1 h-32 w-32 self-center object-contain drop-shadow-[0_6px_16px_rgba(0,0,0,0.4)] sm:absolute sm:right-8 sm:top-40 sm:z-10 sm:mb-0 sm:h-40 sm:w-40 lg:right-14 lg:top-44 lg:h-48 lg:w-48"
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-6 sm:gap-7">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div className="min-w-0 max-w-2xl space-y-2 lg:max-w-3xl">
                {eyebrow && (
                  <div className="flex flex-wrap items-center gap-2 label-micro text-[11px] uppercase tracking-widest text-white">
                    <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#ffc72c]" />
                    {eyebrow}
                  </div>
                )}
                <h1 className="text-balance font-serif-editorial text-3xl leading-tight tracking-tight text-white sm:text-4xl">
                  {title}
                </h1>
                {description && (
                  <p className="max-w-2xl text-balance text-[15px] leading-relaxed text-white sm:text-base lg:max-w-3xl">
                    {description}
                  </p>
                )}
              </div>
              {actions && (
                <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
              )}
            </div>

            {stats && (
              <div className={`border-t border-white/25 pt-5 ${showMascot ? 'sm:border-t-0' : ''}`}>{stats}</div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
