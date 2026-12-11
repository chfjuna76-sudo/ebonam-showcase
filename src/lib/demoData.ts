import type { Account, Material } from '../types';

interface Seed {
  absen: number;
  name: string;
  username: string;
  tech: string;
  url: string;
}

/**
 * Roster resmi 11 RPL SMKN 6 Jakarta (urutan absen) beserta tautan game
 * hasil pengumpulan tugas Bahasa Arab. Fase 1 (materi) dan Fase 3 (catatan
 * bimbingan) sengaja dikosongkan — diisi masing-masing siswa lewat dashboard.
 */
const SEEDS: Seed[] = [
  { absen: 1, name: 'Ananda Ahmad Junior', username: '01-ananda', tech: 'WordWall', url: 'https://wordwall.net/resource/124284269?wwmethod=link' },
  { absen: 2, name: 'Aurellia Eira Zulaika', username: '02-aurellia', tech: 'WordWall', url: 'https://wordwall.net/resource/124284362?wwmethod=link' },
  { absen: 3, name: 'Bayu Haiki Kayzan', username: '03-bayu', tech: 'WordWall', url: 'https://wordwall.net/resource/124285183?wwmethod=link' },
  { absen: 4, name: 'Defin Alfaro Qeis Fadillah', username: '04-defin', tech: 'WordWall', url: 'https://wordwall.net/resource/124284079?wwmethod=link' },
  { absen: 5, name: 'Faiha Farras Fadliand', username: '05-faiha', tech: 'WordWall', url: 'https://wordwall.net/resource/124198496?wwmethod=link' },
  { absen: 6, name: 'Fauzunnajah Attamam', username: '06-fauzunnajah', tech: 'GitHub Pages', url: 'https://chfjuna76-sudo.github.io/Belajar_Bahasa_arab/' },
  { absen: 7, name: 'Galih Cristian Hidayat', username: '07-galih', tech: 'WordWall', url: 'https://wordwall.net/resource/124284669?wwmethod=link' },
  { absen: 8, name: 'Ghifran July Pranata', username: '08-ghifran', tech: 'WordWall', url: 'https://wordwall.net/resource/124283817?wwmethod=link' },
  { absen: 9, name: 'Gilang Firmansyah', username: '09-gilang', tech: 'ChatGPT Site', url: 'https://jelajah-paspor-arab-kendaraan.theaestheticsskin.chatgpt.site/' },
  { absen: 10, name: 'Kenward Yogaswara', username: '10-kenward', tech: 'WordWall', url: 'https://www.wordwall.net/resource/124284748?wwmethod=link' },
  { absen: 11, name: 'Maliqi Aditya Akbar Atmoko', username: '11-maliqi', tech: 'GitHub Pages', url: 'https://xcmaqixaizen-oss.github.io/bahasa-arab/game-bahasa-arab.html' },
  { absen: 12, name: 'Marsyaidinna Nathiva Budiman', username: '12-marsyaidinna', tech: 'WordWall', url: 'https://wordwall.net/resource/124284912?wwmethod=link' },
  { absen: 13, name: 'Muhamad Azam Alfariz', username: '13-azam', tech: 'WordWall', url: 'https://wordwall.net/id/resource/124284662?wwmethod=link' },
  { absen: 14, name: 'Muhamad Jundi Al Hafidz', username: '14-jundi', tech: 'GitHub Pages', url: 'https://nuuvy7.github.io/TugasBahasaArab/' },
  { absen: 15, name: 'Muhamad Salim Umar', username: '15-salim', tech: 'WordWall', url: 'https://wordwall.net/resource/124284336?wwmethod=link' },
  { absen: 16, name: 'Muhammad Ahdan', username: '16-ahdan', tech: 'GitHub Pages', url: 'https://adananakrajin-dev.github.io/Game-Bahasa-Arab/' },
  { absen: 17, name: 'Muhammad Aqil', username: '17-aqil', tech: 'Vercel', url: 'https://kuis-peralatan-sekolah-bahasa-arab.vercel.app/' },
  { absen: 18, name: 'Muhammad Asep Awaludin', username: '18-asep', tech: 'WordWall', url: 'https://wordwall.net/resource/124284689?wwmethod=link' },
  { absen: 19, name: 'Muhammad Attaya Ardhana', username: '19-attaya', tech: 'WordWall', url: 'https://wordwall.net/resource/124283303?wwmethod=link' },
  { absen: 20, name: 'Muhammad Gerrad Oktoviarie', username: '20-gerrad', tech: 'WordWall', url: 'https://wordwall.net/resource/124203273?wwmethod=link' },
  { absen: 21, name: 'Nabhan Alma Arkana', username: '21-nabhan', tech: 'WordWall', url: 'https://wordwall.net/id/resource/124286180?wwmethod=link' },
  { absen: 22, name: 'Najiba Aqila Zama', username: '22-najiba', tech: 'WordWall', url: 'https://wordwall.net/resource/124284485?wwmethod=link' },
  { absen: 23, name: 'Nazril Ilham', username: '23-nazril', tech: 'WordWall', url: 'https://wordwall.net/resource/124283631?wwmethod=link' },
  { absen: 24, name: 'Nur Azizah', username: '24-azizah', tech: 'WordWall', url: 'https://wordwall.net/resource/124285507?wwmethod=link' },
  { absen: 25, name: 'Radinka Anung Bramantyo', username: '25-radinka', tech: 'Vercel', url: 'https://jejak-salam.vercel.app/' },
  { absen: 26, name: 'Rafa Farassy Syandana Andimi', username: '26-rafa', tech: 'WordWall', url: 'https://wordwall.net/resource/124282825?wwmethod=link' },
  { absen: 27, name: 'Raisha Bima Saputra', username: '27-raisha', tech: 'WordWall', url: 'https://wordwall.net/id/resource/124284642?wwmethod=link' },
  { absen: 28, name: 'Rasyad Ghani Fathan', username: '28-rasyad', tech: 'WordWall', url: 'https://wordwall.net/resource/124285305?wwmethod=link' },
  { absen: 29, name: 'Rayen Hafizh Mahesa', username: '29-rayen', tech: 'WordWall', url: 'https://wordwall.net/resource/124286005?wwmethod=link' },
  { absen: 30, name: 'Ridho Rezky Anwar', username: '30-ridho', tech: 'WordWall', url: 'https://wordwall.net/resource/124282936?wwmethod=link' },
  { absen: 31, name: 'Ridho Sanjaya', username: '31-ridho-sanjaya', tech: 'WordWall', url: 'https://wordwall.net/resource/124283937?wwmethod=link' },
  { absen: 32, name: 'Rubyan Achbar Saputra', username: '32-rubyan', tech: 'WordWall', url: 'https://wordwall.net/resource/124283670?wwmethod=link' },
  { absen: 33, name: 'Sultan Doven Hagi', username: '33-sultan', tech: 'WordWall', url: 'https://wordwall.net/resource/124284389?wwmethod=link' },
  { absen: 34, name: 'Vincent Aditya', username: '34-vincent', tech: 'WordWall', url: 'https://wordwall.net/resource/124285746?wwmethod=link' },
  { absen: 35, name: 'Wildan Haibatur Rohim', username: '35-wildan', tech: 'GitHub Pages', url: 'https://chfjuna76-sudo.github.io/Tugas_bahasa_arab_batur/' },
  { absen: 36, name: 'Zariel Waleed Hidayat', username: '36-zariel', tech: 'WordWall', url: 'https://wordwall.net/resource/124202759?wwmethod=link' },
];

