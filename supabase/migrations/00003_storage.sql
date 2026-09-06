-- ═══════════════════════════════════════════════════════════════
-- QUANTARA — Storage Configuration
-- Migration: 00003_storage
-- ═══════════════════════════════════════════════════════════════
-- Creates private storage bucket for company datasets.
-- Files are organized: company/{company_id}/datasets/{dataset_id}/{filename}
-- ═══════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────
-- BUCKET
-- Private bucket — all access is mediated by RLS policies below.
-- Idempotent: skips if the bucket already exists.
-- ─────────────────────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'datasets',
  'datasets',
  false,
  104857600,  -- 100 MB (matches MAX_FILE_SIZE in upload route / MAX_FILE_SIZE_MB default)
  ARRAY[
    'text/csv',
    'application/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public           = EXCLUDED.public,
  file_size_limit  = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ─────────────────────────────────────────────────────────────
-- STORAGE RLS POLICIES
-- Company isolation: users can only access objects in their
-- company's folder, validated through is_company_member().
--
-- Object path convention:
--   company/{company_id}/datasets/{dataset_id}/{filename}
--
-- storage.foldername(name) splits on '/' so:
--   [1] = 'company'
--   [2] = company_id (UUID)
--   [3] = 'datasets'
--   [4] = dataset_id (UUID)
--   [5] = filename
-- ─────────────────────────────────────────────────────────────

-- ── INSERT: authenticated company members can upload ─────────
DROP POLICY IF EXISTS "Company members can upload datasets"
  ON storage.objects;

CREATE POLICY "Company members can upload datasets"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'datasets'
    AND (storage.foldername(name))[1] = 'company'
    AND public.is_company_member(
      (storage.foldername(name))[2]::uuid
    )
  );

-- ── SELECT: authenticated company members can read ──────────
DROP POLICY IF EXISTS "Company members can read own files"
  ON storage.objects;

CREATE POLICY "Company members can read own files"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'datasets'
    AND (storage.foldername(name))[1] = 'company'
    AND public.is_company_member(
      (storage.foldername(name))[2]::uuid
    )
  );

-- ── UPDATE: authenticated company members can update ────────
DROP POLICY IF EXISTS "Company members can update own files"
  ON storage.objects;

CREATE POLICY "Company members can update own files"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'datasets'
    AND (storage.foldername(name))[1] = 'company'
    AND public.is_company_member(
      (storage.foldername(name))[2]::uuid
    )
  );

-- ── DELETE: only admin+ can delete dataset files ────────────
DROP POLICY IF EXISTS "Company admins can delete own files"
  ON storage.objects;

CREATE POLICY "Company admins can delete own files"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'datasets'
    AND (storage.foldername(name))[1] = 'company'
    AND public.has_min_role(
      (storage.foldername(name))[2]::uuid,
      'admin'
    )
  );

-- ── SERVICE ROLE: full access for backend operations ────────
DROP POLICY IF EXISTS "Service role has full access"
  ON storage.objects;

CREATE POLICY "Service role has full access"
  ON storage.objects
  FOR ALL
  TO service_role
  USING (bucket_id = 'datasets');
