import AppHeader, { type HeaderNavItem } from './AppHeader';
import AccountChip from './AccountChip';
import { desktopNav } from '../lib/nav';
import { useAuth } from '../context/AuthContext';

export default function DashboardHeader() {
  const { user } = useAuth();
  const nav: HeaderNavItem[] = desktopNav(user);

  return (
    <AppHeader nav={nav}>
      <AccountChip />
    </AppHeader>
  );
}
