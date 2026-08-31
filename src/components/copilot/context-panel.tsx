"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { createClient } from "@/lib/supabase/client";
import {
  Database,
  Building2,
  Calendar,
  ChevronRight,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
  BarChart3,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

// ── Dataset Status ──

function DatasetStatus({ status }: { status: string }) {
  switch (status) {
    case "ready":
      return (
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-success-500" />
          <span className="text-[11px] font-medium text-success-600 dark:text-success-400">
            Healthy
          </span>
        </div>
      );
    case "processing":
      return (
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-warning-500 animate-pulse" />
          <span className="text-[11px] font-medium text-warning-600 dark:text-warning-400">
            Processing
          </span>
        </div>
      );
    case "error":
      return (
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-danger-500" />
          <span className="text-[11px] font-medium text-danger-600 dark:text-danger-400">
            Error
          </span>
        </div>
      );
    default:
      return (
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-neutral-300 dark:bg-neutral-600" />
          <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            {status}
          </span>
        </div>
      );
  }
}

// ── Context Panel ──

interface ContextPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

interface DatasetInfo {
  id: string;
  name: string;
  row_count: number | null;
  status: string;
  quality_score: number | null;
}

export function ContextPanel({ isOpen, onClose }: ContextPanelProps) {
  const { currentCompany } = useAuth();
  const [datasets, setDatasets] = useState<DatasetInfo[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDatasets = useCallback(async () => {
    if (!currentCompany) return;
    setLoading(true);

    const supabase = createClient();
    const { data } = await supabase
      .from("datasets")
      .select("id, name, row_count, status, quality_score")
      .eq("company_id", currentCompany.id)
      .order("created_at", { ascending: false });

    setDatasets(data || []);
    setLoading(false);
  }, [currentCompany]);

  useEffect(() => {
    loadDatasets();
  }, [loadDatasets]);

  const totalRows = datasets.reduce((sum, ds) => sum + (ds.row_count || 0), 0);
  const healthyCount = datasets.filter((ds) => ds.status === "ready").length;

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden animate-fade-in"
          onClick={onClose}
        />
      )}

      {/* Panel */}
      <aside
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex flex-col border-l border-neutral-150 bg-white",
          "dark:border-neutral-800 dark:bg-neutral-950",
          "transition-all duration-300 ease-in-out",
          "lg:relative lg:z-auto lg:w-[280px]",
          isOpen ? "w-[300px] translate-x-0" : "translate-x-full lg:translate-x-0"
        )}
      >
        {/* Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-neutral-150 px-4 dark:border-neutral-800">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            Context
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 lg:hidden dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {/* Analysis Context */}
          <div className="mb-6">
            <h3 className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
              Analysis Context
            </h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-lg border border-neutral-100 bg-neutral-50/50 px-3 py-2.5 dark:border-neutral-800 dark:bg-neutral-800/30">
                <Building2 className="h-4 w-4 shrink-0 text-neutral-400" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Company
                  </p>
                  <p className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                    {currentCompany?.name || "Not selected"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-neutral-100 bg-neutral-50/50 px-3 py-2.5 dark:border-neutral-800 dark:bg-neutral-800/30">
                <Calendar className="h-4 w-4 shrink-0 text-neutral-400" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Period
                  </p>
                  <p className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                    Last 30 days
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Datasets */}
          <div className="mb-6">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Available Datasets
              </h3>
              {datasets.length > 0 && (
                <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                  {datasets.length} total
                </span>
              )}
            </div>

            {loading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-16 rounded-lg bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
                ))}
              </div>
            ) : datasets.length === 0 ? (
              <div className="rounded-lg border border-dashed border-neutral-200 px-4 py-6 text-center dark:border-neutral-700">
                <Database className="mx-auto mb-2 h-6 w-6 text-neutral-300 dark:text-neutral-600" />
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  No datasets connected
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {datasets.map((ds) => (
                  <div
                    key={ds.id}
                    className="rounded-lg border border-neutral-100 bg-neutral-50/50 p-3 transition-colors hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-800/30 dark:hover:bg-neutral-800/50"
                  >
                    <div className="mb-2 flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <Database className="h-3.5 w-3.5 text-neutral-400" />
                        <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                          {ds.name}
                        </span>
                      </div>
                      <DatasetStatus status={ds.status} />
                    </div>
                    <div className="flex items-center gap-3 text-[10px] text-neutral-400 dark:text-neutral-500">
                      <span>{(ds.row_count || 0).toLocaleString()} rows</span>
                      {ds.quality_score !== null && (
                        <>
                          <span>·</span>
                          <span>Quality: {ds.quality_score}%</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Data Summary */}
          {!loading && datasets.length > 0 && (
            <div>
              <h3 className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Summary
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-neutral-100 bg-neutral-50/50 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-800/30">
                  <p className="text-[10px] uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Total Rows
                  </p>
                  <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    {totalRows.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-lg border border-neutral-100 bg-neutral-50/50 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-800/30">
                  <p className="text-[10px] uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                    Healthy
                  </p>
                  <p className="text-sm font-semibold text-success-600 dark:text-success-400">
                    {healthyCount}/{datasets.length}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
