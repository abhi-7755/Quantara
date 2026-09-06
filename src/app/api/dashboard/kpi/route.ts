/**
 * Dashboard KPI API
 *
 * Returns executive KPI metrics for the authenticated user's company.
 * Uses the most recent ready dataset, or a specific dataset if requested.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface ColumnMetadata {
  column_name: string;
  semantic_type: string | null;
  metadata: Record<string, unknown> | null;
}

interface KPIMetric {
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

async function callAnalytics(
  url: string | undefined,
  secret: string,
  datasetId: string,
  companyId: string,
  column: string,
  metric: string
): Promise<{ success: boolean; value: number; formatted_value: string } | null> {
  if (!url) return null;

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
      }),
    });

    if (!response.ok) return null;
    const result = await response.json();
    if (!result.success) return null;
    return { success: true, value: result.value, formatted_value: result.formatted_value };
  } catch {
    return null;
  }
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
        return NextResponse.json({ kpis: [], datasetId: null, available: false });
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

    const analyticsUrl = process.env.ANALYTICS_SERVICE_URL;
    const analyticsSecret = process.env.ANALYTICS_SERVICE_SECRET || "";

    const kpis: KPIMetric[] = [];

    // Revenue
    const revenueColumn = findColumn(columns, "revenue", "currency", ["revenue", "sales", "income", "total"]);
    if (revenueColumn) {
      const result = await callAnalytics(analyticsUrl, analyticsSecret, datasetId!, companyId, revenueColumn.column_name, "sum");
      if (result) {
        kpis.push({
          id: "revenue",
          label: "Revenue",
          value: result.formatted_value || `₹${result.value.toLocaleString("en-IN")}`,
          numericValue: result.value,
          changePercent: null,
          changeDirection: "neutral",
          period: "All time",
          sparklineData: null,
          available: true,
        });
      }
    }

    // Orders
    const orderColumn = findColumn(columns, "order_id", "identifier", ["order_id", "orderid", "order_number", "order"]);
    if (orderColumn) {
      const result = await callAnalytics(analyticsUrl, analyticsSecret, datasetId!, companyId, orderColumn.column_name, "distinct_count");
      if (result) {
        kpis.push({
          id: "orders",
          label: "Orders",
          value: result.formatted_value || result.value.toLocaleString(),
          numericValue: result.value,
          changePercent: null,
          changeDirection: "neutral",
          period: "All time",
          sparklineData: null,
          available: true,
        });
      }
    } else {
      const { data: dataset } = await supabase
        .from("datasets")
        .select("row_count")
        .eq("id", datasetId!)
        .single();

      if (dataset?.row_count != null) {
        kpis.push({
          id: "orders",
          label: "Orders",
          value: dataset.row_count.toLocaleString(),
          numericValue: dataset.row_count,
          changePercent: null,
          changeDirection: "neutral",
          period: "All time",
          sparklineData: null,
          available: true,
        });
      }
    }

    // Customers
    const customerColumn = findColumn(columns, "customer_id", "identifier", ["customer_id", "cust_id", "client_id", "customer"]);
    if (customerColumn) {
      const result = await callAnalytics(analyticsUrl, analyticsSecret, datasetId!, companyId, customerColumn.column_name, "distinct_count");
      if (result) {
        kpis.push({
          id: "customers",
          label: "Customers",
          value: result.formatted_value || result.value.toLocaleString(),
          numericValue: result.value,
          changePercent: null,
          changeDirection: "neutral",
          period: "All time",
          sparklineData: null,
          available: true,
        });
      }
    }

    // AOV = Revenue / Orders
    const revenueKpi = kpis.find(k => k.id === "revenue");
    const ordersKpi = kpis.find(k => k.id === "orders");
    if (revenueKpi && ordersKpi && ordersKpi.numericValue > 0) {
      const aov = revenueKpi.numericValue / ordersKpi.numericValue;
      kpis.push({
        id: "aov",
        label: "Average Order Value",
        value: `₹${Math.round(aov).toLocaleString("en-IN")}`,
        numericValue: aov,
        changePercent: null,
        changeDirection: "neutral",
        period: "All time",
        sparklineData: null,
        available: true,
      });
    }

    return NextResponse.json({ kpis, datasetId });
  } catch (err) {
    console.error("[Dashboard KPI] Unexpected error:", err);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
