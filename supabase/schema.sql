-- =============================================================================
--  ebonam / SHOWCASE — Skema Database Supabase
--  Katalog 36 Game Edukasi Bahasa Arab — 11 RPL SMKN 6 Jakarta
--  Jalankan file ini di Supabase SQL Editor (sekali, pada project baru).
-- =============================================================================

-- 1. Ekstensi hashing kata sandi ------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Tabel utama akun (36 siswa + 2 admin) -------------------------------------
CREATE TABLE IF NOT EXISTS public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student', 'admin')) DEFAULT 'student',
  absen INTEGER UNIQUE,
  full_name TEXT NOT NULL,
  bio TEXT DEFAULT '',
  avatar_url TEXT,
  phase_1_material TEXT DEFAULT '',
  phase_2_tech TEXT DEFAULT '',
  phase_3_feedback TEXT DEFAULT '',
  phase_4_game_url TEXT DEFAULT '',
  phase_4_screenshot_url TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Kunci akses langsung ke tabel accounts (RLS penuh, tanpa policy anon) ------
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.accounts FROM anon;

-- 4. View aman untuk katalog publik (tanpa password_hash & tanpa admin) --------
CREATE OR REPLACE VIEW public.student_showcase AS
SELECT
  id,
  absen,
  full_name,
  bio,
  avatar_url,
  phase_1_material,
  phase_2_tech,
  phase_3_feedback,
  phase_4_game_url,
  phase_4_screenshot_url,
  updated_at
FROM public.accounts
WHERE role = 'student'
ORDER BY absen ASC;

GRANT SELECT ON public.student_showcase TO anon;

