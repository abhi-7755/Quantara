/**
 * Dashboard Executive Brief API
 *
 * Generates an AI-powered executive brief from calculated analytics metrics.
 * All calculations happen server-side. The LLM only summarizes provided metrics.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface ColumnMetadata {
  column_name: string;
  semantic_type: string | null;
  metadata: Record<string, unknown> | null;
}

interface BriefResponse {
  updatedAt: string;
  updatedAtLabel: string;
  summary: string;
  primarySignal: string;
  supportingFacts: string[];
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

async function callAnomalies(
  url: string | undefined,
  secret: string,
  datasetId: string,
  companyId: string,
  column: string
): Promise<{ success: boolean; anomalyCount: number; totalObservations: number } | null> {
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
    };
  } catch {
    return null;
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

function getRelativeTimestamp(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMs / 3600000);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffMs / 86400000);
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
    const { data: datasets } = await supabase
      .from("datasets")
      .select("id, status")
      .eq("company_id", companyId)
      .order("last_synced_at", { ascending: false })
      .limit(1);

    if (!datasets || datasets.length === 0) {
      return NextResponse.json({ available: false });
    }

    const datasetId = datasets[0].id;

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

    // Gather calculated metrics
    const metrics: string[] = [];

    // Revenue
    if (revenueColumn) {
      const revenueResult = await callAnalytics(analyticsUrl, analyticsSecret, datasetId, companyId, revenueColumn.column_name, "sum");
      if (revenueResult) {
        metrics.push(`Revenue (total): ${revenueResult.formatted_value || formatCurrency(revenueResult.value)}`);
      }

      // Revenue trend (last 14 days vs previous 14 days)
      if (dateColumn) {
        const now = new Date();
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
          datasetId,
          companyId,
          revenueColumn.column_name,
          dateColumn.column_name,
          currentStart,
          currentEnd,
          previousStart,
          previousEnd
        );

        if (comparison && comparison.success) {
          metrics.push(`Revenue trend (last 14 days): ${formatCurrency(comparison.currentValue)} (previous: ${formatCurrency(comparison.previousValue)}, change: ${comparison.percentageChange}%)`);
        }
      }
    }

    // Orders
    const orderColumn = findColumn(columns, "order_id", "identifier", ["order_id", "orderid", "order_number", "order"]);
    if (orderColumn) {
      const ordersResult = await callAnalytics(analyticsUrl, analyticsSecret, datasetId, companyId, orderColumn.column_name, "distinct_count");
      if (ordersResult) {
        metrics.push(`Orders (distinct ${orderColumn.column_name}): ${ordersResult.formatted_value || ordersResult.value.toLocaleString()}`);
      }
    } else {
      const { data: dataset } = await supabase
        .from("datasets")
        .select("row_count")
        .eq("id", datasetId)
        .single();

      if (dataset?.row_count != null) {
        metrics.push(`Orders (dataset row count): ${dataset.row_count.toLocaleString()}`);
      }
    }

    // Customers
    const customerColumn = findColumn(columns, "customer_id", "identifier", ["customer_id", "cust_id", "client_id", "customer"]);
    if (customerColumn) {
      const customersResult = await callAnalytics(analyticsUrl, analyticsSecret, datasetId, companyId, customerColumn.column_name, "distinct_count");
      if (customersResult) {
        metrics.push(`Customers (distinct ${customerColumn.column_name}): ${customersResult.formatted_value || customersResult.value.toLocaleString()}`);
      }
    }

    // AOV
    const revenueKpi = metrics.find(m => m.startsWith("Revenue (total):"));
    const ordersKpi = metrics.find(m => m.startsWith("Orders"));
    if (revenueKpi && ordersKpi) {
      const revenueMatch = revenueKpi.match(/₹([\d,]+)/);
      const ordersMatch = ordersKpi.match(/(\d+)/);
      if (revenueMatch && ordersMatch) {
        const revenue = parseInt(revenueMatch[1].replace(/,/g, ""));
        const orders = parseInt(ordersMatch[1]);
        if (orders > 0) {
          const aov = revenue / orders;
          metrics.push(`Average Order Value: ${formatCurrency(Math.round(aov))}`);
        }
      }
    }

    // Signals / anomalies
    if (revenueColumn) {
      const anomalies = await callAnomalies(analyticsUrl, analyticsSecret, datasetId, companyId, revenueColumn.column_name);
      if (anomalies && anomalies.success && anomalies.anomalyCount > 0) {
        metrics.push(`Anomalies detected: ${anomalies.anomalyCount} out of ${anomalies.totalObservations} observations`);
      }
    }

    // Dimension analysis (top dimension)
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
        datasetId,
        companyId,
        revenueColumn.column_name,
        dimensionColumn.column_name
      );

      if (dimensionResult && dimensionResult.success && dimensionResult.dimensions.length >= 2) {
        const top = dimensionResult.dimensions[0];
        const second = dimensionResult.dimensions[1];
        const topShare = top.percentage;
        const secondShare = second.percentage;

        metrics.push(`${config.type} contribution: ${top.dimension} leads at ${topShare.toFixed(1)}% (${formatCurrency(top.value)}), next is ${second.dimension} at ${secondShare.toFixed(1)}%`);
      }
    }

    if (metrics.length === 0) {
      return NextResponse.json({ available: false });
    }

    // Build LLM prompt
    const systemPrompt = `You are Quantara Intelligence, an enterprise business intelligence AI assistant.

Your task is to generate a concise executive brief based ONLY on the calculated metrics provided below.

## Rules
- ONLY summarize the metrics provided. Do NOT calculate or invent numbers.
- If a metric is unavailable, say "Data not available" — do not guess.
- Clearly distinguish between observed facts and AI interpretation.
- Keep the brief concise and actionable.
- Do NOT mention that you are an AI or language model.

## Output Format
Return a JSON object with exactly these fields:
{
  "summary": "One sentence summarizing the overall business state",
  "primarySignal": "The most important signal or trend",
  "supportingFacts": ["Fact 1", "Fact 2", "Fact 3"]
}

## Calculated Metrics
${metrics.map((m, i) => `${i + 1}. ${m}`).join("\n")}`;

    // Call LLM
    const { getProvider } = await import("@/services/llm");
    const provider = getProvider();

    if (!provider) {
      return NextResponse.json({ available: false });
    }

    const llmResponse = await provider.generate({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: "Generate an executive brief based on the calculated metrics above." },
      ],
      temperature: 0.3,
      maxTokens: 1024,
    });

    if (!llmResponse.content) {
      return NextResponse.json({ available: false });
    }

    // Parse LLM response
    let brief: { summary: string; primarySignal: string; supportingFacts: string[] };
    try {
      const jsonMatch = llmResponse.content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("No JSON found in LLM response");
      }
      brief = JSON.parse(jsonMatch[0]);
    } catch {
      // Fallback: use the raw response as summary
      brief = {
        summary: llmResponse.content.slice(0, 200),
        primarySignal: "Review the metrics for details",
        supportingFacts: metrics.slice(0, 3),
      };
    }

    const now = new Date();
    const response: BriefResponse = {
      updatedAt: now.toISOString(),
      updatedAtLabel: getRelativeTimestamp(now),
      summary: brief.summary || "No summary available",
      primarySignal: brief.primarySignal || "No primary signal",
      supportingFacts: Array.isArray(brief.supportingFacts) ? brief.supportingFacts.slice(0, 3) : [],
      available: true,
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error("[Dashboard Brief] Unexpected error:", err);
    return NextResponse.json({ available: false });
  }
}
