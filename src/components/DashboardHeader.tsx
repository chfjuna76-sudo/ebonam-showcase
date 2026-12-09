import AppHeader, { type HeaderNavItem } from './AppHeader';
import AccountChip from './AccountChip';
import { PUBLIC_NAV } from '../lib/nav';

export default function DashboardHeader() {
  const nav: HeaderNavItem[] = PUBLIC_NAV;

  return (
    <AppHeader nav={nav} mobileNav>
      <AccountChip />
    </AppHeader>
  );
}
