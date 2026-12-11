-- =============================================================================
--  Portofolio — Skema Database Supabase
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
  role TEXT NOT NULL CHECK (role IN ('student', 'admin', 'guru')) DEFAULT 'student',
  absen INTEGER UNIQUE,
  full_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  phase_1_material TEXT NOT NULL DEFAULT '',
  phase_2_tech TEXT NOT NULL DEFAULT '',
  phase_3_feedback TEXT NOT NULL DEFAULT '',
  phase_4_game_url TEXT NOT NULL DEFAULT '',
  phase_4_screenshot_url TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Kunci akses langsung ke tabel accounts (RLS penuh, tanpa policy anon) ------
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.accounts FROM anon;

-- 4. View aman untuk katalog publik (tanpa password_hash & tanpa admin) --------
CREATE OR REPLACE VIEW public.student_showcase AS
SELECT
  id,
  username,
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

-- 5. Anti brute-force + RPC 1: Login menggunakan username & password -----------
--     10 percobaan gagal dalam 15 menit → akun dikunci 5 menit.
-- -----------------------------------------------------------------------------
-- 1. Tabel percobaan login & helper anti brute-force (tidak diekspos ke anon)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.login_attempts (
  key TEXT PRIMARY KEY,
  failed INTEGER NOT NULL DEFAULT 0,
  first_fail TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_until TIMESTAMPTZ
);

ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.login_attempts FROM anon;
REVOKE ALL ON public.login_attempts FROM authenticated;

