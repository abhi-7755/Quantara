/**
 * Quantara Tool Registry
 *
 * Defines all available tools for the AI orchestrator.
 * Each tool has a structured contract with input/output schemas.
 *
 * Tools that are not yet implemented return a clear "not implemented" state.
 */

import type {
  ToolName,
  ToolDefinition,
  ToolInput,
  ToolResult,
} from "@/types/copilot";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Execution context for tools.
 * `supabase` must be provided when running server-side (API routes):
 * the browser client has no session there and RLS would reject every query.
 */
export type ToolContext = {
  companyId: string;
  userId: string;
  role: string;
  supabase?: SupabaseClient;
};

// ── Tool Definitions ──

export const toolRegistry: Record<ToolName, ToolDefinition> = {
  get_dataset_schema: {
    name: "get_dataset_schema",
    description: "Retrieve the schema (columns, types, semantic types) for a specific dataset.",
    inputSchema: {
      datasetId: { type: "string", required: true, description: "ID of the dataset" },
    },
    authorizationRequired: ["viewer", "analyst", "manager", "admin", "owner"],
  },
  list_datasets: {
    name: "list_datasets",
    description: "List all datasets available to the current company.",
    inputSchema: {},
    authorizationRequired: ["viewer", "analyst", "manager", "admin", "owner"],
  },
  get_data_quality: {
    name: "get_data_quality",
    description: "Get data quality metrics for a dataset (completeness, freshness, anomalies).",
    inputSchema: {
      datasetId: { type: "string", required: true, description: "ID of the dataset" },
    },
    authorizationRequired: ["viewer", "analyst", "manager", "admin", "owner"],
  },
  calculate_metric: {
    name: "calculate_metric",
    description: "Calculate an aggregate metric (sum, avg, count, etc.) on a dataset column.",
    inputSchema: {
      datasetId: { type: "string", required: true },
      column: { type: "string", required: true },
      aggregation: { type: "string", required: true, description: "sum, avg, count, min, max" },
      filters: { type: "object", required: false },
    },
    authorizationRequired: ["analyst", "manager", "admin", "owner"],
  },
  compare_periods: {
    name: "compare_periods",
    description: "Compare a metric between two time periods.",
    inputSchema: {
      datasetId: { type: "string", required: true },
      column: { type: "string", required: true },
      dateColumn: { type: "string", required: true },
      period1: { type: "object", required: true },
      period2: { type: "object", required: true },
    },
    authorizationRequired: ["analyst", "manager", "admin", "owner"],
  },
  analyze_dimension: {
    name: "analyze_dimension",
    description: "Break down a metric by a categorical dimension (e.g., revenue by region).",
    inputSchema: {
      datasetId: { type: "string", required: true },
      metricColumn: { type: "string", required: true },
      dimensionColumn: { type: "string", required: true },
      aggregation: { type: "string", required: true },
    },
    authorizationRequired: ["analyst", "manager", "admin", "owner"],
  },
  detect_anomalies: {
    name: "detect_anomalies",
    description: "Detect anomalies in a time series or dataset column.",
    inputSchema: {
      datasetId: { type: "string", required: true },
      column: { type: "string", required: true },
      dateColumn: { type: "string", required: false },
    },
    authorizationRequired: ["analyst", "manager", "admin", "owner"],
  },
  forecast_metric: {
    name: "forecast_metric",
    description: "Generate a forecast for a metric.",
    inputSchema: {
      datasetId: { type: "string", required: true },
      column: { type: "string", required: true },
      dateColumn: { type: "string", required: true },
      periods: { type: "number", required: true },
    },
    authorizationRequired: ["manager", "admin", "owner"],
  },
  run_what_if: {
    name: "run_what_if",
    description: "Run a what-if simulation scenario.",
    inputSchema: {
      scenario: { type: "object", required: true },
    },
    authorizationRequired: ["manager", "admin", "owner"],
  },
};

// ── Tool Execution ──

