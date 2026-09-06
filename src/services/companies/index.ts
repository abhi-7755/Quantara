/**
 * Quantara Companies Service
 *
 * Handles company/workspace operations:
 * - Create company
 * - Fetch user's companies
 * - Switch company context
 * - Update company settings
 */

import { createClient } from "@/lib/supabase/client";
import type { Company, CompanyWithMembership, BusinessType, CompanyRole } from "@/types/database";

// ── Slug Generation ──

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 63); // Max slug length
}

// ── Create Company ──

export interface CreateCompanyInput {
  name: string;
  businessType?: BusinessType;
  initialDataSource?: string;
}

export interface CreateCompanyResult {
  success: boolean;
  company?: Company;
  error?: string;
}

/**
 * Create a new company and assign the current user as owner.
 */
export async function createCompany({
  name,
  businessType,
  initialDataSource,
}: CreateCompanyInput): Promise<CreateCompanyResult> {
  const supabase = createClient();

  // Get current user
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "Not authenticated." };
  }

  // Check if user already belongs to a company with this name
  const { data: existingCompany } = await supabase
    .from("companies")
    .select("id")
    .eq("slug", generateSlug(name))
    .single();

  if (existingCompany) {
    return { success: false, error: "A workspace with this name already exists." };
  }

  // Create company
  const slug = generateSlug(name);
  const { data: company, error: companyError } = await supabase
    .from("companies")
    .insert({
      name,
      slug,
      business_type: businessType || null,
      initial_data_source: initialDataSource || null,
      onboarding_completed: false,
    })
    .select()
    .single();

  if (companyError) {
    console.error("[Companies] Failed to create company:", companyError.message);
    return { success: false, error: "Failed to create workspace. Please try again." };
  }

  // Add current user as owner
  const { error: memberError } = await supabase
    .from("company_members")
    .insert({
      company_id: company.id,
      user_id: user.id,
      role: "owner" as CompanyRole,
    });

  if (memberError) {
    console.error("[Companies] Failed to add membership:", memberError.message);
    return { success: false, error: "Failed to set up workspace membership." };
  }

  return { success: true, company };
}

// ── Get User's Companies ──

export async function getUserCompanies(): Promise<CompanyWithMembership[]> {
  const supabase = createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("company_members")
    .select(`
      *,
      companies (*)
    `)
    .eq("user_id", user.id);

  if (error) {
    console.error("[Companies] Failed to fetch companies:", error.message);
    return [];
  }

  // Transform to CompanyWithMembership[]
  type MemberRow = {
    id: string;
    company_id: string;
    user_id: string;
    role: CompanyRole;
    created_at: string;
    companies: Company;
  };

  return (data as MemberRow[]).map((member) => ({
    ...member.companies,
    company_members: [{
      id: member.id,
      company_id: member.company_id,
      user_id: member.user_id,
      role: member.role,
      created_at: member.created_at,
    }],
  })) as CompanyWithMembership[];
}

// ── Get Company by ID ──

export async function getCompanyById(companyId: string): Promise<Company | null> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("companies")
    .select("*")
    .eq("id", companyId)
    .single();

  if (error) {
    console.error("[Companies] Failed to fetch company:", error.message);
    return null;
  }

  return data;
}

// ── Get User's Role in Company ──

export async function getUserRole(companyId: string): Promise<CompanyRole | null> {
  const supabase = createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("company_members")
    .select("role")
    .eq("company_id", companyId)
    .eq("user_id", user.id)
    .single();

  if (error || !data) return null;

  return data.role as CompanyRole;
}

// ── Complete Onboarding ──

export async function completeOnboarding(
  companyId: string,
  businessType: BusinessType,
  initialDataSource?: string
): Promise<boolean> {
  const supabase = createClient();

  const { error } = await supabase
    .from("companies")
    .update({
      business_type: businessType,
      initial_data_source: initialDataSource || null,
      onboarding_completed: true,
    })
    .eq("id", companyId);

  if (error) {
    console.error("[Companies] Failed to complete onboarding:", error.message);
    return false;
  }

  return true;
}

// ── Update Company ──

export async function updateCompany(
  companyId: string,
  updates: { name?: string; logo_url?: string; business_type?: BusinessType }
): Promise<boolean> {
  const supabase = createClient();

  const { error } = await supabase
    .from("companies")
    .update(updates)
    .eq("id", companyId);

  if (error) {
    console.error("[Companies] Failed to update company:", error.message);
    return false;
  }

  return true;
}

// ── Get Company Members ──

export async function getCompanyMembers(companyId: string) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("company_members")
    .select(`
      *,
      profiles:user_id (id, full_name, avatar_url)
    `)
    .eq("company_id", companyId);

  if (error) {
    console.error("[Companies] Failed to fetch members:", error.message);
    return [];
  }

  return data;
}
