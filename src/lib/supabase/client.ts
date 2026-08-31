/**
 * Supabase Browser Client
 *
 * Used in client components for:
 * - Frontend authentication
 * - User session management
 * - Client-side database operations (respecting RLS)
 *
 * This client uses cookie-based session management via @supabase/ssr.
 */

import { createBrowserClient } from "@supabase/ssr";
import { supabaseConfig } from "./config";

let client: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
  if (client) return client;

  client = createBrowserClient(
    supabaseConfig.url,
    supabaseConfig.anonKey,
    {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    }
  );

  return client;
}