export async function executeTool(
  toolName: ToolName,
  input: ToolInput,
  context: {
    companyId: string;
    userId: string;
    role: string;
    /** Server Supabase client — REQUIRED on the server, optional in the browser. */
    supabase?: SupabaseClient;
  }
): Promise<ToolResult> {
  const definition = toolRegistry[toolName];

  if (!definition) {
    return {
      success: false,
      error: {
        code: "TOOL_NOT_FOUND",
        message: `Tool "${toolName}" is not registered.`,
      },
    };
  }

  // Check authorization
  if (!definition.authorizationRequired.includes(context.role)) {
    return {
      success: false,
      error: {
        code: "UNAUTHORIZED",
        message: `Your role (${context.role}) does not have access to this tool.`,
      },
    };
  }

  // Execute the tool
  switch (toolName) {
    case "list_datasets":
      return executeListDatasets(context);
    case "get_dataset_schema":
      return executeGetDatasetSchema(input, context);
    case "get_data_quality":
      return executeGetDataQuality(input, context);
    case "calculate_metric":
      return executeCalculateMetric(input, context);
    case "compare_periods":
      return executeComparePeriods(input, context);
    case "analyze_dimension":
      return executeAnalyzeDimension(input, context);
    case "detect_anomalies":
      return executeDetectAnomalies(input, context);
    case "forecast_metric":
      return executeForecastMetric(input, context);
    case "run_what_if":
      return executeRunWhatIf(input, context);
    default:
      return {
        success: false,
        error: {
          code: "NOT_IMPLEMENTED",
          message: `The tool "${toolName}" is not yet available.`,
        },
      };
  }
}

// ── Implemented Tools ──

async function executeListDatasets(
  context: ToolContext
): Promise<ToolResult> {
  const supabase = context.supabase ?? (await import("@/lib/supabase/client")).createClient();

  const { data, error } = await supabase
    .from("datasets")
    .select("id, name, row_count, status, quality_score, source_type")
    .eq("company_id", context.companyId)
    .order("created_at", { ascending: false });

  if (error) {
    return {
      success: false,
      error: { code: "DATABASE_ERROR", message: error.message },
    };
  }

  return {
    success: true,
    data: { datasets: data },
    evidence: data?.map((ds: Record<string, unknown>) => ({
      sourceType: "dataset" as const,
      datasetId: ds.id as string,
      datasetName: ds.name as string,
      description: `${ds.row_count ?? 0} rows, status: ${ds.status}`,
    })),
    metadata: { count: data?.length ?? 0 },
  };
}

async function executeGetDatasetSchema(
  input: ToolInput,
  context: ToolContext
): Promise<ToolResult> {
  const supabase = context.supabase ?? (await import("@/lib/supabase/client")).createClient();
  const datasetId = input.datasetId as string;

  // Verify dataset belongs to company
  const { data: dataset, error: dsError } = await supabase
    .from("datasets")
    .select("id, name, company_id")
    .eq("id", datasetId)
    .eq("company_id", context.companyId)
    .single();

  if (dsError || !dataset) {
    return {
      success: false,
      error: { code: "DATASET_NOT_FOUND", message: "Dataset not found or access denied." },
    };
  }

  const { data: columns, error: colError } = await supabase
    .from("dataset_columns")
    .select("*")
    .eq("dataset_id", datasetId)
    .order("column_name");

  if (colError) {
    return {
      success: false,
      error: { code: "DATABASE_ERROR", message: colError.message },
    };
  }

  return {
    success: true,
    data: { dataset: { id: dataset.id, name: dataset.name }, columns },
    evidence: [{
      sourceType: "dataset",
      datasetId: dataset.id,
      datasetName: dataset.name,
      description: `Schema with ${columns?.length ?? 0} columns`,
    }],
  };
}

async function executeGetDataQuality(
  input: ToolInput,
  context: ToolContext
): Promise<ToolResult> {
  const supabase = context.supabase ?? (await import("@/lib/supabase/client")).createClient();
  const datasetId = input.datasetId as string;

  const { data: dataset, error } = await supabase
    .from("datasets")
    .select("id, name, company_id, row_count, quality_score, status")
    .eq("id", datasetId)
    .eq("company_id", context.companyId)
    .single();

  if (error || !dataset) {
    return {
      success: false,
      error: { code: "DATASET_NOT_FOUND", message: "Dataset not found or access denied." },
    };
  }

  return {
    success: true,
    data: {
      datasetId: dataset.id,
      name: dataset.name,
      rowCount: dataset.row_count,
      qualityScore: dataset.quality_score,
      status: dataset.status,
    },
    evidence: [{
      sourceType: "dataset",
      datasetId: dataset.id,
      datasetName: dataset.name,
      description: `Quality score: ${dataset.quality_score ?? "N/A"}%`,
    }],
  };
}

// ── Calculate Metric ──

