-- Migration 002: Private Storage Bucket & RLS Policies for 5 Mandatory Documents

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'berkas-pendaftar',
  'berkas-pendaftar',
  false,
  10485760,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/jpg']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY berkas_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'berkas-pendaftar'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (SELECT private.is_staff())
    )
  );

CREATE POLICY berkas_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'berkas-pendaftar'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (SELECT private.is_staff())
    )
  );

CREATE POLICY berkas_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'berkas-pendaftar'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (SELECT private.is_staff())
    )
  )
  WITH CHECK (
    bucket_id = 'berkas-pendaftar'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (SELECT private.is_staff())
    )
  );

CREATE POLICY berkas_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'berkas-pendaftar'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (SELECT private.is_staff())
    )
  );
