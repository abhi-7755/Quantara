"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { mockNavigation } from "@/lib/mock-data";
import { Tooltip } from "@/components/ui/tooltip";
import {
  LayoutDashboard,
  Sparkles,
  Lightbulb,
  Bell,
  TrendingUp,
  FlaskConical,
  Database,
  Table2,
  ShieldCheck,
  FileBarChart,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Sparkles,
  Lightbulb,
  Bell,
  TrendingUp,
  FlaskConical,
  Database,
  Table2,
  ShieldCheck,
  FileBarChart,
  Users,
  Settings,
};

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden animate-fade-in"
          onClick={onMobileClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-neutral-150 bg-white",
          "dark:border-neutral-800 dark:bg-neutral-950",
          "transition-all duration-300 ease-in-out",
          // Desktop
          "lg:relative lg:z-auto",
          collapsed ? "lg:w-[68px]" : "lg:w-[240px]",
          // Mobile
          mobileOpen ? "w-[260px] translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Brand */}
        <div className={cn(
          "flex h-16 shrink-0 items-center border-b border-neutral-150 dark:border-neutral-800",
          collapsed ? "justify-center px-2" : "gap-3 px-5"
        )}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
            Q
          </div>
          {!collapsed && (
            <span className="text-[15px] font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
              Quantara
            </span>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {mockNavigation.map((group) => (
            <div key={group.id} className="mb-5">
              {!collapsed && (
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = pathname === item.href;
                  const Icon = iconMap[item.iconName];

                  const linkContent = (
                    <Link
                      href={item.href}
                      onClick={onMobileClose}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-150",
                        collapsed && "justify-center px-2",
                        isActive
                          ? "bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-400"
                          : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                      )}
                      aria-current={isActive ? "page" : undefined}
                    >
                      {Icon && (
                        <Icon
                          className={cn(
                            "h-[18px] w-[18px] shrink-0",
                            isActive
                              ? "text-brand-600 dark:text-brand-400"
                              : "text-neutral-400 group-hover:text-neutral-600 dark:group-hover:text-neutral-300"
                          )}
                        />
                      )}
                      {!collapsed && (
                        <>
                          <span className="flex-1">{item.label}</span>
                          {item.badge && (
                            <span
                              className={cn(
                                "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold",
                                isActive
                                  ? "bg-brand-600 text-white dark:bg-brand-500"
                                  : "bg-neutral-150 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  );

                  if (collapsed) {
                    return (
                      <Tooltip key={item.id} content={item.label} side="right">
                        {linkContent}
                      </Tooltip>
                    );
                  }

                  return <div key={item.id}>{linkContent}</div>;
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Collapse toggle (desktop only) */}
        <div className="hidden lg:flex shrink-0 border-t border-neutral-150 dark:border-neutral-800">
          <button
            onClick={onToggle}
            className={cn(
              "flex w-full items-center gap-2 px-3 py-3 text-[13px] font-medium text-neutral-500 transition-colors",
              "hover:bg-neutral-50 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-300",
              collapsed && "justify-center"
            )}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
