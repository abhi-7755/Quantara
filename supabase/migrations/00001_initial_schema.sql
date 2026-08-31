-- ═══════════════════════════════════════════════════════════════
-- QUANTARA — Initial Database Schema
-- Migration: 00001_initial_schema
-- ═══════════════════════════════════════════════════════════════
-- This migration creates the foundational tables for Quantara.
-- Run this in the Supabase SQL Editor or via the CLI.
-- ═══════════════════════════════════════════════════════════════

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─────────────────────────────────────────────────────────────
-- PROFILES
-- Linked to Supabase Auth users. Stores user display info.
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

COMMENT ON TABLE profiles IS 'User profiles linked to Supabase Auth';

-- ─────────────────────────────────────────────────────────────
-- COMPANIES
-- Multi-tenant organization workspace
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  business_type TEXT CHECK (business_type IN (
    'saas', 'retail', 'ecommerce', 'manufacturing',
    'financial_services', 'healthcare', 'other'
  )),
  logo_url TEXT,
  onboarding_completed BOOLEAN DEFAULT false NOT NULL,
  initial_data_source TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

COMMENT ON TABLE companies IS 'Multi-tenant company workspaces';

-- ─────────────────────────────────────────────────────────────
-- COMPANY MEMBERS
-- Links users to companies with role-based access
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS company_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN (
    'owner', 'admin', 'manager', 'analyst', 'viewer'
  )),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(company_id, user_id)
);

COMMENT ON TABLE company_members IS 'Company membership with role-based access';

-- ─────────────────────────────────────────────────────────────
-- DATASETS
-- Company-owned data source metadata
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS datasets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  source_type TEXT NOT NULL CHECK (source_type IN (
    'csv', 'excel', 'postgresql', 'mysql', 'google_sheets'
  )),
  storage_path TEXT,
  status TEXT NOT NULL DEFAULT 'processing' CHECK (status IN (
    'processing', 'ready', 'error', 'archived'
  )),
  row_count BIGINT,
  quality_score NUMERIC(5,2),
  schema JSONB,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  last_synced_at TIMESTAMPTZ
);

COMMENT ON TABLE datasets IS 'Company-owned dataset metadata';

-- ─────────────────────────────────────────────────────────────
-- DATASET COLUMNS
-- Column-level metadata for each dataset
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS dataset_columns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  dataset_id UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
  column_name TEXT NOT NULL,
  display_name TEXT,
  data_type TEXT,
  semantic_type TEXT CHECK (semantic_type IN (
    'identifier', 'date', 'currency', 'number', 'percentage',
    'category', 'email', 'location', 'product', 'customer',
    'quantity', 'unknown'
  )),
  nullable BOOLEAN,
  unique_values_count BIGINT,
  null_count BIGINT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

COMMENT ON TABLE dataset_columns IS 'Column-level metadata for datasets (powers Data Understanding Agent)';

-- ─────────────────────────────────────────────────────────────
-- CONVERSATIONS
-- Chat conversation metadata
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

COMMENT ON TABLE conversations IS 'AI Copilot conversation threads';

-- ─────────────────────────────────────────────────────────────
-- MESSAGES
-- Individual messages within conversations
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system', 'tool')),
  content TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

COMMENT ON TABLE messages IS 'Messages within AI conversations';

-- ─────────────────────────────────────────────────────────────
-- INSIGHTS
-- AI-generated business insights
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS insights (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  dataset_id UUID REFERENCES datasets(id) ON DELETE SET NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  impact TEXT,
  confidence NUMERIC(5,2),
  evidence JSONB,
  recommendations JSONB,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN (
    'new', 'viewed', 'investigating', 'dismissed'
  )),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

COMMENT ON TABLE insights IS 'AI-generated business insights (powers Insight Agent)';

-- ─────────────────────────────────────────────────────────────
-- ALERTS
-- Proactive business alerts
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS alerts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('high', 'medium', 'low', 'info')),
  title TEXT NOT NULL,
  description TEXT,
  metadata JSONB,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

