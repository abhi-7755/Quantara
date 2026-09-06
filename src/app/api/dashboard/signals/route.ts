/**
 * Dashboard Business Signals API
 *
 * Returns evidence-based business signals derived from real analytics.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface ColumnMetadata {
  column_name: string;
  semantic_type: string | null;
  metadata: Record<string, unknown> | null;
}

interface BusinessSignal {
  id: string;
  category: string;
  severity: "high" | "medium" | "positive" | "low";
  title: string;
  description: string;
  impact: string;
  timestamp: string;
  actionLabel: string;
  actionHref: string;
  evidence: {
    metric?: string;
    value?: number;
    previousValue?: number;
    percentageChange?: number;
    dimension?: string;
    sourceDataset?: string;
  };
}

function findColumn(columns: ColumnMetadata[] | null, role?: string, semanticType?: string, namePatterns?: string[]): ColumnMetadata | null {
  if (!columns || columns.length === 0) return null;

  const byRole = role ? columns.find(c => (c.metadata?.business_role as string | undefined) === role) : undefined;
  if (byRole) return byRole;

  const bySemantic = semanticType ? columns.find(c => c.semantic_type === semanticType) : undefined;
  if (bySemantic) return bySemantic;

  if (namePatterns) {
    const byName = columns.find(c => {
      const name = c.column_name.toLowerCase();
      return namePatterns.some(p => name.includes(p));
    });
    if (byName) return byName;
  }

  return null;
}

function formatCurrency(value: number): string {
  if (value >= 10000000) {
    return `₹${(value / 10000000).toFixed(2)} Cr`;
  } else if (value >= 100000) {
    return `₹${(value / 100000).toFixed(2)} L`;
  } else if (value >= 1000) {
    return `₹${(value / 1000).toFixed(1)}K`;
  }
  return `₹${value.toLocaleString("en-IN")}`;
}

async function callCompare(
  url: string | undefined,
  secret: string,
  datasetId: string,
  companyId: string,
  column: string,
  dateColumn: string,
  currentStart: string,
  currentEnd: string,
  previousStart: string,
  previousEnd: string
): Promise<{ success: boolean; percentageChange: number; currentValue: number; previousValue: number } | null> {
  if (!url) return null;

  try {
    const response = await fetch(`${url}/analytics/compare`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({
        dataset_id: datasetId,
        company_id: companyId,
        column,
        aggregation: "sum",
        date_column: dateColumn,
        current_start: currentStart,
        current_end: currentEnd,
        previous_start: previousStart,
        previous_end: previousEnd,
      }),
    });

    if (!response.ok) return null;
    const result = await response.json();
    if (!result.success) return null;
    return {
      success: true,
      percentageChange: result.percentage_change ?? 0,
      currentValue: result.current_period?.value ?? 0,
      previousValue: result.previous_period?.value ?? 0,
    };
  } catch {
    return null;
  }
}

async function callAnomalies(
  url: string | undefined,
  secret: string,
  datasetId: string,
  companyId: string,
  column: string
): Promise<{ success: boolean; anomalyCount: number; totalObservations: number; anomalies: Array<{ value: number; z_score: number; date?: string }> } | null> {
  if (!url) return null;

  try {
    const response = await fetch(`${url}/analytics/detect_anomalies`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({
        dataset_id: datasetId,
        company_id: companyId,
        column,
        threshold: 2.0,
      }),
    });

    if (!response.ok) return null;
    const result = await response.json();
    if (!result.success) return null;
    return {
      success: true,
      anomalyCount: result.anomaly_count ?? 0,
      totalObservations: result.total_observations ?? 0,
      anomalies: result.anomalies ?? [],
    };
  } catch {
    return null;
  }
}

async function callDimension(
  url: string | undefined,
  secret: string,
  datasetId: string,
  companyId: string,
  metricColumn: string,
  dimensionColumn: string
): Promise<{ success: boolean; dimensions: Array<{ dimension: string; value: number; percentage: number }>; total: number } | null> {
  if (!url) return null;

  try {
    const response = await fetch(`${url}/analytics/dimension`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({
        dataset_id: datasetId,
        company_id: companyId,
        metric_column: metricColumn,
        dimension_column: dimensionColumn,
        aggregation: "sum",
      }),
    });

    if (!response.ok) return null;
    const result = await response.json();
    if (!result.success) return null;
    return {
      success: true,
      dimensions: result.dimensions || [],
      total: result.total || 0,
    };
  } catch {
    return null;
  }
}

function getRelativeTimestamp(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get("companyId");
    let datasetId = searchParams.get("datasetId");

    if (!companyId) {
      return NextResponse.json({ error: "Company ID required." }, { status: 400 });
    }

    // Verify membership
    const { data: membership } = await supabase
      .from("company_members")
      .select("id")
      .eq("company_id", companyId)
      .eq("user_id", user.id)
      .single();

    if (!membership) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    // Select dataset
    if (!datasetId) {
      const { data: datasets } = await supabase
        .from("datasets")
        .select("id, status")
        .eq("company_id", companyId)
        .order("last_synced_at", { ascending: false })
        .limit(1);

      if (!datasets || datasets.length === 0) {
        return NextResponse.json({ signals: [], available: false });
      }

      datasetId = datasets[0].id;
    } else {
      const { data: dataset } = await supabase
        .from("datasets")
        .select("company_id, name")
        .eq("id", datasetId)
        .single();

      if (!dataset || dataset.company_id !== companyId) {
        return NextResponse.json({ error: "Dataset not found or access denied." }, { status: 404 });
      }
    }

    // Get columns
    const { data: columns } = await supabase
      .from("dataset_columns")
      .select("column_name, semantic_type, metadata")
      .eq("dataset_id", datasetId)
      .order("column_name");

    const analyticsUrl = process.env.ANALYTICS_SERVICE_URL;
    const analyticsSecret = process.env.ANALYTICS_SERVICE_SECRET || "";

    const revenueColumn = findColumn(columns, "revenue", "currency", ["revenue", "sales", "income", "total"]);
    const dateColumn = findColumn(columns, "date", "date", ["date", "order_date", "transaction_date", "created_date", "timestamp"]);

    const signals: BusinessSignal[] = [];
    const now = new Date();

    // Signal 1: Revenue trend comparison (last 14 days vs previous 14 days)
    if (revenueColumn && dateColumn) {
      const currentEnd = now.toISOString().split("T")[0];
      const currentStartDate = new Date(now);
      currentStartDate.setDate(currentStartDate.getDate() - 14);
      const currentStart = currentStartDate.toISOString().split("T")[0];

      const previousEndDate = new Date(currentStartDate);
      previousEndDate.setDate(previousEndDate.getDate() - 1);
      const previousEnd = previousEndDate.toISOString().split("T")[0];

      const previousStartDate = new Date(previousEndDate);
      previousStartDate.setDate(previousStartDate.getDate() - 13);
      const previousStart = previousStartDate.toISOString().split("T")[0];

      const comparison = await callCompare(
        analyticsUrl,
        analyticsSecret,
        datasetId!,
        companyId,
        revenueColumn.column_name,
        dateColumn.column_name,
        currentStart,
        currentEnd,
        previousStart,
        previousEnd
      );

      if (comparison && comparison.success && Math.abs(comparison.percentageChange) >= 10) {
        const isPositive = comparison.percentageChange > 0;
        const changeValue = Math.abs(comparison.percentageChange);
        const direction = isPositive ? "increased" : "decreased";

        if (isPositive) {
          signals.push({
            id: `signal-revenue-growth-${Date.now()}`,
            category: "Growth Opportunity",
            severity: changeValue >= 20 ? "high" : "medium",
            title: `Revenue ${direction} ${changeValue}% in the last 14 days`,
            description: `Revenue ${direction} from ${formatCurrency(comparison.previousValue)} to ${formatCurrency(comparison.currentValue)} compared to the previous 14-day period.`,
            impact: isPositive ? "Positive" : "High impact",
            timestamp: getRelativeTimestamp(now),
            actionLabel: "Explore",
            actionHref: "/insights",
            evidence: {
              metric: `SUM(${revenueColumn.column_name})`,
              value: comparison.currentValue,
              previousValue: comparison.previousValue,
              percentageChange: comparison.percentageChange,
              sourceDataset: "most recent dataset",
            },
          });
        } else {
          signals.push({
            id: `signal-revenue-pressure-${Date.now()}`,
            category: "Revenue Pressure",
            severity: changeValue >= 20 ? "high" : "medium",
            title: `Revenue ${direction} ${changeValue}% in the last 14 days`,
            description: `Revenue ${direction} from ${formatCurrency(comparison.previousValue)} to ${formatCurrency(comparison.currentValue)} compared to the previous 14-day period.`,
            impact: "High impact",
            timestamp: getRelativeTimestamp(now),
            actionLabel: "Investigate",
            actionHref: "/insights",
            evidence: {
              metric: `SUM(${revenueColumn.column_name})`,
              value: comparison.currentValue,
              previousValue: comparison.previousValue,
              percentageChange: comparison.percentageChange,
              sourceDataset: "most recent dataset",
            },
          });
        }
      }
    }

    // Signal 2: Anomaly detection
    if (revenueColumn) {
      const anomalies = await callAnomalies(
        analyticsUrl,
        analyticsSecret,
        datasetId!,
        companyId,
        revenueColumn.column_name
      );

      if (anomalies && anomalies.success && anomalies.anomalyCount > 0) {
        const topAnomaly = anomalies.anomalies[0];
        const severity = anomalies.anomalyCount >= 3 ? "high" : "medium";

        signals.push({
          id: `signal-anomaly-${Date.now()}`,
          category: "Anomaly",
          severity,
          title: `Unusual ${revenueColumn.column_name} values detected`,
          description: `${anomalies.anomalyCount} anomaly${anomalies.anomalyCount > 1 ? "ies" : ""} detected across ${anomalies.totalObservations} observations using z-score analysis. Top anomaly value: ${formatCurrency(topAnomaly.value)} (z-score: ${topAnomaly.z_score}).`,
          impact: "Medium impact",
          timestamp: getRelativeTimestamp(now),
          actionLabel: "Investigate",
          actionHref: "/insights",
          evidence: {
            metric: `Z-SCORE(${revenueColumn.column_name})`,
            value: topAnomaly.value,
            percentageChange: topAnomaly.z_score,
            sourceDataset: "most recent dataset",
          },
        });
      }
    }

    // Signal 3: Top dimension mover (product, region, or channel)
    const dimensionConfigs = [
      { type: "product", role: "product", semanticType: "category", patterns: ["product", "product_name", "sku", "item", "item_name"] },
      { type: "region", role: "region", semanticType: "location", patterns: ["region", "territory", "geography", "state", "area"] },
      { type: "channel", role: "channel", semanticType: "category", patterns: ["channel", "sales_channel", "source", "order_channel"] },
    ];

    for (const config of dimensionConfigs) {
      const dimensionColumn = findColumn(columns, config.role, config.semanticType, config.patterns);
      if (!dimensionColumn || !revenueColumn) continue;

      const dimensionResult = await callDimension(
        analyticsUrl,
        analyticsSecret,
        datasetId!,
        companyId,
        revenueColumn.column_name,
        dimensionColumn.column_name
      );

      if (dimensionResult && dimensionResult.success && dimensionResult.dimensions.length >= 2) {
        const top = dimensionResult.dimensions[0];
        const second = dimensionResult.dimensions[1];
        const topShare = top.percentage;
        const secondShare = second.percentage;

        if (topShare >= 40 && topShare - secondShare >= 15) {
          const severity = topShare >= 60 ? "high" : "medium";
          const isPositive = top.value > second.value * 1.5;

          signals.push({
            id: `signal-dimension-${config.type}-${Date.now()}`,
            category: config.type === "product" ? "Product Risk" : config.type === "region" ? "Regional Change" : "Channel Shift",
            severity: isPositive ? "positive" : severity,
            title: `${top.dimension} dominates ${config.type} revenue at ${topShare.toFixed(1)}%`,
            description: `${top.dimension} accounts for ${topShare.toFixed(1)}% of total ${config.type} revenue (${formatCurrency(top.value)}), with the next highest contributor at ${secondShare.toFixed(1)}% (${formatCurrency(second.value)}).`,
            impact: isPositive ? "Positive" : "High impact",
            timestamp: getRelativeTimestamp(now),
            actionLabel: "Explore",
            actionHref: "/insights",
            evidence: {
              metric: `SUM(${revenueColumn.column_name}) BY ${dimensionColumn.column_name}`,
              value: top.value,
              percentageChange: topShare,
              dimension: top.dimension,
              sourceDataset: "most recent dataset",
            },
          });
        }
      }
    }

    // Limit to 4 signals and sort by severity
    const severityOrder: Record<string, number> = { high: 0, medium: 1, positive: 2, low: 3 };
    signals.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

    return NextResponse.json({ signals: signals.slice(0, 4), available: signals.length > 0 });
  } catch (err) {
    console.error("[Dashboard Signals] Unexpected error:", err);
    return NextResponse.json({ signals: [], available: false });
  }
}
