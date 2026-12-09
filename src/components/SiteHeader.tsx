import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AppHeader, { type HeaderNavItem } from './AppHeader';
import { PUBLIC_NAV, accountNav } from '../lib/nav';

const navItems: HeaderNavItem[] = PUBLIC_NAV;

export default function SiteHeader() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const account = accountNav(user);

  return (
    <AppHeader nav={navItems}>
      {user ? (
        <div className="flex items-center gap-2">
          <Link
            to={account.to}
            className="inline-flex items-center gap-2 rounded-lg border border-border-archive bg-surface-card px-3 py-2 text-sm font-medium text-primary shadow-soft transition-colors hover:border-accent-border hover:bg-accent-soft"
          >
            <span className="material-symbols-outlined text-[15px]">{account.icon}</span>
            <span className="hidden sm:inline">{account.label}</span>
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
          to={account.to}
          state={{ from: location.pathname }}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white shadow-soft transition-all hover:bg-accent-strong"
        >
          <span>{account.label}</span>
          <span className="material-symbols-outlined text-[14px]">arrow_outward</span>
        </Link>
      )}
    </AppHeader>
  );
}
