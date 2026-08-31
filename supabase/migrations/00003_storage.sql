-- ═══════════════════════════════════════════════════════════════
-- QUANTARA — Storage Configuration
-- Migration: 00003_storage
-- ═══════════════════════════════════════════════════════════════
-- Creates private storage bucket for company datasets.
-- Files are organized: company/{company_id}/datasets/{dataset_id}/
-- ═══════════════════════════════════════════════════════════════

-- Create the storage bucket (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('quantara-datasets', 'quantara-datasets', false)
ON CONFLICT (id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────
-- STORAGE POLICIES
-- Users can only access files belonging to their company
-- ─────────────────────────────────────────────────────────────

-- Allow authenticated users to upload to their company's folder
CREATE POLICY "Company members can upload datasets"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'quantara-datasets'
    AND (storage.foldername(name))[1] = 'company'
    AND public.is_company_member(
      (storage.foldername(name))[2]::uuid
    )
  );

-- Allow company members to read their company's files
CREATE POLICY "Company members can read own files"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'quantara-datasets'
    AND (storage.foldername(name))[1] = 'company'
    AND public.is_company_member(
      (storage.foldername(name))[2]::uuid
    )
  );

-- Allow company members to update their company's files
CREATE POLICY "Company members can update own files"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'quantara-datasets'
    AND (storage.foldername(name))[1] = 'company'
    AND public.is_company_member(
      (storage.foldername(name))[2]::uuid
    )
  );

-- Allow company admins to delete their company's files
CREATE POLICY "Company admins can delete own files"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'quantara-datasets'
    AND (storage.foldername(name))[1] = 'company'
    AND public.has_min_role(
      (storage.foldername(name))[2]::uuid,
      'admin'
    )
  );

-- Service role can do everything (for backend operations)
CREATE POLICY "Service role has full access"
  ON storage.objects
  FOR ALL
  TO service_role
  USING (bucket_id = 'quantara-datasets');
