import type { Account } from '../types';

interface Seed {
  name: string;
  topic: string;
  arabic: string;
  tech: string;
  complete?: boolean;
}

const SEEDS: Seed[] = [
  { name: 'Muhammad Jundi Al Hafidz', topic: 'Isim Isyaroh (Kata Tunjuk Dekat & Jauh)', arabic: 'هٰذَا وَهٰذِهِ الْمَدْرَسَةُ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Ahmad Fadillah', topic: 'Wasa\'ilun Naql (Alat Transportasi)', arabic: 'وَسَائِلُ النَّقْلِ الْحَدِيْثَةِ', tech: 'Construct 3', complete: true },
  { name: 'Aisyah Nur Azizah', topic: 'Al-Arqam wal A\'dad (Angka 1-100)', arabic: 'الْأَرْقَامُ وَالْأَعْدَادُ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Bintang Ramadhan', topic: 'At-Ta\'aruf (Percakapan Sapaan)', arabic: 'التَّعَارُفُ فِي الْمَدْرَسَةِ', tech: 'Phaser 3', complete: false },
  { name: 'Dania Putri', topic: 'A\'dha\'ul Jismi (Anggota Tubuh)', arabic: 'أَعْضَاءُ الْجِسْمِ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Farhan Pratama', topic: 'Al-Fawakih wal Ath\'imah (Buah & Makanan)', arabic: 'الْفَوَاكِهُ وَالْأَطْعِمَةُ', tech: 'Construct 3', complete: true },
  { name: 'Ghani Arya Wicaksana', topic: 'Adh-Dhamair (14 Dhomir Munfashil)', arabic: 'الضَّمَائِرُ الْمُنْفَصِلَةُ', tech: 'Phaser 3', complete: true },
  { name: 'Hafizha Rahmawati', topic: 'Al-Adawatul Madrasiyyah (Peralatan Kelas)', arabic: 'الْأَدَوَاتُ الْمَدْرَسِيَّةُ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Ilham Maulana', topic: 'Al-Bait wal Ghuraf (Rumah & Ruangan)', arabic: 'الْبَيْتُ وَالْغُرَفُ', tech: 'Unity WebGL', complete: true },
  { name: 'Khansa Salsabila', topic: 'Al-Mihnah wal Amal (Profesi)', arabic: 'الْمِهْنَةُ وَالْعَمَلُ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Luqman Hakim', topic: 'Ayyamul Usbu\' was Sa\'ah (Waktu & Hari)', arabic: 'أَيَّامُ الْأُسْبُوْعِ وَالسَّاعَةُ', tech: 'Phaser 3', complete: true },
  { name: 'Mutiara Zahra', topic: 'Al-Mudzakkar wal Mu\'annats (Gender Kata)', arabic: 'الْمُذَكَّرُ وَالْمُؤَنَّثُ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Nabila Syafira', topic: 'Al-Alwan (Warna-Warna)', arabic: 'الْأَلْوَانُ', tech: 'Construct 3', complete: false },
  { name: 'Rizky Aditya', topic: 'Al-Usrah (Keluarga)', arabic: 'الْأُسْرَةُ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Salsabila Putri', topic: 'Al-Madrasah (Lingkungan Sekolah)', arabic: 'الْمَدْرَسَةُ', tech: 'Phaser 3', complete: true },
  { name: 'Yusuf Abdurrahman', topic: 'Al-Hiwar (Percakapan Sehari-hari)', arabic: 'الْحِوَارُ الْيَوْمِيُّ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Zahra Amelia', topic: 'Al-Hayawanat (Hewan)', arabic: 'الْحَيَوَانَاتُ', tech: 'Construct 3', complete: true },
  { name: 'Arif Setiawan', topic: 'Al-Mihrab (Tempat Ibadah)', arabic: 'الْمَسْجِدُ', tech: 'Phaser 3', complete: true },
  { name: 'Citra Kirana', topic: 'Al-Tha\'am wal Sharab (Makanan & Minuman)', arabic: 'الطَّعَامُ وَالشَّرَابُ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Dimas Prakoso', topic: 'Al-Mulab (Pakaian)', arabic: 'الْمَلَابِسُ', tech: 'Unity WebGL', complete: true },
  { name: 'Eka Lestari', topic: 'Al-Fashl (Musim & Cuaca)', arabic: 'الْفُصُولُ وَالْجَوُّ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Fajar Nugroho', topic: 'Al-Suuq (Pasar & Belanja)', arabic: 'السُّوقُ', tech: 'Construct 3', complete: false },
  { name: 'Gita Permata', topic: 'Al-Rihlah (Perjalanan)', arabic: 'الرِّحْلَةُ', tech: 'Phaser 3', complete: true },
  { name: 'Hana Safitri', topic: 'Al-Tabi\'ah (Alam Sekitar)', arabic: 'الطَّبِيعَةُ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Iqbal Fadhlan', topic: 'Al-Riyadhah (Olahraga)', arabic: 'الرِّيَاضَةُ', tech: 'Construct 3', complete: true },
  { name: 'Jasmine Aulia', topic: 'Al-Funun (Seni & Budaya)', arabic: 'الْفُنُونُ', tech: 'Phaser 3', complete: true },
  { name: 'Kevin Alfarizi', topic: 'Al-Tiknulujiya (Teknologi)', arabic: 'التِّكْنُولُوجِيَا', tech: 'HTML5 Canvas', complete: true },
  { name: 'Laila Nuraini', topic: 'Al-Shihhah (Kesehatan)', arabic: 'الصِّحَّةُ', tech: 'Construct 3', complete: true },
  { name: 'Maulana Ibrahim', topic: 'Al-Muwashalat (Transportasi Umum)', arabic: 'الْمُوَاصَلَاتُ', tech: 'Phaser 3', complete: true },
  { name: 'Naufal Hidayat', topic: 'Al-Amakin (Tempat Umum)', arabic: 'الْأَمَاكِنُ الْعَامَّةُ', tech: 'Unity WebGL', complete: false },
  { name: 'Olivia Rahmadani', topic: 'Al-Hiwayah (Hobi)', arabic: 'الْهِوَايَةُ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Putra Wibowo', topic: 'Al-Wazhaif (Pekerjaan Kantor)', arabic: 'الْوَظَائِفُ', tech: 'Construct 3', complete: true },
  { name: 'Qonita Salsabila', topic: 'Al-Makan (Arah & Lokasi)', arabic: 'الْمَكَانُ وَالِاتِّجَاهُ', tech: 'Phaser 3', complete: true },
  { name: 'Rafi Pratama', topic: 'Al-A\'dad al-Tartibiyyah (Angka Urut)', arabic: 'الْأَعْدَادُ التَّرْتِيبِيَّةُ', tech: 'HTML5 Canvas', complete: true },
  { name: 'Siti Nurhaliza', topic: 'Al-Sya\'ir (Puisi & Sastra)', arabic: 'الشِّعْرُ الْعَرَبِيُّ', tech: 'Construct 3', complete: true },
  { name: 'Tegar Firmansyah', topic: 'Al-Qishshah (Cerita Pendek)', arabic: 'الْقِصَّةُ الْقَصِيرَةُ', tech: 'Phaser 3', complete: true },
];

