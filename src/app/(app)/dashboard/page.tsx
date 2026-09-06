"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { PageContainer, PageHeader } from "@/components/ui/page-container";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs } from "@/components/ui/tabs";
import { Avatar } from "@/components/ui/avatar";
import { Sparkline } from "@/components/ui/sparkline";
import type { ContributionDimension, Investigation, BusinessSignal } from "@/lib/mock-data";
import {
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Search,
  ArrowRight,
  ExternalLink,
  Clock,
  CheckCircle2,
  Loader2,
  Database,
  Zap,
  AlertTriangle,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Activity,
  ArrowRightLeft,
  Mic,
  Sparkles,
  ChevronRight,
  BarChart3,
} from "lucide-react";

/* ═══════════════════════════════════════════════════════════════
   EXECUTIVE KPI STRIP
   ═══════════════════════════════════════════════════════════════ */

interface RealKPIMetric {
  id: string;
  label: string;
  value: string;
  numericValue: number;
  changePercent: number | null;
  changeDirection: "up" | "down" | "neutral";
  period: string;
  sparklineData: number[] | null;
  available: boolean;
}

function KPICard({ metric, index }: { metric: RealKPIMetric; index: number }) {
  const isDown = metric.changeDirection === "down";
  const isUp = metric.changeDirection === "up";
  const showSparkline = metric.sparklineData != null && metric.sparklineData.length > 0;
  const showChange = metric.changePercent != null && metric.available;

  return (
    <div
      className={cn(
        "group rounded-2xl border border-neutral-150 bg-white p-5 transition-all duration-200",
        "hover:shadow-md hover:border-neutral-200",
        "dark:border-neutral-800 dark:bg-neutral-900 dark:hover:shadow-dark-md dark:hover:border-neutral-700",
        "animate-slide-up"
      )}
      style={{ animationDelay: `${index * 60}ms`, animationFillMode: "backwards" }}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {metric.label}
        </span>
        {showSparkline && (
          <Sparkline
            data={metric.sparklineData ?? []}
            trend={metric.changeDirection}
            width={64}
            height={24}
          />
        )}
      </div>

      <div className="mb-2">
        <span className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
          {metric.value}
        </span>
      </div>

      {showChange && (
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-0.5 text-xs font-semibold",
              isDown && "text-danger-600 dark:text-danger-400",
              isUp && "text-success-600 dark:text-success-400",
              !isDown && !isUp && "text-neutral-500"
            )}
          >
            {isDown ? (
              <ArrowDownRight className="h-3 w-3" />
            ) : isUp ? (
              <ArrowUpRight className="h-3 w-3" />
            ) : (
              <Minus className="h-3 w-3" />
            )}
            {Math.abs(metric.changePercent ?? 0)}%
          </span>
          <span className="text-xs text-neutral-400 dark:text-neutral-500">
            vs previous month
          </span>
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-800">
        <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
          {metric.period}
        </span>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   AI EXECUTIVE BRIEF
   ═══════════════════════════════════════════════════════════════ */

interface RealExecutiveBrief {
  updatedAt: string;
  updatedAtLabel: string;
  summary: string;
  primarySignal: string;
  supportingFacts: string[];
}

function ExecutiveBrief() {
  const { currentCompany } = useAuth();
  const [brief, setBrief] = useState<RealExecutiveBrief | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const companyId = currentCompany?.id;
    if (!companyId) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/dashboard/brief?companyId=${companyId}`);
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || "Failed to load executive brief");
        }
        const data = await res.json();
        if (!cancelled && data.available) {
          setBrief(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load executive brief");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [currentCompany]);

  if (loading) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "300ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-950/50">
                <Sparkles className="h-4 w-4 text-brand-500" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  AI Executive Brief
                </h3>
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <div className="h-4 rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse w-3/4" />
            <div className="h-4 rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse w-full" />
            <div className="h-4 rounded bg-neutral-100 dark:bg-neutral-800 animate-pulse w-1/2" />
          </div>
        </div>
      </Card>
    );
  }

  if (error || !brief) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "300ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-950/50">
                <Sparkles className="h-4 w-4 text-brand-500" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  AI Executive Brief
                </h3>
              </div>
            </div>
          </div>
          <div className="rounded-lg border border-danger-200 bg-danger-50 p-4 dark:border-danger-800 dark:bg-danger-500/10">
            <p className="text-sm text-danger-700 dark:text-danger-300">
              {error || "No data available for executive brief."}
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="animate-slide-up" style={{ animationDelay: "300ms", animationFillMode: "backwards" } as React.CSSProperties}>
      <div className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-950/50">
              <Sparkles className="h-4 w-4 text-brand-500" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                AI Executive Brief
              </h3>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-neutral-400 dark:text-neutral-500">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success-400 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success-500" />
            </span>
            {brief.updatedAtLabel}
          </span>
        </div>

        {/* Summary quote */}
        <div className="relative mb-5 pl-4 border-l-2 border-brand-200 dark:border-brand-800">
          <p className="text-sm leading-relaxed text-neutral-700 dark:text-neutral-300 italic">
            &ldquo;{brief.summary}&rdquo;
          </p>
        </div>

        {/* Primary Signal */}
        <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800/50 p-4 mb-4">
          <div className="flex items-center gap-2 mb-2">
            <Zap className="h-3.5 w-3.5 text-warning-500" />
            <span className="text-xs font-semibold uppercase tracking-wider text-warning-600 dark:text-warning-500">
              Primary Signal
            </span>
          </div>
          <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
            {brief.primarySignal}
          </p>
        </div>

        {/* Supporting facts */}
        <div className="space-y-2 mb-5">
          {brief.supportingFacts.map((fact, i) => (
            <div key={i} className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-neutral-300 dark:bg-neutral-600" />
              <p className="text-sm text-neutral-600 dark:text-neutral-400">{fact}</p>
            </div>
          ))}
        </div>

        <Button variant="ghost" size="sm" icon={<ArrowRight className="h-3.5 w-3.5" />}>
          View investigation
        </Button>
      </div>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════════
   BUSINESS SIGNALS
   ═══════════════════════════════════════════════════════════════ */

function signalSeverityBadge(severity: BusinessSignal["severity"]) {
  switch (severity) {
    case "high":
      return <Badge variant="danger">High impact</Badge>;
    case "medium":
      return <Badge variant="warning">Medium impact</Badge>;
    case "positive":
      return <Badge variant="success">Positive</Badge>;
    default:
      return <Badge variant="neutral">Low impact</Badge>;
  }
}

function signalSeverityIndicator(severity: BusinessSignal["severity"]) {
  switch (severity) {
    case "high":
      return "border-l-danger-500 bg-danger-50/50 dark:border-l-danger-600 dark:bg-danger-500/5";
    case "medium":
      return "border-l-warning-500 bg-warning-50/30 dark:border-l-warning-600 dark:bg-warning-500/5";
    case "positive":
      return "border-l-success-500 bg-success-50/30 dark:border-l-success-600 dark:bg-success-500/5";
    default:
      return "border-l-neutral-300";
  }
}

function BusinessSignals() {
  const { currentCompany } = useAuth();
  const [signals, setSignals] = useState<BusinessSignal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const companyId = currentCompany?.id;
    if (!companyId) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/dashboard/signals?companyId=${companyId}`);
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || "Failed to load signals");
        }
        const result = await res.json();
        if (!cancelled) {
          setSignals(result.signals || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load signals");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [currentCompany]);

  if (loading) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "360ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <CardHeader
            title="Business Signals"
            subtitle="Emerging patterns detected across your data"
            action={
              <Button variant="ghost" size="sm">
                View all
              </Button>
            }
            className="mb-4"
          />
          <div className="space-y-2.5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
            ))}
          </div>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "360ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <CardHeader
            title="Business Signals"
            subtitle="Emerging patterns detected across your data"
            action={
              <Button variant="ghost" size="sm">
                View all
              </Button>
            }
            className="mb-4"
          />
          <div className="rounded-lg border border-danger-200 bg-danger-50 p-4 dark:border-danger-800 dark:bg-danger-500/10">
            <p className="text-sm text-danger-700 dark:text-danger-300">{error}</p>
          </div>
        </div>
      </Card>
    );
  }

  if (signals.length === 0) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "360ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <CardHeader
            title="Business Signals"
            subtitle="Emerging patterns detected across your data"
            action={
              <Button variant="ghost" size="sm">
                View all
              </Button>
            }
            className="mb-4"
          />
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Zap className="h-10 w-10 text-neutral-300 dark:text-neutral-600 mb-3" />
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">No significant signals detected</p>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">Upload a dataset with sufficient history to detect patterns.</p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="animate-slide-up" style={{ animationDelay: "360ms", animationFillMode: "backwards" } as React.CSSProperties}>
      <div className="p-6">
        <CardHeader
          title="Business Signals"
          subtitle="Emerging patterns detected across your data"
          action={
            <Button variant="ghost" size="sm">
              View all
            </Button>
          }
          className="mb-4"
        />

        <div className="space-y-2.5">
          {signals.map((signal) => (
            <div
              key={signal.id}
              className={cn(
                "group flex items-start gap-4 rounded-xl border-l-[3px] p-4 transition-all duration-150",
                "hover:shadow-sm",
                signalSeverityIndicator(signal.severity)
              )}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    {signal.category}
                  </span>
                  {signalSeverityBadge(signal.severity)}
                  <span className="ml-auto text-[11px] text-neutral-400 dark:text-neutral-500">
                    {signal.timestamp}
                  </span>
                </div>
                <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 mb-1">
                  {signal.title}
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  {signal.description}
                </p>
              </div>

              <Button
                variant="ghost"
                size="sm"
                className="shrink-0 mt-5 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                {signal.actionLabel}
                <ArrowRight className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════════
   REVENUE INTELLIGENCE
   ═══════════════════════════════════════════════════════════════ */

interface RealRevenueBucket {
  date: string;
  label: string;
  revenue: number;
  previousPeriod: number;
}

interface RealRevenueSummary {
  currentTrend: number;
  previousPeriod: string;
  peak: string;
}

function RevenueIntelligence() {
  const { currentCompany } = useAuth();
  const [period, setPeriod] = useState("30D");
  const [data, setData] = useState<RealRevenueBucket[]>([]);
  const [summary, setSummary] = useState<RealRevenueSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const companyId = currentCompany?.id;
    if (!companyId) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/dashboard/revenue?companyId=${companyId}&period=${period}`);
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || "Failed to load revenue data");
        }
        const result = await res.json();
        if (!cancelled) {
          if (result.available) {
            setData(result.data || []);
            setSummary(result.summary);
          } else {
            setData([]);
            setSummary(null);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load revenue data");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [currentCompany, period]);

  if (loading) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "420ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <CardHeader title="Revenue Intelligence" subtitle="Trend analysis with period comparison" />
          <div className="h-48 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "420ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <CardHeader title="Revenue Intelligence" subtitle="Trend analysis with period comparison" />
          <div className="rounded-lg border border-danger-200 bg-danger-50 p-4 dark:border-danger-800 dark:bg-danger-500/10">
            <p className="text-sm text-danger-700 dark:text-danger-300">{error}</p>
          </div>
        </div>
      </Card>
    );
  }

  if (data.length === 0 || !summary) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "420ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <CardHeader title="Revenue Intelligence" subtitle="Trend analysis with period comparison" />
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <TrendingDown className="h-10 w-10 text-neutral-300 dark:text-neutral-600 mb-3" />
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">No revenue data available</p>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">Upload a dataset with revenue and date columns to see trends.</p>
          </div>
        </div>
      </Card>
    );
  }

  const maxRevenue = Math.max(...data.map((d) => d.revenue));
  const maxPrev = data.some((d) => d.previousPeriod) ? Math.max(...data.map((d) => d.previousPeriod || 0)) : 0;
  const chartMax = Math.max(maxRevenue, maxPrev);

  const trendDirection = summary.currentTrend > 0 ? "up" : summary.currentTrend < 0 ? "down" : "neutral";
  const TrendIcon = trendDirection === "up" ? TrendingUp : trendDirection === "down" ? TrendingDown : Minus;

  return (
    <Card className="animate-slide-up" style={{ animationDelay: "420ms", animationFillMode: "backwards" } as React.CSSProperties}>
      <div className="p-6">
        <div className="flex items-center justify-between mb-5">
          <CardHeader
            title="Revenue Intelligence"
            subtitle="Trend analysis with period comparison"
          />
          <Tabs
            tabs={[
              { id: "7D", label: "7D" },
              { id: "30D", label: "30D" },
              { id: "90D", label: "90D" },
              { id: "12M", label: "12M" },
            ]}
            activeTab={period}
            onChange={setPeriod}
          />
        </div>

        {/* Chart */}
        <div className="mb-6">
          <div className="flex items-end gap-2 h-48">
            {data.map((d, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div className="flex items-end gap-1 w-full h-40">
                  {/* Previous period bar */}
                  {d.previousPeriod > 0 && (
                    <div
                      className="flex-1 rounded-t-sm bg-neutral-150 dark:bg-neutral-800 transition-all duration-500"
                      style={{
                        height: `${(d.previousPeriod / chartMax) * 100}%`,
                        animationDelay: `${i * 80}ms`,
                      }}
                    />
                  )}
                  {/* Current bar */}
                  <div
                    className="flex-1 rounded-t-sm bg-brand-500 dark:bg-brand-600 transition-all duration-500"
                    style={{
                      height: `${(d.revenue / chartMax) * 100}%`,
                      animationDelay: `${i * 80}ms`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-2">
            {data.map((d, i) => (
              <div key={i} className="flex-1 text-center">
                <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                  {d.date}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 mb-6">
          <div className="flex items-center gap-1.5">
            <div className="h-2.5 w-2.5 rounded-sm bg-brand-500" />
            <span className="text-xs text-neutral-500 dark:text-neutral-400">Current period</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-2.5 w-2.5 rounded-sm bg-neutral-200 dark:bg-neutral-700" />
            <span className="text-xs text-neutral-500 dark:text-neutral-400">Previous period</span>
          </div>
        </div>

        {/* Summary stats */}
        {summary && (
          <div className="grid grid-cols-3 gap-4 pt-5 border-t border-neutral-100 dark:border-neutral-800">
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Current trend
              </span>
              <div className="mt-1 flex items-center gap-1">
                <TrendIcon className="h-4 w-4 text-neutral-500" />
                <span className={cn(
                  "text-lg font-semibold",
                  trendDirection === "up" && "text-success-600 dark:text-success-400",
                  trendDirection === "down" && "text-danger-600 dark:text-danger-400",
                  trendDirection === "neutral" && "text-neutral-600 dark:text-neutral-400"
                )}>
                  {Math.abs(summary.currentTrend)}%
                </span>
              </div>
            </div>
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Previous period
              </span>
              <div className="mt-1">
                <span className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                  {summary.previousPeriod}
                </span>
              </div>
            </div>
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Peak
              </span>
              <div className="mt-1">
                <span className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                  {summary.peak}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CONTRIBUTION ANALYSIS
   ═══════════════════════════════════════════════════════════════ */

interface RealContributionItem {
  id: string;
  name: string;
  impact: number;
  impactFormatted: string;
  revenue?: number;
  percentOfTotal?: number;
}

function ContributionAnalysis() {
  const { currentCompany } = useAuth();
  const [dimension, setDimension] = useState<ContributionDimension>("product");
  const [items, setItems] = useState<RealContributionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const companyId = currentCompany?.id;
    if (!companyId) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/dashboard/contributions?companyId=${companyId}&dimension=${dimension}`);
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || "Failed to load contributions");
        }
        const result = await res.json();
        if (!cancelled) {
          if (result.available) {
            setItems(result.items || []);
          } else {
            setItems([]);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load contributions");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [currentCompany, dimension]);

  if (loading) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "480ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                What is moving the business?
              </h3>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Revenue impact by {dimension}
              </p>
            </div>
            <Tabs
              tabs={[
                { id: "product", label: "Product" },
                { id: "region", label: "Region" },
                { id: "channel", label: "Channel" },
              ]}
              activeTab={dimension}
              onChange={(v) => setDimension(v as ContributionDimension)}
            />
          </div>
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 rounded-lg bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
            ))}
          </div>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "480ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                What is moving the business?
              </h3>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Revenue impact by {dimension}
              </p>
            </div>
            <Tabs
              tabs={[
                { id: "product", label: "Product" },
                { id: "region", label: "Region" },
                { id: "channel", label: "Channel" },
              ]}
              activeTab={dimension}
              onChange={(v) => setDimension(v as ContributionDimension)}
            />
          </div>
          <div className="rounded-lg border border-danger-200 bg-danger-50 p-4 dark:border-danger-800 dark:bg-danger-500/10">
            <p className="text-sm text-danger-700 dark:text-danger-300">{error}</p>
          </div>
        </div>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "480ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                What is moving the business?
              </h3>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Revenue impact by {dimension}
              </p>
            </div>
            <Tabs
              tabs={[
                { id: "product", label: "Product" },
                { id: "region", label: "Region" },
                { id: "channel", label: "Channel" },
              ]}
              activeTab={dimension}
              onChange={(v) => setDimension(v as ContributionDimension)}
            />
          </div>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <BarChart3 className="h-10 w-10 text-neutral-300 dark:text-neutral-600 mb-3" />
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">No {dimension} data available</p>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">Upload a dataset with a {dimension} column to see contribution analysis.</p>
          </div>
        </div>
      </Card>
    );
  }

  const maxImpact = Math.max(...items.map((d) => Math.abs(d.impact)));

  return (
    <Card className="animate-slide-up" style={{ animationDelay: "480ms", animationFillMode: "backwards" } as React.CSSProperties}>
      <div className="p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              What is moving the business?
            </h3>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              Revenue impact by {dimension}
            </p>
          </div>
          <Tabs
            tabs={[
              { id: "product", label: "Product" },
              { id: "region", label: "Region" },
              { id: "channel", label: "Channel" },
            ]}
            activeTab={dimension}
            onChange={(v) => setDimension(v as ContributionDimension)}
          />
        </div>

        <div className="space-y-3">
          {items.map((item) => {
            const isPositive = item.impact > 0;
            const barWidth = (Math.abs(item.impact) / maxImpact) * 100;

            return (
              <div key={item.id} className="group">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                    {item.name}
                  </span>
                  <span
                    className={cn(
                      "text-sm font-semibold tabular-nums",
                      isPositive
                        ? "text-success-600 dark:text-success-400"
                        : "text-danger-600 dark:text-danger-400"
                    )}
                  >
                    {item.impactFormatted}
                  </span>
                </div>
                <div className="relative h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                  <div
                    className={cn(
                      "absolute inset-y-0 rounded-full transition-all duration-700 ease-out",
                      isPositive
                        ? "bg-success-500 dark:bg-success-600"
                        : "bg-danger-500 dark:bg-danger-600"
                    )}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════════
   AI COPILOT ENTRY
   ═══════════════════════════════════════════════════════════════ */

function CopilotEntry() {
  const router = useRouter();
  const { userId, currentCompany } = useAuth();

  const suggestions = [
    "Why did revenue fall last month?",
    "Which products are driving growth?",
    "What changed in the West region?",
    "Forecast next month's revenue.",
    "What should I investigate today?",
  ];

  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % suggestions.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [suggestions.length]);

  const handleSubmit = async (question?: string) => {
    const q = question || inputValue.trim();
    if (!q || !currentCompany || !userId || submitting) return;

    setSubmitting(true);
    try {
      const { createConversation } = await import("@/services/conversations");
      const conv = await createConversation(currentCompany.id, userId);
      if (conv) {
        router.push(`/copilot/${conv.id}?q=${encodeURIComponent(q)}`);
      }
    } catch (err) {
      console.error("Failed to create conversation:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <Card
      variant="elevated"
      className="animate-slide-up"
      style={{ animationDelay: "240ms", animationFillMode: "backwards" } as React.CSSProperties}
    >
      <div className="p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Ask Quantara
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Natural-language business intelligence
            </p>
          </div>
        </div>

        {/* Input */}
        <div className="relative">
          <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-3 transition-all duration-200 focus-within:border-brand-300 focus-within:ring-2 focus-within:ring-brand-100 dark:border-neutral-700 dark:bg-neutral-900 dark:focus-within:border-brand-600 dark:focus-within:ring-brand-900/50">
            <Search className="h-4 w-4 shrink-0 text-neutral-400" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={suggestions[placeholderIndex]}
              disabled={submitting}
              className="flex-1 bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-100 dark:placeholder:text-neutral-500"
            />
            <button className="shrink-0 rounded-lg p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-600 dark:hover:bg-neutral-800 dark:hover:text-neutral-300">
              <Mic className="h-4 w-4" />
            </button>
            <button
              onClick={() => handleSubmit()}
              disabled={!inputValue.trim() || submitting}
              className="shrink-0 rounded-lg bg-brand-600 p-1.5 text-white transition-colors hover:bg-brand-700 active:bg-brand-800 disabled:opacity-50"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <div className="flex items-center gap-1">
              <kbd className="rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[10px] font-medium text-neutral-400 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-500">
                ⌘
              </kbd>
              <kbd className="rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[10px] font-medium text-neutral-400 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-500">
                K
              </kbd>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════════
   RECENT INVESTIGATIONS
   ═══════════════════════════════════════════════════════════════ */

function RecentInvestigations() {
  const { currentCompany } = useAuth();
  const [investigations, setInvestigations] = useState<Investigation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const statusIcon = (status: Investigation["status"]) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="h-3.5 w-3.5 text-success-500" />;
      case "in-progress":
        return <Loader2 className="h-3.5 w-3.5 text-brand-500 animate-spin" />;
      case "scheduled":
        return <Clock className="h-3.5 w-3.5 text-neutral-400" />;
    }
  };

  const statusLabel = (status: Investigation["status"]) => {
    switch (status) {
      case "completed":
        return "Completed";
      case "in-progress":
        return "In progress";
      case "scheduled":
        return "Scheduled";
    }
  };

  useEffect(() => {
    const companyId = currentCompany?.id;
    if (!companyId) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/dashboard/investigations?companyId=${companyId}`);
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || "Failed to load investigations");
        }
        const result = await res.json();
        if (!cancelled) {
          setInvestigations(result.investigations || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load investigations");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [currentCompany]);

  if (loading) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "540ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <CardHeader
            title="Recent Investigations"
            subtitle="Your latest business queries"
            action={
              <Button variant="ghost" size="sm">
                View all
              </Button>
            }
            className="mb-4"
          />
          <div className="space-y-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
            ))}
          </div>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "540ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <CardHeader
            title="Recent Investigations"
            subtitle="Your latest business queries"
            action={
              <Button variant="ghost" size="sm">
                View all
              </Button>
            }
            className="mb-4"
          />
          <div className="rounded-lg border border-danger-200 bg-danger-50 p-4 dark:border-danger-800 dark:bg-danger-500/10">
            <p className="text-sm text-danger-700 dark:text-danger-300">{error}</p>
          </div>
        </div>
      </Card>
    );
  }

  if (investigations.length === 0) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "540ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <CardHeader
            title="Recent Investigations"
            subtitle="Your latest business queries"
            action={
              <Button variant="ghost" size="sm">
                View all
              </Button>
            }
            className="mb-4"
          />
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Search className="h-10 w-10 text-neutral-300 dark:text-neutral-600 mb-3" />
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">No investigations yet</p>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">Start a conversation in Copilot to see your investigation history.</p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="animate-slide-up" style={{ animationDelay: "540ms", animationFillMode: "backwards" } as React.CSSProperties}>
      <div className="p-6">
        <CardHeader
          title="Recent Investigations"
          subtitle="Your latest business queries"
          action={
            <Button variant="ghost" size="sm">
              View all
            </Button>
          }
          className="mb-4"
        />

        <div className="space-y-1">
          {investigations.map((inv) => (
            <a
              key={inv.id}
              href={inv.href}
              className="group flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800/50"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 dark:bg-neutral-800">
                <Activity className="h-4 w-4 text-neutral-500 dark:text-neutral-400" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100 truncate">
                    {inv.question}
                  </p>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                    {inv.dateLabel}
                  </span>
                  <span className="text-neutral-300 dark:text-neutral-600">·</span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                    {statusIcon(inv.status)}
                    {statusLabel(inv.status)}
                  </span>
                </div>
              </div>

              <p className="hidden lg:block max-w-[200px] text-xs text-neutral-500 dark:text-neutral-400 truncate">
                {inv.insightPreview}
              </p>

              <ChevronRight className="h-4 w-4 shrink-0 text-neutral-300 dark:text-neutral-600 opacity-0 group-hover:opacity-100 transition-opacity" />
            </a>
          ))}
        </div>
      </div>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════════
   DATA HEALTH
   ═══════════════════════════════════════════════════════════════ */

interface RealDatasetHealth {
  id: string;
  name: string;
  status: 'healthy' | 'warning' | 'critical';
  statusLabel: string;
  rowCount: number;
  qualityScore: number;
  lastSyncedLabel: string;
}

interface ApiDataset {
  id: string;
  name: string;
  status: string;
  row_count: number | null;
  quality_score: number | null;
  last_synced_at: string | null;
}

interface QualityResponse {
  overall_score: number;
  completeness: number;
}

function DataHealthCard({ dataset }: { dataset: RealDatasetHealth }) {
  const statusColor = (status: RealDatasetHealth['status']) => {
    switch (status) {
      case 'healthy':
        return 'bg-success-500';
      case 'warning':
        return 'bg-warning-500';
      case 'critical':
        return 'bg-danger-500';
    }
  };

  const scoreColor = (score: number) => {
    if (score >= 90) return 'text-success-600 dark:text-success-400';
    if (score >= 75) return 'text-warning-600 dark:text-warning-400';
    return 'text-danger-600 dark:text-danger-400';
  };

  return (
    <div className="rounded-xl border border-neutral-150 bg-neutral-50/50 p-4 dark:border-neutral-800 dark:bg-neutral-800/30">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-neutral-400" />
          <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
            {dataset.name}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={cn("h-2 w-2 rounded-full", statusColor(dataset.status))} />
          <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            {dataset.statusLabel}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Rows
          </span>
          <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {(dataset.rowCount ?? 0).toLocaleString()}
          </p>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Quality
          </span>
          <p className={cn("text-sm font-semibold", scoreColor(dataset.qualityScore))}>
            {dataset.qualityScore != null ? `${Math.round(dataset.qualityScore)}%` : '—'}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-neutral-800">
        <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
          Last synced: {dataset.lastSyncedLabel || '—'}
        </span>
        <button className="text-[11px] text-brand-600 dark:text-brand-400 font-medium hover:underline">
          Refresh
        </button>
      </div>
    </div>
  );
}

function DataHealth() {
  const { currentCompany } = useAuth();
  const [items, setItems] = useState<RealDatasetHealth[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const companyId = currentCompany?.id;
    if (!companyId) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/datasets?companyId=${companyId}`);
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || 'Failed to load datasets');
        }
        const data = await res.json();
        const datasetsList = data.datasets || [];

        if (datasetsList.length === 0) {
          if (!cancelled) {
            setItems([]);
            setLoading(false);
          }
          return;
        }

        const qualityResults = await Promise.all(
          datasetsList.map(async (ds: ApiDataset) => {
            try {
              const qRes = await fetch(`/api/datasets/${ds.id}/quality`);
              if (!qRes.ok) return { dataset: ds, quality: null };
              const qData = await qRes.json();
              return { dataset: ds, quality: (qData.quality || null) as QualityResponse | null };
            } catch {
              return { dataset: ds, quality: null };
            }
          })
        );

        if (cancelled) return;

        const mapped: RealDatasetHealth[] = qualityResults
          .filter((result): result is { dataset: ApiDataset; quality: QualityResponse | null } => result !== null)
          .map(({ dataset, quality }) => {
            let status: RealDatasetHealth['status'] = 'warning';
            let statusLabel = 'Processing';

            if (dataset.status === 'error') {
              status = 'critical';
              statusLabel = 'Critical';
            } else if (dataset.status === 'processing' || dataset.status === 'uploading') {
              status = 'warning';
              statusLabel = 'Processing';
            } else if (dataset.status === 'archived') {
              status = 'healthy';
              statusLabel = 'Archived';
            } else if (quality && typeof quality.overall_score === 'number') {
              const score = quality.overall_score;
              if (score >= 90) {
                status = 'healthy';
                statusLabel = 'Healthy';
              } else if (score >= 75) {
                status = 'warning';
                statusLabel = 'Needs attention';
              } else {
                status = 'critical';
                statusLabel = 'Critical';
              }
            } else if (dataset.status === 'ready') {
              status = 'healthy';
              statusLabel = 'Healthy';
            }

            let lastSyncedLabel = '—';
            if (dataset.last_synced_at) {
              const date = new Date(dataset.last_synced_at);
              const now = new Date();
              const isToday = date.toDateString() === now.toDateString();
              const yesterday = new Date(now);
              yesterday.setDate(yesterday.getDate() - 1);
              const isYesterday = date.toDateString() === yesterday.toDateString();

              const hours = date.getHours().toString().padStart(2, '0');
              const minutes = date.getMinutes().toString().padStart(2, '0');

              if (isToday) {
                lastSyncedLabel = `Today, ${hours}:${minutes}`;
              } else if (isYesterday) {
                lastSyncedLabel = `Yesterday, ${hours}:${minutes}`;
              } else {
                const month = date.toLocaleString('en-US', { month: 'short' });
                const day = date.getDate();
                lastSyncedLabel = `${month} ${day}, ${hours}:${minutes}`;
              }
            }

            return {
              id: dataset.id,
              name: dataset.name,
              status,
              statusLabel,
              rowCount: dataset.row_count ?? 0,
              qualityScore: Math.round(quality?.overall_score ?? dataset.quality_score ?? 0),
              lastSyncedLabel,
            };
          });

        setItems(mapped);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load data health');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [currentCompany]);

  if (loading) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "600ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <CardHeader
            title="Data Health"
            subtitle="Dataset quality overview"
            action={
              <Button variant="ghost" size="sm">
                Manage
              </Button>
            }
            className="mb-4"
          />
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-32 rounded-xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
            ))}
          </div>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "600ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <CardHeader
            title="Data Health"
            subtitle="Dataset quality overview"
            action={
              <Button variant="ghost" size="sm">
                Manage
              </Button>
            }
            className="mb-4"
          />
          <div className="rounded-lg border border-danger-200 bg-danger-50 p-4 dark:border-danger-800 dark:bg-danger-500/10">
            <p className="text-sm text-danger-700 dark:text-danger-300">{error}</p>
          </div>
        </div>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "600ms", animationFillMode: "backwards" } as React.CSSProperties}>
        <div className="p-6">
          <CardHeader
            title="Data Health"
            subtitle="Dataset quality overview"
            action={
              <Button variant="ghost" size="sm">
                Manage
              </Button>
            }
            className="mb-4"
          />
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Database className="h-10 w-10 text-neutral-300 dark:text-neutral-600 mb-3" />
            <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400">No datasets to analyze</p>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">Upload a dataset to see its data health report.</p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="animate-slide-up" style={{ animationDelay: "600ms", animationFillMode: "backwards" } as React.CSSProperties}>
      <div className="p-6">
        <CardHeader
          title="Data Health"
          subtitle="Dataset quality overview"
          action={
            <Button variant="ghost" size="sm">
              Manage
            </Button>
          }
          className="mb-4"
        />
        <div className="space-y-3">
          {items.map((dataset) => (
            <DataHealthCard key={dataset.id} dataset={dataset} />
          ))}
        </div>
      </div>
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN DASHBOARD
   ═══════════════════════════════════════════════════════════════ */

export default function CommandCenter() {
  const { currentCompany } = useAuth();
  const [kpis, setKpis] = useState<RealKPIMetric[]>([]);
  const [kpisLoading, setKpisLoading] = useState(true);
  const [kpisError, setKpisError] = useState<string | null>(null);

  useEffect(() => {
    const companyId = currentCompany?.id;
    if (!companyId) return;

    let cancelled = false;

    async function load() {
      setKpisLoading(true);
      setKpisError(null);
      try {
        const res = await fetch(`/api/dashboard/kpi?companyId=${companyId}`);
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || "Failed to load KPIs");
        }
        const data = await res.json();
        if (!cancelled) {
          setKpis(data.kpis || []);
        }
      } catch (err) {
        if (!cancelled) {
          setKpisError(err instanceof Error ? err.message : "Failed to load KPIs");
        }
      } finally {
        if (!cancelled) {
          setKpisLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [currentCompany]);

  return (
    <PageContainer>
      <PageHeader
        title="Command Center"
        subtitle="A real-time view of your business performance and emerging signals."
      />

      {/* AI Copilot Entry - Prominent */}
      <CopilotEntry />

      {/* Executive KPI Strip */}
      <section className="mt-6">
        {kpisLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-32 rounded-2xl bg-neutral-100 dark:bg-neutral-800 animate-pulse" />
            ))}
          </div>
        ) : kpisError ? (
          <div className="rounded-lg border border-danger-200 bg-danger-50 p-4 dark:border-danger-800 dark:bg-danger-500/10">
            <p className="text-sm text-danger-700 dark:text-danger-300">{kpisError}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map((metric, i) => (
              <KPICard key={metric.id} metric={metric} index={i} />
            ))}
          </div>
        )}
      </section>

      {/* Executive Brief + Signals */}
      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <ExecutiveBrief />
        </div>
        <div className="lg:col-span-2">
          <BusinessSignals />
        </div>
      </section>

      {/* Revenue Intelligence */}
      <section className="mt-6">
        <RevenueIntelligence />
      </section>

      {/* Contribution Analysis */}
      <section className="mt-6">
        <ContributionAnalysis />
      </section>

      {/* Recent Investigations + Data Health */}
      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <RecentInvestigations />
        <DataHealth />
      </section>
    </PageContainer>
  );
}
