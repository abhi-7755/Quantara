"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { PageContainer, PageHeader } from "@/components/ui/page-container";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import type { Dataset, DatasetColumn } from "@/types/database";
import {
  ArrowLeft,
  Database,
  Table2,
  BarChart3,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  RefreshCw,
  Eye,
  Shield,
  Calendar,
  Hash,
  Rows3,
  Columns3,
} from "lucide-react";

export default function DatasetDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { currentCompany } = useAuth();
  const datasetId = params.datasetId as string;

  const [dataset, setDataset] = useState<(Dataset & { columns: DatasetColumn[] }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [previewData, setPreviewData] = useState<{ rows: Record<string, unknown>[]; columns: string[] } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const loadDataset = useCallback(async () => {
    if (!datasetId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/datasets/${datasetId}`);
      const data = await res.json();
      setDataset(data.dataset);
    } catch (err) {
      console.error("Failed to load dataset:", err);
    } finally {
      setLoading(false);
    }
  }, [datasetId]);

  useEffect(() => { loadDataset(); }, [loadDataset]);

  const loadPreview = useCallback(async () => {
    if (!datasetId || previewData) return;
    setPreviewLoading(true);
    try {
      const res = await fetch(`/api/datasets/${datasetId}/preview`);
      const data = await res.json();
      setPreviewData(data);
    } catch (err) {
      console.error("Failed to load preview:", err);
    } finally {
      setPreviewLoading(false);
    }
  }, [datasetId, previewData]);

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this dataset? This cannot be undone.")) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/datasets/${datasetId}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/datasets");
      }
    } catch (err) {
      console.error("Failed to delete:", err);
    } finally {
      setDeleting(false);
    }
  };

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await fetch(`/api/datasets/${datasetId}/retry`, { method: "POST" });
      loadDataset();
    } catch (err) {
      console.error("Failed to retry:", err);
    } finally {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <PageContainer>
        <div className="space-y-4">
          <div className="h-8 w-48 rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
          <div className="h-64 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
        </div>
      </PageContainer>
    );
  }

  if (!dataset) {
    return (
      <PageContainer>
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="Dataset not found"
          description="This dataset may have been deleted or you don't have access."
          action={<Link href="/datasets"><Button variant="outline" size="sm"><ArrowLeft className="h-3.5 w-3.5" /> Back to Datasets</Button></Link>}
        />
      </PageContainer>
    );
  }

  const columns = dataset.columns || [];

  return (
    <PageContainer>
      {/* Header */}
      <div className="mb-6">
        <Link href="/datasets" className="mb-3 inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-300">
          <ArrowLeft className="h-3 w-3" /> Back to Datasets
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">{dataset.name}</h1>
              {dataset.status === "ready" && <Badge variant="success">Ready</Badge>}
              {dataset.status === "error" && <Badge variant="danger">Failed</Badge>}
              {["processing", "uploading", "profiling"].includes(dataset.status) && <Badge variant="default">Processing</Badge>}
            </div>
            <div className="mt-1 flex items-center gap-3 text-xs text-neutral-400 dark:text-neutral-500">
              <span>{dataset.row_count?.toLocaleString() ?? "—"} rows</span>
              <span>·</span>
              <span>{columns.length} columns</span>
              <span>·</span>
              <span>{dataset.source_type.toUpperCase()}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {dataset.status === "error" && (
              <Button variant="outline" size="sm" onClick={handleRetry} loading={retrying} icon={<RefreshCw className="h-3.5 w-3.5" />}>
                Retry
              </Button>
            )}
            <Button variant="danger" size="sm" onClick={handleDelete} loading={deleting} icon={<Trash2 className="h-3.5 w-3.5" />}>
              Delete
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "schema", label: "Schema" },
          { id: "quality", label: "Quality" },
          { id: "preview", label: "Preview" },
          { id: "statistics", label: "Statistics" },
        ]}
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-5">
              <div className="flex items-center gap-3">
                <Rows3 className="h-5 w-5 text-neutral-400" />
                <div>
                  <p className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{dataset.row_count?.toLocaleString() ?? "—"}</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Total rows</p>
                </div>
              </div>
            </Card>
            <Card className="p-5">
              <div className="flex items-center gap-3">
                <Columns3 className="h-5 w-5 text-neutral-400" />
                <div>
                  <p className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{columns.length}</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Columns</p>
                </div>
              </div>
            </Card>
            <Card className="p-5">
              <div className="flex items-center gap-3">
                <Shield className="h-5 w-5 text-neutral-400" />
                <div>
                  <p className={cn("text-2xl font-semibold", (dataset.quality_score || 0) >= 90 ? "text-success-600" : (dataset.quality_score || 0) >= 70 ? "text-warning-600" : "text-danger-600")}>
                    {dataset.quality_score ?? "—"}%
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Quality score</p>
                </div>
              </div>
            </Card>
            <Card className="p-5">
              <div className="flex items-center gap-3">
                <Calendar className="h-5 w-5 text-neutral-400" />
                <div>
                  <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">{new Date(dataset.created_at).toLocaleDateString()}</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">Uploaded</p>
                </div>
              </div>
            </Card>
          </div>
        )}

        {activeTab === "schema" && (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-neutral-100 dark:border-neutral-800">
                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Column</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Type</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500 hidden sm:table-cell">Business Meaning</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Missing</th>
                    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500 hidden md:table-cell">Unique</th>
                  </tr>
                </thead>
                <tbody>
                  {columns.map((col) => {
                    const meta = col.metadata as Record<string, unknown> | null;
                    return (
                      <tr key={col.id} className="border-b border-neutral-50 dark:border-neutral-800">
                        <td className="px-4 py-2.5">
                          <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100">{col.column_name}</span>
                          {meta?.possible_sensitive === true && <Badge variant="warning" size="sm" className="ml-2">PII</Badge>}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-neutral-500 dark:text-neutral-400">{col.data_type}</td>
                        <td className="px-4 py-2.5 hidden sm:table-cell">
                          <Badge variant="neutral" size="sm">{col.semantic_type || "unknown"}</Badge>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={cn("text-xs font-medium", (col.null_count || 0) > 0 ? "text-warning-600" : "text-success-600")}>
                            {meta?.null_percentage != null ? `${meta.null_percentage}%` : "0%"}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-neutral-500 dark:text-neutral-400 hidden md:table-cell">
                          {col.unique_values_count?.toLocaleString() ?? "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {activeTab === "quality" && (
          <div className="space-y-4">
            <Card className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <Shield className="h-5 w-5 text-brand-500" />
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">Data Quality Score</h3>
              </div>
              <div className="flex items-center gap-6">
                <div className="text-center">
                  <p className={cn("text-4xl font-bold", (dataset.quality_score || 0) >= 90 ? "text-success-600" : (dataset.quality_score || 0) >= 70 ? "text-warning-600" : "text-danger-600")}>
                    {dataset.quality_score ?? "—"}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">out of 100</p>
                </div>
                <div className="flex-1">
                  <div className="h-3 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                    <div
                      className={cn("h-full rounded-full", (dataset.quality_score || 0) >= 90 ? "bg-success-500" : (dataset.quality_score || 0) >= 70 ? "bg-warning-500" : "bg-danger-500")}
                      style={{ width: `${dataset.quality_score || 0}%` }}
                    />
                  </div>
                </div>
              </div>
            </Card>

            {/* Column quality details */}
            <Card className="overflow-hidden">
              <div className="p-4 border-b border-neutral-100 dark:border-neutral-800">
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">Column Quality</h3>
              </div>
              <div className="divide-y divide-neutral-50 dark:divide-neutral-800">
                {columns.map((col) => {
                  const meta = col.metadata as Record<string, unknown> | null;
                  const nullPct = (meta?.null_percentage as number) || 0;
                  return (
                    <div key={col.id} className="flex items-center gap-4 px-4 py-3">
                      <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100 w-40 truncate">{col.column_name}</span>
                      <div className="flex-1">
                        <div className="h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                          <div
                            className={cn("h-full rounded-full", nullPct > 50 ? "bg-danger-500" : nullPct > 10 ? "bg-warning-500" : "bg-success-500")}
                            style={{ width: `${100 - nullPct}%` }}
                          />
                        </div>
                      </div>
                      <span className="text-xs text-neutral-500 w-16 text-right">{100 - nullPct}% complete</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        )}

        {activeTab === "preview" && (
          <Card className="overflow-hidden">
            {!previewData && !previewLoading && (
              <div className="p-8 text-center">
                <Button variant="outline" size="sm" onClick={loadPreview} icon={<Eye className="h-3.5 w-3.5" />}>
                  Load Preview
                </Button>
                <p className="mt-2 text-xs text-neutral-400 dark:text-neutral-500">
                  Preview shows up to 100 rows
                </p>
              </div>
            )}
            {previewLoading && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
              </div>
            )}
            {previewData && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-neutral-100 dark:border-neutral-800">
                      {previewData.columns.map((col) => (
                        <th key={col} className="px-3 py-2 text-left font-semibold text-neutral-500 dark:text-neutral-400 whitespace-nowrap">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewData.rows.map((row, i) => (
                      <tr key={i} className="border-b border-neutral-50 dark:border-neutral-800">
                        {previewData.columns.map((col) => (
                          <td key={col} className="px-3 py-2 text-neutral-700 dark:text-neutral-300 whitespace-nowrap max-w-[200px] truncate">
                            {row[col] != null ? String(row[col]) : "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="px-4 py-2 text-[11px] text-neutral-400 dark:text-neutral-500">
                  Showing {previewData.rows.length} rows
                </p>
              </div>
            )}
          </Card>
        )}

        {activeTab === "statistics" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {columns.filter((col) => col.semantic_type === "currency" || col.semantic_type === "number" || col.semantic_type === "quantity").map((col) => {
              const meta = col.metadata as Record<string, unknown> | null;
              const stats = meta?.statistics as Record<string, unknown> | null;
              return (
                <Card key={col.id} className="p-4">
                  <h4 className="mb-3 text-sm font-medium text-neutral-900 dark:text-neutral-100">{col.column_name}</h4>
                  <div className="space-y-1.5">
                    {stats?.min != null && (
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-400">Min</span>
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">{Number(stats.min).toLocaleString()}</span>
                      </div>
                    )}
                    {stats?.max != null && (
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-400">Max</span>
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">{Number(stats.max).toLocaleString()}</span>
                      </div>
                    )}
                    {stats?.mean != null && (
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-400">Mean</span>
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">{Number(stats.mean).toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                      </div>
                    )}
                    {stats?.median != null && (
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-400">Median</span>
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">{Number(stats.median).toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                      </div>
                    )}
                    {stats?.std != null && (
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-400">Std Dev</span>
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">{Number(stats.std).toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
