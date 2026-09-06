/**
 * Dashboard Revenue API
 *
 * Returns time-series revenue data for the authenticated user's company.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface ColumnMetadata {
  column_name: string;
  semantic_type: string | null;
  metadata: Record<string, unknown> | null;
}

interface RevenueBucket {
  date: string;
  label: string;
  revenue: number;
  previousPeriod: number;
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

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function generateBuckets(period: string): { start: Date; end: Date; label: string }[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const buckets: { start: Date; end: Date; label: string }[] = [];

  switch (period) {
    case "7D": {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        buckets.push({
          start: new Date(d),
          end: new Date(d),
          label: d.toLocaleString("en-US", { weekday: "short" }),
        });
      }
      break;
    }
    case "30D": {
      for (let i = 0; i < 4; i++) {
        const start = new Date(today);
        start.setDate(start.getDate() - 29 + i * 7);
        const end = new Date(today);
        end.setDate(end.getDate() - 29 + (i + 1) * 7 - 1);
        if (end > today) end.setTime(today.getTime());
        buckets.push({
          start,
          end,
          label: `Week ${i + 1}`,
        });
      }
      break;
    }
    case "90D": {
      for (let i = 0; i < 3; i++) {
        const start = new Date(today);
        start.setDate(start.getDate() - 89 + i * 30);
        const end = new Date(today);
        end.setDate(end.getDate() - 89 + (i + 1) * 30 - 1);
        if (end > today) end.setTime(today.getTime());
        buckets.push({
          start,
          end,
          label: start.toLocaleString("en-US", { month: "short" }),
        });
      }
      break;
    }
    case "12M": {
      const start = new Date(today);
      start.setMonth(start.getMonth() - 11);
      start.setDate(1);
      for (let i = 0; i < 12; i++) {
        const monthStart = new Date(start);
        monthStart.setMonth(monthStart.getMonth() + i);
        const monthEnd = new Date(monthStart);
        monthEnd.setMonth(monthEnd.getMonth() + 1);
        monthEnd.setDate(monthEnd.getDate() - 1);
        if (monthEnd > today) monthEnd.setTime(today.getTime());
        buckets.push({
          start: monthStart,
          end: monthEnd,
          label: monthStart.toLocaleString("en-US", { month: "short", year: "2-digit" }),
        });
      }
      break;
    }
    default:
      break;
  }

  return buckets;
}

async function callAnalytics(
  url: string | undefined,
  secret: string,
  datasetId: string,
  companyId: string,
  column: string,
  dateColumn: string,
  dateStart: string,
  dateEnd: string,
  metric: string = "sum"
): Promise<number> {
  if (!url) return 0;

  try {
    const response = await fetch(`${url}/analytics/calculate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({
        dataset_id: datasetId,
        company_id: companyId,
        column,
        metric,
        date_column: dateColumn,
        date_start: dateStart,
        date_end: dateEnd,
      }),
    });

    if (!response.ok) return 0;
    const result = await response.json();
    if (!result.success) return 0;
    return result.value ?? 0;
  } catch {
    return 0;
  }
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
    const period = searchParams.get("period") || "30D";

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
        return NextResponse.json({ period, data: [], summary: null, available: false });
      }

      datasetId = datasets[0].id;
    } else {
      const { data: dataset } = await supabase
        .from("datasets")
        .select("company_id")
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

    const revenueColumn = findColumn(columns, "revenue", "currency", ["revenue", "sales", "income", "total"]);
    const dateColumn = findColumn(columns, "date", "date", ["date", "order_date", "transaction_date", "created_date", "timestamp"]);

    if (!revenueColumn || !dateColumn) {
      return NextResponse.json({ period, data: [], summary: null, available: false });
    }

    const analyticsUrl = process.env.ANALYTICS_SERVICE_URL;
    const analyticsSecret = process.env.ANALYTICS_SERVICE_SECRET || "";

    const buckets = generateBuckets(period);
    if (buckets.length === 0) {
      return NextResponse.json({ period, data: [], summary: null, available: false });
    }

    const periodDays: Record<string, number> = { "7D": 7, "30D": 30, "90D": 90, "12M": 365 };
    const periodDaysCount = periodDays[period] || 30;

    const data: RevenueBucket[] = [];

    for (let i = 0; i < buckets.length; i++) {
      const bucket = buckets[i];

      const currentStart = formatDate(bucket.start);
      const currentEnd = formatDate(bucket.end);
      const previousStart = formatDate(new Date(bucket.start.getTime() - periodDaysCount * 86400000));
      const previousEnd = formatDate(new Date(bucket.end.getTime() - periodDaysCount * 86400000));

      const [currentValue, previousValue] = await Promise.all([
        callAnalytics(analyticsUrl, analyticsSecret, datasetId!, companyId, revenueColumn.column_name, dateColumn.column_name, currentStart, currentEnd),
        callAnalytics(analyticsUrl, analyticsSecret, datasetId!, companyId, revenueColumn.column_name, dateColumn.column_name, previousStart, previousEnd),
      ]);

      data.push({
        date: bucket.label,
        label: bucket.label,
        revenue: currentValue,
        previousPeriod: previousValue,
      });
    }

    // Calculate summary stats from time-series data
    const currentTotal = data.reduce((sum, d) => sum + d.revenue, 0);
    const previousTotal = data.reduce((sum, d) => sum + d.previousPeriod, 0);
    const peak = Math.max(...data.map(d => d.revenue));
    const trend = previousTotal > 0 ? ((currentTotal - previousTotal) / previousTotal) * 100 : 0;

    const summary = {
      currentTrend: Math.round(trend * 10) / 10,
      previousPeriod: formatCurrency(previousTotal),
      peak: formatCurrency(peak),
    };

    return NextResponse.json({ period, data, summary, available: true });
  } catch (err) {
    console.error("[Dashboard Revenue] Unexpected error:", err);
    return NextResponse.json({ period: "30D", data: [], summary: null, available: false });
  }
}