const pad2 = (n: number) => String(n).padStart(2, '0');

export const DEMO_STUDENT_PASSWORD = 'demo-siswa-11rpl';

export const demoStudents: Account[] = SEEDS.map((seed) => ({
  id: `demo-student-${pad2(seed.absen)}`,
  username: seed.username,
  role: 'student',
  absen: seed.absen,
  full_name: seed.name,
  bio: 'Siswa kelas 11 RPL SMKN 6 Jakarta.',
  avatar_url: null,
  phase_1_material: '',
  phase_2_tech: seed.tech,
  phase_3_feedback: '',
  phase_4_game_url: seed.url,
  phase_4_screenshot_url: '',
  updated_at: new Date(2026, 11, 9).toISOString(),
}));

export const demoAdmins: Account[] = [
  {
    id: 'demo-admin-1',
    username: 'bu-nana',
    role: 'guru',
    absen: null,
    full_name: 'Bu Nana, S.Pd.',
    bio: 'Guru Bahasa Arab SMKN 6 Jakarta.',
    avatar_url: null,
    phase_1_material: '',
    phase_2_tech: '',
    phase_3_feedback: '',
    phase_4_game_url: '',
    phase_4_screenshot_url: '',
    updated_at: new Date(2026, 11, 9).toISOString(),
  },
  {
    id: 'demo-admin-2',
    username: 'admin.dev',
    role: 'admin',
    absen: null,
    full_name: 'Pengelola Katalog Portofolio',
    bio: 'Pengelola teknis katalog & basis data portofolio.',
    avatar_url: null,
    phase_1_material: '',
    phase_2_tech: '',
    phase_3_feedback: '',
    phase_4_game_url: '',
    phase_4_screenshot_url: '',
    updated_at: new Date(2026, 11, 9).toISOString(),
  },
];

