-- ═══════════════════════════════════════════════════════════════
-- QUANTARA — Row Level Security Policies
-- Migration: 00002_rls_policies
-- ═══════════════════════════════════════════════════════════════
-- Enforces multi-tenant isolation and role-based access.
-- Company A can NEVER read Company B's data.
-- ═══════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────
-- HELPER FUNCTION: Check company membership
-- Returns true if the authenticated user belongs to the given company
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.is_company_member(target_company_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.company_members
    WHERE company_id = target_company_id
    AND user_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

COMMENT ON FUNCTION public.is_company_member(UUID) IS
  'Check if the current authenticated user is a member of the given company';

-- ─────────────────────────────────────────────────────────────
-- HELPER FUNCTION: Get user role in company
-- Returns the role of the authenticated user in the given company
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_user_company_role(target_company_id UUID)
RETURNS TEXT AS $$
DECLARE
  user_role TEXT;
BEGIN
  SELECT role INTO user_role
  FROM public.company_members
  WHERE company_id = target_company_id
  AND user_id = auth.uid()
  LIMIT 1;

  RETURN user_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

COMMENT ON FUNCTION public.get_user_company_role(UUID) IS
  'Get the role of the current authenticated user in the given company';

-- ─────────────────────────────────────────────────────────────
-- HELPER FUNCTION: Check if user has minimum role level
-- Role hierarchy: owner > admin > manager > analyst > viewer
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.has_min_role(target_company_id UUID, min_role TEXT)
RETURNS BOOLEAN AS $$
DECLARE
  role_hierarchy INT;
  user_role TEXT;
  required_level INT;
BEGIN
  -- Role hierarchy levels
  role_hierarchy := CASE public.get_user_company_role(target_company_id)
    WHEN 'owner' THEN 5
    WHEN 'admin' THEN 4
    WHEN 'manager' THEN 3
    WHEN 'analyst' THEN 2
    WHEN 'viewer' THEN 1
    ELSE 0
  END;

  required_level := CASE min_role
    WHEN 'owner' THEN 5
    WHEN 'admin' THEN 4
    WHEN 'manager' THEN 3
    WHEN 'analyst' THEN 2
    WHEN 'viewer' THEN 1
    ELSE 0
  END;

  RETURN role_hierarchy >= required_level;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

COMMENT ON FUNCTION public.has_min_role(UUID, TEXT) IS
  'Check if user has at least the specified role level in the company';

-- ═══════════════════════════════════════════════════════════════
-- ENABLE RLS ON ALL TABLES
-- ═══════════════════════════════════════════════════════════════

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE dataset_columns ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;

-- ═══════════════════════════════════════════════════════════════
-- PROFILES POLICIES
-- Users can read/update their own profile
-- ═══════════════════════════════════════════════════════════════

CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (id = auth.uid());

-- Company members can view profiles of members in the same company
CREATE POLICY "Company members can view member profiles"
  ON profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM company_members cm1
      JOIN company_members cm2 ON cm1.company_id = cm2.company_id
      WHERE cm1.user_id = auth.uid()
      AND cm2.user_id = profiles.id
    )
  );

-- ═══════════════════════════════════════════════════════════════
-- COMPANIES POLICIES
-- Members can view their companies
-- ═══════════════════════════════════════════════════════════════

CREATE POLICY "Members can view their companies"
  ON companies FOR SELECT
  USING (public.is_company_member(id));

CREATE POLICY "Authenticated users can create companies"
  ON companies FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Company owners and admins can update company"
  ON companies FOR UPDATE
  USING (public.has_min_role(id, 'admin'));

-- ═══════════════════════════════════════════════════════════════
-- COMPANY MEMBERS POLICIES
-- ═══════════════════════════════════════════════════════════════

CREATE POLICY "Members can view company members"
  ON company_members FOR SELECT
  USING (public.is_company_member(company_id));

CREATE POLICY "Admins and owners can manage members"
  ON company_members FOR ALL
  USING (public.has_min_role(company_id, 'admin'));

-- Users can insert themselves as owner when creating a company
CREATE POLICY "Users can create own membership"
  ON company_members FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND role = 'owner'
  );

-- ═══════════════════════════════════════════════════════════════
-- DATASETS POLICIES
-- ═══════════════════════════════════════════════════════════════

CREATE POLICY "Members can view company datasets"
  ON datasets FOR SELECT
  USING (public.is_company_member(company_id));

