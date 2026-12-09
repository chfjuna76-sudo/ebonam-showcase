import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/** Jaring pengaman: error render tidak boleh jadi layar putih kosong. */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-surface px-6 text-center">
        <span className="material-symbols-outlined text-[40px] text-charcoal-light">
          error
        </span>
        <h1 className="font-serif text-2xl text-primary">
          Halaman gagal dimuat
        </h1>
        <p className="max-w-md text-sm text-charcoal-muted">
          Terjadi kesalahan saat menampilkan halaman ini. Coba muat ulang — bila
          masih gagal, hubungi pengelola katalog.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white"
        >
          Muat ulang
        </button>
      </div>
    );
  }
}
