import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Bilah navigasi bawah khusus layar kecil, mengikuti desain Stitch versi mobile.
 */
export default function MobileTabBar() {
  const { user } = useAuth();

  const accountTab = user
    ? user.role === 'admin'
      ? { to: '/admin', label: 'Monitoring', icon: 'analytics' }
      : { to: '/dashboard', label: 'Progres', icon: 'school' }
    : { to: '/login', label: 'Masuk', icon: 'account_circle' };

  const items: { to: string; label: string; icon: string; end?: boolean }[] = [
    { to: '/', label: 'Katalog', icon: 'auto_stories', end: true },
    accountTab,
    { to: '/tentang', label: 'Tentang', icon: 'menu_book' },
    { to: '/kredit', label: 'Kredit', icon: 'workspace_premium' },
  ];

  return (
    <nav className="fixed bottom-0 z-40 w-full border-t border-border-archive bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <div className="flex h-16 items-center justify-around px-1">
        {items.map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex h-12 w-16 flex-col items-center justify-center gap-0.5 label-micro text-[10px] uppercase tracking-tight transition-colors ${
                isActive ? 'text-primary' : 'text-charcoal-muted'
              }`
            }
          >
            <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