-- 5. RPC 1: Login menggunakan username & password ------------------------------
CREATE OR REPLACE FUNCTION public.login_account(
  p_username TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user public.accounts%ROWTYPE;
BEGIN
  SELECT * INTO v_user
  FROM public.accounts
  WHERE LOWER(username) = LOWER(TRIM(p_username))
    AND password_hash = crypt(p_password, password_hash);

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN to_jsonb(v_user) - 'password_hash';
END;
$$;

-- 6. RPC 2: Update profil & Fase 1-4 (siswa sendiri atau admin) ----------------
CREATE OR REPLACE FUNCTION public.upsert_student_data(
  p_actor_username TEXT,
  p_actor_password TEXT,
  p_target_username TEXT,
  p_full_name TEXT,
  p_bio TEXT,
  p_avatar_url TEXT,
  p_phase_1 TEXT,
  p_phase_2 TEXT,
  p_phase_3 TEXT,
  p_phase_4_url TEXT,
  p_phase_4_screenshot TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor public.accounts%ROWTYPE;
  v_updated public.accounts%ROWTYPE;
BEGIN
  SELECT * INTO v_actor
  FROM public.accounts
  WHERE LOWER(username) = LOWER(TRIM(p_actor_username))
    AND password_hash = crypt(p_actor_password, password_hash);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Autentikasi gagal: username atau password tidak valid.';
  END IF;

  IF v_actor.role <> 'admin'
     AND LOWER(v_actor.username) <> LOWER(TRIM(p_target_username)) THEN
    RAISE EXCEPTION 'Akses ditolak: Anda hanya dapat mengubah data milik sendiri.';
  END IF;

  UPDATE public.accounts
  SET
    full_name = COALESCE(NULLIF(TRIM(p_full_name), ''), full_name),
    bio = COALESCE(p_bio, ''),
    avatar_url = p_avatar_url,
    phase_1_material = COALESCE(p_phase_1, ''),
    phase_2_tech = COALESCE(p_phase_2, ''),
    phase_3_feedback = COALESCE(p_phase_3, ''),
    phase_4_game_url = COALESCE(p_phase_4_url, ''),
    phase_4_screenshot_url = COALESCE(p_phase_4_screenshot, ''),
    updated_at = NOW()
  WHERE LOWER(username) = LOWER(TRIM(p_target_username))
    AND role = 'student'
  RETURNING * INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Data siswa target tidak ditemukan.';
  END IF;

  RETURN to_jsonb(v_updated) - 'password_hash';
END;
$$;

-- 7. RPC 3: Admin mengambil daftar seluruh siswa -------------------------------
CREATE OR REPLACE FUNCTION public.admin_get_all_students(
  p_admin_username TEXT,
  p_admin_password TEXT
)
RETURNS SETOF public.student_showcase
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = LOWER(TRIM(p_admin_username))
      AND password_hash = crypt(p_admin_password, password_hash)
      AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin.';
  END IF;

  RETURN QUERY SELECT * FROM public.student_showcase;
END;
$$;

-- 8. RPC 4: Admin mereset password siswa ---------------------------------------
CREATE OR REPLACE FUNCTION public.admin_reset_student_password(
  p_admin_username TEXT,
  p_admin_password TEXT,
  p_target_username TEXT,
  p_new_password TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = LOWER(TRIM(p_admin_username))
      AND password_hash = crypt(p_admin_password, password_hash)
      AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin.';
  END IF;

  UPDATE public.accounts
  SET password_hash = crypt(p_new_password, gen_salt('bf')),
      updated_at = NOW()
  WHERE LOWER(username) = LOWER(TRIM(p_target_username))
    AND role = 'student';

  RETURN FOUND;
END;
$$;

-- 9. Izin eksekusi RPC untuk anon ----------------------------------------------
GRANT EXECUTE ON FUNCTION public.login_account(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.upsert_student_data(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_get_all_students(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_reset_student_password(TEXT, TEXT, TEXT, TEXT) TO anon;

-- 10. Storage bucket untuk aset gambar -----------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-assets',
  'project-assets',
  TRUE,
  2097152, -- 2 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = TRUE,
    file_size_limit = 2097152,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- Publik boleh membaca aset
DROP POLICY IF EXISTS "Public read project assets" ON storage.objects;
CREATE POLICY "Public read project assets"
  ON storage.objects FOR SELECT
  TO anon
  USING (bucket_id = 'project-assets');

-- Klien anon boleh mengunggah (dibatasi bucket policy 2 MB & tipe gambar)
DROP POLICY IF EXISTS "Anon upload project assets" ON storage.objects;
CREATE POLICY "Anon upload project assets"
  ON storage.objects FOR INSERT
  TO anon
  WITH CHECK (bucket_id = 'project-assets');

-- =============================================================================
-- 11. SEED DATA — 36 siswa + 2 admin
--     Kata sandi default siswa: siswa11rpl
--     Kata sandi default admin: dewanpenguji2025
--     (Segera ganti kata sandi admin setelah login pertama.)
-- =============================================================================

INSERT INTO public.accounts
  (absen, username, full_name, role, password_hash, bio, phase_1_material, phase_2_tech, phase_3_feedback, phase_4_game_url)
SELECT
  v.absen,
  v.username,
  v.full_name,
  'student',
  crypt('siswa11rpl', gen_salt('bf')),
  v.bio,
  v.p1,
  v.p2,
  v.p3,
  v.p4
FROM (VALUES
  (1,  '01-muhammad',  'Muhammad Jundi Al Hafidz', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi Isim Isyaroh.', 'Isim Isyaroh (Kata Tunjuk Dekat & Jauh) — هٰذَا وَهٰذِهِ الْمَدْرَسَةُ', 'HTML5 Canvas', 'Menindaklanjuti masukan Bu Nana terkait audio makhraj dan keterbacaan harakat.', 'https://game-muhammad-01.vercel.app'),
  (2,  '02-ahmad',     'Ahmad Fadillah', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi kosakata transportasi.', 'Wasa''ilun Naql (Alat Transportasi) — وَسَائِلُ النَّقْلِ الْحَدِيْثَةِ', 'Construct 3', 'Menambahkan pelafalan native speaker pada tiap kendaraan.', 'https://game-ahmad-02.vercel.app'),
  (3,  '03-aisyah',    'Aisyah Nur Azizah', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi angka Arab.', 'Al-Arqam wal A''dad (Angka 1-100) — الْأَرْقَامُ وَالْأَعْدَادُ', 'HTML5 Canvas', 'Memperbaiki urutan angka Arab Timur dan validasi jawaban.', 'https://game-aisyah-03.vercel.app'),
  (4,  '04-bintang',   'Bintang Ramadhan', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi percakapan sapaan.', 'At-Ta''aruf (Percakapan Sapaan) — التَّعَارُفُ فِي الْمَدْرَسَةِ', 'Phaser 3', '', ''),
  (5,  '05-dania',     'Dania Putri', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi anggota tubuh.', 'A''dha''ul Jismi (Anggota Tubuh) — أَعْضَاءُ الْجِسْمِ', 'HTML5 Canvas', 'Mengintegrasikan audio makhraj pada interaksi drag & drop.', 'https://game-dania-05.vercel.app'),
  (6,  '06-farhan',    'Farhan Pratama', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi buah dan makanan.', 'Al-Fawakih wal Ath''imah (Buah & Makanan) — الْفَوَاكِهُ وَالْأَطْعِمَةُ', 'Construct 3', 'Menyesuaikan tingkat kesulitan arcade untuk siswa pemula.', 'https://game-farhan-06.vercel.app'),
  (7,  '07-ghani',     'Ghani Arya Wicaksana', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi dhomir.', 'Adh-Dhamair (14 Dhomir Munfashil) — الضَّمَائِرُ الْمُنْفَصِلَةُ', 'Phaser 3', 'Menambahkan peta labirin bertingkat dan sistem kunci gramatika.', 'https://game-ghani-07.vercel.app'),
  (8,  '08-hafizha',   'Hafizha Rahmawati', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi peralatan kelas.', 'Al-Adawatul Madrasiyyah (Peralatan Kelas) — الْأَدَوَاتُ الْمَدْرَسِيَّةُ', 'HTML5 Canvas', 'Memperbaiki kuis ejaan huruf hijaiyah.', 'https://game-hafizha-08.vercel.app'),
  (9,  '09-ilham',     'Ilham Maulana', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi ruangan rumah.', 'Al-Bait wal Ghuraf (Rumah & Ruangan) — الْبَيْتُ وَالْغُرَفُ', 'Unity WebGL', 'Mengoptimalkan build WebGL agar ringan di perangkat lab.', 'https://game-ilham-09.vercel.app'),
  (10, '10-khansa',    'Khansa Salsabila', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi profesi.', 'Al-Mihnah wal Amal (Profesi) — الْمِهْنَةُ وَالْعَمَلُ', 'HTML5 Canvas', 'Menambahkan audio lafadz pada kartu profesi.', 'https://game-khansa-10.vercel.app'),
  (11, '11-luqman',    'Luqman Hakim', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi waktu dan hari.', 'Ayyamul Usbu'' was Sa''ah (Waktu & Hari) — أَيَّامُ الْأُسْبُوْعِ وَالسَّاعَةُ', 'Phaser 3', 'Memperbaiki simulasi jarum jam analog.', 'https://game-luqman-11.vercel.app'),
  (12, '12-mutiara',   'Mutiara Zahra', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi gender kata.', 'Al-Mudzakkar wal Mu''annats (Gender Kata) — الْمُذَكَّرُ وَالْمُؤَنَّثُ', 'HTML5 Canvas', 'Menyempurnakan deteksi ta'' marbuthah.', 'https://game-mutiara-12.vercel.app'),
  (13, '13-nabila',    'Nabila Syafira', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi warna.', 'Al-Alwan (Warna-Warna) — الْأَلْوَانُ', 'Construct 3', '', ''),
  (14, '14-rizky',     'Rizky Aditya', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi keluarga.', 'Al-Usrah (Keluarga) — الْأُسْرَةُ', 'HTML5 Canvas', 'Menambahkan silsilah keluarga interaktif.', 'https://game-rizky-14.vercel.app'),
  (15, '15-salsabila', 'Salsabila Putri', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi lingkungan sekolah.', 'Al-Madrasah (Lingkungan Sekolah) — الْمَدْرَسَةُ', 'Phaser 3', 'Memperbaiki transisi antar ruang sekolah.', 'https://game-salsabila-15.vercel.app'),
  (16, '16-yusuf',     'Yusuf Abdurrahman', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi percakapan harian.', 'Al-Hiwar (Percakapan Sehari-hari) — الْحِوَارُ الْيَوْمِيُّ', 'HTML5 Canvas', 'Menambahkan branching dialog lanjutan.', 'https://game-yusuf-16.vercel.app'),
  (17, '17-zahra',     'Zahra Amelia', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi hewan.', 'Al-Hayawanat (Hewan) — الْحَيَوَانَاتُ', 'Construct 3', 'Menambahkan animasi hewan dan suara.', 'https://game-zahra-17.vercel.app'),
  (18, '18-arif',      'Arif Setiawan', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi tempat ibadah.', 'Al-Masjid (Tempat Ibadah) — الْمَسْجِدُ', 'Phaser 3', 'Memperbaiki tata letak kosakata masjid.', 'https://game-arif-18.vercel.app'),
  (19, '19-citra',     'Citra Kirana', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi makanan dan minuman.', 'Al-Tha''am wal Sharab (Makanan & Minuman) — الطَّعَامُ وَالشَّرَابُ', 'HTML5 Canvas', 'Menambahkan klasifikasi halal dan thayyib.', 'https://game-citra-19.vercel.app'),
  (20, '20-dimas',     'Dimas Prakoso', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi pakaian.', 'Al-Mulab (Pakaian) — الْمَلَابِسُ', 'Unity WebGL', 'Mengoptimalkan tekstur 3D pakaian.', 'https://game-dimas-20.vercel.app'),
  (21, '21-eka',       'Eka Lestari', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi musim dan cuaca.', 'Al-Fushul wal Jaww (Musim & Cuaca) — الْفُصُولُ وَالْجَوُّ', 'HTML5 Canvas', 'Menambahkan efek cuaca dinamis.', 'https://game-eka-21.vercel.app'),
  (22, '22-fajar',     'Fajar Nugroho', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi pasar dan belanja.', 'Al-Suuq (Pasar & Belanja) — السُّوقُ', 'Construct 3', '', ''),
  (23, '23-gita',      'Gita Permata', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi perjalanan.', 'Al-Rihlah (Perjalanan) — الرِّحْلَةُ', 'Phaser 3', 'Menambahkan peta perjalanan interaktif.', 'https://game-gita-23.vercel.app'),
  (24, '24-hana',      'Hana Safitri', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi alam sekitar.', 'Al-Tabi''ah (Alam Sekitar) — الطَّبِيعَةُ', 'HTML5 Canvas', 'Memperbaiki kosakata tumbuhan dan hewan.', 'https://game-hana-24.vercel.app'),
  (25, '25-iqbal',     'Iqbal Fadhlan', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi olahraga.', 'Al-Riyadhah (Olahraga) — الرِّيَاضَةُ', 'Construct 3', 'Menambahkan mini-game olahraga.', 'https://game-iqbal-25.vercel.app'),
  (26, '26-jasmine',   'Jasmine Aulia', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi seni dan budaya.', 'Al-Funun (Seni & Budaya) — الْفُنُونُ', 'Phaser 3', 'Menambahkan galeri kaligrafi.', 'https://game-jasmine-26.vercel.app'),
  (27, '27-kevin',     'Kevin Alfarizi', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi teknologi.', 'Al-Tiknulujiya (Teknologi) — التِّكْنُولُوجِيَا', 'HTML5 Canvas', 'Memperbaiki istilah teknologi modern.', 'https://game-kevin-27.vercel.app'),
  (28, '28-laila',     'Laila Nuraini', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi kesehatan.', 'Al-Shihhah (Kesehatan) — الصِّحَّةُ', 'Construct 3', 'Menambahkan kuis gaya hidup sehat.', 'https://game-laila-28.vercel.app'),
  (29, '29-maulana',   'Maulana Ibrahim', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi transportasi umum.', 'Al-Muwashalat (Transportasi Umum) — الْمُوَاصَلَاتُ', 'Phaser 3', 'Menambahkan rute transportasi kota.', 'https://game-maulana-29.vercel.app'),
  (30, '30-naufal',    'Naufal Hidayat', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi tempat umum.', 'Al-Amakin (Tempat Umum) — الْأَمَاكِنُ الْعَامَّةُ', 'Unity WebGL', '', ''),
  (31, '31-olivia',    'Olivia Rahmadani', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi hobi.', 'Al-Hiwayah (Hobi) — الْهِوَايَةُ', 'HTML5 Canvas', 'Menambahkan kosakata hobi dan aktivitas.', 'https://game-olivia-31.vercel.app'),
  (32, '32-putra',     'Putra Wibowo', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi pekerjaan kantor.', 'Al-Wazhaif (Pekerjaan Kantor) — الْوَظَائِفُ', 'Construct 3', 'Memperbaiki simulasi pekerjaan.', 'https://game-putra-32.vercel.app'),
  (33, '33-qonita',    'Qonita Salsabila', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi arah dan lokasi.', 'Al-Makan wal Ittijah (Arah & Lokasi) — الْمَكَانُ وَالِاتِّجَاهُ', 'Phaser 3', 'Menambahkan navigasi arah mata angin.', 'https://game-qonita-33.vercel.app'),
  (34, '34-rafi',      'Rafi Pratama', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi angka urut.', 'Al-A''dad al-Tartibiyyah (Angka Urut) — الْأَعْدَادُ التَّرْتِيبِيَّةُ', 'HTML5 Canvas', 'Memperbaiki urutan angka ordinal.', 'https://game-rafi-34.vercel.app'),
  (35, '35-siti',      'Siti Nurhaliza', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi puisi Arab.', 'Al-Syi''r (Puisi & Sastra) — الشِّعْرُ الْعَرَبِيُّ', 'Construct 3', 'Menambahkan pembacaan puisi interaktif.', 'https://game-siti-35.vercel.app'),
  (36, '36-tegar',     'Tegar Firmansyah', 'Siswa kelas 11 RPL SMKN 6 Jakarta yang mengembangkan game edukasi cerita pendek.', 'Al-Qishshah (Cerita Pendek) — الْقِصَّةُ الْقَصِيرَةُ', 'Phaser 3', 'Menambahkan alur cerita bercabang.', 'https://game-tegar-36.vercel.app')
) AS v(absen, username, full_name, bio, p1, p2, p3, p4)
ON CONFLICT (username) DO NOTHING;

-- Admin (2 akun)
INSERT INTO public.accounts
  (username, full_name, role, password_hash, bio)
VALUES
  ('bu-nana', 'Bu Nana, S.Pd.', 'admin', crypt('dewanpenguji2025', gen_salt('bf')), 'Guru Bahasa Arab SMKN 6 Jakarta — peneliti tesis S2.'),
  ('admin.dev', 'Muhammad Jundi Al Hafidz', 'admin', crypt('dewanpenguji2025', gen_salt('bf')), 'Developer & pengelola teknis sistem.')
ON CONFLICT (username) DO NOTHING;
