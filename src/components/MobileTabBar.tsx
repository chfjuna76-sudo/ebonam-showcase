import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PUBLIC_NAV, accountNav } from '../lib/nav';

/**
 * Bilah navigasi bawah khusus layar kecil. Urutan dan label item sama persis
 * dengan header desktop; slot akun selalu di posisi terakhir.
 */
export default function MobileTabBar() {
  const { user } = useAuth();
  const items = [...PUBLIC_NAV, accountNav(user)];

  return (
    <nav className="fixed bottom-0 z-40 w-full border-t border-border-archive bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <div className="flex h-16 items-center justify-around px-1">
        {items.map((item) => (
          <NavLink
            key={item.to}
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
