import { useAuth } from '../context/AuthContext';
import AppHeader, { type HeaderNavItem } from './AppHeader';

export default function DashboardHeader() {
  const { user, isAdmin, signOut } = useAuth();

  const nav: HeaderNavItem[] = isAdmin
    ? [
        { to: '/', label: 'Katalog', end: true },
        { to: '/admin', label: 'Monitoring' },
        { to: '/tentang', label: 'Tentang' },
      ]
    : [
        { to: '/', label: 'Katalog', end: true },
        { to: '/dashboard', label: 'Portofolio Saya' },
        { to: '/tentang', label: 'Tentang' },
      ];

  return (
    <AppHeader nav={nav} mobileNav>
      <div className="flex shrink-0 items-center gap-2">
        <div className="flex items-center gap-2.5">
          <div className="hidden text-right leading-tight lg:block">
            <div className="text-[12.5px] font-medium text-charcoal">
              {user?.full_name ?? 'Tamu'}
            </div>
            <div className="text-[10.5px] text-charcoal-muted">
              {isAdmin ? 'Admin / Pembimbing' : 'Siswa 11 RPL'}
            </div>
          </div>
          <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-primary sm:flex">
            <span className="material-symbols-outlined text-[18px] text-white">
              person
            </span>
          </div>
        </div>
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
    </AppHeader>
  );
}
