import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AppHeader, { type HeaderNavItem } from './AppHeader';
import AccountChip from './AccountChip';
import { desktopNav, accountNav } from '../lib/nav';



export default function SiteHeader() {
  const { user } = useAuth();
  const location = useLocation();
  const account = accountNav(user);
  const navItems: HeaderNavItem[] = desktopNav(user);

  return (
    <AppHeader nav={navItems}>
      {user ? (
        <AccountChip />
      ) : (
        <Link
          to={account.to}
          state={{ from: location.pathname }}
          className="hidden items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white shadow-soft transition-all hover:bg-brand-strong md:inline-flex"
        >
          <span>{account.label}</span>
          <span className="material-symbols-outlined text-[14px]">arrow_outward</span>
        </Link>
      )}
    </AppHeader>
  );
}
