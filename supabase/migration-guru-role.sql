-- =============================================================================
--  Migrasi: pisahkan peran "guru" dari "admin"
--
--  Sebelumnya Bu Nana memakai peran admin sehingga bisa mengelola akun siswa.
--  Sekarang:
--    • guru  → memantau katalog, membuka detail, dan berkomentar tiap fase
--    • admin → semua hak guru + tambah/ubah/hapus akun & reset kata sandi
--
--  Jalankan sekali di SQL Editor pada project yang sudah memakai schema.sql
--  versi lama. Project baru cukup menjalankan schema.sql terbaru.
-- =============================================================================

-- 1. Izinkan peran 'guru' pada kolom role.
ALTER TABLE public.accounts DROP CONSTRAINT IF EXISTS accounts_role_check;
ALTER TABLE public.accounts
  ADD CONSTRAINT accounts_role_check CHECK (role IN ('student', 'admin', 'guru'));

-- 2. Bu Nana menjadi guru, bukan admin.
UPDATE public.accounts SET role = 'guru' WHERE username = 'bu-nana';

-- 3. RPC daftar siswa: admin & guru boleh membaca.
CREATE OR REPLACE FUNCTION public.admin_get_all_students(
  p_admin_username TEXT,
  p_admin_password TEXT
)
RETURNS SETOF public.student_showcase
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = LOWER(TRIM(p_admin_username))
      AND password_hash = crypt(p_admin_password, password_hash)
      AND role IN ('admin', 'guru')
  ) THEN
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin/guru.';
  END IF;

  RETURN QUERY SELECT * FROM public.student_showcase;
END;
$$;

-- 4. Komentar fase: admin & guru boleh menambah.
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
  v_admin public.accounts%ROWTYPE;
  v_student public.accounts%ROWTYPE;
  v_comment public.phase_comments%ROWTYPE;
BEGIN
  SELECT * INTO v_admin
  FROM public.accounts
  WHERE LOWER(username) = LOWER(TRIM(p_admin_username))
    AND password_hash = crypt(p_admin_password, password_hash)
    AND role IN ('admin', 'guru');

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Akses ditolak: hanya admin/guru yang dapat berkomentar.';
  END IF;

  SELECT * INTO v_student
  FROM public.accounts
  WHERE LOWER(username) = LOWER(TRIM(p_target_username))
    AND role = 'student';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Data siswa target tidak ditemukan.';
  END IF;

  IF p_phase NOT BETWEEN 1 AND 4 THEN
    RAISE EXCEPTION 'Fase harus bernilai 1 sampai 4.';
  END IF;

  IF p_body IS NULL OR char_length(TRIM(p_body)) = 0 THEN
    RAISE EXCEPTION 'Komentar tidak boleh kosong.';
  END IF;

  INSERT INTO public.phase_comments (student_username, phase, body, author_name)
  VALUES (v_student.username, p_phase, TRIM(p_body), v_admin.full_name)
  RETURNING * INTO v_comment;

  RETURN to_jsonb(v_comment);
END;
$$;

-- 5. Hapus komentar: admin & guru.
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
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = LOWER(TRIM(p_admin_username))
      AND password_hash = crypt(p_admin_password, password_hash)
      AND role IN ('admin', 'guru')
  ) THEN
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin/guru.';
  END IF;

  DELETE FROM public.phase_comments WHERE id = p_comment_id;
  RETURN FOUND;
END;
$$;

-- 6. RPC kelola akun siswa (khusus admin).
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
  v_username TEXT := LOWER(TRIM(p_username));
  v_name TEXT := TRIM(p_full_name);
  v_created public.accounts%ROWTYPE;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = LOWER(TRIM(p_admin_username))
      AND password_hash = crypt(p_admin_password, password_hash)
      AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin.';
  END IF;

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
  VALUES (v_username, crypt(p_password, gen_salt('bf')), 'student', p_absen, v_name)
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
  v_target public.accounts%ROWTYPE;
  v_username TEXT := LOWER(TRIM(p_new_username));
  v_name TEXT := TRIM(p_new_full_name);
  v_updated public.accounts%ROWTYPE;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = LOWER(TRIM(p_admin_username))
      AND password_hash = crypt(p_admin_password, password_hash)
      AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin.';
  END IF;

  SELECT * INTO v_target
  FROM public.accounts
  WHERE LOWER(username) = LOWER(TRIM(p_target_username))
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
        ELSE crypt(p_new_password, gen_salt('bf'))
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
  v_target public.accounts%ROWTYPE;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.accounts
    WHERE LOWER(username) = LOWER(TRIM(p_admin_username))
      AND password_hash = crypt(p_admin_password, password_hash)
      AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin.';
  END IF;

  SELECT * INTO v_target
  FROM public.accounts
  WHERE LOWER(username) = LOWER(TRIM(p_target_username))
    AND role = 'student';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Data siswa target tidak ditemukan.';
  END IF;

  DELETE FROM public.accounts WHERE id = v_target.id;
  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_create_student(TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_update_student_account(TEXT, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_student(TEXT, TEXT, TEXT) TO anon;

NOTIFY pgrst, 'reload schema';
