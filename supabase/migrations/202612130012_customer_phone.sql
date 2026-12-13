-- ============================================================================
-- Migration 0012: Customer Phone Number on Profiles
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '';
