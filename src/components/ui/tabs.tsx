"use client";

import { cn } from "@/lib/utils";

interface Tab {
  id: string;
  label: string;
}

interface TabsProps {
  tabs: Tab[];
  activeTab: string;
  onChange: (id: string) => void;
  size?: "sm" | "md";
  className?: string;
}

export function Tabs({ tabs, activeTab, onChange, size = "sm", className }: TabsProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-lg bg-neutral-100 p-0.5 dark:bg-neutral-800",
        className
      )}
      role="tablist"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={activeTab === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            "relative rounded-md font-medium transition-all duration-150",
            size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm",
            activeTab === tab.id
              ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-700 dark:text-neutral-100"
              : "text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200"
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
