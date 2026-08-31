"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { PageContainer, PageHeader } from "@/components/ui/page-container";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { Dataset, DatasetColumn } from "@/types/database";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Database,
  TrendingDown,
} from "lucide-react";

interface DatasetQuality {
  dataset: Dataset;
  columns: DatasetColumn[];
  issues: Array<{ type: string; column: string; message: string; detail: string }>;
}

export default function DataQualityPage() {
  const { currentCompany } = useAuth();
  const [qualityData, setQualityData] = useState<DatasetQuality[]>([]);
  const [loading, setLoading] = useState(true);

  const loadQuality = useCallback(async () => {
    if (!currentCompany) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/datasets?companyId=${currentCompany.id}&status=ready`);
      const data = await res.json();
      const datasets = data.datasets || [];

      // Load quality for each dataset
      const qualityResults = await Promise.all(
        datasets.map(async (ds: Dataset) => {
          try {
            const qRes = await fetch(`/api/datasets/${ds.id}/quality`);
            const qData = await qRes.json();
            return {
              dataset: ds,
              columns: qData.dataset?.columns || [],
              issues: qData.quality?.issues || [],
            };
          } catch {
            return { dataset: ds, columns: [], issues: [] };
          }
        })
      );

      setQualityData(qualityResults);
    } catch (err) {
      console.error("Failed to load quality data:", err);
    } finally {
      setLoading(false);
    }
  }, [currentCompany]);

  useEffect(() => { loadQuality(); }, [loadQuality]);

  const totalIssues = qualityData.reduce((sum, d) => sum + d.issues.length, 0);
  const criticalIssues = qualityData.reduce(
    (sum, d) => sum + d.issues.filter((i) => i.type === "critical").length, 0
  );
  const warningIssues = totalIssues - criticalIssues;
  const avgScore = qualityData.length > 0
    ? Math.round(qualityData.reduce((sum, d) => sum + (d.dataset.quality_score || 0), 0) / qualityData.length)
    : 0;

  return (
    <PageContainer>
      <PageHeader
        title="Data Quality"
        subtitle="Monitor the health and quality of your business data."
      />

      {/* Summary Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 dark:bg-brand-500/15">
              <ShieldCheck className="h-5 w-5 text-brand-500" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{avgScore}%</p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Overall Data Health</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success-50 dark:bg-success-500/15">
              <CheckCircle2 className="h-5 w-5 text-success-500" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
                {qualityData.filter((d) => (d.dataset.quality_score || 0) >= 80).length}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Healthy datasets</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger-50 dark:bg-danger-500/15">
              <AlertCircle className="h-5 w-5 text-danger-500" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{criticalIssues}</p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Critical issues</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning-50 dark:bg-warning-500/15">
              <AlertTriangle className="h-5 w-5 text-warning-500" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-neutral-900 dark:text-neutral-100">{warningIssues}</p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">Warnings</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Dataset Quality List */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-32 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
          ))}
        </div>
      ) : qualityData.length === 0 ? (
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="No datasets to analyze"
          description="Upload a dataset first to see its data quality report."
        />
      ) : (
        <div className="space-y-4">
          {qualityData.map((dq) => (
            <Card key={dq.dataset.id} className="p-5">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl",
                    (dq.dataset.quality_score || 0) >= 90 ? "bg-success-50 dark:bg-success-500/15" :
                    (dq.dataset.quality_score || 0) >= 70 ? "bg-warning-50 dark:bg-warning-500/15" :
                    "bg-danger-50 dark:bg-danger-500/15"
                  )}>
                    <ShieldCheck className={cn(
                      "h-5 w-5",
                      (dq.dataset.quality_score || 0) >= 90 ? "text-success-500" :
                      (dq.dataset.quality_score || 0) >= 70 ? "text-warning-500" :
                      "text-danger-500"
                    )} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{dq.dataset.name}</h3>
                      <Badge variant={
                        dq.issues.some((i) => i.type === "critical") ? "danger" :
                        dq.issues.length > 0 ? "warning" : "success"
                      } size="sm">
                        {dq.issues.length} issues
                      </Badge>
                    </div>
                    <p className="text-xs text-neutral-400 dark:text-neutral-500">
                      {dq.dataset.row_count?.toLocaleString()} rows · Quality: {dq.dataset.quality_score ?? "—"}%
                    </p>
                  </div>
                </div>
                <Link href={`/datasets/${dq.dataset.id}`}>
                  <Button variant="ghost" size="sm">
                    View <ArrowRight className="h-3 w-3" />
                  </Button>
                </Link>
              </div>

              {/* Issues */}
              {dq.issues.length > 0 ? (
                <div className="space-y-2">
                  {dq.issues.slice(0, 5).map((issue, i) => (
                    <div
                      key={i}
                      className={cn(
                        "flex items-start gap-3 rounded-lg px-3 py-2.5 border-l-[3px]",
                        issue.type === "critical"
                          ? "border-l-danger-500 bg-danger-50/50 dark:bg-danger-500/5"
                          : "border-l-warning-500 bg-warning-50/30 dark:bg-warning-500/5"
                      )}
                    >
                      {issue.type === "critical" ? (
                        <AlertCircle className="h-4 w-4 shrink-0 text-danger-500 mt-0.5" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 shrink-0 text-warning-500 mt-0.5" />
                      )}
                      <div>
                        <p className="text-sm text-neutral-900 dark:text-neutral-100">{issue.message}</p>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">{issue.detail}</p>
                      </div>
                    </div>
                  ))}
                  {dq.issues.length > 5 && (
                    <p className="text-xs text-neutral-400 dark:text-neutral-500">
                      +{dq.issues.length - 5} more issues
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-success-600 dark:text-success-400">
                  <CheckCircle2 className="h-4 w-4" />
                  <span className="text-xs font-medium">No issues detected</span>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
