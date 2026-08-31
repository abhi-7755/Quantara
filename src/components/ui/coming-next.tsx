"use client";

import { type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PageContainer, PageHeader } from "./page-container";
import { Sparkles } from "lucide-react";

interface ComingNextProps {
  title: string;
  description?: string;
  icon?: ReactNode;
}

export function ComingNext({ title, description, icon }: ComingNextProps) {
  return (
    <PageContainer>
      <PageHeader title={title} />
      <div
        className={cn(
          "flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-25 py-24 text-center",
          "dark:border-neutral-800 dark:bg-neutral-900"
        )}
      >
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-950/50 dark:text-brand-400">
          {icon || <Sparkles className="h-7 w-7" />}
        </div>
        <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
          {title}
        </h3>
        <p className="mt-1.5 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
          {description || "This feature is coming in the next phase. Stay tuned."}
        </p>
        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-600 dark:bg-brand-950/50 dark:text-brand-400">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand-500" />
          </span>
          Coming in Phase 02
        </div>
      </div>
    </PageContainer>
  );
}
