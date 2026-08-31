"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Database,
  Sparkles,
  AlertCircle,
  RefreshCw,
  Plus,
} from "lucide-react";

// ── No Datasets Empty State ──

export function NoDatasetsEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-8 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 dark:bg-neutral-800">
        <Database className="h-7 w-7 text-neutral-400 dark:text-neutral-500" />
      </div>
      <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
        No datasets connected
      </h3>
      <p className="mt-2 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
        Connect your first business dataset to unlock Quantara Intelligence.
      </p>
      <Button variant="primary" size="md" className="mt-5" icon={<Plus className="h-4 w-4" />}>
        Add Dataset
      </Button>
    </div>
  );
}

// ── No AI Provider Empty State ──

export function NoAIProviderEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-8 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-warning-50 dark:bg-warning-500/15">
        <AlertCircle className="h-7 w-7 text-warning-500" />
      </div>
      <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
        AI configuration required
      </h3>
      <p className="mt-2 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
        An AI provider must be configured before Quantara can analyze your business data.
      </p>
      <div className="mt-5 rounded-xl border border-neutral-150 bg-neutral-50 px-5 py-4 text-left dark:border-neutral-800 dark:bg-neutral-800/50">
        <p className="mb-2 text-xs font-medium text-neutral-700 dark:text-neutral-300">
          Required environment variables:
        </p>
        <div className="space-y-1">
          <code className="block rounded bg-neutral-100 px-2 py-1 text-xs text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400">
            LLM_PROVIDER=openai
          </code>
          <code className="block rounded bg-neutral-100 px-2 py-1 text-xs text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400">
            LLM_API_KEY=sk-...
          </code>
        </div>
      </div>
    </div>
  );
}

// ── No Data for Question ──

export function NoDataEmptyState({ question }: { question: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-8 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800">
        <Database className="h-6 w-6 text-neutral-400 dark:text-neutral-500" />
      </div>
      <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
        Insufficient data
      </h3>
      <p className="mt-1.5 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
        Quantara couldn&apos;t find verified data needed to answer this question.
      </p>
      <p className="mt-3 max-w-md rounded-lg bg-neutral-50 px-4 py-2 text-xs text-neutral-400 dark:bg-neutral-800/50 dark:text-neutral-500">
        &ldquo;{question}&rdquo;
      </p>
    </div>
  );
}

// ── Error State ──

export function InvestigationErrorState({
  onRetry,
  onNewInvestigation,
}: {
  onRetry?: () => void;
  onNewInvestigation?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-8 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-danger-50 dark:bg-danger-500/15">
        <AlertCircle className="h-6 w-6 text-danger-500" />
      </div>
      <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
        Something interrupted this investigation
      </h3>
      <p className="mt-1.5 max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
        The analysis couldn&apos;t be completed. Please try again.
      </p>
      <div className="mt-5 flex items-center gap-3">
        {onRetry && (
          <Button
            variant="primary"
            size="sm"
            onClick={onRetry}
            icon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Retry
          </Button>
        )}
        {onNewInvestigation && (
          <Button
            variant="outline"
            size="sm"
            onClick={onNewInvestigation}
          >
            New Investigation
          </Button>
        )}
      </div>
    </div>
  );
}