COMMENT ON TABLE alerts IS 'Proactive business alerts and notifications';

-- ─────────────────────────────────────────────────────────────
-- REPORTS
-- Executive and analytical reports
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  created_by UUID REFERENCES profiles(id),
  title TEXT NOT NULL,
  report_type TEXT NOT NULL CHECK (report_type IN (
    'executive', 'analysis', 'forecast', 'custom'
  )),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN (
    'draft', 'generating', 'completed', 'failed'
  )),
  content JSONB,
  file_path TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

COMMENT ON TABLE reports IS 'AI-generated executive and analytical reports';

-- ─────────────────────────────────────────────────────────────
-- AGENT RUNS
-- Tracks AI agent execution for auditability
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS agent_runs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
  agent_type TEXT NOT NULL CHECK (agent_type IN (
    'orchestrator', 'data_understanding', 'query', 'root_cause',
    'anomaly', 'forecast', 'simulation', 'validation',
    'recommendation', 'report'
  )),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending', 'running', 'completed', 'failed'
  )),
  input JSONB,
  output JSONB,
  started_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  completed_at TIMESTAMPTZ,
  metadata JSONB,
  error TEXT
);

COMMENT ON TABLE agent_runs IS 'AI agent execution tracking for auditability';

-- ═══════════════════════════════════════════════════════════════
-- INDEXES
-- ═══════════════════════════════════════════════════════════════

-- Company members
CREATE INDEX IF NOT EXISTS idx_company_members_company_id ON company_members(company_id);
CREATE INDEX IF NOT EXISTS idx_company_members_user_id ON company_members(user_id);

-- Datasets
CREATE INDEX IF NOT EXISTS idx_datasets_company_id ON datasets(company_id);
CREATE INDEX IF NOT EXISTS idx_datasets_status ON datasets(status);
CREATE INDEX IF NOT EXISTS idx_datasets_created_by ON datasets(created_by);

-- Dataset columns
CREATE INDEX IF NOT EXISTS idx_dataset_columns_dataset_id ON dataset_columns(dataset_id);

-- Conversations
CREATE INDEX IF NOT EXISTS idx_conversations_company_id ON conversations(company_id);
CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON conversations(user_id);

-- Messages
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);

-- Insights
CREATE INDEX IF NOT EXISTS idx_insights_company_id ON insights(company_id);
CREATE INDEX IF NOT EXISTS idx_insights_dataset_id ON insights(dataset_id);
CREATE INDEX IF NOT EXISTS idx_insights_status ON insights(status);

-- Alerts
CREATE INDEX IF NOT EXISTS idx_alerts_company_id ON alerts(company_id);
CREATE INDEX IF NOT EXISTS idx_alerts_read_at ON alerts(read_at);
CREATE INDEX IF NOT EXISTS idx_alerts_created_at ON alerts(created_at);

-- Reports
CREATE INDEX IF NOT EXISTS idx_reports_company_id ON reports(company_id);
CREATE INDEX IF NOT EXISTS idx_reports_created_by ON reports(created_by);

-- Agent runs
CREATE INDEX IF NOT EXISTS idx_agent_runs_company_id ON agent_runs(company_id);
CREATE INDEX IF NOT EXISTS idx_agent_runs_user_id ON agent_runs(user_id);
CREATE INDEX IF NOT EXISTS idx_agent_runs_conversation_id ON agent_runs(conversation_id);
CREATE INDEX IF NOT EXISTS idx_agent_runs_status ON agent_runs(status);

-- ═══════════════════════════════════════════════════════════════
-- TRIGGER: Auto-update updated_at
-- ═══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_companies_updated_at
  BEFORE UPDATE ON companies
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_datasets_updated_at
  BEFORE UPDATE ON datasets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_conversations_updated_at
  BEFORE UPDATE ON conversations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reports_updated_at
  BEFORE UPDATE ON reports
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
