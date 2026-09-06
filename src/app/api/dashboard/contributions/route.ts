/**
 * Dashboard Contributions API
 *
 * Returns contribution breakdown for a specific dimension.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface ColumnMetadata {
  column_name: string;
  semantic_type: string | null;
  metadata: Record<string, unknown> | null;
}

interface ContributionItem {
  id: string;
  name: string;
  impact: number;
  impactFormatted: string;
  revenue?: number;
  percentOfTotal?: number;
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

async function callDimensionAnalytics(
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
    const dimension = searchParams.get("dimension") || "product";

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
        return NextResponse.json({ items: [], available: false });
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

    // Find revenue column
    const revenueColumn = findColumn(columns, "revenue", "currency", ["revenue", "sales", "income", "total"]);
    if (!revenueColumn) {
      return NextResponse.json({ items: [], available: false });
    }

    // Find dimension column
    let dimensionColumn: ColumnMetadata | null = null;
    const dimensionLower = dimension.toLowerCase();

    if (dimensionLower === "product") {
      dimensionColumn = findColumn(columns, "product", "category", ["product", "product_name", "sku", "item", "item_name"]);
    } else if (dimensionLower === "region") {
      dimensionColumn = findColumn(columns, "region", "location", ["region", "territory", "geography", "state", "area"]);
    } else if (dimensionLower === "channel") {
      dimensionColumn = findColumn(columns, "channel", "category", ["channel", "sales_channel", "source", "order_channel"]);
    }

    if (!dimensionColumn) {
      return NextResponse.json({ items: [], available: false });
    }

    const result = await callDimensionAnalytics(
      analyticsUrl,
      analyticsSecret,
      datasetId!,
      companyId,
      revenueColumn.column_name,
      dimensionColumn.column_name
    );

    if (!result || !result.dimensions.length) {
      return NextResponse.json({ items: [], available: false });
    }

    const items: ContributionItem[] = result.dimensions.map((d, index) => {
      const value = d.value || 0;
      return {
        id: `${dimensionLower}-${index}-${d.dimension}`,
        name: d.dimension,
        impact: value,
        impactFormatted: formatCurrency(value),
        revenue: value,
        percentOfTotal: d.percentage,
      };
    });

    return NextResponse.json({ items, available: true });
  } catch (err) {
    console.error("[Dashboard Contributions] Unexpected error:", err);
    return NextResponse.json({ items: [], available: false });
  }
}
