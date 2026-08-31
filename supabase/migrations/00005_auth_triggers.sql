-- ═══════════════════════════════════════════════════════════════
-- QUANTARA — Auth Triggers
-- Migration: 00005_auth_triggers.sql
-- ═══════════════════════════════════════════════════════════════
-- Auto-creates a profile row when a new user signs up.
-- ═══════════════════════════════════════════════════════════════

-- Function: Create profile on new user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', NULL),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NULL)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: Fires on new auth.users insert
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

COMMENT ON FUNCTION public.handle_new_user() IS
  'Automatically creates a profile row when a new user signs up';

-- ─────────────────────────────────────────────────────────────
-- Function: Handle user deletion cleanup
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_user_deleted()
RETURNS TRIGGER AS $$
BEGIN
  -- Profile is deleted via CASCADE from auth.users
  -- Company memberships are deleted via CASCADE
  -- Companies are NOT deleted (other members may exist)
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION public.handle_user_deleted() IS
  'Handles cleanup when a user is deleted from Supabase Auth';
