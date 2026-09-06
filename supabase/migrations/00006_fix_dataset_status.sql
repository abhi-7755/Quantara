-- ═══════════════════════════════════════════════════════════════
-- QUANTARA — Fix Dataset Status CHECK Constraint
-- Migration: 00006_fix_dataset_status
-- ═══════════════════════════════════════════════════════════════
-- The original CHECK constraint only allowed:
--   processing, ready, error, archived
--
-- The application uses a broader lifecycle:
--   uploading → processing → ready
--                              ↓
--                           warning
--
--   uploading → processing → error (on failure)
--
-- This migration adds the missing statuses so the database
-- constraint matches the TypeScript DatasetStatus type.
-- ═══════════════════════════════════════════════════════════════

-- ── Drop the old constraint (if it exists) ──────────────────
ALTER TABLE datasets
  DROP CONSTRAINT IF EXISTS datasets_status_check;

-- ── Add the corrected constraint ────────────────────────────
-- Includes every status the application code may insert or update:
--   uploading   — initial insert (upload/route.ts)
--   uploaded    — reserved for future use
--   processing  — after storage upload, before/during ingestion
--   profiling   — reserved for future profiling step
--   ready       — ingestion complete, dataset is queryable
--   warning     — dataset has quality issues (mock-data, future)
--   error       — ingestion failed
--   archived    — soft-deleted / archived
ALTER TABLE datasets
  ADD CONSTRAINT datasets_status_check
  CHECK (status IN (
    'uploading',
    'uploaded',
    'processing',
    'profiling',
    'ready',
    'warning',
    'error',
    'archived'
  ));
