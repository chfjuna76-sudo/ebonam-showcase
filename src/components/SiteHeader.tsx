import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AppHeader, { type HeaderNavItem } from './AppHeader';
import AccountChip from './AccountChip';
import { PUBLIC_NAV, accountNav } from '../lib/nav';

const navItems: HeaderNavItem[] = PUBLIC_NAV;

export default function SiteHeader() {
  const { user } = useAuth();
  const location = useLocation();
  const account = accountNav(user);

  return (
    <AppHeader nav={navItems}>
      {user ? (
        <AccountChip />
      ) : (
        <Link
          to={account.to}
          state={{ from: location.pathname }}
          className="hidden items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white shadow-soft transition-all hover:bg-accent-strong md:inline-flex"
        >
          <span>{account.label}</span>
          <span className="material-symbols-outlined text-[14px]">arrow_outward</span>
        </Link>
      )}
    </AppHeader>
  );
}
