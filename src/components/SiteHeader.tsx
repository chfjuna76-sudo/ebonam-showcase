import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AppHeader, { type HeaderNavItem } from './AppHeader';

const navItems: HeaderNavItem[] = [
  { to: '/', label: 'Katalog', end: true },
  { to: '/tentang', label: 'Tentang' },
  { to: '/kredit', label: 'Kredit' },
];

export default function SiteHeader() {
  const { user, signOut } = useAuth();
  const location = useLocation();

  return (
    <AppHeader nav={navItems}>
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
            aria-label="Keluar"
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
    </AppHeader>
  );
}
