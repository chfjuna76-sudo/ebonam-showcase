-- =============================================================================
--  Migrasi: sertakan kolom `username` pada view katalog publik
--
--  Tanpa kolom ini, dashboard admin tidak dapat mengedit/menghapus data siswa
--  maupun mengaitkan komentar per fase saat aplikasi memakai Supabase asli
--  (mode demo tidak terpengaruh karena memakai data lokal).
--
--  Jalankan sekali di SQL Editor pada project Supabase yang sudah memakai
--  schema.sql versi lama. Project baru cukup menjalankan schema.sql terbaru.
-- =============================================================================

-- Kolom teks tidak boleh NULL agar aplikasi dapat memanggil .trim() dengan aman.
UPDATE public.accounts SET bio = '' WHERE bio IS NULL;
UPDATE public.accounts SET phase_1_material = '' WHERE phase_1_material IS NULL;
UPDATE public.accounts SET phase_2_tech = '' WHERE phase_2_tech IS NULL;
UPDATE public.accounts SET phase_3_feedback = '' WHERE phase_3_feedback IS NULL;
UPDATE public.accounts SET phase_4_game_url = '' WHERE phase_4_game_url IS NULL;
UPDATE public.accounts SET phase_4_screenshot_url = '' WHERE phase_4_screenshot_url IS NULL;

ALTER TABLE public.accounts ALTER COLUMN bio SET DEFAULT '';
ALTER TABLE public.accounts ALTER COLUMN bio SET NOT NULL;
ALTER TABLE public.accounts ALTER COLUMN phase_1_material SET DEFAULT '';
ALTER TABLE public.accounts ALTER COLUMN phase_1_material SET NOT NULL;
ALTER TABLE public.accounts ALTER COLUMN phase_2_tech SET DEFAULT '';
ALTER TABLE public.accounts ALTER COLUMN phase_2_tech SET NOT NULL;
ALTER TABLE public.accounts ALTER COLUMN phase_3_feedback SET DEFAULT '';
ALTER TABLE public.accounts ALTER COLUMN phase_3_feedback SET NOT NULL;
ALTER TABLE public.accounts ALTER COLUMN phase_4_game_url SET DEFAULT '';
ALTER TABLE public.accounts ALTER COLUMN phase_4_game_url SET NOT NULL;
ALTER TABLE public.accounts ALTER COLUMN phase_4_screenshot_url SET DEFAULT '';
ALTER TABLE public.accounts ALTER COLUMN phase_4_screenshot_url SET NOT NULL;

-- Fungsi ini bergantung pada tipe baris view, jadi harus dibuat ulang.
DROP FUNCTION IF EXISTS public.admin_get_all_students(TEXT, TEXT);
DROP VIEW IF EXISTS public.student_showcase;

CREATE VIEW public.student_showcase AS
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

CREATE FUNCTION public.admin_get_all_students(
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
      AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Akses ditolak: akun bukan admin.';
  END IF;

  RETURN QUERY SELECT * FROM public.student_showcase;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_get_all_students(TEXT, TEXT) TO anon;
