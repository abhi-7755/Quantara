"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { PageContainer, PageHeader } from "@/components/ui/page-container";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { UploadModal } from "@/components/datasets/upload-modal";
import type { Dataset, DatasetStatus } from "@/types/database";
import {
  Database,
  Plus,
  Search,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  Table2,
  BarChart3,
  RefreshCw,
} from "lucide-react";

function statusBadge(status: DatasetStatus) {
  switch (status) {
    case "ready": return <Badge variant="success">Ready</Badge>;
    case "processing": case "uploading": case "profiling": return <Badge variant="default">Processing</Badge>;
    case "error": return <Badge variant="danger">Failed</Badge>;
    case "warning": return <Badge variant="warning">Needs attention</Badge>;
    default: return <Badge variant="neutral">{status}</Badge>;
  }
}

export default function DatasetsPage() {
  const { currentCompany } = useAuth();
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const loadDatasets = useCallback(async () => {
    if (!currentCompany) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        companyId: currentCompany.id,
        page: String(page),
        limit: "20",
      });
      if (searchQuery) params.set("search", searchQuery);
      if (statusFilter !== "all") params.set("status", statusFilter);

      const res = await fetch(`/api/datasets?${params}`);
      const data = await res.json();
      setDatasets(data.datasets || []);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      console.error("Failed to load datasets:", err);
    } finally {
      setLoading(false);
    }
  }, [currentCompany, searchQuery, statusFilter, page]);

  useEffect(() => { loadDatasets(); }, [loadDatasets]);

  return (
    <PageContainer>
      <PageHeader
        title="Datasets"
        subtitle="Manage all business datasets connected to your workspace."
        action={
          <Button variant="primary" size="md" onClick={() => setUploadOpen(true)} icon={<Plus className="h-4 w-4" />}>
            Add Dataset
          </Button>
        }
      />

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
            placeholder="Search datasets..."
            className="w-full rounded-lg border border-neutral-200 bg-white py-2 pl-10 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-brand-300 focus:outline-none focus:ring-1 focus:ring-brand-200 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
          />
        </div>
        <Tabs
          tabs={[
            { id: "all", label: "All" },
            { id: "ready", label: "Ready" },
            { id: "processing", label: "Processing" },
            { id: "error", label: "Failed" },
          ]}
          activeTab={statusFilter}
          onChange={(v) => { setStatusFilter(v); setPage(1); }}
        />
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
          ))}
        </div>
      ) : datasets.length === 0 ? (
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="No datasets found"
          description={searchQuery || statusFilter !== "all" ? "Try adjusting your filters." : "Upload your first dataset to get started."}
          action={
            !searchQuery && statusFilter === "all" ? (
              <Button variant="primary" size="sm" onClick={() => setUploadOpen(true)} icon={<Plus className="h-4 w-4" />}>
                Add Dataset
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Table */}
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-neutral-100 dark:border-neutral-800">
                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">Dataset</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">Rows</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 hidden sm:table-cell">Columns</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 hidden md:table-cell">Quality</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">Status</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 hidden lg:table-cell">Updated</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {datasets.map((ds) => (
                    <tr key={ds.id} className="border-b border-neutral-50 transition-colors hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 dark:bg-neutral-800">
                            {ds.source_type === "csv" ? (
                              <Table2 className="h-4 w-4 text-neutral-500" />
                            ) : (
                              <BarChart3 className="h-4 w-4 text-neutral-500" />
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">{ds.name}</p>
                            <p className="text-[11px] text-neutral-400 dark:text-neutral-500">{ds.source_type.toUpperCase()}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-neutral-700 dark:text-neutral-300">
                        {ds.row_count?.toLocaleString() ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-sm text-neutral-700 dark:text-neutral-300 hidden sm:table-cell">
                        {(ds.schema as Record<string, unknown>)?.columns
                          ? ((ds.schema as Record<string, unknown>).columns as unknown[]).length
                          : "—"}
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        {ds.quality_score != null ? (
                          <span className={cn(
                            "text-sm font-medium",
                            ds.quality_score >= 90 ? "text-success-600 dark:text-success-400" :
                            ds.quality_score >= 70 ? "text-warning-600 dark:text-warning-400" :
                            "text-danger-600 dark:text-danger-400"
                          )}>
                            {ds.quality_score}%
                          </span>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-3">{statusBadge(ds.status)}</td>
                      <td className="px-4 py-3 text-xs text-neutral-400 dark:text-neutral-500 hidden lg:table-cell">
                        {new Date(ds.updated_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <Link href={`/datasets/${ds.id}`}>
                          <ArrowRight className="h-4 w-4 text-neutral-300 hover:text-neutral-500 dark:text-neutral-600" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="text-xs text-neutral-500 dark:text-neutral-400">Page {page} of {totalPages}</span>
              <Button variant="ghost" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          )}
        </>
      )}

      <UploadModal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} onUploaded={() => { setUploadOpen(false); loadDatasets(); }} />
    </PageContainer>
  );
}