export const DEMO_ADMIN_PASSWORD = 'demo-guru-11rpl';

/** Contoh materi bawaan mode demo (bisa diubah lewat dashboard guru). */
export const demoMaterials: Material[] = [
  {
    id: 'demo-material-1',
    title: 'Modul 1 — Perkenalan (Ta\'aruf)',
    description:
      'Ringkasan kosakata dan ungkapan perkenalan diri dalam bahasa Arab beserta contoh percakapan singkat.',
    category: 'Kosakata',
    file_url: '',
    file_name: '',
    link_url: 'https://wordwall.net/resource/124284269?wwmethod=link',
    created_by: 'bu-nana',
    created_at: '2025-12-01T08:00:00.000Z',
    updated_at: '2025-12-01T08:00:00.000Z',
  },
  {
    id: 'demo-material-2',
    title: 'Panduan Membuat Game Wordwall',
    description:
      'Langkah-langkah membuat kuis interaktif di Wordwall untuk tugas bahasa Arab, mulai dari memilih templat sampai membagikan tautan.',
    category: 'Panduan',
    file_url: '',
    file_name: '',
    link_url: 'https://wordwall.net/create/picktemplate',
    created_by: 'bu-nana',
    created_at: '2025-12-03T09:30:00.000Z',
    updated_at: '2025-12-03T09:30:00.000Z',
  },
  {
    id: 'demo-material-3',
    title: 'Daftar Kosakata — Peralatan Sekolah',
    description:
      'Kumpulan kosakata bahasa Arab tentang peralatan sekolah (الأدوات المدرسية) untuk latihan fase 1 dan 2.',
    category: 'Kosakata',
    file_url: '',
    file_name: '',
    link_url: '',
    created_by: 'bu-nana',
    created_at: '2025-12-05T10:15:00.000Z',
    updated_at: '2025-12-05T10:15:00.000Z',
  },
];

export const demoPasswords: Record<string, string> = {
  ...Object.fromEntries(demoStudents.map((s) => [s.username, DEMO_STUDENT_PASSWORD])),
  'bu-nana': DEMO_ADMIN_PASSWORD,
  'admin.dev': DEMO_ADMIN_PASSWORD,
};
