-- =============================================================================
--  Migrasi pengerasan keamanan
--
--  1. Validasi server-side di upsert_student_data:
--     • Skema URL wajib http(s) — menutup celah stored XSS via javascript: URL
--     • Batas panjang data — mencegah kebocoran/bloat database
--  2. Rate limit + lockout percobaan login (anti brute-force)
--
--  Jalankan sekali di SQL Editor. Project baru cukup jalankan schema.sql.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tabel percobaan login (tidak diekspos ke anon)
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
-- 3. login_account: guard + counter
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

-- -----------------------------------------------------------------------------
-- 4. upsert_student_data: validasi URL & panjang (server-side)
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 5. RPC admin/guru: pasang guard brute-force
-- -----------------------------------------------------------------------------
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

GRANT EXECUTE ON FUNCTION public.login_account(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.upsert_student_data(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_get_all_students(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_reset_student_password(TEXT, TEXT, TEXT, TEXT) TO anon;

NOTIFY pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- 6. Sisa RPC admin/guru: pasang guard brute-force juga
--    (semua RPC memakai kunci yang sama, jadi penghitungnya harus sama)
-- -----------------------------------------------------------------------------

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

GRANT EXECUTE ON FUNCTION public.admin_create_student(TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_update_student_account(TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_student(TEXT, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_add_phase_comment(TEXT, TEXT, TEXT, SMALLINT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_phase_comment(TEXT, TEXT, UUID) TO anon;

NOTIFY pgrst, 'reload schema';
