/**
 * Supabase Configuration for Quantara
 *
 * Reads environment variables and exposes them as a typed config object.
 * Use validateSupabaseConfig() to check for missing values at runtime.
 */

export const supabaseConfig = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  baseUrl: process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000",
} as const;

export function validateSupabaseConfig(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!supabaseConfig.url || supabaseConfig.url === "https://placeholder.supabase.co") {
    errors.push("NEXT_PUBLIC_SUPABASE_URL is not configured. Update .env.local with your Supabase project URL.");
  }
  if (!supabaseConfig.anonKey || supabaseConfig.anonKey === "placeholder-anon-key") {
    errors.push("NEXT_PUBLIC_SUPABASE_ANON_KEY is not configured. Update .env.local with your Supabase anon key.");
  }

  return { valid: errors.length === 0, errors };
}