async function executeCalculateMetric(
  input: ToolInput,
  context: ToolContext
): Promise<ToolResult> {
  const datasetId = input.datasetId as string;
  const column = input.column as string;
  const metric = (input.metric || input.aggregation) as string;
  const filters = input.filters as Array<Record<string, unknown>> | undefined;
  const dateColumn = input.dateColumn as string | undefined;
  const dateStart = input.dateStart as string | undefined;
  const dateEnd = input.dateEnd as string | undefined;

  if (!datasetId || !column || !metric) {
    return {
      success: false,
      error: { code: "INVALID_INPUT", message: "datasetId, column, and metric are required." },
    };
  }

  const validMetrics = ["sum", "average", "count", "distinct_count", "min", "max"];
  if (!validMetrics.includes(metric)) {
    return {
      success: false,
      error: { code: "INVALID_METRIC", message: `Invalid metric '${metric}'. Use: ${validMetrics.join(", ")}` },
    };
  }

  // Verify dataset belongs to company
  const supabase = context.supabase ?? (await import("@/lib/supabase/client")).createClient();
  const { data: dataset, error: dsError } = await supabase
    .from("datasets")
    .select("id, name, company_id, storage_path")
    .eq("id", datasetId)
    .eq("company_id", context.companyId)
    .single();

  if (dsError || !dataset) {
    return { success: false, error: { code: "DATASET_NOT_FOUND", message: "Dataset not found or access denied." } };
  }

  // Call Python analytics service
  const analyticsUrl = process.env.ANALYTICS_SERVICE_URL;
  if (!analyticsUrl) {
    // Fallback: calculate from metadata if available
    return executeCalculateMetricFallback(dataset, column, metric, context);
  }

  try {
    const response = await fetch(`${analyticsUrl}/analytics/calculate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.ANALYTICS_SERVICE_SECRET || ""}`,
      },
      body: JSON.stringify({
        dataset_id: datasetId,
        company_id: context.companyId,
        column,
        metric,
        filters,
        date_column: dateColumn,
        date_start: dateStart,
        date_end: dateEnd,
      }),
    });

    const result = await response.json();
    return result;
  } catch {
    return { success: false, error: { code: "SERVICE_ERROR", message: "Analytics service unavailable." } };
  }
}

async function executeCalculateMetricFallback(
  dataset: { id: string; name: string; storage_path: string | null },
  column: string,
  metric: string,
  context: ToolContext
): Promise<ToolResult> {
  // If no analytics service, return what we know from dataset metadata
  const supabase = context.supabase ?? (await import("@/lib/supabase/client")).createClient();

  const { data: columns } = await supabase
    .from("dataset_columns")
    .select("column_name, metadata")
    .eq("dataset_id", dataset.id);

  const colMeta = columns?.find((c: { column_name: string }) => c.column_name === column);
  if (!colMeta) {
    return { success: false, error: { code: "COLUMN_NOT_FOUND", message: `Column '${column}' not found in dataset.` } };
  }

  return {
    success: true,
    data: {
      metric,
      column,
      note: "Analytics service not connected. Start the Python analytics service for real calculations.",
      column_metadata: colMeta.metadata,
    },
    evidence: [{
      sourceType: "dataset",
      datasetId: dataset.id,
      datasetName: dataset.name,
      calculation: `${metric.toUpperCase()}(${column})`,
      description: "Partial result - analytics service required for full calculation",
    }],
  };
}

// ── Compare Periods ──

