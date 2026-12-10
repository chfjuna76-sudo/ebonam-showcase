import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';

export interface HeaderNavItem {
  to: string;
  label: string;
  end?: boolean;
}

interface Props {
  nav: HeaderNavItem[];
  /** Konten sisi kanan (tombol login / info pengguna). */
  children?: ReactNode;
  /**
   * Tampilkan baris navigasi ringkas di layar kecil. Dipakai pada halaman
   * dashboard yang tidak memiliki MobileTabBar.
   */
  mobileNav?: boolean;
}

/**
 * Kerangka navigasi bersama untuk halaman publik dan dashboard, agar logo,
 * tipografi, jarak, dan status aktif selalu sama di seluruh aplikasi.
 */
export default function AppHeader({ nav, children, mobileNav = false }: Props) {
  const [hidden, setHidden] = useState(false);

  // Beri tahu elemen sticky lain (bar pencarian katalog) seberapa besar ruang
  // header yang sedang terlihat, supaya tidak saling menimpa.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('header-hidden', hidden);
    return () => root.classList.remove('header-hidden');
  }, [hidden]);

  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;

    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        const delta = y - lastY;
        // Selalu tampil di dekat puncak halaman.
        if (y < 96) setHidden(false);
        else if (delta > 6) setHidden(true); // scroll ke bawah → sembunyikan
        else if (delta < -6) setHidden(false); // scroll ke atas → munculkan
        lastY = y;
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b border-border-archive bg-surface/85 shadow-soft backdrop-blur-xl transition-transform duration-300 ease-out focus-within:translate-y-0 motion-reduce:transition-none ${
        hidden ? '-translate-y-full' : 'translate-y-0'
      }`}
    >
      <div className="relative mx-auto flex h-20 max-w-[1360px] items-center justify-between gap-4 px-6 lg:px-12">
        <div className="flex min-w-0 items-center gap-5">
          <Link to="/" className="group flex items-center gap-2.5">
            <img
              src="/assets/logo-smkn6-transparent.png"
              alt="Logo SMKN 6 Jakarta"
              className="h-10 w-10 self-center object-contain transition-transform duration-300 group-hover:-rotate-6"
            />
            <span className="translate-y-[3px] font-serif-editorial text-2xl font-bold tracking-tight text-primary">
              Portofolio
            </span>
          </Link>
          <span className="hidden h-4 w-px bg-border-archive xl:inline-block" />
          <span className="hidden truncate text-xs font-medium tracking-wide text-charcoal-muted xl:inline-block">
            11 RPL SMKN 6 Jakarta
          </span>
        </div>

        <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-5 text-sm font-medium text-charcoal-muted md:flex lg:gap-7">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                isActive
                  ? "relative inline-flex items-center py-2 text-primary after:absolute after:bottom-[2px] after:left-0 after:h-[2px] after:w-full after:rounded-full after:bg-brand after:content-['']"
                  : 'inline-flex items-center py-2 transition-colors hover:text-primary'
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-4 md:gap-6">{children}</div>
      </div>

      {mobileNav && (
        <nav className="no-scrollbar flex items-center justify-center gap-1 overflow-x-auto border-t border-border-archive/70 px-4 py-2 md:hidden">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-2 text-[12.5px] font-medium transition-colors ${
                  isActive
                    ? 'bg-brand text-white'
                    : 'text-charcoal-muted hover:bg-surface-low hover:text-primary'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}
