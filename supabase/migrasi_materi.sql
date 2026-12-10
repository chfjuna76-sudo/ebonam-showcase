-- =============================================================================
--  MIGRASI: Halaman Materi Pembelajaran
--  Guru/admin dapat mengunggah materi (berkas + tautan), siswa dapat melihat.
--  Jalankan file ini sekali di Supabase SQL Editor pada project yang sudah ada.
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
  WITH CHECK (bucket_id = 'materials');
