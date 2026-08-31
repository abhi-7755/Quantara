"use client";

import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { logout } from "@/services/auth";
import { Avatar } from "@/components/ui/avatar";
import { Dropdown } from "@/components/ui/dropdown";
import { IconButton } from "@/components/ui/icon-button";
import { Tooltip } from "@/components/ui/tooltip";
import {
  Search,
  Bell,
  Menu,
  LogOut,
  User,
  Settings,
  Building2,
  ChevronDown,
} from "lucide-react";

const routeNames: Record<string, string> = {
  "/dashboard": "Command Center",
  "/copilot": "AI Copilot",
  "/insights": "Insights",
  "/alerts": "Alerts",
  "/forecasts": "Forecasts",
  "/what-if": "What-If Lab",
  "/data": "Data Center",
  "/datasets": "Datasets",
  "/data-quality": "Data Quality",
  "/reports": "Executive Reports",
  "/team": "Team",
  "/settings": "Settings",
};

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, currentCompany, companies, switchCompany, email } = useAuth();
  const pageTitle = routeNames[pathname] || "Quantara";

  const userInitials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : email?.[0]?.toUpperCase() || "?";

  const companyName = currentCompany?.name || "No workspace";

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center border-b border-neutral-150 bg-white/80 backdrop-blur-xl dark:border-neutral-800 dark:bg-neutral-950/80">
      <div className="flex h-full w-full items-center justify-between px-4 lg:px-6">
        {/* Left: Mobile menu + Page title */}
        <div className="flex items-center gap-3">
          <IconButton
            onClick={onMenuClick}
            className="lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </IconButton>

          <div className="hidden sm:block">
            <h1 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">
              {pageTitle}
            </h1>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1">
          {/* Search */}
          <Tooltip content="Search">
            <button
              className={cn(
                "flex h-9 items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-400 transition-colors",
                "hover:border-neutral-300 hover:text-neutral-500",
                "dark:border-neutral-750 dark:bg-neutral-800 dark:text-neutral-500 dark:hover:border-neutral-600",
                "max-w-[200px] md:max-w-none"
              )}
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden md:inline">Search...</span>
              <kbd className="ml-2 hidden rounded border border-neutral-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-neutral-400 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-500 md:inline">
                ⌘K
              </kbd>
            </button>
          </Tooltip>

          {/* Workspace selector — real data with multi-company switcher */}
          <Dropdown
            align="right"
            trigger={
              <button className="hidden md:flex items-center gap-1.5 rounded-lg border border-neutral-150 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-600 transition-colors hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-750">
                <Building2 className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                <span className="max-w-[120px] truncate">{companyName}</span>
                {companies.length > 1 && <ChevronDown className="h-3 w-3 text-neutral-400" />}
              </button>
            }
            items={
              companies.length > 1
                ? companies.map((company) => ({
                    id: company.id,
                    label: company.name,
                    icon: <Building2 className="h-4 w-4" />,
                    onClick: () => switchCompany(company.id),
                  }))
                : [{ id: "single", label: companyName, icon: <Building2 className="h-4 w-4" /> }]
            }
          />

          {/* Notifications */}
          <Tooltip content="Notifications">
            <IconButton aria-label="Notifications" className="relative">
              <Bell className="h-[18px] w-[18px]" />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-danger-500" />
            </IconButton>
          </Tooltip>

          {/* User menu — real data */}
          <Dropdown
            align="right"
            trigger={
              <button className="flex items-center gap-2 rounded-lg p-1 transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800">
                <Avatar initials={userInitials} size="sm" />
                <span className="hidden text-left text-xs font-medium text-neutral-700 dark:text-neutral-300 lg:block">
                  {profile?.full_name || email || "User"}
                </span>
              </button>
            }
            items={[
              {
                id: "profile",
                label: "Profile",
                icon: <User className="h-4 w-4" />,
              },
              {
                id: "settings",
                label: "Settings",
                icon: <Settings className="h-4 w-4" />,
                onClick: () => router.push("/settings"),
              },
              { id: "div1", label: "", divider: true },
              {
                id: "logout",
                label: "Sign out",
                icon: <LogOut className="h-4 w-4" />,
                danger: true,
                onClick: handleLogout,
              },
            ]}
          />
        </div>
      </div>
    </header>
  );
}
