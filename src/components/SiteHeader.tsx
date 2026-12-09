import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/', label: 'Katalog', end: true },
  { to: '/admin', label: 'Monitoring Siswa' },
  { to: '/tentang', label: 'Tentang' },
];

export default function SiteHeader() {
  const { user, signOut } = useAuth();
  const location = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-border-archive bg-surface/85 shadow-soft backdrop-blur-xl">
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
          </Link>
          <span className="hidden h-4 w-px bg-border-archive sm:inline-block" />
          <span className="hidden text-xs font-medium tracking-wide text-charcoal-muted sm:inline-block">
            11 RPL SMKN 6 Jakarta
          </span>
        </div>

        <div className="flex items-center gap-4 md:gap-6">
          <nav className="hidden items-center gap-6 text-sm font-medium text-charcoal-muted md:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  isActive
                    ? 'text-primary'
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
                className="inline-flex items-center gap-2 rounded-lg border border-border-archive bg-surface-card px-3 py-2 text-sm font-medium text-primary shadow-soft transition-colors hover:border-accent-border hover:bg-accent-soft"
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
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-archive text-charcoal-muted transition-colors hover:border-error hover:text-error"
              >
                <span className="material-symbols-outlined text-[16px]">logout</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              state={{ from: location.pathname }}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white shadow-soft transition-all hover:bg-accent-strong"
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
