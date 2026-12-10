import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Account } from '../types';
import { listStudents } from '../lib/api';
import { isComplete, padAbsen, splitMaterial } from '../lib/format';
import StudentCard from '../components/StudentCard';
import DetailModal from '../components/DetailModal';

const BUILDING_IMAGE = '/assets/gedung-smkn6.webp';

type StatusFilter = 'all' | 'complete' | 'incomplete';
type SortKey = 'absen-asc' | 'absen-desc' | 'name-asc';

export default function CatalogPage() {
  const [students, setStudents] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [tech, setTech] = useState('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<SortKey>('absen-asc');
  const [selected, setSelected] = useState<Account | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    listStudents()
      .then((data) => {
        if (active) {
          setStudents(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Gagal memuat katalog.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const techOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s.phase_2_tech.trim()) set.add(s.phase_2_tech.trim());
    });
    return Array.from(set);
  }, [students]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const result = students.filter((student) => {
      const material = splitMaterial(student.phase_1_material);
      const haystack = [
        student.full_name,
        padAbsen(student.absen),
        student.absen != null ? String(student.absen) : '',
        material.title,
        material.arabic,
        student.phase_2_tech,
        student.phase_4_game_url,
      ]
        .join(' ')
        .toLowerCase();
      const matchQuery = !term || haystack.includes(term);
      const matchTech = tech === 'all' || student.phase_2_tech.trim() === tech;
      const complete = isComplete(student);
      const matchStatus =
        status === 'all' || (status === 'complete' ? complete : !complete);
      return matchQuery && matchTech && matchStatus;
    });

    result.sort((a, b) => {
      if (sort === 'name-asc') return a.full_name.localeCompare(b.full_name, 'id');
      const av = a.absen ?? 0;
      const bv = b.absen ?? 0;
      return sort === 'absen-asc' ? av - bv : bv - av;
    });
    return result;
  }, [students, query, tech, status, sort]);

  const totalGames = students.length;

  return (
    <main className="w-full">
      {/* Hero */}
      <section className="mx-auto max-w-[1360px] px-6 pb-14 pt-14 lg:px-12">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="flex flex-col justify-center lg:col-span-7">
            <div className="mb-3 inline-flex flex-wrap items-center gap-2 label-micro text-xs uppercase tracking-widest text-secondary">
              <span>Portofolio Kelas 11</span>
              <span>•</span>
              <span>SMKN 6 Jakarta</span>
            </div>
            <h1 className="mb-5 font-serif-editorial text-4xl font-normal leading-[1.15] tracking-tight text-primary sm:text-5xl lg:text-[54px]">
              Katalog 36 Game Edukasi
              <br className="hidden sm:inline" /> Bahasa Arab
            </h1>
            <p className="mb-10 max-w-xl font-serif-editorial text-base italic leading-relaxed text-charcoal-muted sm:text-lg">
              Kumpulan 36 karya game edukasi bahasa Arab dari siswa kelas 11 RPL
              SMKN 6 Jakarta.
            </p>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-border-archive pt-6 sm:gap-x-12">
              <Stat value="36" label="Siswa Pengembang" />
              <Divider />
              <Stat value={String(totalGames)} label="Game Pembelajaran" accent />
              <Divider />
              <Stat value="4 Fase" label="Fase Dokumentasi" />
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-border-archive bg-surface-card p-2 shadow-card">
              <div className="relative aspect-[16/10] overflow-hidden rounded-lg bg-surface-low">
                <img
                  src={BUILDING_IMAGE}
                  alt="Gedung SMKN 6 Jakarta Selatan"
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.02]"
                />
              </div>
              <div className="flex items-center gap-2.5 p-3">
                <img
                  src="/assets/logo-smkn6.png"
                  alt="Logo SMKN 6 Jakarta"
                  className="h-8 w-8 shrink-0 rounded-full object-contain ring-1 ring-border-archive"
                />
                <span className="block text-xs leading-snug text-charcoal-light">
                  SMKN 6 Jakarta Selatan
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Search & filter */}
      <section className="z-30 border-y border-border-archive bg-surface/95 py-4 backdrop-blur-md md:sticky md:top-[var(--app-header-h)] md:transition-[top] md:duration-300 md:ease-out md:motion-reduce:transition-none">
        <div className="mx-auto max-w-[1360px] px-6 lg:px-12">
          <div className="flex flex-col items-stretch justify-between gap-4 md:flex-row md:items-center">
            <div className="relative max-w-lg flex-1">
              <span className="material-symbols-outlined absolute left-3 top-2.5 text-[18px] text-charcoal-light">
                search
              </span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full rounded-lg border border-border-archive bg-surface-card py-2 pl-9 pr-4 text-sm text-charcoal transition-all placeholder:text-charcoal-light focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder="Cari nama siswa, materi Arab, nomor absen, atau engine..."
                type="search"
                aria-label="Cari nama siswa, materi Arab, nomor absen, atau engine"
                aria-controls="katalog-grid"
              />
            </div>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative min-w-0">
                <div className="no-scrollbar -mx-1 flex min-w-0 items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
                  <TechButton active={tech === 'all'} onClick={() => setTech('all')}>
                    Semua
                  </TechButton>
                  {techOptions.map((option) => (
                    <TechButton
                      key={option}
                      active={tech === option}
                      onClick={() => setTech(option)}
                    >
                      {option}
                    </TechButton>
                  ))}
                </div>
                {/* Petunjuk halus bahwa daftar chip dapat digeser ke samping. */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-surface/95 to-transparent lg:hidden"
                />
              </div>
              <div className="flex items-center gap-2 lg:shrink-0">
                <div className="relative flex flex-1 items-center gap-2 lg:flex-none">
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StatusFilter)}
                    aria-label="Filter status kelengkapan"
                    className="w-full cursor-pointer appearance-none rounded-lg border border-border-archive bg-surface-card py-1.5 pl-3 pr-7 text-sm font-medium text-charcoal focus:border-primary focus:outline-none lg:w-auto"
                  >
                    <option value="all">Semua Status</option>
                    <option value="complete">Lengkap (4 Fase)</option>
                    <option value="incomplete">Belum Lengkap</option>
                  </select>
                  <span className="material-symbols-outlined pointer-events-none absolute right-1.5 text-[15px] text-charcoal-light">
                    expand_more
                  </span>
                </div>
                <div className="relative flex-1 lg:flex-none">
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortKey)}
                    aria-label="Urutkan katalog"
                    className="w-full cursor-pointer appearance-none rounded-lg border border-border-archive bg-surface-card py-1.5 pl-3 pr-8 text-sm font-medium text-charcoal focus:border-primary focus:outline-none lg:w-auto"
                  >
                    <option value="absen-asc">Absen [01 → 36]</option>
                    <option value="absen-desc">Absen [36 → 01]</option>
                    <option value="name-asc">Nama [A → Z]</option>
                  </select>
                  <span className="material-symbols-outlined pointer-events-none absolute right-2 top-2 text-[15px] text-charcoal-light">
                    expand_more
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Grid */}
      <section id="katalog-grid" className="mx-auto max-w-[1360px] px-6 py-10 lg:px-12">
        <div className="mb-8 flex flex-col gap-2 border-b border-border-archive pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif-editorial text-2xl font-medium text-primary sm:text-3xl">
              Karya Game Siswa
            </h2>
            <p className="mt-1 text-sm text-charcoal-muted">
              Kelas 11 Rekayasa Perangkat Lunak · SMKN 6 Jakarta
            </p>
          </div>
          <span
            role="status"
            aria-live="polite"
            className="text-sm font-medium text-charcoal-muted sm:text-right"
          >
            {filtered.length} Karya Tampil
          </span>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-error/30 bg-error-container px-4 py-3 text-sm text-on-error-container">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-80 animate-pulse rounded-xl border border-border-archive bg-surface-container-low"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border-archive bg-surface-container-low px-4 py-16 text-center">
            <span className="material-symbols-outlined mb-3 text-[32px] text-charcoal-light">
              folder_off
            </span>
            <p className="font-serif-editorial text-xl text-primary">
              Tidak Ada Karya yang Cocok
            </p>
            <p className="mt-1 max-w-sm text-sm text-charcoal-muted">
              Coba kata kunci lain, atau setel ulang filter teknologi dan status.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setTech('all');
                setStatus('all');
              }}
              className="mt-4 rounded-lg bg-primary px-4 py-2.5 label-micro text-[11px] uppercase tracking-wider text-white transition-colors hover:bg-accent-strong"
            >
              Setel Ulang Filter
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((student) => (
              <StudentCard
                key={student.id}
                student={student}
                onOpen={setSelected}
              />
            ))}
          </div>
        )}

        <div className="mt-12 flex flex-col items-center justify-between gap-3 rounded-xl border border-border-archive bg-surface-container-low px-5 py-4 shadow-soft sm:flex-row">
          <p className="text-center text-sm text-charcoal-muted sm:text-left">
            Arsip lengkap 36 karya individu, diurutkan berdasarkan nomor absen.
          </p>
          <Link
            to="/tentang"
            className="inline-flex items-center gap-1.5 py-2 text-sm font-medium text-primary hover:underline"
          >
            <span>Tentang katalog ini</span>
            <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
          </Link>
        </div>
      </section>

      {selected && <DetailModal student={selected} onClose={() => setSelected(null)} />}
    </main>
  );
}

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div>
      <div
        className={`font-serif-editorial text-3xl font-light ${
          accent ? 'text-secondary' : 'text-primary'
        }`}
      >
        {value}
      </div>
      <div className="mt-0.5 text-xs font-medium tracking-wide text-charcoal-light">{label}</div>
    </div>
  );
}

function Divider() {
  return <div className="hidden h-8 w-px bg-border-archive sm:block" />;
}

function TechButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
        active
          ? 'border-primary bg-primary text-white'
          : 'border-border-archive bg-surface-card text-charcoal-muted hover:border-charcoal-muted'
      }`}
    >
      {children}
    </button>
  );
}