-- -----------------------------------------------------------------------------
-- 2. Helper rate limit (dipanggil dari RPC SECURITY DEFINER)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.login_guard(p_key TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v public.login_attempts%ROWTYPE;
BEGIN
  SELECT * INTO v FROM public.login_attempts WHERE key = p_key FOR UPDATE;
  IF FOUND AND v.locked_until IS NOT NULL AND v.locked_until > NOW() THEN
    RAISE EXCEPTION 'Terlalu banyak percobaan gagal. Akun dikunci sementara, coba lagi beberapa menit lagi.';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.login_fail(p_key TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v public.login_attempts%ROWTYPE;
  v_failed INTEGER;
BEGIN
  SELECT * INTO v FROM public.login_attempts WHERE key = p_key FOR UPDATE;
  IF NOT FOUND THEN
    BEGIN
      INSERT INTO public.login_attempts (key, failed, first_fail)
      VALUES (p_key, 1, NOW());
    EXCEPTION WHEN unique_violation THEN
      UPDATE public.login_attempts SET failed = failed + 1 WHERE key = p_key;
    END;
    RETURN;
  END IF;

  -- Jendela percobaan 15 menit; lewat dari itu penghitung direset.
  IF v.first_fail < NOW() - INTERVAL '15 minutes' THEN
    UPDATE public.login_attempts
       SET failed = 1, first_fail = NOW(), locked_until = NULL
     WHERE key = p_key;
    RETURN;
  END IF;

  v_failed := v.failed + 1;
  IF v_failed >= 10 THEN
    -- Kunci 5 menit: cukup untuk memperlambat brute-force, tapi tidak
    -- membiarkan penyerang mengunci akun orang lain terlalu lama.
    UPDATE public.login_attempts
       SET failed = v_failed,
           locked_until = NOW() + INTERVAL '5 minutes'
     WHERE key = p_key;
  ELSE
    UPDATE public.login_attempts
       SET failed = v_failed
     WHERE key = p_key;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.login_ok(p_key TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.login_attempts WHERE key = p_key;
END;
$$;

-- Penting: Supabase memberi GRANT EXECUTE langsung ke anon/authenticated
-- (bukan hanya lewat PUBLIC), jadi keduanya harus dicabut eksplisit.
REVOKE ALL ON FUNCTION public.login_guard(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.login_fail(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.login_ok(TEXT) FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.login_account(
  p_username TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user public.accounts%ROWTYPE;
  v_key TEXT := LOWER(TRIM(COALESCE(p_username, '')));
BEGIN
  PERFORM public.login_guard(v_key);

  SELECT * INTO v_user
  FROM public.accounts
  WHERE LOWER(username) = v_key
    AND password_hash = crypt(COALESCE(p_password, ''), password_hash);

  IF NOT FOUND THEN
    PERFORM public.login_fail(v_key);
    RETURN NULL;
  END IF;

  PERFORM public.login_ok(v_key);

  -- Naikkan biaya bcrypt dari bawaan pgcrypto (6) ke 10 secara bertahap.
  -- Hanya dijalankan setelah login berhasil, jadi tidak membuka celah baru.
  IF v_user.password_hash LIKE '$2a$06$%' OR v_user.password_hash LIKE '$2b$06$%' THEN
    UPDATE public.accounts
       SET password_hash = crypt(COALESCE(p_password, ''), gen_salt('bf', 10))
     WHERE id = v_user.id;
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
SET search_path = public, extensions
AS $$
DECLARE
  v_actor public.accounts%ROWTYPE;
  v_updated public.accounts%ROWTYPE;
  v_key TEXT := LOWER(TRIM(COALESCE(p_actor_username, '')));
  v_target TEXT := LOWER(TRIM(COALESCE(p_target_username, '')));
  v_name TEXT := COALESCE(TRIM(p_full_name), '');
  v_bio TEXT := COALESCE(p_bio, '');
  v_avatar TEXT := COALESCE(p_avatar_url, '');
  v_p1 TEXT := COALESCE(p_phase_1, '');
  v_p2 TEXT := COALESCE(p_phase_2, '');
  v_p3 TEXT := COALESCE(p_phase_3, '');
  v_url TEXT := COALESCE(p_phase_4_url, '');
  v_shot TEXT := COALESCE(p_phase_4_screenshot, '');
BEGIN
  PERFORM public.login_guard(v_key);

  SELECT * INTO v_actor
  FROM public.accounts
  WHERE LOWER(username) = v_key
    AND password_hash = crypt(COALESCE(p_actor_password, ''), password_hash);

  IF NOT FOUND THEN
    PERFORM public.login_fail(v_key);
    RAISE EXCEPTION 'Autentikasi gagal: username atau password tidak valid.';
  END IF;
  PERFORM public.login_ok(v_key);

  IF v_actor.role <> 'admin' AND LOWER(v_actor.username) <> v_target THEN
    RAISE EXCEPTION 'Akses ditolak: Anda hanya dapat mengubah data milik sendiri.';
  END IF;

  -- Batas panjang (konsisten dengan validasi di klien)
  IF char_length(v_name) > 60 THEN
    RAISE EXCEPTION 'Nama maksimal 60 karakter.';
  END IF;
  IF char_length(v_bio) > 500 THEN
    RAISE EXCEPTION 'Bio maksimal 500 karakter.';
  END IF;
  IF char_length(v_p1) > 1000 OR char_length(v_p2) > 1000 OR char_length(v_p3) > 1000 THEN
    RAISE EXCEPTION 'Dokumentasi fase maksimal 1000 karakter.';
  END IF;

  -- Skema URL wajib http(s) — menutup stored XSS (javascript:, data:, vbscript:)
  IF v_avatar <> '' AND v_avatar !~* '^https?://' THEN
    RAISE EXCEPTION 'URL gambar harus diawali http:// atau https://';
  END IF;
  IF v_url <> '' AND v_url !~* '^https?://' THEN
    RAISE EXCEPTION 'URL game harus diawali http:// atau https://';
  END IF;
  IF v_shot <> '' AND v_shot !~* '^https?://' THEN
    RAISE EXCEPTION 'URL screenshot harus diawali http:// atau https://';
  END IF;
  IF char_length(v_avatar) > 2048 OR char_length(v_url) > 2048 OR char_length(v_shot) > 2048 THEN
    RAISE EXCEPTION 'URL maksimal 2048 karakter.';
  END IF;

  UPDATE public.accounts
  SET
    full_name = CASE WHEN v_name = '' THEN full_name ELSE v_name END,
    bio = v_bio,
    avatar_url = NULLIF(v_avatar, ''),
    phase_1_material = v_p1,
    phase_2_tech = v_p2,
    phase_3_feedback = v_p3,
    phase_4_game_url = v_url,
    phase_4_screenshot_url = COALESCE(NULLIF(v_shot, ''), ''),
    updated_at = NOW()
  WHERE LOWER(username) = v_target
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
SET search_path = public, extensions
AS $$
DECLARE
  v_key TEXT := LOWER(TRIM(COALESCE(p_admin_username, '')));
BEGIN
  PERFORM public.login_guard(v_key);
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = v_key
      AND password_hash = crypt(COALESCE(p_admin_password, ''), password_hash)
      AND role IN ('admin', 'guru')
  ) THEN
    PERFORM public.login_fail(v_key);
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin/guru.';
  END IF;
  PERFORM public.login_ok(v_key);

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
SET search_path = public, extensions
AS $$
DECLARE
  v_key TEXT := LOWER(TRIM(COALESCE(p_admin_username, '')));
BEGIN
  PERFORM public.login_guard(v_key);
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = v_key
      AND password_hash = crypt(COALESCE(p_admin_password, ''), password_hash)
      AND role = 'admin'
  ) THEN
    PERFORM public.login_fail(v_key);
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin.';
  END IF;
  PERFORM public.login_ok(v_key);

  IF p_new_password IS NULL OR char_length(p_new_password) < 6 THEN
    RAISE EXCEPTION 'Kata sandi minimal 6 karakter.';
  END IF;

  UPDATE public.accounts
  SET password_hash = crypt(p_new_password, gen_salt('bf', 10)),
      updated_at = NOW()
  WHERE LOWER(username) = LOWER(TRIM(p_target_username))
    AND role = 'student';

  RETURN FOUND;
END;
$$;

-- 8b. RPC 4b: Admin menambah siswa baru ---------------------------------------
CREATE OR REPLACE FUNCTION public.admin_create_student(
  p_admin_username TEXT,
  p_admin_password TEXT,
  p_username TEXT,
  p_password TEXT,
  p_absen INTEGER,
  p_full_name TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_key TEXT := LOWER(TRIM(COALESCE(p_admin_username, '')));
  v_username TEXT := LOWER(TRIM(p_username));
  v_name TEXT := TRIM(COALESCE(p_full_name, ''));
  v_created public.accounts%ROWTYPE;
BEGIN
  PERFORM public.login_guard(v_key);
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = v_key
      AND password_hash = crypt(COALESCE(p_admin_password, ''), password_hash)
      AND role = 'admin'
  ) THEN
    PERFORM public.login_fail(v_key);
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin.';
  END IF;
  PERFORM public.login_ok(v_key);

  IF v_username !~ '^[a-z0-9][a-z0-9._-]{1,29}$' THEN
    RAISE EXCEPTION 'Username 2–30 karakter, hanya huruf kecil, angka, titik, garis bawah, atau tanda hubung.';
  END IF;

  IF p_password IS NULL OR char_length(p_password) < 6 THEN
    RAISE EXCEPTION 'Kata sandi minimal 6 karakter.';
  END IF;

  IF v_name = '' THEN
    RAISE EXCEPTION 'Nama lengkap wajib diisi.';
  END IF;

  IF p_absen IS NULL OR p_absen < 1 THEN
    RAISE EXCEPTION 'Nomor absen wajib diisi (minimal 1).';
  END IF;

  IF EXISTS (SELECT 1 FROM public.accounts WHERE LOWER(username) = v_username) THEN
    RAISE EXCEPTION 'Username "%" sudah dipakai.', v_username;
  END IF;

  IF EXISTS (SELECT 1 FROM public.accounts WHERE absen = p_absen) THEN
    RAISE EXCEPTION 'Nomor absen % sudah dipakai.', p_absen;
  END IF;

  INSERT INTO public.accounts (username, password_hash, role, absen, full_name)
  VALUES (v_username, crypt(p_password, gen_salt('bf', 10)), 'student', p_absen, v_name)
  RETURNING * INTO v_created;

  RETURN to_jsonb(v_created) - 'password_hash';
END;
$$;

-- 8c. RPC 4c: Admin mengubah identitas & kata sandi siswa ---------------------
-- p_new_password boleh NULL/kosong → kata sandi lama dipertahankan.
CREATE OR REPLACE FUNCTION public.admin_update_student_account(
  p_admin_username TEXT,
  p_admin_password TEXT,
  p_target_username TEXT,
  p_new_username TEXT,
  p_new_absen INTEGER,
  p_new_full_name TEXT,
  p_new_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_key TEXT := LOWER(TRIM(COALESCE(p_admin_username, '')));
  v_target public.accounts%ROWTYPE;
  v_username TEXT := LOWER(TRIM(p_new_username));
  v_name TEXT := TRIM(COALESCE(p_new_full_name, ''));
  v_updated public.accounts%ROWTYPE;
BEGIN
  PERFORM public.login_guard(v_key);
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = v_key
      AND password_hash = crypt(COALESCE(p_admin_password, ''), password_hash)
      AND role = 'admin'
  ) THEN
    PERFORM public.login_fail(v_key);
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin.';
  END IF;
  PERFORM public.login_ok(v_key);

  SELECT * INTO v_target
  FROM public.accounts
  WHERE LOWER(username) = LOWER(TRIM(COALESCE(p_target_username, '')))
    AND role = 'student';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Data siswa target tidak ditemukan.';
  END IF;

  IF v_username !~ '^[a-z0-9][a-z0-9._-]{1,29}$' THEN
    RAISE EXCEPTION 'Username 2–30 karakter, hanya huruf kecil, angka, titik, garis bawah, atau tanda hubung.';
  END IF;

  IF v_name = '' THEN
    RAISE EXCEPTION 'Nama lengkap wajib diisi.';
  END IF;

  IF p_new_absen IS NULL OR p_new_absen < 1 THEN
    RAISE EXCEPTION 'Nomor absen wajib diisi (minimal 1).';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = v_username AND id <> v_target.id
  ) THEN
    RAISE EXCEPTION 'Username "%" sudah dipakai.', v_username;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.accounts
    WHERE absen = p_new_absen AND id <> v_target.id
  ) THEN
    RAISE EXCEPTION 'Nomor absen % sudah dipakai.', p_new_absen;
  END IF;

  IF p_new_password IS NOT NULL AND char_length(TRIM(p_new_password)) > 0
     AND char_length(p_new_password) < 6 THEN
    RAISE EXCEPTION 'Kata sandi baru minimal 6 karakter.';
  END IF;

  UPDATE public.accounts
  SET username = v_username,
      absen = p_new_absen,
      full_name = v_name,
      password_hash = CASE
        WHEN p_new_password IS NULL OR char_length(TRIM(p_new_password)) = 0
          THEN password_hash
        ELSE crypt(p_new_password, gen_salt('bf', 10))
      END,
      updated_at = NOW()
  WHERE id = v_target.id
  RETURNING * INTO v_updated;

  RETURN to_jsonb(v_updated) - 'password_hash';
END;
$$;

-- 8d. RPC 4d: Admin menghapus siswa -------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_delete_student(
  p_admin_username TEXT,
  p_admin_password TEXT,
  p_target_username TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_key TEXT := LOWER(TRIM(COALESCE(p_admin_username, '')));
  v_target public.accounts%ROWTYPE;
BEGIN
  PERFORM public.login_guard(v_key);
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = v_key
      AND password_hash = crypt(COALESCE(p_admin_password, ''), password_hash)
      AND role = 'admin'
  ) THEN
    PERFORM public.login_fail(v_key);
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin.';
  END IF;
  PERFORM public.login_ok(v_key);

  SELECT * INTO v_target
  FROM public.accounts
  WHERE LOWER(username) = LOWER(TRIM(COALESCE(p_target_username, '')))
    AND role = 'student';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Data siswa target tidak ditemukan.';
  END IF;

  DELETE FROM public.accounts WHERE id = v_target.id;
  RETURN TRUE;
END;
$$;

-- 9. Izin eksekusi RPC untuk anon ----------------------------------------------
GRANT EXECUTE ON FUNCTION public.login_account(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.upsert_student_data(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_get_all_students(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_reset_student_password(TEXT, TEXT, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_create_student(TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_update_student_account(TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_student(TEXT, TEXT, TEXT) TO anon;

-- 10. Komentar pembimbing pada setiap fase --------------------------------------
CREATE TABLE IF NOT EXISTS public.phase_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_username TEXT NOT NULL,
  phase SMALLINT NOT NULL CHECK (phase BETWEEN 1 AND 4),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
  author_name TEXT NOT NULL DEFAULT 'Bu Nana, S.Pd.',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT phase_comments_student_fk
    FOREIGN KEY (student_username)
    REFERENCES public.accounts (username)
    ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS phase_comments_student_idx
  ON public.phase_comments (student_username, phase, created_at);

ALTER TABLE public.phase_comments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.phase_comments FROM anon;

-- View publik: siswa & pengunjung boleh membaca komentar tiap fase
CREATE OR REPLACE VIEW public.phase_comments_public AS
SELECT
  id,
  student_username,
  phase,
  body,
  author_name,
  created_at
FROM public.phase_comments
ORDER BY phase ASC, created_at ASC;

GRANT SELECT ON public.phase_comments_public TO anon;

-- RPC 5: Admin menambahkan komentar pada satu fase siswa
CREATE OR REPLACE FUNCTION public.admin_add_phase_comment(
  p_admin_username TEXT,
  p_admin_password TEXT,
  p_target_username TEXT,
  p_phase SMALLINT,
  p_body TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_key TEXT := LOWER(TRIM(COALESCE(p_admin_username, '')));
  v_admin public.accounts%ROWTYPE;
  v_student public.accounts%ROWTYPE;
  v_comment public.phase_comments%ROWTYPE;
  v_body TEXT := TRIM(COALESCE(p_body, ''));
BEGIN
  PERFORM public.login_guard(v_key);
  SELECT * INTO v_admin
  FROM public.accounts
  WHERE LOWER(username) = v_key
    AND password_hash = crypt(COALESCE(p_admin_password, ''), password_hash)
    AND role IN ('admin', 'guru');

  IF NOT FOUND THEN
    PERFORM public.login_fail(v_key);
    RAISE EXCEPTION 'Akses ditolak: hanya admin/guru yang dapat berkomentar.';
  END IF;
  PERFORM public.login_ok(v_key);

  SELECT * INTO v_student
  FROM public.accounts
  WHERE LOWER(username) = LOWER(TRIM(COALESCE(p_target_username, '')))
    AND role = 'student';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Data siswa target tidak ditemukan.';
  END IF;

  IF p_phase NOT BETWEEN 1 AND 4 THEN
    RAISE EXCEPTION 'Fase harus bernilai 1 sampai 4.';
  END IF;

  IF v_body = '' THEN
    RAISE EXCEPTION 'Komentar tidak boleh kosong.';
  END IF;

  IF char_length(v_body) > 1000 THEN
    RAISE EXCEPTION 'Komentar maksimal 1000 karakter.';
  END IF;

  INSERT INTO public.phase_comments (student_username, phase, body, author_name)
  VALUES (v_student.username, p_phase, v_body, v_admin.full_name)
  RETURNING * INTO v_comment;

  RETURN to_jsonb(v_comment);
END;
$$;

-- RPC 6: Admin menghapus komentar
CREATE OR REPLACE FUNCTION public.admin_delete_phase_comment(
  p_admin_username TEXT,
  p_admin_password TEXT,
  p_comment_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_key TEXT := LOWER(TRIM(COALESCE(p_admin_username, '')));
BEGIN
  PERFORM public.login_guard(v_key);
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = v_key
      AND password_hash = crypt(COALESCE(p_admin_password, ''), password_hash)
      AND role IN ('admin', 'guru')
  ) THEN
    PERFORM public.login_fail(v_key);
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin/guru.';
  END IF;
  PERFORM public.login_ok(v_key);

  DELETE FROM public.phase_comments WHERE id = p_comment_id;
  RETURN FOUND;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_add_phase_comment(TEXT, TEXT, TEXT, SMALLINT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_phase_comment(TEXT, TEXT, UUID) TO anon;

-- 10b. Tiket unggah Storage (mencegah unggah spam tanpa login) ---------------
--      Klien memanggil storage_upload_ticket() lalu mengunggah ke
--      <prefix>/<token>/<nama>; kebijakan INSERT hanya menerima path bertiket.
CREATE TABLE IF NOT EXISTS public.upload_tickets (
  token UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '10 minutes')
);
ALTER TABLE public.upload_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.upload_tickets FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.upload_ticket_allowed(p_bucket TEXT, p_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.upload_tickets t
    WHERE t.bucket_id = p_bucket
      AND t.token::text = split_part(p_name, '/', 2)
      AND t.expires_at > now()
  );
END;
$$;
REVOKE ALL ON FUNCTION public.upload_ticket_allowed(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upload_ticket_allowed(TEXT, TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.storage_upload_ticket(
  p_username TEXT,
  p_password TEXT,
  p_bucket TEXT,
  p_prefix TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_key TEXT := LOWER(TRIM(COALESCE(p_username, '')));
  v_user public.accounts%ROWTYPE;
  v_token UUID;
BEGIN
  IF p_bucket NOT IN ('materials', 'project-assets') THEN
    RAISE EXCEPTION 'Bucket tidak diizinkan.';
  END IF;
  IF p_prefix NOT IN ('files', 'avatar', 'screenshot') THEN
    RAISE EXCEPTION 'Prefix tidak diizinkan.';
  END IF;

  PERFORM public.login_guard(v_key);

  SELECT * INTO v_user
  FROM public.accounts
  WHERE LOWER(username) = v_key
    AND password_hash = crypt(COALESCE(p_password, ''), password_hash);

  IF NOT FOUND THEN
    PERFORM public.login_fail(v_key);
    RAISE EXCEPTION 'Username atau kata sandi salah.';
  END IF;

  PERFORM public.login_ok(v_key);

  DELETE FROM public.upload_tickets WHERE expires_at < now() - interval '1 hour';

  INSERT INTO public.upload_tickets (bucket_id, created_by)
  VALUES (p_bucket, v_user.username)
  RETURNING token INTO v_token;

  RETURN jsonb_build_object('token', v_token, 'bucket', p_bucket, 'prefix', p_prefix);
END;
$$;
REVOKE ALL ON FUNCTION public.storage_upload_ticket(TEXT, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.storage_upload_ticket(TEXT, TEXT, TEXT, TEXT)
  TO anon, authenticated;

-- 11. Storage bucket untuk aset gambar ------------------------------------------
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

-- Hanya path dengan tiket unggah yang valid (lihat 10b) yang boleh ditulis
DROP POLICY IF EXISTS "Anon upload project assets" ON storage.objects;
CREATE POLICY "Anon upload project assets"
  ON storage.objects FOR INSERT
  TO anon
  WITH CHECK (
    bucket_id = 'project-assets'
    AND public.upload_ticket_allowed(bucket_id, name)
  );

-- =============================================================================
-- 12. SEED DATA — 36 siswa + 2 admin
--     PENTING: repo ini publik. Ganti placeholder di bawah dengan kata sandi
--     asli SAAT MENJALANKAN skema ini, lalu jangan commit nilai aslinya.
--     (Instalasi produksi yang ada sudah di-seed — tidak perlu dijalankan ulang.)
--     Kata sandi siswa: GANTI_KATA_SANDI_SISWA
--     Kata sandi admin: GANTI_KATA_SANDI_ADMIN
-- =============================================================================

INSERT INTO public.accounts
  (absen, username, full_name, role, password_hash, bio, phase_1_material, phase_2_tech, phase_3_feedback, phase_4_game_url)
SELECT
  v.absen,
  v.username,
  v.full_name,
  'student',
  crypt('GANTI_KATA_SANDI_SISWA', gen_salt('bf', 10)),
  v.bio,
  v.p1,
  v.p2,
  v.p3,
  v.p4
FROM (VALUES
  (1, '01-ananda', 'Ananda Ahmad Junior', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124284269?wwmethod=link'),
  (2, '02-aurellia', 'Aurellia Eira Zulaika', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124284362?wwmethod=link'),
  (3, '03-bayu', 'Bayu Haiki Kayzan', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124285183?wwmethod=link'),
  (4, '04-defin', 'Defin Alfaro Qeis Fadillah', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124284079?wwmethod=link'),
  (5, '05-faiha', 'Faiha Farras Fadliand', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124198496?wwmethod=link'),
  (6, '06-fauzunnajah', 'Fauzunnajah Attamam', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'GitHub Pages', '', 'https://chfjuna76-sudo.github.io/Belajar_Bahasa_arab/'),
  (7, '07-galih', 'Galih Cristian Hidayat', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124284669?wwmethod=link'),
  (8, '08-ghifran', 'Ghifran July Pranata', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124283817?wwmethod=link'),
  (9, '09-gilang', 'Gilang Firmansyah', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'ChatGPT Site', '', 'https://jelajah-paspor-arab-kendaraan.theaestheticsskin.chatgpt.site/'),
  (10, '10-kenward', 'Kenward Yogaswara', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://www.wordwall.net/resource/124284748?wwmethod=link'),
  (11, '11-maliqi', 'Maliqi Aditya Akbar Atmoko', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'GitHub Pages', '', 'https://xcmaqixaizen-oss.github.io/bahasa-arab/game-bahasa-arab.html'),
  (12, '12-marsyaidinna', 'Marsyaidinna Nathiva Budiman', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124284912?wwmethod=link'),
  (13, '13-azam', 'Muhamad Azam Alfariz', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/id/resource/124284662?wwmethod=link'),
  (14, '14-jundi', 'Muhamad Jundi Al Hafidz', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'GitHub Pages', '', 'https://nuuvy7.github.io/TugasBahasaArab/'),
  (15, '15-salim', 'Muhamad Salim Umar', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124284336?wwmethod=link'),
  (16, '16-ahdan', 'Muhammad Ahdan', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'GitHub Pages', '', 'https://adananakrajin-dev.github.io/Game-Bahasa-Arab/'),
  (17, '17-aqil', 'Muhammad Aqil', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'Vercel', '', 'https://kuis-peralatan-sekolah-bahasa-arab.vercel.app/'),
  (18, '18-asep', 'Muhammad Asep Awaludin', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124284689?wwmethod=link'),
  (19, '19-attaya', 'Muhammad Attaya Ardhana', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124283303?wwmethod=link'),
  (20, '20-gerrad', 'Muhammad Gerrad Oktoviarie', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124203273?wwmethod=link'),
  (21, '21-nabhan', 'Nabhan Alma Arkana', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/id/resource/124286180?wwmethod=link'),
  (22, '22-najiba', 'Najiba Aqila Zama', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124284485?wwmethod=link'),
  (23, '23-nazril', 'Nazril Ilham', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124283631?wwmethod=link'),
  (24, '24-azizah', 'Nur Azizah', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124285507?wwmethod=link'),
  (25, '25-radinka', 'Radinka Anung Bramantyo', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'Vercel', '', 'https://jejak-salam.vercel.app/'),
  (26, '26-rafa', 'Rafa Farassy Syandana Andimi', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124282825?wwmethod=link'),
  (27, '27-raisha', 'Raisha Bima Saputra', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/id/resource/124284642?wwmethod=link'),
  (28, '28-rasyad', 'Rasyad Ghani Fathan', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124285305?wwmethod=link'),
  (29, '29-rayen', 'Rayen Hafizh Mahesa', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124286005?wwmethod=link'),
  (30, '30-ridho', 'Ridho Rezky Anwar', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124282936?wwmethod=link'),
  (31, '31-ridho-sanjaya', 'Ridho Sanjaya', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124283937?wwmethod=link'),
  (32, '32-rubyan', 'Rubyan Achbar Saputra', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124283670?wwmethod=link'),
  (33, '33-sultan', 'Sultan Doven Hagi', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124284389?wwmethod=link'),
  (34, '34-vincent', 'Vincent Aditya', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124285746?wwmethod=link'),
  (35, '35-wildan', 'Wildan Haibatur Rohim', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'GitHub Pages', '', 'https://chfjuna76-sudo.github.io/Tugas_bahasa_arab_batur/'),
  (36, '36-zariel', 'Zariel Waleed Hidayat', 'Siswa kelas 11 RPL SMKN 6 Jakarta.', '', 'WordWall', '', 'https://wordwall.net/resource/124202759?wwmethod=link')
) AS v(absen, username, full_name, bio, p1, p2, p3, p4)
ON CONFLICT (username) DO NOTHING;

-- Admin (2 akun)
INSERT INTO public.accounts
  (username, full_name, role, password_hash, bio)
VALUES
  ('bu-nana', 'Bu Nana, S.Pd.', 'guru', crypt('GANTI_KATA_SANDI_ADMIN', gen_salt('bf', 10)), 'Guru Bahasa Arab SMKN 6 Jakarta.'),
  ('admin.dev', 'Pengelola Katalog Portofolio', 'admin', crypt('GANTI_KATA_SANDI_ADMIN', gen_salt('bf', 10)), 'Pengelola teknis katalog & basis data portofolio.')
ON CONFLICT (username) DO NOTHING;


-- =============================================================================
-- 13. MATERI PEMBELAJARAN (halaman /materi — guru upload, siswa lihat)
-- =============================================================================

-- 1. Tabel materi -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Umum',
  file_url TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  link_url TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.materials FROM anon;
REVOKE ALL ON public.materials FROM authenticated;

CREATE INDEX IF NOT EXISTS materials_created_at_idx
  ON public.materials (created_at DESC);

-- 2. RPC: daftar materi (khusus pengguna yang login) --------------------------
CREATE OR REPLACE FUNCTION public.list_materials(
  p_actor_username TEXT,
  p_actor_password TEXT
)
RETURNS SETOF JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_key TEXT := LOWER(TRIM(COALESCE(p_actor_username, '')));
BEGIN
  PERFORM public.login_guard(v_key);

  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = v_key
      AND password_hash = crypt(COALESCE(p_actor_password, ''), password_hash)
      AND role IN ('admin', 'guru', 'student')
  ) THEN
    PERFORM public.login_fail(v_key);
    RAISE EXCEPTION 'Akses ditolak: sesi tidak valid. Silakan masuk kembali.';
  END IF;
  PERFORM public.login_ok(v_key);

  RETURN QUERY
  SELECT to_jsonb(m)
  FROM public.materials m
  ORDER BY m.created_at DESC;
END;
$$;

-- 3. RPC: guru/admin menambah atau mengubah materi ----------------------------
CREATE OR REPLACE FUNCTION public.admin_save_material(
  p_actor_username TEXT,
  p_actor_password TEXT,
  p_id UUID,
  p_title TEXT,
  p_description TEXT,
  p_category TEXT,
  p_file_url TEXT,
  p_file_name TEXT,
  p_link_url TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_key TEXT := LOWER(TRIM(COALESCE(p_actor_username, '')));
  v_actor public.accounts%ROWTYPE;
  v_title TEXT := TRIM(COALESCE(p_title, ''));
  v_description TEXT := TRIM(COALESCE(p_description, ''));
  v_category TEXT := TRIM(COALESCE(p_category, ''));
  v_file_url TEXT := TRIM(COALESCE(p_file_url, ''));
  v_file_name TEXT := TRIM(COALESCE(p_file_name, ''));
  v_link_url TEXT := TRIM(COALESCE(p_link_url, ''));
  v_id UUID;
  v_row JSONB;
BEGIN
  PERFORM public.login_guard(v_key);

  SELECT * INTO v_actor
  FROM public.accounts
  WHERE LOWER(username) = v_key
    AND password_hash = crypt(COALESCE(p_actor_password, ''), password_hash)
    AND role IN ('admin', 'guru');

  IF NOT FOUND THEN
    PERFORM public.login_fail(v_key);
    RAISE EXCEPTION 'Akses ditolak: hanya guru/admin yang dapat mengelola materi.';
  END IF;
  PERFORM public.login_ok(v_key);

  IF v_title = '' THEN
    RAISE EXCEPTION 'Judul materi wajib diisi.';
  END IF;
  IF char_length(v_title) > 120 THEN
    RAISE EXCEPTION 'Judul materi maksimal 120 karakter.';
  END IF;
  IF char_length(v_description) > 2000 THEN
    RAISE EXCEPTION 'Deskripsi materi maksimal 2000 karakter.';
  END IF;
  IF char_length(v_category) > 40 THEN
    RAISE EXCEPTION 'Kategori maksimal 40 karakter.';
  END IF;
  IF v_file_url <> '' AND v_file_url !~* '^https?://' THEN
    RAISE EXCEPTION 'URL berkas harus diawali http:// atau https://.';
  END IF;
  IF v_link_url <> '' AND v_link_url !~* '^https?://' THEN
    RAISE EXCEPTION 'Tautan materi harus diawali http:// atau https://.';
  END IF;
  IF v_file_url = '' AND v_link_url = '' AND v_description = '' THEN
    RAISE EXCEPTION 'Isi minimal salah satu: deskripsi, berkas, atau tautan.';
  END IF;

  v_category := COALESCE(NULLIF(v_category, ''), 'Umum');

  IF p_id IS NULL THEN
    INSERT INTO public.materials
      (title, description, category, file_url, file_name, link_url, created_by)
    VALUES
      (v_title, v_description, v_category, v_file_url, v_file_name, v_link_url, v_actor.username)
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.materials
    SET title = v_title,
        description = v_description,
        category = v_category,
        file_url = v_file_url,
        file_name = v_file_name,
        link_url = v_link_url,
        updated_at = NOW()
    WHERE id = p_id
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Materi tidak ditemukan.';
    END IF;
  END IF;

  SELECT to_jsonb(m) INTO v_row FROM public.materials m WHERE m.id = v_id;
  RETURN v_row;
END;
$$;

-- 4. RPC: guru/admin menghapus materi ----------------------------------------
CREATE OR REPLACE FUNCTION public.admin_delete_material(
  p_actor_username TEXT,
  p_actor_password TEXT,
  p_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_key TEXT := LOWER(TRIM(COALESCE(p_actor_username, '')));
BEGIN
  PERFORM public.login_guard(v_key);

  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = v_key
      AND password_hash = crypt(COALESCE(p_actor_password, ''), password_hash)
      AND role IN ('admin', 'guru')
  ) THEN
    PERFORM public.login_fail(v_key);
    RAISE EXCEPTION 'Akses ditolak: hanya guru/admin yang dapat menghapus materi.';
  END IF;
  PERFORM public.login_ok(v_key);

  DELETE FROM public.materials WHERE id = p_id;
  RETURN FOUND;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_materials(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_save_material(TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_material(TEXT, TEXT, UUID) TO anon;

-- 5. Bucket penyimpanan berkas materi ---------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'materials',
  'materials',
  TRUE,
  10485760, -- 10 MB
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = TRUE,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain',
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

-- 6. Kebijakan storage bucket materi ----------------------------------------
DROP POLICY IF EXISTS "Public read material files" ON storage.objects;
CREATE POLICY "Public read material files"
  ON storage.objects FOR SELECT
  TO anon
  USING (bucket_id = 'materials');

DROP POLICY IF EXISTS "Anon upload material files" ON storage.objects;
CREATE POLICY "Anon upload material files"
  ON storage.objects FOR INSERT
  TO anon
  WITH CHECK (
    bucket_id = 'materials'
    AND public.upload_ticket_allowed(bucket_id, name)
  );
