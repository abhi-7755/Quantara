"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { PageContainer, PageHeader } from "@/components/ui/page-container";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { UploadModal } from "@/components/datasets/upload-modal";
import type { Dataset, DatasetStatus } from "@/types/database";
import {
  Database,
  Plus,
  Table2,
  BarChart3,
  ShieldCheck,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  RefreshCw,
} from "lucide-react";

function statusBadge(status: DatasetStatus) {
  switch (status) {
    case "ready":
      return <Badge variant="success">Ready</Badge>;
    case "processing":
    case "uploading":
    case "uploaded":
    case "profiling":
      return <Badge variant="default">Processing</Badge>;
    case "error":
      return <Badge variant="danger">Failed</Badge>;
    case "warning":
      return <Badge variant="warning">Needs attention</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
}

function statusIcon(status: DatasetStatus) {
  switch (status) {
    case "ready":
      return <CheckCircle2 className="h-4 w-4 text-success-500" />;
    case "processing":
    case "uploading":
    case "profiling":
      return <Loader2 className="h-4 w-4 text-brand-500 animate-spin" />;
    case "error":
      return <AlertCircle className="h-4 w-4 text-danger-500" />;
    default:
      return <Clock className="h-4 w-4 text-neutral-400" />;
  }
}

export default function DataCenterPage() {
  const { currentCompany } = useAuth();
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const loadDatasets = useCallback(async () => {
    if (!currentCompany) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ companyId: currentCompany.id });
      if (searchQuery) params.set("search", searchQuery);
      const res = await fetch(`/api/datasets?${params}`);
      const data = await res.json();
      setDatasets(data.datasets || []);
    } catch (err) {
      console.error("Failed to load datasets:", err);
    } finally {
      setLoading(false);
    }
  }, [currentCompany, searchQuery]);

  useEffect(() => { loadDatasets(); }, [loadDatasets]);

  const readyCount = datasets.filter((d) => d.status === "ready").length;
  const processingCount = datasets.filter((d) =>
    ["processing", "uploading", "profiling"].includes(d.status)
  ).length;
  const errorCount = datasets.filter((d) => d.status === "error").length;

  return (
    <PageContainer>
      <PageHeader
        title="Data Center"
        subtitle="Connect and understand the data that powers your business."
        action={
          <Button
            variant="primary"
            size="md"
            onClick={() => setUploadOpen(true)}
            icon={<Plus className="h-4 w-4" />}
          >
            Add Data
          </Button>
        }
      />

      {/* Summary Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success-50 dark:bg-success-500/15">
              <CheckCircle2 className="h-5 w-5 text-success-500" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{readyCount}</p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Ready datasets</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 dark:bg-brand-500/15">
              <Loader2 className="h-5 w-5 text-brand-500" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{processingCount}</p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Processing</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger-50 dark:bg-danger-500/15">
              <AlertCircle className="h-5 w-5 text-danger-500" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{errorCount}</p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Failed</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Search */}
      <div className="mb-4">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search datasets..."
            className="w-full rounded-lg border border-neutral-200 bg-white py-2 pl-10 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-brand-300 focus:outline-none focus:ring-1 focus:ring-brand-200 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
          />
        </div>
      </div>

      {/* Dataset List */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
          ))}
        </div>
      ) : datasets.length === 0 ? (
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="No datasets yet"
          description="Upload your first business dataset to start analyzing with Quantara Intelligence."
          action={
            <Button variant="primary" size="md" onClick={() => setUploadOpen(true)} icon={<Plus className="h-4 w-4" />}>
              Add Dataset
            </Button>
          }
        />
      ) : (
        <div className="space-y-2">
          {datasets.map((ds) => (
            <Link key={ds.id} href={`/datasets/${ds.id}`}>
              <Card variant="interactive" className="p-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800">
                    {ds.source_type === "csv" ? (
                      <Table2 className="h-5 w-5 text-neutral-500" />
                    ) : (
                      <BarChart3 className="h-5 w-5 text-neutral-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                        {ds.name}
                      </p>
                      {statusBadge(ds.status)}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 text-xs text-neutral-400 dark:text-neutral-500">
                      {ds.row_count != null && <span>{ds.row_count.toLocaleString()} rows</span>}
                      {ds.quality_score != null && <span>· Quality: {ds.quality_score}%</span>}
                      <span>· {ds.source_type.toUpperCase()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {statusIcon(ds.status)}
                    <ArrowRight className="h-4 w-4 text-neutral-300 dark:text-neutral-600" />
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(ds) => { setUploadOpen(false); loadDatasets(); }}
      />
    </PageContainer>
  );
}
