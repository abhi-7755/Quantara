/**
 * Quantara Proxy
 *
 * - Refreshes Supabase auth session on every request
 * - Protects authenticated routes
 * - Redirects authenticated users away from auth pages
 * - Prevents redirect loops
 */

import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Routes that require authentication
const protectedRoutes = [
  "/dashboard",
  "/copilot",
  "/insights",
  "/alerts",
  "/forecasts",
  "/what-if",
  "/data",
  "/datasets",
  "/data-quality",
  "/reports",
  "/team",
  "/settings",
];

// Routes for unauthenticated users (auth pages)
const authRoutes = [
  "/login",
  "/signup",
  "/onboarding",
];

// API routes that should be excluded from this middleware
const excludedRoutes = ["/api", "/_next", "/favicon.ico"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip excluded routes
  if (excludedRoutes.some((route) => pathname.startsWith(route))) {
    return;
  }

  const { supabaseResponse, user, hasCompany } = await updateSession(request);

  const isProtected = protectedRoutes.some((route) => pathname.startsWith(route));
  const isAuth = authRoutes.some((route) => pathname.startsWith(route));

  // Not authenticated: protect onboarding and app routes
  if (!user) {
    if (isProtected || pathname === "/onboarding") {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return Response.redirect(url);
    }
    return supabaseResponse;
  }

  // Authenticated: redirect from auth pages based on company status
  if (isAuth) {
    if (pathname === "/onboarding") {
      if (hasCompany) {
        const url = request.nextUrl.clone();
        url.pathname = "/dashboard";
        return Response.redirect(url);
      }
      return supabaseResponse;
    }

    const url = request.nextUrl.clone();
    url.pathname = hasCompany ? "/dashboard" : "/onboarding";
    return Response.redirect(url);
  }

  // Authenticated user accessing protected app route
  if (isProtected) {
    return supabaseResponse;
  }

  // Authenticated user without a company: force onboarding
  if (!hasCompany && pathname !== "/onboarding") {
    const url = request.nextUrl.clone();
    url.pathname = "/onboarding";
    return Response.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
