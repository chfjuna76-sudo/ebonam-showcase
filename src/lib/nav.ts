export interface NavItem {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
}

/** Navigasi publik — dipakai header desktop, tab bar mobile, dan header dashboard. */
export const PUBLIC_NAV: NavItem[] = [
  { to: '/', label: 'Katalog', icon: 'auto_stories', end: true },
  { to: '/tentang', label: 'Tentang', icon: 'menu_book' },
  { to: '/kredit', label: 'Kredit', icon: 'workspace_premium' },
];

/** Slot akun, selalu di posisi terakhir di header maupun tab bar. */
export function accountNav(user: { role: string } | null): NavItem {
  if (!user) return { to: '/login', label: 'Masuk', icon: 'account_circle' };
  return {
    to: user.role === 'student' ? '/dashboard' : '/admin',
    label: 'Profil',
    icon: 'account_circle',
  };
}

export const ROLE_LABEL: Record<string, string> = {
  student: 'Siswa 11 RPL',
  guru: 'Guru / Pembimbing',
  admin: 'Admin Pengelola',
};

export function homeForRole(role: string): string {
  return role === 'student' ? '/dashboard' : '/admin';
}
