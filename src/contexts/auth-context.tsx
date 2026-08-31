"use client";

/**
 * Quantara Auth Context
 *
 * Provides application-wide authentication state:
 * - Current user + profile
 * - User's companies
 * - Current active company
 * - User's role in current company
 *
 * This replaces mock data with real Supabase data.
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getUserCompanies } from "@/services/companies";
import type {
  Profile,
  CompanyWithMembership,
  CompanyRole,
  Company,
} from "@/types/database";

interface AuthContextValue {
  // User
  userId: string | null;
  email: string | null;
  profile: Profile | null;
  loading: boolean;

  // Companies
  companies: CompanyWithMembership[];
  currentCompany: Company | null;
  currentRole: CompanyRole | null;

  // Actions
  switchCompany: (companyId: string) => void;
  refreshProfile: () => Promise<void>;
  refreshCompanies: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [companies, setCompanies] = useState<CompanyWithMembership[]>([]);
  const [currentCompanyId, setCurrentCompanyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // ── Load user session ──
  const loadSession = useCallback(async () => {
    const supabase = createClient();

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setUserId(null);
      setEmail(null);
      setProfile(null);
      setCompanies([]);
      setCurrentCompanyId(null);
      setLoading(false);
      return;
    }

    setUserId(user.id);
    setEmail(user.email || null);

    // Fetch profile
    const { data: profileData } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (profileData) {
      setProfile(profileData);
    }

    // Fetch companies
    const userCompanies = await getUserCompanies();
    setCompanies(userCompanies);

    // Set current company (from localStorage or first company)
    const savedCompanyId = typeof window !== "undefined"
      ? localStorage.getItem("quantara_current_company")
      : null;

    if (savedCompanyId && userCompanies.some((c) => c.id === savedCompanyId)) {
      setCurrentCompanyId(savedCompanyId);
    } else if (userCompanies.length > 0) {
      setCurrentCompanyId(userCompanies[0].id);
      if (typeof window !== "undefined") {
        localStorage.setItem("quantara_current_company", userCompanies[0].id);
      }
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadSession();

    // Listen for auth state changes
    const supabase = createClient();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event: string) => {
        if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
          await loadSession();
        } else if (event === "SIGNED_OUT") {
          setUserId(null);
          setEmail(null);
          setProfile(null);
          setCompanies([]);
          setCurrentCompanyId(null);
          setLoading(false);
          router.push("/login");
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [loadSession, router]);

  // ── Switch company ──
  const switchCompany = useCallback((companyId: string) => {
    const company = companies.find((c) => c.id === companyId);
    if (!company) return;

    setCurrentCompanyId(companyId);
    if (typeof window !== "undefined") {
      localStorage.setItem("quantara_current_company", companyId);
    }
  }, [companies]);

  // ── Refresh helpers ──
  const refreshProfile = useCallback(async () => {
    if (!userId) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();
    if (data) setProfile(data);
  }, [userId]);

  const refreshCompanies = useCallback(async () => {
    const userCompanies = await getUserCompanies();
    setCompanies(userCompanies);
  }, []);

  // ── Derived state ──
  const currentCompany = companies.find((c) => c.id === currentCompanyId) || null;
  const currentRole = currentCompany
    ? (currentCompany.company_members?.[0]?.role as CompanyRole) || null
    : null;

  const value: AuthContextValue = {
    userId,
    email,
    profile,
    loading,
    companies,
    currentCompany,
    currentRole,
    switchCompany,
    refreshProfile,
    refreshCompanies,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ── Hooks ──

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export function useUser() {
  const { userId, email, profile, loading } = useAuth();
  return { userId, email, profile, loading };
}

export function useCompany() {
  const { currentCompany, companies, currentRole, switchCompany, loading } = useAuth();
  return { currentCompany, companies, currentRole, switchCompany, loading };
}

export function useRole() {
  const { currentRole } = useAuth();
  return currentRole;
}

export function usePermissions() {
  const { currentRole } = useAuth();

  const canAccess = useCallback(
    (resource: string, action: string): boolean => {
      if (!currentRole) return false;

      const ROLE_HIERARCHY: Record<string, number> = {
        owner: 5,
        admin: 4,
        manager: 3,
        analyst: 2,
        viewer: 1,
      };

      const RESOURCE_MIN_ROLE: Record<string, Record<string, string>> = {
        datasets: { view: "viewer", create: "manager", delete: "admin" },
        users: { view: "admin", manage: "admin" },
        company: { view: "viewer", manage: "admin" },
        copilot: { use: "manager" },
        insights: { view: "viewer", create: "analyst" },
        alerts: { view: "viewer", manage: "manager" },
        forecasts: { use: "manager" },
        whatif: { use: "manager" },
        reports: { view: "viewer", create: "analyst", generate: "manager" },
        analytics: { view: "viewer" },
      };

      // Owner has all permissions
      if (currentRole === "owner") return true;

      const minRole = RESOURCE_MIN_ROLE[resource]?.[action];
      if (!minRole) return false;

      return (ROLE_HIERARCHY[currentRole] || 0) >= (ROLE_HIERARCHY[minRole] || 0);
    },
    [currentRole]
  );

  return { canAccess, role: currentRole };
}
