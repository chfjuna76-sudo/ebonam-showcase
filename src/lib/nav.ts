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

/** Menu materi — hanya tampil untuk pengguna yang sudah login. */
export const MATERIALS_NAV: NavItem = {
  to: '/materi',
  label: 'Materi',
  icon: 'folder_open',
};

/**
 * Navigasi desktop: tiga item, sama seperti tab bar mobile.
 * Saat login, "Kredit" tidak ditampilkan di menu (tetap bisa dibuka lewat
 * tautan di footer) agar susunan menu desktop dan mobile konsisten.
 */
export function desktopNav(user: { role: string } | null): NavItem[] {
  if (!user) return PUBLIC_NAV;
  return [PUBLIC_NAV[0], MATERIALS_NAV, PUBLIC_NAV[1]];
}

/**
 * Navigasi tab bar mobile: tiga item + slot akun. Saat login, "Kredit"
 * diganti "Materi" agar tetap empat kolom dan tidak berdesakan.
 */
export function mobileNav(user: { role: string } | null): NavItem[] {
  if (!user) return PUBLIC_NAV;
  return [PUBLIC_NAV[0], MATERIALS_NAV, PUBLIC_NAV[1]];
}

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
