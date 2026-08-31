/**
 * Supabase Admin Client
 *
 * Uses the service role key to bypass RLS.
 * ONLY for server-side privileged operations:
 * - User creation during signup (transactional)
 * - Administrative backend operations
 * - Webhook handlers
 *
 * ⚠️ NEVER import this in client components.
 * ⚠️ NEVER use this for normal user-facing operations.
 */

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";

let adminClient: ReturnType<typeof createSupabaseClient> | null = null;

export function createAdminClient() {
  if (adminClient) return adminClient;

  if (!supabaseConfig.serviceRoleKey) {
    throw new Error(
      "[Quantara] SUPABASE_SERVICE_ROLE_KEY is required for admin operations. " +
      "Add it to .env.local. See .env.example for reference."
    );
  }

  adminClient = createSupabaseClient(
    supabaseConfig.url,
    supabaseConfig.serviceRoleKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );

  return adminClient;
}
