/**
 * Quantara Database Types
 *
 * TypeScript interfaces corresponding to the Supabase PostgreSQL schema.
 * Centralized type definitions for the entire application.
 *
 * ⚠️ Keep this file in sync with supabase/migrations/*.sql
 */

// ── Auth ──
export interface User {
  id: string;
  email: string;
  aud: string;
  role?: string;
}

// ── Profiles ──
export interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

// ── Companies ──
export type BusinessType =
  | "saas"
  | "retail"
  | "ecommerce"
  | "manufacturing"
  | "financial_services"
  | "healthcare"
  | "other";

export interface Company {
  id: string;
  name: string;
  slug: string;
  business_type: BusinessType | null;
  logo_url: string | null;
  onboarding_completed: boolean;
  initial_data_source: string | null;
  created_at: string;
  updated_at: string;
}

// ── Company Members ──
export type CompanyRole = "owner" | "admin" | "manager" | "analyst" | "viewer";

export interface CompanyMember {
  id: string;
  company_id: string;
  user_id: string;
  role: CompanyRole;
  created_at: string;
}

// Extended member with profile data
export interface CompanyMemberWithProfile extends CompanyMember {
  profiles: Profile;
}

// Extended company with membership
export interface CompanyWithMembership extends Company {
  company_members: CompanyMember[];
}

// ── Datasets ──
export type DatasetSourceType = "csv" | "excel" | "postgresql" | "mysql" | "google_sheets";
export type DatasetStatus = "uploading" | "uploaded" | "processing" | "profiling" | "ready" | "warning" | "error" | "archived";

export interface Dataset {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  source_type: DatasetSourceType;
  storage_path: string | null;
  status: DatasetStatus;
  row_count: number | null;
  quality_score: number | null;
  schema: Record<string, unknown> | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  last_synced_at: string | null;
}

// ── Dataset Columns ──
export type SemanticType =
  | "identifier"
  | "date"
  | "currency"
  | "number"
  | "percentage"
  | "category"
  | "email"
  | "location"
  | "product"
  | "customer"
  | "quantity"
  | "unknown";

export interface DatasetColumn {
  id: string;
  dataset_id: string;
  column_name: string;
  display_name: string | null;
  data_type: string | null;
  semantic_type: SemanticType | null;
  nullable: boolean | null;
  unique_values_count: number | null;
  null_count: number | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

// ── Conversations ──
export interface Conversation {
  id: string;
  company_id: string;
  user_id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
}

// ── Messages ──
export type MessageRole = "user" | "assistant" | "system" | "tool";

export interface Message {
  id: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

// ── Insights ──
export type InsightStatus = "new" | "viewed" | "investigating" | "dismissed";

export interface Insight {
  id: string;
  company_id: string;
  dataset_id: string | null;
  type: string;
  title: string;
  description: string | null;
  impact: string | null;
  confidence: number | null;
  evidence: Record<string, unknown> | null;
  recommendations: Record<string, unknown> | null;
  status: InsightStatus;
  created_at: string;
}

// ── Alerts ──
export type AlertSeverity = "high" | "medium" | "low" | "info";

export interface Alert {
  id: string;
  company_id: string;
  type: string;
  severity: AlertSeverity;
  title: string;
  description: string | null;
  metadata: Record<string, unknown> | null;
  read_at: string | null;
  created_at: string;
}

// ── Reports ──
export type ReportStatus = "draft" | "generating" | "completed" | "failed";
export type ReportType = "executive" | "analysis" | "forecast" | "custom";

export interface Report {
  id: string;
  company_id: string;
  created_by: string | null;
  title: string;
  report_type: ReportType;
  status: ReportStatus;
  content: Record<string, unknown> | null;
  file_path: string | null;
  created_at: string;
  updated_at: string;
}

// ── Agent Runs ──
export type AgentRunStatus = "pending" | "running" | "completed" | "failed";
export type AgentType =
  | "orchestrator"
  | "data_understanding"
  | "query"
  | "root_cause"
  | "anomaly"
  | "forecast"
  | "simulation"
  | "validation"
  | "recommendation"
  | "report";

export interface AgentRun {
  id: string;
  company_id: string;
  user_id: string;
  conversation_id: string | null;
  agent_type: AgentType;
  status: AgentRunStatus;
  input: Record<string, unknown> | null;
  output: Record<string, unknown> | null;
  started_at: string;
  completed_at: string | null;
  metadata: Record<string, unknown> | null;
  error: string | null;
}

// ── Application Context Types ──

/**
 * The current authenticated user session combined with profile data
 */
export interface AuthUser {
  id: string;
  email: string;
  profile: Profile;
}

/**
 * The current company context with the user's role
 */
export interface CompanyContext {
  company: Company;
  role: CompanyRole;
}

/**
 * Complete application session state
 */
export interface AppSession {
  user: AuthUser;
  companies: CompanyWithMembership[];
  currentCompany: CompanyContext | null;
}

// ── Permission definitions ──

export interface Permission {
  resource: string;
  action: string;
}

/**
 * Role-based permissions mapping
 */
export const ROLE_PERMISSIONS: Record<CompanyRole, Permission[]> = {
  owner: [
    { resource: "*", action: "*" },
  ],
  admin: [
    { resource: "datasets", action: "*" },
    { resource: "users", action: "*" },
    { resource: "company", action: "manage" },
    { resource: "reports", action: "*" },
    { resource: "insights", action: "*" },
    { resource: "copilot", action: "use" },
    { resource: "alerts", action: "*" },
    { resource: "forecasts", action: "use" },
    { resource: "whatif", action: "use" },
  ],
  manager: [
    { resource: "analytics", action: "view" },
    { resource: "copilot", action: "use" },
    { resource: "insights", action: "view" },
    { resource: "alerts", action: "view" },
    { resource: "forecasts", action: "use" },
    { resource: "whatif", action: "use" },
    { resource: "reports", action: "generate" },
  ],
  analyst: [
    { resource: "datasets", action: "view" },
    { resource: "analytics", action: "view" },
    { resource: "copilot", action: "use" },
    { resource: "insights", action: "create" },
    { resource: "reports", action: "create" },
  ],
  viewer: [
    { resource: "analytics", action: "view" },
    { resource: "insights", action: "view" },
    { resource: "reports", action: "view" },
  ],
};

/**
 * Check if a role has a specific permission
 */
export function hasPermission(role: CompanyRole, resource: string, action: string): boolean {
  const permissions = ROLE_PERMISSIONS[role] || [];
  return permissions.some(
    (p) =>
      (p.resource === "*" || p.resource === resource) &&
      (p.action === "*" || p.action === action)
  );
}
