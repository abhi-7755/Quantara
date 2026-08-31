/**
 * Quantara Auth Service
 *
 * Handles all authentication operations:
 * - Signup (user + profile + company + membership)
 * - Login
 * - Logout
 * - Session management
 * - Profile operations
 *
 * Uses the browser client for client-side operations.
 * Server-side auth uses the server client directly.
 */

import { createClient } from "@/lib/supabase/client";
import { createAdminClient } from "@/lib/supabase/admin";
import type { CompanyRole, BusinessType } from "@/types/database";

// ── Signup ──

export interface SignupInput {
  fullName: string;
  email: string;
  password: string;
  companyName: string;
}

export interface SignupResult {
  success: boolean;
  error?: string;
}

/**
 * Create a new user account with company workspace.
 * Creates: Auth user → Profile → Company → Membership (owner)
 */
export async function signup({ fullName, email, password, companyName }: SignupInput): Promise<SignupResult> {
  const supabase = createClient();

  // Step 1: Create Supabase Auth user
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        company_name: companyName,
      },
    },
  });

  if (authError) {
    return { success: false, error: authError.message };
  }

  if (!authData.user) {
    return { success: false, error: "Account creation failed. Please try again." };
  }

  // Step 2: Profile is created via database trigger (see 00005_auth_triggers.sql)
  // Step 3: Company and membership are created via onboarding flow

  return { success: true };
}

// ── Login ──

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResult {
  success: boolean;
  error?: string;
}

export async function login({ email, password }: LoginInput): Promise<LoginResult> {
  const supabase = createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    if (error.message.includes("Invalid login")) {
      return { success: false, error: "Invalid email or password." };
    }
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ── Google OAuth ──

export interface OAuthResult {
  success: boolean;
  error?: string;
  url?: string;
}

export async function signInWithGoogle(): Promise<OAuthResult> {
  const supabase = createClient();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  });

  if (error) {
    return {
      success: false,
      error: "Google sign-in is not configured yet. Please set up Google OAuth in your Supabase dashboard.",
    };
  }

  return { success: true, url: data.url };
}

// ── Logout ──

export async function logout(): Promise<void> {
  const supabase = createClient();
  await supabase.auth.signOut();
}

// ── Session ──

export async function getSession() {
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}

export async function getUser() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

// ── Profile ──

export async function getProfile(userId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) {
    console.error("[Auth] Failed to fetch profile:", error.message);
    return null;
  }

  return data;
}

export async function updateProfile(userId: string, updates: { full_name?: string; avatar_url?: string }) {
  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", userId);

  if (error) {
    console.error("[Auth] Failed to update profile:", error.message);
    return false;
  }

  return true;
}

// ── Password Reset ──

export async function resetPassword(email: string): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/login`,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}
