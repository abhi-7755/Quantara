/**
 * Dataset Quality API
 *
 * Returns detailed data quality information for a dataset.
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    // Get dataset
    const { data: dataset, error } = await supabase
      .from("datasets")
      .select("id, company_id, name, status, quality_score, row_count")
      .eq("id", id)
      .single();

    if (error || !dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    // Verify membership
    const { data: membership } = await supabase
      .from("company_members")
      .select("id")
      .eq("company_id", dataset.company_id)
      .eq("user_id", user.id)
      .single();

    if (!membership) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    // Get columns with quality info
    const { data: columns } = await supabase
      .from("dataset_columns")
      .select("*")
      .eq("dataset_id", id)
      .order("column_name");

    // Compute quality summary from columns
    const issues: Array<{ type: string; column: string; message: string; detail: string }> = [];
    let totalNull = 0;
    let totalCells = 0;

    columns?.forEach((col) => {
      const meta = col.metadata as Record<string, unknown> | null;
      const nullPct = (meta?.null_percentage as number) || 0;
      const nullCount = col.null_count || 0;
      const rowCount = dataset.row_count || 0;

      totalNull += nullCount;
      totalCells += rowCount;

      if (nullPct > 50) {
        issues.push({
          type: "critical",
          column: col.column_name,
          message: `${col.column_name} has ${nullPct}% missing values`,
          detail: `${nullCount} of ${rowCount} values are null`,
        });
      } else if (nullPct > 10) {
        issues.push({
          type: "warning",
          column: col.column_name,
          message: `${col.column_name} has ${nullPct}% missing values`,
          detail: `${nullCount} of ${rowCount} values are null`,
        });
      }
    });

    const completeness = totalCells > 0
      ? Math.round((1 - totalNull / totalCells) * 100)
      : 100;

    return NextResponse.json({
      dataset: {
        id: dataset.id,
        name: dataset.name,
        status: dataset.status,
        row_count: dataset.row_count,
        quality_score: dataset.quality_score,
      },
      quality: {
        overall_score: dataset.quality_score || 0,
        completeness,
        columns: columns?.length || 0,
        issues,
        critical_count: issues.filter((i) => i.type === "critical").length,
        warning_count: issues.filter((i) => i.type === "warning").length,
      },
    });
  } catch (err) {
    console.error("[Quality] Unexpected error:", err);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
