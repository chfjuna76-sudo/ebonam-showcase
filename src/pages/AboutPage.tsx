import { Link } from 'react-router-dom';

const phases = [
  {
    no: '01',
    title: 'Pemilihan Materi Bahasa Arab',
    body: 'Setiap siswa memilih satu topik bahasa Arab — Isim Isyaroh, kosakata transportasi, Ta\'aruf, angka, dan sebagainya — lalu memetakan kompetensi dasar yang ingin dilatih.',
  },
  {
    no: '02',
    title: 'Pemilihan Teknologi Pengembangan',
    body: 'Siswa menentukan engine dan arsitektur game: HTML5 Canvas, Phaser.js, Construct 3, hingga Unity WebGL, sesuai kebutuhan dan performa perangkat laboratorium.',
  },
  {
    no: '03',
    title: 'Koreksi & Masukan Bu Nana',
    body: 'Guru pengampu memberikan catatan pedagogis — misalnya kualitas makhraj audio dan keterbacaan harakat — yang kemudian ditindaklanjuti oleh siswa.',
  },
  {
    no: '04',
    title: 'Publikasi & Dokumentasi',
    body: 'Game di-deploy ke hosting gratis (GitHub Pages, Vercel) dan didokumentasikan melalui tautan aktif serta tangkapan layar sebagai bukti artefak siap sidang.',
  },
];

const roles = [
  {
    icon: 'visibility',
    title: 'Dosen Penguji & Pembimbing',
    body: 'Meninjau katalog 36 karya, membaca dokumentasi 4 fase, dan memainkan game secara langsung tanpa perlu membuat akun.',
  },
  {
    icon: 'school',
    title: 'Guru Pengampu / Peneliti',
    body: 'Memantau kelengkapan portofolio, mendemonstrasikan katalog, serta membantu koreksi data dan reset kata sandi siswa.',
  },
  {
    icon: 'groups',
    title: 'Siswa Kelas 11 RPL',
    body: 'Masuk dengan username dan kata sandi teralokasi untuk melengkapi profil serta mendokumentasikan Fase 1 sampai 4 secara mandiri.',
  },
];

export default function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-[1100px] px-6 py-14 lg:px-12">
        <div className="mb-3 inline-flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-widest text-secondary">
          <span>Tentang Riset</span>
          <span>•</span>
          <span>Tesis S2 Pendidikan Teknologi &amp; Kejuruan</span>
        </div>
        <h1 className="max-w-3xl font-serif-editorial text-4xl font-normal leading-[1.15] tracking-tight text-primary sm:text-5xl">
          Pemanfaatan Kompetensi Game Development Siswa RPL dalam Pembelajaran Bahasa Arab
        </h1>
        <p className="mt-5 max-w-2xl font-serif-editorial text-lg italic leading-relaxed text-charcoal-muted">
          Aplikasi web ini dibangun sebagai media pendukung presentasi dan sidang tesis S2
          yang meneliti efektivitas KBM Bahasa Arab melalui karya game edukasi siswa
          jurusan Rekayasa Perangkat Lunak SMKN 6 Jakarta.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-4 border-y border-border-archive py-6 sm:grid-cols-3">
          {[
            ['36', 'Karya Individu'],
            ['11 RPL', 'Kelas Peneliti'],
            ['Zero', 'Biaya Operasional'],
          ].map(([value, label]) => (
            <div key={label}>
              <div className="font-serif-editorial text-3xl font-light text-primary">
                {value}
              </div>
              <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-charcoal-light">
                {label}
              </div>
            </div>
          ))}
        </div>

        <section className="mt-12">
          <h2 className="font-serif-editorial text-2xl text-primary">
            Siklus Dokumentasi 4 Fase
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {phases.map((phase) => (
              <div
                key={phase.no}
                className="rounded border border-border-archive bg-surface-container-lowest p-5"
              >
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded border border-primary/20 bg-primary/5 font-mono-tabular text-[11px] font-bold text-primary">
                    {phase.no}
                  </span>
                  <h3 className="font-serif-editorial text-lg text-text-espresso">
                    {phase.title}
                  </h3>
                </div>
                <p className="text-[13px] leading-relaxed text-charcoal-muted">
                  {phase.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="font-serif-editorial text-2xl text-primary">Pengguna &amp; Peran</h2>
          <div className="mt-5 space-y-3">
            {roles.map((role) => (
              <div
                key={role.title}
                className="flex items-start gap-4 rounded border border-border-archive bg-surface-container-lowest p-5"
              >
                <span className="material-symbols-outlined text-[22px] text-primary">
                  {role.icon}
                </span>
                <div>
                  <h3 className="font-serif-editorial text-lg text-text-espresso">
                    {role.title}
                  </h3>
                  <p className="text-[13px] leading-relaxed text-charcoal-muted">
                    {role.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12 rounded border border-border-archive bg-surface-container-low p-6">
          <h2 className="font-serif-editorial text-xl text-primary">Arsitektur Teknis</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-charcoal-muted">
            Single Page Application (React 18 + Vite + TypeScript), basis data PostgreSQL
            dengan autentikasi RPC <code>SECURITY DEFINER</code> dan Row Level Security,
            penyimpanan aset Supabase Storage, serta hosting Vercel — seluruhnya berjalan
            pada paket gratis.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {['React 18', 'Vite', 'TypeScript', 'Tailwind CSS', 'Supabase', 'Vercel'].map(
              (tech) => (
                <span
                  key={tech}
                  className="rounded border border-border-archive bg-white px-2.5 py-1 font-mono-tabular text-[11px] text-text-espresso"
                >
                  {tech}
                </span>
              ),
            )}
          </div>
        </section>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 rounded border border-border-archive bg-surface-container-lowest p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-serif-editorial text-xl text-primary">
              Telusuri 36 karya siswa
            </h2>
            <p className="text-[13px] text-charcoal-muted">
              Seluruh game dapat dimainkan langsung melalui katalog publik.
            </p>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded bg-primary px-5 py-2.5 font-mono-tabular text-[11px] uppercase tracking-wider text-white transition-colors hover:bg-primary-container"
          >
            <span>Buka Katalog</span>
            <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
          </Link>
        </div>
    </main>
  );
}
