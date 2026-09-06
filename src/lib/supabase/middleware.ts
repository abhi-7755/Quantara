/**
 * Supabase Middleware Helper
 *
 * Refreshes the Supabase auth session on every request.
 * Used by Next.js middleware to keep sessions alive.
 */

import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { supabaseConfig } from "./config";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    supabaseConfig.url,
    supabaseConfig.anonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session — important for server components
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Check if user has a company
  let hasCompany = false;
  if (user) {
    const { data: membership } = await supabase
      .from("company_members")
      .select("id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    hasCompany = !!membership;
  }

  return { supabaseResponse, user, hasCompany };
}