async function executeComparePeriods(
  input: ToolInput,
  context: ToolContext
): Promise<ToolResult> {
  const datasetId = input.datasetId as string;
  const column = input.column as string;
  const aggregation = (input.aggregation || "sum") as string;
  const dateColumn = input.dateColumn as string;
  const period1 = input.period1 as Record<string, string> | undefined;
  const period2 = input.period2 as Record<string, string> | undefined;

  if (!datasetId || !column || !dateColumn) {
    return {
      success: false,
      error: { code: "INVALID_INPUT", message: "datasetId, column, and dateColumn are required." },
    };
  }

  // Verify dataset
  const supabase = context.supabase ?? (await import("@/lib/supabase/client")).createClient();
  const { data: dataset, error: dsError } = await supabase
    .from("datasets")
    .select("id, name, company_id")
    .eq("id", datasetId)
    .eq("company_id", context.companyId)
    .single();

  if (dsError || !dataset) {
    return { success: false, error: { code: "DATASET_NOT_FOUND", message: "Dataset not found or access denied." } };
  }

  const analyticsUrl = process.env.ANALYTICS_SERVICE_URL;
  if (!analyticsUrl) {
    return { success: false, error: { code: "SERVICE_UNAVAILABLE", message: "Analytics service not connected. Start the Python analytics service." } };
  }

  try {
    const response = await fetch(`${analyticsUrl}/analytics/compare`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.ANALYTICS_SERVICE_SECRET || ""}`,
      },
      body: JSON.stringify({
        dataset_id: datasetId,
        company_id: context.companyId,
        column,
        aggregation,
        date_column: dateColumn,
        current_start: period1?.start || "",
        current_end: period1?.end || "",
        previous_start: period2?.start || "",
        previous_end: period2?.end || "",
      }),
    });

    const result = await response.json();
    return result;
  } catch {
    return { success: false, error: { code: "SERVICE_ERROR", message: "Analytics service unavailable." } };
  }
}

// ── Analyze Dimension ──

async function executeAnalyzeDimension(
  input: ToolInput,
  context: ToolContext
): Promise<ToolResult> {
  const datasetId = input.datasetId as string;
  const metricColumn = input.metricColumn as string;
  const dimensionColumn = input.dimensionColumn as string;
  const aggregation = (input.aggregation || "sum") as string;
  const filters = input.filters as Array<Record<string, unknown>> | undefined;
  const dateColumn = input.dateColumn as string | undefined;
  const dateStart = input.dateStart as string | undefined;
  const dateEnd = input.dateEnd as string | undefined;

  if (!datasetId || !metricColumn || !dimensionColumn) {
    return {
      success: false,
      error: { code: "INVALID_INPUT", message: "datasetId, metricColumn, and dimensionColumn are required." },
    };
  }

  // Verify dataset
  const supabase = context.supabase ?? (await import("@/lib/supabase/client")).createClient();
  const { data: dataset, error: dsError } = await supabase
    .from("datasets")
    .select("id, name, company_id")
    .eq("id", datasetId)
    .eq("company_id", context.companyId)
    .single();

  if (dsError || !dataset) {
    return { success: false, error: { code: "DATASET_NOT_FOUND", message: "Dataset not found or access denied." } };
  }

  const analyticsUrl = process.env.ANALYTICS_SERVICE_URL;
  if (!analyticsUrl) {
    return { success: false, error: { code: "SERVICE_UNAVAILABLE", message: "Analytics service not connected. Start the Python analytics service." } };
  }

  try {
    const response = await fetch(`${analyticsUrl}/analytics/dimension`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.ANALYTICS_SERVICE_SECRET || ""}`,
      },
      body: JSON.stringify({
        dataset_id: datasetId,
        company_id: context.companyId,
        metric_column: metricColumn,
        dimension_column: dimensionColumn,
        aggregation,
        filters,
        date_column: dateColumn,
        date_start: dateStart,
        date_end: dateEnd,
      }),
    });

    const result = await response.json();
    return result;
  } catch {
    return { success: false, error: { code: "SERVICE_ERROR", message: "Analytics service unavailable." } };
  }
}

// ── Detect Anomalies ──

