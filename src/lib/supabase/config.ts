/**
 * Supabase Configuration for Quantara
 *
 * Validates environment variables at module load time.
 * Provides clear error messages for missing configuration.
 */

function getEnvVar(name: string, required: boolean = true): string | undefined {
  const value = process.env[name];
  if (!value && required) {
    console.error(
      `[Quantara] Missing required environment variable: ${name}\n` +
      `Please add it to your .env.local file. See .env.example for reference.`
    );
  }
  return value;
}

export const supabaseConfig = {
  url: getEnvVar("NEXT_PUBLIC_SUPABASE_URL") || "",
  anonKey: getEnvVar("NEXT_PUBLIC_SUPABASE_ANON_KEY") || "",
  serviceRoleKey: getEnvVar("SUPABASE_SERVICE_ROLE_KEY", false) || "",
  baseUrl: getEnvVar("NEXT_PUBLIC_BASE_URL", false) || "http://localhost:3000",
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
