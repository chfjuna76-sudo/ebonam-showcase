import { Link } from 'react-router-dom';

const people = [
  {
    name: 'Muhamad Jundi Al Hafidz',
    github: 'nuuvy7',
    role: 'Pengembang Aplikasi',
    body: 'Merancang dan membangun antarmuka katalog, dashboard siswa, dan panel admin, serta menghubungkannya ke basis data Supabase.',
  },
  {
    name: 'Fauzunnajah Attamam',
    github: 'chfjuna76-sudo',
    role: 'Pengembang Aplikasi · Pemilik Repositori',
    body: 'Menyiapkan repositori proyek, menyusun data 36 karya, dan mengelola publikasi katalog ke hosting produksi.',
  },
];

export default function CreditsPage() {
  return (
    <main className="mx-auto w-full max-w-[1100px] px-6 py-14 lg:px-12">
      <div className="mb-3 inline-flex items-center gap-2 label-micro text-[11px] uppercase tracking-widest text-secondary">
        <span>Kredit</span>
        <span>•</span>
        <span>11 RPL SMKN 6 Jakarta</span>
      </div>
      <h1 className="max-w-3xl font-serif-editorial text-4xl font-normal leading-[1.15] tracking-tight text-primary sm:text-5xl">
        Yang membangun katalog ini
      </h1>
      <p className="mt-5 max-w-2xl font-serif-editorial text-lg italic leading-relaxed text-charcoal-muted">
        Katalog ini disusun oleh dua siswa kelas 11 RPL SMKN 6 Jakarta, di atas 36
        karya game edukasi bahasa Arab hasil tugas kelas.
      </p>

      <section className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
        {people.map((person) => (
          <article
            key={person.github}
            className="flex flex-col gap-3 rounded-lg border border-border-archive bg-surface-container-lowest p-6"
          >
            <span className="material-symbols-outlined text-[22px] text-primary">
              person
            </span>
            <h2 className="font-serif-editorial text-2xl leading-tight text-primary">
              {person.name}
            </h2>
            <div className="label-micro text-[11px] uppercase tracking-wider text-charcoal-light">
              {person.role}
            </div>
            <p className="text-[13px] leading-relaxed text-charcoal-muted">
              {person.body}
            </p>
            <a
              href={`https://github.com/${person.github}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-auto inline-flex items-center gap-1.5 self-start py-2 text-[13px] font-medium text-primary transition-colors hover:text-secondary"
            >
              <span className="material-symbols-outlined text-[15px]">code</span>
              github.com/{person.github}
              <span className="sr-only">(buka di tab baru)</span>
            </a>
          </article>
        ))}
      </section>

      <section className="mt-12 rounded-lg border border-border-archive bg-surface-low p-6">
        <h2 className="font-serif-editorial text-xl text-primary">
          Terima kasih
        </h2>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-charcoal-muted">
          Untuk Bu Nana selaku guru pengampu Bahasa Arab dan seluruh siswa kelas 11
          RPL yang sudah mengumpulkan karya, dokumentasi empat fase, serta masukan
          selama proses penyusunan katalog.
        </p>
        <Link
          to="/tentang"
          className="mt-4 inline-flex items-center gap-2 py-2 text-[13px] font-medium text-primary transition-colors hover:text-secondary"
        >
          Baca tentang katalog
          <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
        </Link>
      </section>
    </main>
  );
}
