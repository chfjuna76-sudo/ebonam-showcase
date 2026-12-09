import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-2xl flex-col items-center justify-center px-6 py-20 text-center">
      <span className="font-mono-tabular text-[11px] uppercase tracking-widest text-secondary">
        Arsip Tidak Ditemukan
      </span>
      <h1 className="mt-3 font-serif-editorial text-5xl text-primary">404</h1>
      <p className="mt-2 text-sm text-charcoal-muted">
        Halaman yang Anda cari tidak tersedia dalam arsip portofolio ini.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-2 rounded bg-primary px-5 py-2.5 font-mono-tabular text-[11px] uppercase tracking-wider text-white transition-colors hover:bg-primary-container"
      >
        <span className="material-symbols-outlined text-[15px]">arrow_back</span>
        <span>Kembali ke Katalog</span>
      </Link>
    </main>
  );
}
