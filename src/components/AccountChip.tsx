import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import InitialAvatar from './InitialAvatar';
import { accountNav } from '../lib/nav';

/**
 * Chip profil di kanan header: avatar + nama + peran, klik mengarah ke halaman
 * profil (dashboard siswa / panel admin). Dipakai header publik maupun dashboard
 * supaya navigasi akun sama di semua halaman.
 */
export default function AccountChip() {
  const { user, isAdmin, signOut } = useAuth();
  if (!user) return null;
  const account = accountNav(user);
  const role = isAdmin ? 'Admin / Pembimbing' : 'Siswa 11 RPL';

  return (
    <div className="flex shrink-0 items-center gap-2">
      {/* Di layar kecil, slot "Profil" sudah ada di tab bar bawah — chip ini
          disembunyikan agar tidak ada dua tautan ke halaman yang sama. */}
      <Link
        to={account.to}
        aria-label={`Buka halaman profil ${user.full_name}`}
        className="hidden items-center gap-2.5 rounded-full border border-border-archive bg-surface-card py-1 pl-1 pr-1 shadow-soft transition-colors hover:border-accent-border hover:bg-accent-soft md:flex lg:pr-3"
      >
        <InitialAvatar
          name={user.full_name}
          absen={user.absen}
          src={user.avatar_url}
          size={32}
        />
        <span className="hidden text-left leading-tight lg:block">
          <span className="block text-[12.5px] font-medium text-charcoal">{user.full_name}</span>
          <span className="block text-[10.5px] text-charcoal-muted">{role}</span>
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
  );
}