async function executeDetectAnomalies(
  input: ToolInput,
  context: ToolContext
): Promise<ToolResult> {
  const datasetId = input.datasetId as string;
  const column = input.column as string;
  const dateColumn = input.dateColumn as string | undefined;
  const threshold = (input.threshold as number) || 2.0;

  if (!datasetId || !column) {
    return {
      success: false,
      error: { code: "INVALID_INPUT", message: "datasetId and column are required." },
    };
  }

  // Verify dataset
  const supabase = context.supabase ?? (await import("@/lib/supabase/client")).createClient();
  const { data: dataset, error: dsError } = await supabase
    .from("datasets")
    .select("id, name, company_id")
    .eq("id", datasetId)
    .eq("company_id", context.companyId)
    .single();

  if (dsError || !dataset) {
    return { success: false, error: { code: "DATASET_NOT_FOUND", message: "Dataset not found or access denied." } };
  }

  const analyticsUrl = process.env.ANALYTICS_SERVICE_URL;
  if (!analyticsUrl) {
    return { success: false, error: { code: "SERVICE_UNAVAILABLE", message: "Analytics service not connected." } };
  }

  try {
    const response = await fetch(`${analyticsUrl}/analytics/detect_anomalies`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.ANALYTICS_SERVICE_SECRET || ""}`,
      },
      body: JSON.stringify({
        dataset_id: datasetId,
        company_id: context.companyId,
        column,
        date_column: dateColumn,
        threshold,
      }),
    });

    const result = await response.json();
    return result;
  } catch {
    return { success: false, error: { code: "SERVICE_ERROR", message: "Analytics service unavailable." } };
  }
}

// ── Forecast Metric ──

async function executeForecastMetric(
  input: ToolInput,
  context: ToolContext
): Promise<ToolResult> {
  const datasetId = input.datasetId as string;
  const column = input.column as string;
  const dateColumn = input.dateColumn as string;
  const periods = (input.periods as number) || 5;
  const aggregation = (input.aggregation as string) || "sum";

  if (!datasetId || !column || !dateColumn) {
    return {
      success: false,
      error: { code: "INVALID_INPUT", message: "datasetId, column, and dateColumn are required." },
    };
  }

  if (periods < 1 || periods > 52) {
    return {
      success: false,
      error: { code: "INVALID_INPUT", message: "periods must be between 1 and 52." },
    };
  }

  // Verify dataset
  const supabase = context.supabase ?? (await import("@/lib/supabase/client")).createClient();
  const { data: dataset, error: dsError } = await supabase
    .from("datasets")
    .select("id, name, company_id")
    .eq("id", datasetId)
    .eq("company_id", context.companyId)
    .single();

  if (dsError || !dataset) {
    return { success: false, error: { code: "DATASET_NOT_FOUND", message: "Dataset not found or access denied." } };
  }

  const analyticsUrl = process.env.ANALYTICS_SERVICE_URL;
  if (!analyticsUrl) {
    return { success: false, error: { code: "SERVICE_UNAVAILABLE", message: "Analytics service not connected." } };
  }

  try {
    const response = await fetch(`${analyticsUrl}/analytics/forecast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.ANALYTICS_SERVICE_SECRET || ""}`,
      },
      body: JSON.stringify({
        dataset_id: datasetId,
        company_id: context.companyId,
        column,
        date_column: dateColumn,
        periods,
        aggregation,
      }),
    });

    const result = await response.json();
    return result;
  } catch {
    return { success: false, error: { code: "SERVICE_ERROR", message: "Analytics service unavailable." } };
  }
}

// ── Run What-If ──

async function executeRunWhatIf(
  input: ToolInput,
  context: ToolContext
): Promise<ToolResult> {
  // Accept either nested scenario object or flat parameters
  const scenario = input.scenario as Record<string, unknown> | undefined;
  const datasetId = (scenario?.datasetId || input.datasetId) as string;
  const column = (scenario?.column || input.column) as string;
  const changePercent = (scenario?.changePercent || scenario?.change_percent || input.changePercent) as number;
  const filters = (scenario?.filters || input.filters) as Array<Record<string, unknown>> | undefined;
  const dateColumn = (scenario?.dateColumn || input.dateColumn) as string | undefined;
  const dateStart = (scenario?.dateStart || input.dateStart) as string | undefined;
  const dateEnd = (scenario?.dateEnd || input.dateEnd) as string | undefined;

  if (!datasetId || !column || changePercent === undefined || changePercent === null) {
    return {
      success: false,
      error: { code: "INVALID_INPUT", message: "datasetId, column, and changePercent are required. Provide as: { datasetId, column, changePercent } or { scenario: { datasetId, column, changePercent } }" },
    };
  }

  // Verify dataset
  const supabase = context.supabase ?? (await import("@/lib/supabase/client")).createClient();
  const { data: dataset, error: dsError } = await supabase
    .from("datasets")
    .select("id, name, company_id")
    .eq("id", datasetId)
    .eq("company_id", context.companyId)
    .single();

  if (dsError || !dataset) {
    return { success: false, error: { code: "DATASET_NOT_FOUND", message: "Dataset not found or access denied." } };
  }

  const analyticsUrl = process.env.ANALYTICS_SERVICE_URL;
  if (!analyticsUrl) {
    return { success: false, error: { code: "SERVICE_UNAVAILABLE", message: "Analytics service not connected." } };
  }

  try {
    const response = await fetch(`${analyticsUrl}/analytics/what_if`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.ANALYTICS_SERVICE_SECRET || ""}`,
      },
      body: JSON.stringify({
        dataset_id: datasetId,
        company_id: context.companyId,
        column,
        change_percent: changePercent,
        filters,
        date_column: dateColumn,
        date_start: dateStart,
        date_end: dateEnd,
      }),
    });

    const result = await response.json();
    return result;
  } catch {
    return { success: false, error: { code: "SERVICE_ERROR", message: "Analytics service unavailable." } };
  }
}

// ── Get Available Tools for Role ──

export function getAvailableTools(role: string): ToolDefinition[] {
  return Object.values(toolRegistry).filter((tool) =>
    tool.authorizationRequired.includes(role)
  );
}

// ── Get Tool by Name ──

export function getToolDefinition(name: ToolName): ToolDefinition | undefined {
  return toolRegistry[name];
}
