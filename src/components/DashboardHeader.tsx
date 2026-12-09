import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function DashboardHeader() {
  const { user, isAdmin, signOut } = useAuth();

  const nav = isAdmin
    ? [
        { to: '/', label: 'Katalog Publik', end: true },
        { to: '/admin', label: 'Monitoring Siswa' },
        { to: '/tentang', label: 'Tentang Riset' },
      ]
    : [
        { to: '/', label: 'Katalog Publik', end: true },
        { to: '/dashboard', label: 'Portofolio Saya' },
        { to: '/tentang', label: 'Tentang Riset' },
      ];

  return (
    <header className="sticky top-0 z-50 w-full bg-surface/90 shadow-[0_1px_8px_rgba(0,0,0,0.04)] backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 lg:px-14">
        <div className="flex min-w-0 items-center gap-4">
          <Link to="/" className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <img src="/assets/logo-ebonam-96.png" alt="" className="h-8 w-8 object-contain" />
              <span className="font-serif-editorial text-2xl tracking-tight text-primary">
                ebonam
              </span>
              <span className="rounded bg-surface-container-high px-1.5 py-0.5 font-mono-tabular text-[10px] uppercase tracking-wider text-primary">
                / {isAdmin ? 'EVALUASI' : 'PORTOFOLIO'}
              </span>
            </div>
            <span className="truncate font-mono-tabular text-[11px] text-on-surface-variant">
              11 RPL SMKN 6 Jakarta
            </span>
          </Link>
        </div>

        <nav className="hidden items-center gap-6 md:flex">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                isActive
                  ? 'border-b-2 border-primary pb-1 text-[15px] font-semibold text-primary'
                  : 'text-sm text-on-surface-variant transition-colors hover:text-on-surface'
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          <div className="hidden items-center gap-2 border-l border-border-archive pl-3 sm:flex">
            <div className="text-right">
              <div className="text-[12.5px] font-medium text-on-surface">
                {user?.full_name ?? 'Tamu'}
              </div>
              <div className="font-mono-tabular text-[10px] text-on-surface-variant">
                {isAdmin ? 'Admin / Pembimbing' : 'Siswa 11 RPL'}
              </div>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary">
              <span className="material-symbols-outlined text-[18px] text-on-primary">
                person
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="rounded border border-outline-variant px-2.5 py-1 font-mono-tabular text-[11px] text-on-surface-variant transition-colors hover:border-error hover:text-error"
          >
            Keluar
          </button>
        </div>
      </div>
    </header>
  );
}