CREATE POLICY "Admins and managers can create datasets"
  ON datasets FOR INSERT
  WITH CHECK (
    public.has_min_role(company_id, 'manager')
    AND created_by = auth.uid()
  );

CREATE POLICY "Admins can update datasets"
  ON datasets FOR UPDATE
  USING (public.has_min_role(company_id, 'admin'));

CREATE POLICY "Admins can delete datasets"
  ON datasets FOR DELETE
  USING (public.has_min_role(company_id, 'admin'));

-- ═══════════════════════════════════════════════════════════════
-- DATASET COLUMNS POLICIES
-- ═══════════════════════════════════════════════════════════════

CREATE POLICY "Members can view dataset columns"
  ON dataset_columns FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM datasets
      WHERE datasets.id = dataset_columns.dataset_id
      AND public.is_company_member(datasets.company_id)
    )
  );

CREATE POLICY "Admins can manage dataset columns"
  ON dataset_columns FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM datasets
      WHERE datasets.id = dataset_columns.dataset_id
      AND public.has_min_role(datasets.company_id, 'admin')
    )
  );

-- ═══════════════════════════════════════════════════════════════
-- CONVERSATIONS POLICIES
-- ═══════════════════════════════════════════════════════════════

CREATE POLICY "Members can view company conversations"
  ON conversations FOR SELECT
  USING (public.is_company_member(company_id));

CREATE POLICY "Members can create conversations"
  ON conversations FOR INSERT
  WITH CHECK (
    public.is_company_member(company_id)
    AND user_id = auth.uid()
  );

CREATE POLICY "Conversation owner can update"
  ON conversations FOR UPDATE
  USING (user_id = auth.uid());

-- ═══════════════════════════════════════════════════════════════
-- MESSAGES POLICIES
-- ═══════════════════════════════════════════════════════════════

CREATE POLICY "Members can view conversation messages"
  ON messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE conversations.id = messages.conversation_id
      AND public.is_company_member(conversations.company_id)
    )
  );

CREATE POLICY "Members can create messages"
  ON messages FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE conversations.id = messages.conversation_id
      AND public.is_company_member(conversations.company_id)
    )
  );

-- ═══════════════════════════════════════════════════════════════
-- INSIGHTS POLICIES
-- ═══════════════════════════════════════════════════════════════

CREATE POLICY "Members can view company insights"
  ON insights FOR SELECT
  USING (public.is_company_member(company_id));

CREATE POLICY "Managers and above can create insights"
  ON insights FOR INSERT
  WITH CHECK (public.has_min_role(company_id, 'manager'));

CREATE POLICY "Analysts and above can update insights"
  ON insights FOR UPDATE
  USING (public.has_min_role(company_id, 'analyst'));

-- ═══════════════════════════════════════════════════════════════
-- ALERTS POLICIES
-- ═══════════════════════════════════════════════════════════════

CREATE POLICY "Members can view company alerts"
  ON alerts FOR SELECT
  USING (public.is_company_member(company_id));

CREATE POLICY "Managers and above can create alerts"
  ON alerts FOR INSERT
  WITH CHECK (public.has_min_role(company_id, 'manager'));

CREATE POLICY "Members can update own read status"
  ON alerts FOR UPDATE
  USING (public.is_company_member(company_id));

-- ═══════════════════════════════════════════════════════════════
-- REPORTS POLICIES
-- ═══════════════════════════════════════════════════════════════

CREATE POLICY "Members can view company reports"
  ON reports FOR SELECT
  USING (public.is_company_member(company_id));

CREATE POLICY "Analysts and above can create reports"
  ON reports FOR INSERT
  WITH CHECK (
    public.has_min_role(company_id, 'analyst')
    AND created_by = auth.uid()
  );

CREATE POLICY "Report creator or admins can update reports"
  ON reports FOR UPDATE
  USING (
    created_by = auth.uid()
    OR public.has_min_role(company_id, 'admin')
  );

-- ═══════════════════════════════════════════════════════════════
-- AGENT RUNS POLICIES
-- ═══════════════════════════════════════════════════════════════

CREATE POLICY "Members can view company agent runs"
  ON agent_runs FOR SELECT
  USING (public.is_company_member(company_id));

CREATE POLICY "Members can create agent runs"
  ON agent_runs FOR INSERT
  WITH CHECK (
    public.is_company_member(company_id)
    AND user_id = auth.uid()
  );

CREATE POLICY "Run owner or admins can update agent runs"
  ON agent_runs FOR UPDATE
  USING (
    user_id = auth.uid()
    OR public.has_min_role(company_id, 'admin')
  );
