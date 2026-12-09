import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/', label: 'Katalog 36 Game', end: true },
  { to: '/admin', label: 'Monitoring Siswa' },
  { to: '/tentang', label: 'Tentang Riset' },
];

export default function SiteHeader() {
  const { user, signOut } = useAuth();
  const location = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-border-archive bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-[1360px] items-center justify-between px-6 lg:px-12">
        <div className="flex items-center gap-5">
          <Link to="/" className="group flex items-baseline gap-2.5">
            <img
              src="/assets/logo-ebonam-96.png"
              alt="Logo ebonam"
              className="h-10 w-10 self-center object-contain transition-transform duration-300 group-hover:-rotate-6"
            />
            <span className="font-serif-editorial text-2xl font-bold tracking-tight text-primary">
              ebonam
            </span>
            <span className="font-mono-tabular text-xs uppercase tracking-wider text-secondary">
              / SHOWCASE
            </span>
          </Link>
          <span className="hidden h-4 w-px bg-border-archive sm:inline-block" />
          <span className="hidden font-mono-tabular text-xs text-charcoal-muted sm:inline-block">
            11 RPL SMKN 6 Jakarta
          </span>
        </div>

        <div className="flex items-center gap-4 md:gap-6">
          <nav className="hidden items-center gap-6 font-mono-tabular text-xs text-charcoal-muted md:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  isActive
                    ? 'font-bold text-primary'
                    : 'transition-colors hover:text-primary'
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                to={user.role === 'admin' ? '/admin' : '/dashboard'}
                className="inline-flex items-center gap-2 rounded border border-primary/20 bg-surface-container-low px-3 py-2 font-mono-tabular text-xs text-primary transition-colors hover:border-primary"
              >
                <span className="material-symbols-outlined text-[15px]">
                  {user.role === 'admin' ? 'admin_panel_settings' : 'dashboard'}
                </span>
                <span className="hidden sm:inline">
                  {user.role === 'admin' ? 'Panel Admin' : 'Dashboard'}
                </span>
              </Link>
              <button
                type="button"
                onClick={signOut}
                title="Keluar"
                className="inline-flex h-9 w-9 items-center justify-center rounded border border-border-archive text-charcoal-muted transition-colors hover:border-error hover:text-error"
              >
                <span className="material-symbols-outlined text-[16px]">logout</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              state={{ from: location.pathname }}
              className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 font-mono-tabular text-xs text-white shadow-sm transition-all hover:bg-primary-container"
            >
              <span className="hidden sm:inline">Login Siswa / Penguji</span>
              <span className="sm:hidden">Login</span>
              <span className="material-symbols-outlined text-[14px]">arrow_outward</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
