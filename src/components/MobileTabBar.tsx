import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import InitialAvatar from './InitialAvatar';
import { mobileNav, accountNav } from '../lib/nav';

/**
 * Bilah navigasi bawah khusus layar kecil. Urutan dan label item sama persis
 * dengan header desktop; slot akun selalu di posisi terakhir.
 */
export default function MobileTabBar() {
  const { user } = useAuth();
  const account = accountNav(user);
  const items = [...mobileNav(user), account];

  return (
    <nav className="fixed bottom-0 z-40 w-full border-t border-border-archive bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <div className="flex h-16 items-center px-1">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 label-micro text-[10px] uppercase tracking-tight transition-colors ${
                isActive ? 'text-primary' : 'text-charcoal-muted'
              }`
            }
          >
            {user && item.to === account.to ? (
              <InitialAvatar
                name={user.full_name}
                absen={user.absen}
                src={user.avatar_url}
                size={20}
              />
            ) : (
              <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
            )}
            <span className="max-w-full truncate">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