const pad2 = (n: number) => String(n).padStart(2, '0');

function slug(name: string) {
  return name
    .split(' ')[0]
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export const DEMO_STUDENT_PASSWORD = 'siswa11rpl';

export const demoStudents: Account[] = SEEDS.map((seed, index) => {
  const absen = index + 1;
  const slugName = slug(seed.name);
  const complete = seed.complete ?? true;
  return {
    id: `demo-student-${pad2(absen)}`,
    username: `${pad2(absen)}-${slugName}`,
    role: 'student',
    absen,
    full_name: seed.name,
    bio: `Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi bahasa Arab bertema ${seed.topic}.`,
    avatar_url: null,
    phase_1_material: complete
      ? `${seed.topic} — ${seed.arabic}`
      : seed.topic,
    phase_2_tech: complete ? seed.tech : '',
    phase_3_feedback: complete
      ? 'Telah menindaklanjuti masukan Bu Nana terkait pelafalan makhraj dan keterbacaan harakat.'
      : '',
    phase_4_game_url: complete
      ? `https://game-${slugName}-${pad2(absen)}.vercel.app`
      : '',
    phase_4_screenshot_url: '',
    updated_at: new Date(2025, 4, 18).toISOString(),
  };
});

export const demoAdmins: Account[] = [
  {
    id: 'demo-admin-1',
    username: 'bu-nana',
    role: 'admin',
    absen: null,
    full_name: 'Bu Nana, S.Pd.',
    bio: 'Guru Bahasa Arab SMKN 6 Jakarta — peneliti tesis S2.',
    avatar_url: null,
    phase_1_material: '',
    phase_2_tech: '',
    phase_3_feedback: '',
    phase_4_game_url: '',
    phase_4_screenshot_url: '',
    updated_at: new Date(2025, 4, 18).toISOString(),
  },
  {
    id: 'demo-admin-2',
    username: 'admin.dev',
    role: 'admin',
    absen: null,
    full_name: 'Muhammad Jundi Al Hafidz',
    bio: 'Developer & pengelola teknis sistem.',
    avatar_url: null,
    phase_1_material: '',
    phase_2_tech: '',
    phase_3_feedback: '',
    phase_4_game_url: '',
    phase_4_screenshot_url: '',
    updated_at: new Date(2025, 4, 18).toISOString(),
  },
];

export const DEMO_ADMIN_PASSWORD = 'dewanpenguji2025';

export const demoPasswords: Record<string, string> = {
  ...Object.fromEntries(demoStudents.map((s) => [s.username, DEMO_STUDENT_PASSWORD])),
  'bu-nana': DEMO_ADMIN_PASSWORD,
  'admin.dev': DEMO_ADMIN_PASSWORD,
};
