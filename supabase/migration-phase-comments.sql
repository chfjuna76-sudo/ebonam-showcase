-- =============================================================================
--  Migrasi: Komentar Pembimbing per Fase
--  Jalankan bila database Supabase sudah terlanjur dibuat dengan schema.sql
--  versi lama (sebelum fitur komentar ada). Aman dijalankan berulang.
-- =============================================================================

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
SET search_path = public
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
    AND role = 'admin';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Akses ditolak: hanya admin/Bu Nana yang dapat berkomentar.';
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

CREATE OR REPLACE FUNCTION public.admin_delete_phase_comment(
  p_admin_username TEXT,
  p_admin_password TEXT,
  p_comment_id UUID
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

  DELETE FROM public.phase_comments WHERE id = p_comment_id;
  RETURN FOUND;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_add_phase_comment(TEXT, TEXT, TEXT, SMALLINT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_phase_comment(TEXT, TEXT, UUID) TO anon;
