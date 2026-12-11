-- =============================================================================
-- Tiket unggah Storage (risiko: klien anon bisa mengunggah spam tanpa login)
-- -----------------------------------------------------------------------------
-- Alur baru:
--   1. Klien memanggil RPC storage_upload_ticket(username, password, bucket, prefix)
--      -> server memverifikasi akun lalu mengeluarkan token (10 menit).
--   2. Klien mengunggah ke path  <prefix>/<token>/<nama-berkas>
--   3. Kebijakan INSERT storage hanya mengizinkan path yang token-nya masih
--      valid di tabel upload_tickets.
--   4. Tanpa token valid, INSERT ditolak (403) — termasuk oleh penyerang anon.
--
-- Aman dijalankan berulang (idempoten). Instalasi produksi yang sudah ada
-- membutuhkan skrip ini agar kebijakan lama (insert anon bebas) tergantikan.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.upload_tickets (
  token UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '10 minutes')
);

ALTER TABLE public.upload_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.upload_tickets FROM PUBLIC, anon, authenticated;

-- Dipanggil dari kebijakan storage (SECURITY DEFINER: membaca tabel tiket
-- tanpa memberi hak baca langsung ke anon).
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

-- Penerbit tiket: memverifikasi akun (bcrypt) dengan guard brute-force yang
-- sama seperti login, lalu mengeluarkan token untuk satu bucket + prefix.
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

  -- Bersihkan tiket kedaluwarsa agar tabel tidak membengkak.
  DELETE FROM public.upload_tickets WHERE expires_at < now() - interval '1 hour';

  INSERT INTO public.upload_tickets (bucket_id, created_by)
  VALUES (p_bucket, v_user.username)
  RETURNING token INTO v_token;

  RETURN jsonb_build_object(
    'token', v_token,
    'bucket', p_bucket,
    'prefix', p_prefix
  );
END;
$$;

REVOKE ALL ON FUNCTION public.storage_upload_ticket(TEXT, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.storage_upload_ticket(TEXT, TEXT, TEXT, TEXT)
  TO anon, authenticated;

-- Ganti kebijakan lama: insert anon bebas -> hanya path bertiket.
DROP POLICY IF EXISTS "Anon upload project assets" ON storage.objects;
CREATE POLICY "Anon upload project assets"
  ON storage.objects FOR INSERT
  TO anon
  WITH CHECK (
    bucket_id = 'project-assets'
    AND public.upload_ticket_allowed(bucket_id, name)
  );

DROP POLICY IF EXISTS "Anon upload material files" ON storage.objects;
CREATE POLICY "Anon upload material files"
  ON storage.objects FOR INSERT
  TO anon
  WITH CHECK (
    bucket_id = 'materials'
    AND public.upload_ticket_allowed(bucket_id, name)
  );

COMMIT;
